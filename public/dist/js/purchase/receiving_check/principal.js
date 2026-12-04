import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { escapar, dataBr, base } from "../../helpers/acoes_registro.js";
import { pedirNota } from "../../helpers/nota_fornecedor.js";

/*
 * Compras > Conferência do recebimento (API /conferencia_recebimento; regras em api/services/compra/conferencia_recebimento.js),
 * com as mesmas condições do aplicativo:
 *   - sem pedido: leitura/digitação do número ou a busca (modal padrão) dos pedidos que podem ser conferidos;
 *   - com pedido: abre a sessão (POST /iniciar, origem SAX_WEB), lê os códigos (cada leitura soma a quantidade da
 *     embalagem já convertida para a unidade do item; código em vários itens → o primeiro com saldo), registra as
 *     leituras recusadas como ocorrência (não encontrado, fora do pedido, acima do pedido, produto inativo), lotes/séries,
 *     avaria com fotos, gravação parcial (só os itens alterados) e o encerramento com o resumo das diferenças.
 * Conferência às cegas (parâmetro da empresa): sem pedido, já recebido nem saldo na tela; as diferenças só no resumo.
 */

const URL = (id, resto = "") => `/conferencia_recebimento/${encodeURIComponent(id)}${resto}`;
const SITUACOES_CONF = { N: ["Não conferido", "badge-light border"], P: ["Conferido em parte", "badge-warning"], I: ["Conferido", "badge-success"] };
const TIPOS_LOTE = { L: "lote", S: "série", A: "lote e série" };
const EPS = 0.0000001;
const LADO_FOTO = 1280;
const MAX_FOTOS = 5;

let pedido = null;
let itens = [];
let sessaoId = 0;
let leituras = 0;
let alterado = false;
let saindo = false;
let somenteLeitura = false;
const pendentes = [];

/* ------------------------------------------------------------------ utilidades */

const arred = (v, casas = 7) => Math.round((Number(v) || 0) * 10 ** casas) / 10 ** casas;
const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const num = (v) => {
    const t = String(v ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!t) return 0;
    const n = parseFloat(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const cega = () => !!(pedido && pedido.parametros && pedido.parametros.conferencia_cega);
const permitirAcima = () => !!(pedido && pedido.parametros && pedido.parametros.permitir_acima);
const tipoLote = () => (pedido && pedido.parametros && pedido.parametros.tipo_lote) || "L";
const itemPorSeq = (seq) => itens.find((i) => i.sequencia === Number(seq));
const saldoRestante = (i) => arred(i.disponivel - i.conf);
const agoraIso = () => {
    const d = new Date();
    const p = (x) => String(x).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};
const somaLotes = (lotes) => arred((lotes || []).reduce((s, l) => s + (Number(l.quantidade) || 0), 0));
const nomeLote = (l) => [l.lote ? `lote ${l.lote}` : "", l.serie ? `série ${l.serie}` : ""].filter(Boolean).join(" · ") || "sem identificação";
const lotesIguais = (a, b) => JSON.stringify(a.map(chaveLote)) === JSON.stringify(b.map(chaveLote));
const chaveLote = (l) => [l.lote_serie_id || 0, l.lote || "", l.serie || "", l.validade || "", l.fabricacao || "", arred(l.quantidade)].join("|");

function marcarAlterado() {
    alterado = true;
}

/* ------------------------------------------------------------------ sons */

let audio = null;
function tocar(aceito) {
    try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        const notas = aceito ? [[1046, 0, 0.09]] : [[220, 0, 0.16], [180, 0.2, 0.22]];
        notas.forEach(([freq, inicio, duracao]) => {
            const o = audio.createOscillator();
            const g = audio.createGain();
            o.type = aceito ? "sine" : "square";
            o.frequency.value = freq;
            g.gain.value = 0.08;
            o.connect(g).connect(audio.destination);
            o.start(audio.currentTime + inicio);
            o.stop(audio.currentTime + inicio + duracao);
        });
    } catch (e) { /* sem áudio no navegador */ }
}

function retorno(tipo, html) {
    const icones = { ok: "fa-check-circle", erro: "fa-times-circle", neutro: "fa-barcode" };
    $("#cr_retorno").attr("class", `cr-retorno ${tipo}`).html(`<i class="fas ${icones[tipo] || icones.neutro}"></i><span>${html}</span>`);
}

function destacarLinha(seq, classe) {
    const $tr = $(`#tabela_itens tr[data-seq="${seq}"]`);
    if (!$tr.length) return;
    $tr.removeClass("cr-lido cr-recusado");
    void $tr[0].offsetWidth;
    $tr.addClass(classe);
    $tr[0].scrollIntoView({ block: "nearest", behavior: "smooth" });
}

/* ------------------------------------------------------------------ busca do pedido (sem número na rota) */

function cartaoPedido(r) {
    const [rotulo, cor] = SITUACOES_CONF[r.sit_separ] || [r.conferencia_rotulo || "", "badge-light border"];
    return {
        codigo: r.codigo,
        titulo: `Pedido ${r.codigo} · ${r.fornecedor_nome || "Fornecedor " + r.fornecedor}`,
        subtitulo: [r.empresa_nome, r.situacao_rotulo].filter(Boolean).join(" · "),
        detalhes: [
            { icone: "fa-map-marker-alt", texto: r.fornecedor_cidade },
            { icone: "fa-truck", texto: r.data_recebimento ? `previsão ${dataBr(r.data_recebimento)}` : "" },
            { icone: "fa-tasks", texto: `${r.itens_conferidos} de ${r.itens} ${r.itens === 1 ? "item conferido" : "itens conferidos"}` },
            { icone: "fa-hashtag", texto: r.pedido_fornecedor ? `pedido no fornecedor ${r.pedido_fornecedor}` : "" },
        ],
        selo: { texto: rotulo, cor: cor.replace("badge-", "").replace(" border", "") },
    };
}

const abrirPedido = (codigo) => { location.href = `${base()}/purchase/receiving_check/${encodeURIComponent(codigo)}`; };

function iniciarBusca() {
    const $num = $("#numero_pedido");
    const alerta = (texto) => $("#alerta_pedido").toggleClass("d-none", !texto).text(texto || "");
    const abrir = async () => {
        const codigo = String($num.val() || "").replace(/\D/g, "").replace(/^0+/, "");
        if (!codigo) { alerta("Informe o número do pedido de compra."); $num.trigger("focus"); return; }
        alerta("");
        const r = await api_requisicao("GET", URL(codigo));
        if (r.ok) return abrirPedido(codigo);
        if (r.status === 404) { alerta(`O pedido de compra ${codigo} não foi encontrado (ou é de uma empresa não liberada para você).`); tocar(false); $num.trigger("select"); return; }
        avisarErroApi(r, "Não foi possível abrir o pedido");
    };
    $num.on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); abrir(); } });
    $("#btn_abrir_pedido").on("click", abrir);
    $("#btn_buscar_pedido").on("click", () => abrirBusca({
        titulo: "Pedidos para conferir",
        endpoint: "/conferencia_recebimento",
        placeholder: "Fornecedor, nº do pedido ou do pedido no fornecedor",
        filtros: [{
            nome: "conferencia", rotulo: "Conferência", padrao: "",
            opcoes: [{ valor: "", texto: "Todos" }, { valor: "N", texto: "Não conferidos" }, { valor: "P", texto: "Em parte" }, { valor: "I", texto: "Conferidos" }],
        }],
        item: cartaoPedido,
        aoSelecionar: (r) => abrirPedido(r.codigo),
    }));
    $num.trigger("focus");
}

/* ------------------------------------------------------------------ conferência: carregar e desenhar */

async function carregar(id) {
    const r = await api_requisicao("GET", URL(id));
    if (!r.ok) {
        $("#tabela_itens tbody").html(`<tr><td colspan="8" class="text-danger">${escapar(r.mensagem || "Não foi possível carregar o pedido.")}</td></tr>`);
        $("#cr_subtitulo").text("Pedido não disponível");
        await avisarErroApi(r, "Não foi possível abrir o pedido");
        return false;
    }
    pedido = r.dados;
    itens = (pedido.itens || []).map((i) => ({
        ...i,
        conf: Number(i.conferido) || 0,
        confOriginal: Number(i.conferido) || 0,
        lotesAtuais: (i.lotes || []).map((l) => ({ ...l })),
        lotesOriginais: (i.lotes || []).map((l) => ({ ...l })),
    }));
    return true;
}

function seloItem(i) {
    if (cega()) return i.conf > EPS ? '<span class="badge badge-info">Com leitura</span>' : '<span class="badge badge-light border">Sem leitura</span>';
    if (i.conf <= EPS) return '<span class="badge badge-light border">Não conferido</span>';
    const d = arred(i.conf - i.disponivel);
    if (d > EPS) return `<span class="badge badge-danger">Acima (+${qtd(d)})</span>`;
    if (d < -EPS) return `<span class="badge badge-warning">Em parte (falta ${qtd(-d)})</span>`;
    return '<span class="badge badge-success">Conferido</span>';
}

function lotesPendentes(i) {
    return i.controla_lote && i.conf > EPS && Math.abs(somaLotes(i.lotesAtuais) - i.conf) > EPS;
}

function linhaItem(i) {
    const sub = [`Cód. ${i.produto}`, i.referencia ? `Ref. ${i.referencia}` : "", i.num_fabricante ? `Fab. ${i.num_fabricante}` : ""].filter(Boolean).join(" · ");
    const selos = [
        !i.produto_ativo ? '<span class="badge badge-secondary">Produto inativo</span>' : "",
        i.controla_lote ? `<span class="badge ${lotesPendentes(i) ? "badge-warning" : "badge-light border"}" title="Controla ${TIPOS_LOTE[tipoLote()]}"><i class="fas fa-layer-group mr-1"></i>${i.lotesAtuais.length ? escapar(i.lotesAtuais.map(nomeLote).join(", ")) : "Lote/série"}</span>` : "",
        i.fotos ? `<span class="badge badge-danger"><i class="fas fa-camera mr-1"></i>${i.fotos} foto${i.fotos === 1 ? "" : "s"} de avaria</span>` : "",
    ].filter(Boolean).join(" ");
    const desab = somenteLeitura ? " disabled" : "";
    const acimaInvalido = !permitirAcima() && i.conf - i.disponivel > EPS;
    const colsSaldo = cega() ? "" : `
        <td class="text-right grid-numero cr-col-qtd" data-rotulo="Pedido">${qtd(i.quantidade)}</td>
        <td class="text-right grid-numero cr-col-qtd" data-rotulo="Já recebido">${qtd(i.ja_recebido)}</td>
        <td class="text-right grid-numero cr-col-qtd" data-rotulo="Saldo">${qtd(i.disponivel)}</td>`;
    return `
        <tr data-seq="${i.sequencia}">
            <td class="cr-col-produto" data-rotulo=""><div class="grid-titulo">${escapar(i.descricao || "Produto " + i.produto)}</div><div class="grid-subtitulo">Item ${i.sequencia} · ${escapar(sub)}</div>${selos ? `<div class="mt-1">${selos}</div>` : ""}</td>
            <td data-rotulo="Unidade">${escapar(i.unidade)}${i.fator && i.fator !== 1 ? ` <span class="grid-subtitulo">(fator ${qtd(i.fator)})</span>` : ""}</td>
            ${colsSaldo}
            <td class="text-right" data-rotulo="Conferido">
                <label class="sr-only" for="conf_${i.sequencia}">Conferido do item ${i.sequencia}</label>
                <input type="text" inputmode="decimal" autocomplete="off" id="conf_${i.sequencia}" class="form-control cr-qtd${acimaInvalido ? " is-invalid" : ""}" value="${qtd(i.conf)}" data-seq="${i.sequencia}"${desab}>
                ${acimaInvalido ? '<div class="campo-alerta">Acima do saldo do pedido</div>' : ""}
            </td>
            <td data-rotulo="Situação">${seloItem(i)}</td>
            <td class="text-right cr-acoes" data-rotulo="">
                ${cega() ? "" : `<button type="button" class="btn btn-sm btn-light border cr-tudo" data-seq="${i.sequencia}" title="Conferir tudo: conferido = saldo do item" aria-label="Conferir tudo"${desab}><i class="fas fa-check-double"></i><span class="cr-rotulo">Conferir tudo</span></button>`}
                ${i.controla_lote ? `<button type="button" class="btn btn-sm ${lotesPendentes(i) ? "btn-outline-warning" : "btn-light border"} cr-lotes" data-seq="${i.sequencia}" title="Lotes/séries do que chegou" aria-label="Lotes"${desab}><i class="fas fa-layer-group"></i><span class="cr-rotulo">Lotes</span></button>` : ""}
                <button type="button" class="btn btn-sm btn-light border cr-avaria" data-seq="${i.sequencia}" title="Avaria: registrar com fotos" aria-label="Avaria"><i class="fas fa-camera text-danger"></i><span class="cr-rotulo">Avaria</span>${i.fotos ? ` <span class="badge badge-danger">${i.fotos}</span>` : ""}</button>
            </td>
        </tr>`;
}

function desenharItens() {
    if (!itens.length) {
        $("#tabela_itens tbody").html('<tr><td colspan="8" class="text-muted">Nenhum item aprovado com saldo a receber neste pedido.</td></tr>');
    } else {
        $("#tabela_itens tbody").html(itens.map(linhaItem).join(""));
    }
    atualizarResumo();
}

function redesenharItem(i) {
    const atual = document.querySelector(`#tabela_itens tr[data-seq="${i.sequencia}"]`);
    const foco = document.activeElement && document.activeElement.id === `conf_${i.sequencia}`;
    if (atual && atual.parentNode) {
        const tbody = document.createElement("tbody");
        tbody.innerHTML = linhaItem(i).trim();
        // O "change" do campo pode chegar junto com o blur (Enter): troca a linha uma vez só
        try { atual.parentNode.replaceChild(tbody.firstElementChild, atual); } catch (e) { /* linha já trocada */ }
    }
    if (foco) $(`#conf_${i.sequencia}`).trigger("focus");
    atualizarResumo();
}

function atualizarResumo() {
    const total = itens.length;
    if (cega()) {
        const lidos = itens.filter((i) => i.conf > EPS).length;
        $("#cr_resumo").text(`${lidos} de ${total} ${total === 1 ? "item" : "itens"} com leitura`);
    } else {
        const conferidos = itens.filter((i) => i.disponivel > EPS && i.conf - i.disponivel >= -EPS).length;
        $("#cr_resumo").text(`${conferidos} de ${total} ${total === 1 ? "item conferido" : "itens conferidos"}`);
    }
}

function desenharCabecalho() {
    const p = pedido;
    const partes = [
        `<b>${escapar(p.fornecedor_nome || "Fornecedor " + p.fornecedor)}</b>`,
        escapar(p.empresa_nome || ""),
        p.data_recebimento ? `previsão de entrega ${dataBr(p.data_recebimento)}` : "",
        p.pedido_fornecedor ? `pedido no fornecedor ${escapar(p.pedido_fornecedor)}` : "",
        escapar(p.situacao_rotulo || ""),
    ].filter(Boolean);
    $("#cr_subtitulo").html(partes.join(" · "));
    const [rotulo, cor] = SITUACOES_CONF[p.sit_separ] || SITUACOES_CONF.N;
    $("#cr_selo").html(`<span class="badge ${cor} p-2">${rotulo}</span>`);
    if (cega()) {
        $(".cr-col-saldo").remove();
        $("#cr_ajuda_itens").text("Conferência às cegas: o pedido e o saldo não aparecem; as diferenças aparecem no resumo ao encerrar. Produto com lote/série pede os lotes do que chegou.");
    }
}

function desenharSetor() {
    const p = pedido;
    const setores = (p.setores || []).slice();
    const atual = Number(p.setor) || 0;
    if (!p.permissoes || !p.permissoes.trocar_setor) {
        const nome = (setores.find((s) => Number(s.codigo) === atual) || {}).nome || (atual ? `Setor ${atual}` : "Sem setor");
        const aviso = avisoPermissao("setor");
        $("#setor_area").html(`<button type="button" class="form-control text-left" id="setor" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""} title="Trocar o setor exige a permissão 028.10">
            ${escapar(nome)} <i class="fas fa-lock float-right mt-1 text-muted"></i></button>`);
        $("#setor").data("valor", atual);
        return;
    }
    const opcoes = setores.map((s) => `<option value="${s.codigo}"${Number(s.codigo) === atual ? " selected" : ""}>${escapar(s.nome)}</option>`);
    if (!atual) opcoes.unshift('<option value="" selected>Sem setor (o padrão da empresa)</option>');
    $("#setor_area").html(`<select id="setor" class="form-control"${somenteLeitura ? " disabled" : ""}>${opcoes.join("")}</select>`);
    $("#setor").on("change", marcarAlterado);
}

const setorEscolhido = () => {
    const $s = $("#setor");
    const v = $s.is("select") ? $s.val() : $s.data("valor");
    return Number(v) || 0;
};

function aviso(html, cor = "warning") {
    $("#cr_aviso").removeClass("d-none").html(`<div class="text-${cor === "warning" ? "dark" : cor}"><i class="fas fa-info-circle mr-1"></i>${html}</div>`);
}

/* ------------------------------------------------------------------ leitura */

function registrarOcorrencia(o) {
    pendentes.push({ ...o, data_hora: agoraIso() });
    enviarOcorrencias();
}

async function enviarOcorrencias() {
    if (!pendentes.length || !pedido) return;
    const lote = pendentes.splice(0, pendentes.length);
    try {
        const resp = await fetch(api_url + URL(pedido.codigo, "/ocorrencias"), {
            method: "POST", headers, body: JSON.stringify({ sessao_id: sessaoId, ocorrencias: lote }),
        });
        if (!resp.ok) throw new Error(String(resp.status));
    } catch (e) {
        // Sem rede: tenta de novo na próxima leitura ou ao gravar
        pendentes.unshift(...lote);
    }
}

function recusar(tipo, codigo, mensagem, item = null, extra = {}) {
    tocar(false);
    retorno("erro", mensagem);
    if (item) destacarLinha(item.sequencia, "cr-recusado");
    registrarOcorrencia({
        tipo, codigo_lido: codigo, produto: item ? item.produto : (extra.produto || 0), sequencia: item ? item.sequencia : 0,
        quantidade_pedido: item ? item.disponivel : 0, quantidade_conferida: item ? item.conf : 0,
        fator: extra.fator || 1, mensagem: $("<div>").html(mensagem).text(),
    });
}

async function produtoForaDoPedido(codigo) {
    try {
        const resp = await fetch(`${api_url}/produto/get_by_codbarras/${encodeURIComponent(codigo)}`, { headers });
        if (!resp.ok) return null;
        const p = await resp.json();
        return p && p.codigo !== undefined ? p : null;
    } catch (e) {
        return null;
    }
}

async function ler(bruto) {
    const codigo = String(bruto || "").trim();
    if (!codigo || somenteLeitura) return;
    const chave = codigo.toUpperCase();
    const candidatos = itens.filter((i) => (i.codigos || []).some((c) => String(c.codigo).toUpperCase() === chave));
    if (!candidatos.length) {
        retorno("neutro", `Procurando ${escapar(codigo)}…`);
        const p = await produtoForaDoPedido(codigo);
        if (p) {
            const cod = /^\d+$/.test(String(p.codigo)) ? Number(p.codigo) : 0;
            return recusar("FORA_DO_PEDIDO", codigo, `<b>${escapar(codigo)}</b>: ${escapar(p.descricao || "produto")} não está neste pedido.`, null, { produto: cod });
        }
        return recusar("NAO_ENCONTRADO", codigo, `<b>${escapar(codigo)}</b>: código não encontrado.`);
    }
    const item = candidatos.find((i) => saldoRestante(i) > EPS) || candidatos[0];
    const cod = item.codigos.find((c) => String(c.codigo).toUpperCase() === chave);
    const soma = Number(cod.quantidade) || 1;
    if (!item.produto_ativo) {
        return recusar("PRODUTO_INATIVO", codigo, `<b>${escapar(item.descricao)}</b> está inativo no cadastro de produtos: não pode ser conferido.`, item, { fator: soma });
    }
    const novo = arred(item.conf + soma);
    if (!permitirAcima() && novo - item.disponivel > EPS) {
        return recusar("ACIMA_DO_VENDIDO", codigo, `<b>${escapar(item.descricao)}</b>: +${qtd(soma)} ${escapar(item.unidade)} passaria do saldo do pedido (acima do pedido). A leitura não foi somada.`, item, { fator: soma });
    }
    item.conf = novo;
    leituras += 1;
    marcarAlterado();
    redesenharItem(item);
    tocar(true);
    retorno("ok", `+${qtd(soma)} ${escapar(item.unidade)} — ${escapar(item.descricao)}${cega() ? "" : ` <span class="font-weight-normal">(conferido ${qtd(item.conf)} de ${qtd(item.disponivel)})</span>`}${item.controla_lote ? ' · <span class="font-weight-normal">informe o lote/série em "Lotes"</span>' : ""}`);
    destacarLinha(item.sequencia, "cr-lido");
    if (pendentes.length) enviarOcorrencias();
}

/* ------------------------------------------------------------------ edição manual */

function alterarConferido(seq, texto) {
    const i = itemPorSeq(seq);
    if (!i) return;
    const v = num(texto);
    if (!Number.isFinite(v) || v < 0) {
        toastr["warning"]("Informe uma quantidade válida (zero ou mais).");
        redesenharItem(i);
        return;
    }
    if (arred(v) === i.conf) { redesenharItem(i); return; }
    i.conf = arred(v);
    marcarAlterado();
    redesenharItem(i);
    if (!permitirAcima() && i.conf - i.disponivel > EPS) {
        toastr["warning"](`O conferido do item ${i.sequencia} passou do saldo do pedido. Para gravar assim, é preciso ligar o parâmetro "Conferir acima da quantidade do pedido de compra".`);
    }
}

/* ------------------------------------------------------------------ lotes/séries */

function modal(id, titulo, subtitulo, corpo, rodape, tamanho = "modal-lg") {
    $(`#${id}`).remove();
    $("body").append(`
        <div class="modal fade" id="${id}" tabindex="-1" role="dialog" aria-labelledby="${id}_titulo" aria-hidden="true">
            <div class="modal-dialog ${tamanho} modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="${id}_titulo">${titulo}</h5><div class="grid-subtitulo">${subtitulo}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">${corpo}</div>
                    <div class="modal-footer">${rodape}</div>
                </div>
            </div>
        </div>`);
    const $m = $(`#${id}`);
    $m.on("hidden.bs.modal", () => { $m.remove(); focarLeitura(); });
    $m.modal("show");
    return $m;
}

function abrirLotes(i) {
    const tipo = tipoLote();
    const usaLote = tipo !== "S";
    const usaSerie = tipo !== "L";
    let linhas = i.lotesAtuais.map((l) => ({ ...l }));
    if (!linhas.length && i.conf > EPS && usaLote && !usaSerie) linhas.push({ lote_serie_id: 0, lote: "", serie: "", validade: "", fabricacao: "", quantidade: i.conf });
    const exigeValidade = !!pedido.parametros.exigir_validade_lote;

    const corpo = `
        ${usaSerie ? `<div class="form-group cr-leitura">
            <label for="lote_leitura">Ler número de série</label>
            <input type="text" id="lote_leitura" class="form-control" autocomplete="off" spellcheck="false" placeholder="Leia ou digite a série e tecle Enter">
            <div class="ajuda">Cada série lida entra com quantidade 1.</div>
        </div>` : ""}
        <div id="lotes_linhas"></div>
        <button type="button" class="btn btn-light border mt-1" id="lotes_adicionar"><i class="fas fa-plus mr-1"></i>Adicionar ${usaLote ? "lote" : "série"}</button>
        <div class="tela-resumo mt-3" id="lotes_soma" aria-live="polite"></div>
        <p class="ajuda mb-0">A soma das quantidades tem de ser igual ao conferido do item. Lote já cadastrado do produto é reaproveitado; o novo é criado com o fornecedor do pedido${exigeValidade ? " e precisa da validade" : ""}.</p>`;
    const $m = modal("modal_lotes", "Lotes e séries do que chegou", `${escapar(i.descricao)} · conferido ${qtd(i.conf)} ${escapar(i.unidade)} · controla ${TIPOS_LOTE[tipo]}`, corpo,
        `<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="lotes_aplicar"><i class="fas fa-check mr-1"></i>Aplicar</button>`);

    const linhaHtml = (l, k) => `
        <div class="row cr-lotes-linha border-bottom pb-2 mb-2" data-k="${k}">
            ${usaLote ? `<div class="col-6 col-md-3 form-group mb-1"><label for="ll_lote_${k}">Lote</label><input type="text" id="ll_lote_${k}" class="form-control ll-lote" maxlength="30" value="${escapar(l.lote)}"></div>` : ""}
            ${usaSerie ? `<div class="col-6 col-md-3 form-group mb-1"><label for="ll_serie_${k}">Série</label><input type="text" id="ll_serie_${k}" class="form-control ll-serie" maxlength="30" value="${escapar(l.serie)}"></div>` : ""}
            <div class="col-6 col-md-2 form-group mb-1"><label for="ll_qtd_${k}">Quantidade</label><input type="text" inputmode="decimal" id="ll_qtd_${k}" class="form-control text-right ll-qtd" value="${qtd(l.quantidade)}"${l.serie ? " readonly" : ""}></div>
            <div class="col-6 col-md-2 form-group mb-1"><label for="ll_val_${k}"${exigeValidade && usaLote ? ' class="obrigatorio"' : ""}>Validade</label><input type="date" id="ll_val_${k}" class="form-control ll-val" value="${escapar(l.validade)}"></div>
            <div class="col-6 col-md-2 form-group mb-1"><label for="ll_fab_${k}">Fabricação</label><input type="date" id="ll_fab_${k}" class="form-control ll-fab" value="${escapar(l.fabricacao)}"></div>
            <div class="col-12 ${usaLote && usaSerie ? "col-md-12" : "col-md-2"} text-right"><button type="button" class="btn btn-sm btn-light border ll-remover" title="Remover"><i class="fas fa-trash-alt text-danger mr-1"></i>Remover</button></div>
        </div>`;

    const lerTela = () => {
        $m.find(".cr-lotes-linha").each(function () {
            const k = Number($(this).data("k"));
            const l = linhas[k];
            if (!l) return;
            const lote = usaLote ? String($(this).find(".ll-lote").val() || "").trim() : "";
            const serie = usaSerie ? String($(this).find(".ll-serie").val() || "").trim() : "";
            if (lote !== (l.lote || "") || serie !== (l.serie || "")) l.lote_serie_id = 0;
            l.lote = lote;
            l.serie = serie;
            l.quantidade = serie ? 1 : num($(this).find(".ll-qtd").val());
            l.validade = $(this).find(".ll-val").val() || "";
            l.fabricacao = $(this).find(".ll-fab").val() || "";
        });
    };
    const soma = () => {
        const s = somaLotes(linhas.map((l) => ({ quantidade: Number.isFinite(l.quantidade) ? l.quantidade : 0 })));
        const ok = Math.abs(s - i.conf) <= EPS;
        $m.find("#lotes_soma").html(`Soma dos ${linhas.length} lote(s)/série(s): <b class="${ok ? "text-success" : "text-warning"}">${qtd(s)}</b> de ${qtd(i.conf)} ${escapar(i.unidade)} conferido${ok ? "" : " · diferente do conferido"}`);
        return s;
    };
    const desenhar = () => { $m.find("#lotes_linhas").html(linhas.map(linhaHtml).join("") || '<p class="text-muted">Nenhum lote/série informado.</p>'); soma(); };

    $m.on("input change", ".cr-lotes-linha input", function () {
        lerTela();
        if ($(this).hasClass("ll-serie")) $(this).closest(".cr-lotes-linha").find(".ll-qtd").val(qtd(String($(this).val()).trim() ? 1 : 0)).prop("readonly", !!String($(this).val()).trim());
        soma();
    });
    $m.on("click", ".ll-remover", function () { lerTela(); linhas.splice(Number($(this).closest(".cr-lotes-linha").data("k")), 1); desenhar(); });
    $m.on("click", "#lotes_adicionar", () => { lerTela(); linhas.push({ lote_serie_id: 0, lote: "", serie: "", validade: "", fabricacao: "", quantidade: usaLote ? Math.max(0, arred(i.conf - somaLotes(linhas))) : 1 }); desenhar(); $m.find(".cr-lotes-linha").last().find("input").first().trigger("focus"); });
    $m.on("keydown", "#lote_leitura", function (e) {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const serie = String($(this).val() || "").trim();
        $(this).val("");
        if (!serie) return;
        lerTela();
        if (linhas.some((l) => String(l.serie).toUpperCase() === serie.toUpperCase())) {
            tocar(false);
            toastr["warning"](`A série ${serie} já foi informada.`);
            registrarOcorrencia({ tipo: "LOTE_SERIE", codigo_lido: serie, produto: i.produto, sequencia: i.sequencia, quantidade_pedido: i.disponivel, quantidade_conferida: i.conf, fator: 1, mensagem: `Série ${serie} lida duas vezes.` });
            return;
        }
        const vazia = linhas.find((l) => !l.serie && !l.lote);
        if (vazia) Object.assign(vazia, { serie, quantidade: 1, lote_serie_id: 0 });
        else linhas.push({ lote_serie_id: 0, lote: "", serie, validade: "", fabricacao: "", quantidade: 1 });
        tocar(true);
        desenhar();
    });
    $m.on("shown.bs.modal", () => ($m.find("#lote_leitura").length ? $m.find("#lote_leitura") : $m.find(".cr-lotes-linha input").first()).trigger("focus"));

    $m.on("click", "#lotes_aplicar", async () => {
        lerTela();
        linhas = linhas.filter((l) => l.lote || l.serie || (Number(l.quantidade) || 0) > 0);
        const problemas = [];
        const vistos = new Set();
        linhas.forEach((l, k) => {
            const n = k + 1;
            if (tipo === "L" && !l.lote) problemas.push(`Linha ${n}: informe o lote.`);
            if (tipo === "S" && !l.serie) problemas.push(`Linha ${n}: informe a série.`);
            if (tipo === "A" && !l.lote && !l.serie) problemas.push(`Linha ${n}: informe o lote ou a série.`);
            if (!Number.isFinite(l.quantidade) || l.quantidade <= 0) problemas.push(`Linha ${n}: informe a quantidade.`);
            if (exigeValidade && l.lote && !l.lote_serie_id && !l.validade) problemas.push(`Linha ${n}: informe a validade do lote ${l.lote}.`);
            if (l.validade && l.fabricacao && l.fabricacao > l.validade) problemas.push(`Linha ${n}: a fabricação é depois da validade.`);
            const chave = `${String(l.lote).toUpperCase()}|${String(l.serie).toUpperCase()}`;
            if (vistos.has(chave)) problemas.push(`Linha ${n}: ${nomeLote(l)} repetido.`);
            vistos.add(chave);
        });
        if (problemas.length) {
            desenhar();
            return Swal.fire({ icon: "warning", title: "Revise os lotes/séries", html: problemas.map(escapar).join("<br>") });
        }
        const s = somaLotes(linhas);
        if (Math.abs(s - i.conf) > EPS) {
            const r = await Swal.fire({
                icon: "question", title: "Soma diferente do conferido",
                html: `A soma dos lotes/séries é <b>${qtd(s)}</b> e o conferido do item é <b>${qtd(i.conf)}</b>.<br>Usar a soma como quantidade conferida?`,
                showCancelButton: true, confirmButtonText: `Conferido = ${qtd(s)}`, cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
            });
            if (!r.isConfirmed) { desenhar(); return; }
            if (!permitirAcima() && s - i.disponivel > EPS) {
                desenhar();
                return Swal.fire({ icon: "warning", title: "Acima do pedido", text: `A soma (${qtd(s)}) passa do saldo do pedido para este item. Revise as quantidades.` });
            }
            i.conf = s;
        }
        if (!lotesIguais(linhas, i.lotesAtuais)) marcarAlterado();
        if (i.conf !== i.confOriginal) marcarAlterado();
        i.lotesAtuais = linhas.map((l) => ({ ...l }));
        $m.modal("hide");
        redesenharItem(i);
    });
    desenhar();
}

/* ------------------------------------------------------------------ avaria com fotos */

function reduzirImagem(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onerror = () => reject(new Error("Não foi possível ler a imagem."));
        leitor.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error(`O arquivo ${arquivo.name} não é uma imagem.`));
            img.onload = () => {
                const escala = Math.min(1, LADO_FOTO / Math.max(img.width, img.height));
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(img.width * escala);
                canvas.height = Math.round(img.height * escala);
                canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL("image/jpeg", 0.82));
            };
            img.src = leitor.result;
        };
        leitor.readAsDataURL(arquivo);
    });
}

function abrirAvaria(i) {
    let novas = [];
    const corpo = `
        <div class="form-group">
            <label for="avaria_descricao">Descrição da avaria</label>
            <textarea id="avaria_descricao" class="form-control" rows="3" maxlength="255" placeholder="Ex.: 2 caixas amassadas, embalagem molhada"></textarea>
        </div>
        <div class="form-group">
            <label for="avaria_fotos">Fotos (até ${MAX_FOTOS})</label>
            <input type="file" id="avaria_fotos" class="form-control-file" accept="image/*" capture="environment" multiple>
            <div class="ajuda">No celular, abre a câmera. As fotos são reduzidas antes do envio.</div>
        </div>
        <div class="cr-fotos mb-3" id="avaria_previa"></div>
        <h6 class="mt-2">Fotos já registradas deste item</h6>
        <div class="cr-fotos" id="avaria_existentes"><span class="text-muted small"><span class="spinner-border spinner-border-sm mr-1"></span>Carregando…</span></div>`;
    const $m = modal("modal_avaria", "Registrar avaria", `${escapar(i.descricao)} · item ${i.sequencia}`, corpo,
        `<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Fechar</button><button type="button" class="btn btn-primary" id="avaria_enviar"><i class="fas fa-camera mr-1"></i>Registrar avaria</button>`);

    const previa = () => $m.find("#avaria_previa").html(novas.map((f, k) => `<div class="cr-foto"><img src="${f}" alt="Foto nova ${k + 1}"><button type="button" class="btn btn-sm btn-light av-tirar" data-k="${k}" title="Tirar"><i class="fas fa-times"></i></button></div>`).join(""));

    async function existentes() {
        const r = await api_requisicao("GET", URL(pedido.codigo, `/fotos?sequencia=${i.sequencia}`));
        if (!r.ok) { $m.find("#avaria_existentes").html('<span class="text-danger small">Não foi possível carregar as fotos.</span>'); return; }
        const lista = (r.dados && r.dados.data) || [];
        i.fotos = lista.length;
        redesenharItem(i);
        $m.find("#avaria_existentes").html(lista.map((f) => `
            <div class="cr-foto">${f.imagem_base64 ? `<a href="#" class="av-ver" data-img="${escapar(f.imagem_base64.startsWith("data:") ? f.imagem_base64 : `data:image/jpeg;base64,${f.imagem_base64}`)}"><img src="${escapar(f.imagem_base64.startsWith("data:") ? f.imagem_base64 : `data:image/jpeg;base64,${f.imagem_base64}`)}" alt="Foto de avaria"></a>` : '<div class="p-2 small text-muted">Arquivo indisponível</div>'}
                <button type="button" class="btn btn-sm btn-light av-excluir" data-foto="${escapar(f.codigo)}" title="Excluir a foto"><i class="fas fa-trash-alt text-danger"></i></button></div>`).join("")
            || '<span class="text-muted small">Nenhuma foto registrada.</span>');
    }

    $m.on("change", "#avaria_fotos", async function () {
        const arquivos = Array.from(this.files || []);
        $(this).val("");
        for (const a of arquivos) {
            if (novas.length >= MAX_FOTOS) { toastr["warning"](`No máximo ${MAX_FOTOS} fotos por avaria.`); break; }
            try { novas.push(await reduzirImagem(a)); } catch (e) { toastr["error"](e.message); }
        }
        previa();
    });
    $m.on("click", ".av-tirar", function () { novas.splice(Number($(this).data("k")), 1); previa(); });
    $m.on("click", ".av-ver", function (e) { e.preventDefault(); Swal.fire({ imageUrl: $(this).data("img"), imageAlt: "Foto de avaria", showConfirmButton: false, showCloseButton: true, width: "auto" }); });
    $m.on("click", ".av-excluir", async function () {
        const foto = $(this).data("foto");
        const c = await Swal.fire({ icon: "warning", title: "Excluir a foto?", text: "A avaria registrada continua nas ocorrências.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#dc2626" });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("DELETE", URL(pedido.codigo, `/fotos/${encodeURIComponent(foto)}`));
        if (!r.ok) return avisarErroApi(r, "Não foi possível excluir a foto");
        toastr["success"]("Foto excluída.");
        existentes();
    });
    $m.on("click", "#avaria_enviar", async () => {
        const descricao = String($m.find("#avaria_descricao").val() || "").trim();
        if (!descricao && !novas.length) return Swal.fire({ icon: "warning", title: "Registrar avaria", text: "Tire ao menos uma foto ou descreva a avaria." });
        const r = await api_requisicao("POST", URL(pedido.codigo, "/fotos"), { sessao_id: sessaoId, sequencia: i.sequencia, descricao, fotos: novas });
        if (!r.ok) return avisarErroApi(r, "Não foi possível registrar a avaria");
        toastr["success"]("Avaria registrada.");
        novas = [];
        previa();
        $m.find("#avaria_descricao").val("");
        existentes();
    });
    existentes();
}

/* ------------------------------------------------------------------ gravar, encerrar e cancelar */

function itensAlterados() {
    return itens.filter((i) => Math.abs(i.conf - i.confOriginal) > EPS || !lotesIguais(i.lotesAtuais, i.lotesOriginais));
}

const loteParaApi = (l) => ({
    ...(l.lote_serie_id ? { lote_serie_id: l.lote_serie_id } : {}),
    lote: l.lote || "", serie: l.serie || "", validade: l.validade || "", fabricacao: l.fabricacao || "", quantidade: arred(l.quantidade),
});

/** Confere na tela antes de enviar (a API confere de novo): lista todos os problemas numa mensagem. */
function problemasDaTela(lista) {
    const p = [];
    for (const i of lista) {
        if (!permitirAcima() && i.conf - i.disponivel > EPS) p.push(`Item ${i.sequencia} (${i.descricao}): o conferido passa do saldo do pedido.`);
        if (lotesPendentes(i)) p.push(`Item ${i.sequencia} (${i.descricao}): informe os lotes/séries (soma ${qtd(somaLotes(i.lotesAtuais))} de ${qtd(i.conf)}).`);
    }
    return p;
}

async function gravar(encerrar = false, extra = {}) {
    const lista = itensAlterados();
    const setorMudou = setorEscolhido() !== (Number(pedido.setor) || 0);
    if (!encerrar && !lista.length && !setorMudou && !leituras) {
        toastr["info"]("Nada a gravar: nenhuma quantidade foi alterada.");
        return null;
    }
    const verificar = encerrar ? itens : lista;
    const problemas = problemasDaTela(verificar);
    if (problemas.length) {
        const primeiro = verificar.find((i) => problemas.some((t) => t.startsWith(`Item ${i.sequencia} `)));
        await Swal.fire({ icon: "warning", title: "Revise a conferência", html: problemas.map(escapar).join("<br>") });
        if (primeiro) $(`#conf_${primeiro.sequencia}`).trigger("focus");
        return null;
    }
    await enviarOcorrencias();
    const corpo = {
        sessao_id: sessaoId,
        itens: lista.map((i) => ({ sequencia: i.sequencia, quantidade: arred(i.conf), lotes: i.controla_lote ? i.lotesAtuais.filter((l) => l.quantidade > 0).map(loteParaApi) : [] })),
        leituras,
        encerrar: !!encerrar,
        ...extra,
    };
    const setor = setorEscolhido();
    if (setor) corpo.setor = setor;
    $("#btn_salvar, #btn_encerrar").prop("disabled", true);
    const r = await api_requisicao("PUT", URL(pedido.codigo), corpo);
    $("#btn_salvar, #btn_encerrar").prop("disabled", false);
    if (!r.ok) {
        if (r.status === 422 && r.dados && Array.isArray(r.dados.problemas) && r.dados.problemas.length) {
            await Swal.fire({ icon: "warning", title: encerrar ? "Não foi possível encerrar" : "Não foi possível salvar", html: r.dados.problemas.map((x) => escapar(typeof x === "string" ? x : x.motivo || "")).join("<br>") });
        } else {
            await avisarErroApi(r, encerrar ? "Não foi possível encerrar" : "Não foi possível salvar");
        }
        return null;
    }
    const d = r.dados || {};
    leituras = 0;
    (d.itens || []).forEach((x) => { const i = itemPorSeq(x.sequencia); if (i) { i.conf = Number(x.conferido) || 0; i.confOriginal = i.conf; } });
    itens.forEach((i) => { i.lotesOriginais = i.lotesAtuais.map((l) => ({ ...l })); i.confOriginal = i.conf; });
    pedido.sit_separ = d.situacao_conferencia || pedido.sit_separ;
    pedido.setor = d.setor !== undefined ? d.setor : pedido.setor;
    alterado = false;
    desenharCabecalho();
    desenharItens();
    return d;
}

function tabelaDiferencas(faltas, sobras, unidades = {}) {
    const linhas = [
        ...faltas.map((f) => `<tr><td class="text-left">${escapar(f.descricao || "Produto " + f.produto)}<div class="grid-subtitulo">Item ${f.sequencia}</div></td><td><span class="badge badge-warning">Faltou</span></td><td class="text-right grid-numero">${qtd(f.quantidade)} ${escapar(unidades[f.sequencia] || "")}</td></tr>`),
        ...sobras.map((f) => `<tr><td class="text-left">${escapar(f.descricao || "Produto " + f.produto)}<div class="grid-subtitulo">Item ${f.sequencia}</div></td><td><span class="badge badge-danger">Sobrou</span></td><td class="text-right grid-numero">${qtd(f.quantidade)} ${escapar(unidades[f.sequencia] || "")}</td></tr>`),
    ];
    if (!linhas.length) return '<p class="mb-0"><i class="fas fa-check-circle text-success mr-1"></i>Tudo conferido: nenhuma diferença em relação ao pedido.</p>';
    return `<div style="max-height:45vh;overflow:auto"><table class="table table-sm grid-padrao mb-0"><thead><tr><th class="text-left">Produto</th><th>Diferença</th><th class="text-right">Quantidade</th></tr></thead><tbody>${linhas.join("")}</tbody></table></div>`;
}

async function encerrar() {
    const faltas = [];
    const sobras = [];
    itens.forEach((i) => {
        const d = arred(i.conf - i.disponivel);
        if (d < -EPS) faltas.push({ sequencia: i.sequencia, produto: i.produto, descricao: i.descricao, quantidade: -d });
        else if (d > EPS) sobras.push({ sequencia: i.sequencia, produto: i.produto, descricao: i.descricao, quantidade: d });
    });
    const unidades = Object.fromEntries(itens.map((i) => [i.sequencia, i.unidade]));
    const c = await Swal.fire({
        icon: faltas.length || sobras.length ? "warning" : "question",
        title: "Encerrar a conferência?",
        html: `${tabelaDiferencas(faltas, sobras, unidades)}${faltas.length ? '<p class="small text-muted mt-2 mb-0">Cada falta fica registrada nas ocorrências (falta no recebimento). A nota de entrada usa o que foi conferido.</p>' : ""}`,
        width: 640,
        showCancelButton: true, confirmButtonText: "Encerrar", cancelButtonText: "Continuar conferindo", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    // Nota de conformidade da entrega (avaliação de fornecedores): pedida quando a avaliação está ligada
    const extra = {};
    if (pedido.nota_conformidade && pedido.nota_conformidade.ativa) {
        const nota = await pedirNota({ situacao: pedido.nota_conformidade, titulo: "Como chegou a entrega?" });
        if (nota === undefined) return;
        if (nota) extra.nota_conformidade = nota;
    }
    const d = await gravar(true, extra);
    if (!d) return;
    saindo = true;
    const avisos = (d.avisos || []).map((a) => `<li>${escapar(typeof a === "string" ? a : a.motivo || "")}</li>`).join("");
    await Swal.fire({
        icon: "success",
        title: `Conferência encerrada · ${escapar(d.conferencia_rotulo || "")}`,
        html: `${tabelaDiferencas(d.faltas || [], d.sobras || [], unidades)}${avisos ? `<div class="text-left small mt-2"><b>Avisos</b><ul class="mb-0">${avisos}</ul></div>` : ""}`,
        width: 640,
        confirmButtonText: "Conferir outro pedido", confirmButtonColor: "#1e1d3f",
    });
    location.href = `${base()}/purchase/receiving_check`;
}

async function cancelar() {
    if (alterado || leituras) {
        const c = await Swal.fire({
            icon: "warning", title: "Descartar a conferência?",
            text: "As quantidades lidas ou alteradas desde a última gravação serão perdidas.",
            showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Continuar conferindo", confirmButtonColor: "#dc2626",
        });
        if (!c.isConfirmed) return;
    }
    await enviarOcorrencias();
    if (sessaoId && !somenteLeitura) {
        await api_requisicao("POST", URL(pedido.codigo, "/cancelar"), { sessao_id: sessaoId, leituras });
    }
    saindo = true;
    location.href = `${base()}/purchase/receiving_check`;
}

/* ------------------------------------------------------------------ início */

function focarLeitura() {
    if (somenteLeitura || $(".modal.show").length) return;
    $("#leitura").trigger("focus");
}

async function iniciarConferencia(id) {
    if (!(await carregar(id))) return;
    somenteLeitura = !pedido.conferivel;
    desenharCabecalho();
    desenharSetor();
    desenharItens();

    if (somenteLeitura) {
        aviso(`${escapar(pedido.motivo_bloqueio || "Este pedido não pode ser conferido.")} A conferência fica só para consulta.`);
        $("#leitura, #btn_ler").prop("disabled", true);
        return;
    }
    const s = pedido.sessao_em_andamento;
    if (s && !s.minha) {
        aviso(`<b>${escapar(s.apelido || "Outro colaborador")}</b> está conferindo este pedido desde ${dataBr(s.inicio)}${s.origem === "APLICATIVO" ? " pelo aplicativo" : s.origem === "SAX_WEB" ? " pelo Maestria ERP" : ""}. Combine com ele antes de continuar: a última gravação é a que vale.`);
    }
    const r = await api_requisicao("POST", URL(pedido.codigo, "/iniciar"), { origem: "SAX_WEB", estacao: (navigator.userAgent || "").slice(0, 60) });
    if (!r.ok) {
        somenteLeitura = true;
        desenharItens();
        $("#leitura, #btn_ler").prop("disabled", true);
        return avisarErroApi(r, "Não foi possível iniciar a conferência");
    }
    sessaoId = Number(r.dados && r.dados.sessao_id) || 0;
    $("#leitura, #btn_ler").prop("disabled", false);
    $("#btn_salvar, #btn_encerrar").removeClass("d-none");

    const $leitura = $("#leitura");
    const lerCampo = () => { const v = $leitura.val(); $leitura.val(""); ler(v); $leitura.trigger("focus"); };
    $leitura.on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); lerCampo(); } });
    $("#btn_ler").on("click", lerCampo);

    $("#tabela_itens")
        .on("change", ".cr-qtd", function () { alterarConferido($(this).data("seq"), $(this).val()); })
        .on("keydown", ".cr-qtd", function (e) { if (e.key === "Enter") { e.preventDefault(); this.blur(); focarLeitura(); } })
        .on("click", ".cr-tudo", function () {
            const i = itemPorSeq($(this).data("seq"));
            if (!i) return;
            i.conf = arred(i.disponivel);
            marcarAlterado();
            redesenharItem(i);
            destacarLinha(i.sequencia, "cr-lido");
            if (i.controla_lote && lotesPendentes(i)) abrirLotes(i);
            else focarLeitura();
        })
        .on("click", ".cr-lotes", function () { const i = itemPorSeq($(this).data("seq")); if (i) abrirLotes(i); });

    $("#btn_salvar").on("click", async () => { if (await gravar(false)) toastr["success"]("Conferência gravada. Você pode continuar depois."); focarLeitura(); });
    $("#btn_encerrar").on("click", encerrar);

    // Leitor sempre pronto: clicar fora de um campo devolve o foco à leitura (no computador; no celular abriria o teclado)
    $(document).on("click", (e) => {
        if (window.innerWidth < 768) return;
        if ($(e.target).closest("input, select, textarea, button, a, label, .modal, .dropdown-menu").length) return;
        focarLeitura();
    });
    window.addEventListener("beforeunload", (e) => {
        if (saindo || !(alterado || leituras)) return;
        e.preventDefault();
        e.returnValue = "";
    });
    focarLeitura();
}

$(function () {
    const id = Number($("#id").val()) || 0;
    if (!id) return iniciarBusca();
    // Avaria e cancelar valem também no modo só leitura (avaria só com a sessão aberta)
    $("#tabela_itens").on("click", ".cr-avaria", function () {
        const i = itemPorSeq($(this).data("seq"));
        if (!i) return;
        if (somenteLeitura) return Swal.fire({ icon: "info", title: "Avaria", text: "Este pedido não está em conferência." });
        abrirAvaria(i);
    });
    $("#btn_cancelar").on("click", () => (somenteLeitura || !pedido ? (location.href = `${base()}/purchase/receiving_check`) : cancelar()));
    iniciarConferencia(id);
});
