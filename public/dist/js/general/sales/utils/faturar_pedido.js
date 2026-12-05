import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { api_get } from "../../../helpers/api/get.js";
import { escapar, moeda, dataBr, base, janela } from "../../../helpers/acoes_registro.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro } from "../../../helpers/buscas/financeiro.js";

/*
 * Faturar o pedido de venda (etapa 1 do faturamento de saída, 05/12/2026; API GET/POST /pedidos_venda/:id/faturar,
 * permissão 019.16), como a janela "Dados adicionais para o faturamento" do SAX desktop: transação, série e número,
 * setor de estoque, plano financeiro, quantidade a faturar de cada item (faturamento parcial), parcelas do pedido e,
 * se a transação pedir, se a situação do pedido deve ser atualizada. A API grava tudo numa transação só e responde:
 *  - 422 com a lista do que corrigir;
 *  - 409 do número repetido ou do bloqueio de venda do cliente (quem tem 017.21 pode liberar e faturar);
 *  - 201 com a nota, os títulos e os avisos. Depois oferece "Transmitir agora" (033.20, pela API de faturamentos).
 * Usado pela listagem de pedidos (Mais ações e prévia) e pela visualização do pedido.
 */

const num = (v) => Number(v) || 0;
const qtdBr = (v) => num(v).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const lerQtd = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t) || 0;
};
const MODELOS = { 55: "NF-e", 65: "NFC-e", 59: "SAT", "00": "Sem nota fiscal" };

let setoresCache = null;
async function setores(filial) {
    if (!setoresCache) {
        const r = await api_get("/setor/", { limit: 500, offset: 0, ativo: "S" }).catch(() => null);
        setoresCache = r && Array.isArray(r.data) ? r.data : [];
    }
    return setoresCache.filter((s) => !s.filial || num(s.filial.codigo ?? s.filial) === num(filial));
}

/** Abre a janela de faturar o pedido; aoConcluir() roda depois de gravar a nota. */
export async function abrirFaturamento(codigo, aoConcluir = () => {}) {
    const $m = janela(`Faturar pedido ${escapar(codigo)}`, "Gera a nota de saída com os itens que faltam faturar", "modal-xl");
    const estado = { codigo, plano: null, enviando: false };
    await carregar($m, estado, 0, aoConcluir);
}

async function carregar($m, estado, transacao, aoConcluir) {
    $m.find(".modal-body").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>');
    const r = await api_requisicao("GET", `/pedidos_venda/${estado.codigo}/faturar${transacao ? `?transacao=${transacao}` : ""}`);
    if (!r.ok) {
        $m.modal("hide");
        return avisarErroApi(r, "Não foi possível abrir o faturamento");
    }
    const d = r.dados;
    estado.dados = d;
    estado.plano = d.transacao && d.transacao.plano ? { codigo: d.transacao.plano.codigo, nome: d.transacao.plano.descricao } : estado.plano;
    const listaSetores = d.itens.some((i) => i.movimenta_estoque) ? await setores(d.pedido.filial) : [];
    desenhar($m, estado, listaSetores);
    ligar($m, estado, aoConcluir);
}

function opcoesSeries(series) {
    return series.map((s) => `<option value="${s.codigo}">${escapar(s.nome)} - série ${escapar(s.serie)} (${escapar(MODELOS[s.modelo] || `modelo ${s.modelo}`)})</option>`).join("");
}

function desenhar($m, estado, listaSetores) {
    const d = estado.dados;
    const tr = d.transacao;
    const p = d.pedido;
    if (!p.pode_faturar) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">O pedido está na situação ${escapar(p.situacao)}: só pedidos aprovados (integral ou parcial) ou faturados em parte podem ser faturados.</div>`);
        return;
    }
    const setorPadrao = num(p.setor) || num(tr && tr.setor);
    const linhas = d.itens.map((i, n) => `
        <tr data-indice="${n}">
            <td><div class="grid-titulo">${escapar(i.descricao || `${i.tipo === "S" ? "Serviço" : "Produto"} ${i.codigo}`)}</div>
                <div class="grid-subtitulo">${i.tipo === "S" ? "Serviço" : "Produto"} ${escapar(i.codigo)} · item ${escapar(i.sequencia)}${i.unidade ? ` · ${escapar(i.unidade)}` : ""}</div></td>
            <td class="text-right grid-numero d-none d-md-table-cell">${qtdBr(i.quantidade)}</td>
            <td class="text-right grid-numero d-none d-md-table-cell">${qtdBr(i.faturada)}</td>
            <td class="text-right grid-numero">${qtdBr(i.saldo)}</td>
            <td class="text-right" style="min-width:90px">
                <input type="text" inputmode="decimal" class="form-control form-control-sm text-right fp-qtd" value="${qtdBr(i.maximo)}" data-maximo="${i.maximo}" aria-label="Quantidade a faturar do item ${escapar(i.sequencia)}">
                ${i.maximo < i.saldo ? `<div class="ajuda text-left">Separado: ${qtdBr(i.maximo)}</div>` : ""}
            </td>
        </tr>`).join("");
    const parcelas = d.parcelas.length
        ? d.parcelas.map((x) => `<tr><td>${escapar(x.parcela)}</td><td>${dataBr(x.vencimento)}</td><td class="text-right grid-numero">${moeda(x.valor)}</td></tr>`).join("")
        : '<tr><td colspan="3" class="text-muted">O pedido não tem parcelas a faturar.</td></tr>';

    $m.find(".modal-body").html(`
        <form id="form_faturar" novalidate>
            ${p.responsavel_financeiro ? `<div class="alert alert-info py-2"><i class="fas fa-user-tie mr-1"></i>Os títulos também serão gerados para o responsável financeiro (cliente ${escapar(p.responsavel_financeiro)}).</div>` : ""}
            <div class="form-row">
                <div class="form-group col-md-4">
                    <label class="obrigatorio" for="fp_transacao">Transação</label>
                    <select id="fp_transacao" class="form-control">${d.transacoes.map((t) => `<option value="${t.codigo}" ${tr && t.codigo === tr.codigo ? "selected" : ""}>${escapar(t.codigo)} - ${escapar(t.nome)}</option>`).join("")}</select>
                    ${tr && tr.confere_separacao ? '<div class="ajuda">Esta transação fatura só o que já foi separado.</div>' : ""}
                </div>
                <div class="form-group col-md-4">
                    <label class="obrigatorio" for="fp_serie">Série</label>
                    <select id="fp_serie" class="form-control">${opcoesSeries(d.series)}</select>
                </div>
                <div class="form-group col-md-4">
                    <label for="fp_numero" id="fp_numero_rotulo">Número da nota</label>
                    <input type="text" inputmode="numeric" id="fp_numero" class="form-control" maxlength="9">
                    <div class="ajuda" id="fp_numero_ajuda"></div>
                </div>
            </div>
            <div class="form-row">
                ${listaSetores.length ? `
                <div class="form-group col-md-4">
                    <label class="obrigatorio" for="fp_setor">Setor de estoque</label>
                    <select id="fp_setor" class="form-control"><option value="">Escolha</option>${listaSetores.map((s) => `<option value="${s.codigo}" ${num(s.codigo) === setorPadrao ? "selected" : ""}>${escapar(s.codigo)} - ${escapar(s.nome)}</option>`).join("")}</select>
                </div>` : ""}
                ${tr && tr.gera_financeiro ? `
                <div class="form-group col-md-${listaSetores.length ? 8 : 12}">
                    <label class="obrigatorio" for="fp_plano">Plano financeiro dos títulos</label>
                    <div class="input-group">
                        <input type="text" id="fp_plano" class="form-control" readonly value="${estado.plano ? escapar(textoPlanoFinanceiro(estado.plano)) : ""}" placeholder="Escolha o plano financeiro">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="fp_plano_buscar"><i class="fas fa-search"></i><span class="sr-only">Buscar plano financeiro</span></button></div>
                    </div>
                </div>` : `<div class="form-group col-md-8"><div class="ajuda mt-md-4">Esta transação não gera títulos a receber.</div></div>`}
            </div>
            ${tr && tr.situacao_pedido === "P" ? `
            <div class="custom-control custom-checkbox mb-3">
                <input type="checkbox" class="custom-control-input" id="fp_atualizar_situacao" checked>
                <label class="custom-control-label" for="fp_atualizar_situacao">Atualizar a situação do pedido (faturado em parte ou faturado)</label>
            </div>` : ""}
            <h6 class="mt-2">Itens a faturar</h6>
            ${linhas ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-1">
                <thead><tr><th>Item</th><th class="text-right d-none d-md-table-cell">Pedido</th><th class="text-right d-none d-md-table-cell">Faturado</th><th class="text-right">Falta</th><th class="text-right">Faturar agora</th></tr></thead>
                <tbody>${linhas}</tbody></table></div>
                <div class="ajuda mb-3">Para faturar em parte, diminua a quantidade; com zero, o item fica para a próxima nota.</div>`
                : '<div class="alert alert-warning">Não há itens a faturar com esta transação.</div>'}
            ${tr && tr.gera_financeiro ? `
            <h6>Parcelas do pedido</h6>
            <div class="table-responsive"><table class="table table-sm grid-padrao mb-1"><thead><tr><th>Parcela</th><th>Vencimento</th><th class="text-right">Valor</th></tr></thead><tbody>${parcelas}</tbody></table></div>
            <div class="ajuda mb-3">Se o total da nota for diferente (faturamento parcial ou impostos recalculados), os valores são refeitos nas mesmas parcelas e vencimentos.</div>` : ""}
            <div class="form-group mb-0">
                <label for="fp_observacoes">Observações da nota</label>
                <textarea id="fp_observacoes" class="form-control" rows="2" maxlength="2000"></textarea>
            </div>
        </form>`);

    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="fp_faturar" ${linhas ? "" : "disabled"}><i class="fas fa-file-invoice mr-1"></i> Faturar</button>`);
    mostrarNumero($m, estado);
}

function serieEscolhida($m, estado) {
    return estado.dados.series.find((s) => String(s.codigo) === String($m.find("#fp_serie").val())) || null;
}

function mostrarNumero($m, estado) {
    const s = serieEscolhida($m, estado);
    const $n = $m.find("#fp_numero");
    if (!s) return;
    $n.val(s.numero_obrigatorio ? "" : s.numero).prop("readonly", !s.numero_editavel);
    $m.find("#fp_numero_rotulo").toggleClass("obrigatorio", s.numero_obrigatorio);
    $m.find("#fp_numero_ajuda").text(s.numero_obrigatorio ? "Série de numeração digitada: informe o número."
        : s.numero_editavel ? "Número sugerido pela série: pode ser trocado."
            : "Número automático: confirmado na gravação.");
}

function ligar($m, estado, aoConcluir) {
    $m.off(".faturar");
    $m.on("change.faturar", "#fp_transacao", function () { carregar($m, estado, Number(this.value), aoConcluir); });
    $m.on("change.faturar", "#fp_serie", () => mostrarNumero($m, estado));
    $m.on("click.faturar", "#fp_plano_buscar", () => abrirBusca({
        ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro dos títulos" }),
        aoSelecionar: (r) => { estado.plano = { codigo: r.codigo, nome: r.nome ?? r.titulo }; $m.find("#fp_plano").val(textoPlanoFinanceiro(estado.plano)); },
    }));
    $m.on("click.faturar", "#fp_faturar", () => enviar($m, estado, aoConcluir, false));
}

/** Lê a janela; devolve { corpo, pendencias }. */
function montarCorpo($m, estado) {
    const d = estado.dados;
    const pendencias = [];
    const s = serieEscolhida($m, estado);
    const numero = String($m.find("#fp_numero").val() || "").trim();
    if (!s) pendencias.push({ campo: "#fp_serie", texto: "Escolha a série." });
    else if (s.numero_obrigatorio && !(Number(numero) > 0)) pendencias.push({ campo: "#fp_numero", texto: "Informe o número da nota." });
    const $setor = $m.find("#fp_setor");
    if ($setor.length && !$setor.val()) pendencias.push({ campo: "#fp_setor", texto: "Escolha o setor de estoque." });
    if (d.transacao && d.transacao.gera_financeiro && !estado.plano) pendencias.push({ campo: "#fp_plano_buscar", texto: "Escolha o plano financeiro dos títulos." });
    const itens = [];
    $m.find("tr[data-indice]").each(function () {
        const i = d.itens[Number($(this).data("indice"))];
        const q = lerQtd($(this).find(".fp-qtd").val());
        if (q < 0 || q > i.maximo + 1e-7) pendencias.push({ campo: $(this).find(".fp-qtd"), texto: `Item ${i.sequencia}: a quantidade passa do que falta faturar (${qtdBr(i.maximo)}).` });
        itens.push({ tipo: i.tipo, sequencia: i.sequencia, quantidade: q });
    });
    if (!pendencias.length && !itens.some((i) => i.quantidade > 0)) pendencias.push({ campo: $m.find(".fp-qtd").first(), texto: "Informe a quantidade de pelo menos um item." });
    const corpo = {
        transacao: Number($m.find("#fp_transacao").val()) || 0,
        serie: s ? s.codigo : 0,
        itens,
        observacoes: String($m.find("#fp_observacoes").val() || "").trim(),
    };
    if (s && s.numero_editavel && numero) corpo.numero_nf = Number(numero);
    if ($setor.length) corpo.setor = Number($setor.val()) || 0;
    if (estado.plano) corpo.plano = estado.plano.codigo;
    const $sit = $m.find("#fp_atualizar_situacao");
    if ($sit.length) corpo.atualizar_situacao = $sit.is(":checked");
    return { corpo, pendencias };
}

async function enviar($m, estado, aoConcluir, liberarCredito) {
    if (estado.enviando) return;
    const { corpo, pendencias } = montarCorpo($m, estado);
    if (pendencias.length) {
        await Swal.fire({ icon: "warning", title: "Confira antes de faturar", html: `<ul class="text-left mb-0">${pendencias.map((x) => `<li>${escapar(x.texto)}</li>`).join("")}</ul>` });
        $(pendencias[0].campo).trigger("focus");
        return;
    }
    if (liberarCredito) corpo.liberar_credito = true;
    estado.enviando = true;
    const $b = $m.find("#fp_faturar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Faturando…');
    const r = await api_requisicao("POST", `/pedidos_venda/${estado.codigo}/faturar`, corpo);
    estado.enviando = false;
    $b.prop("disabled", false).html('<i class="fas fa-file-invoice mr-1"></i> Faturar');
    if (r.ok) {
        // Primeiro o resumo da nota (e a transmissão); a tela de origem recarrega depois (a visualização recarrega a página)
        $m.modal("hide");
        const destino = await concluido(r.dados || {});
        if (destino !== "navegou") aoConcluir();
        return;
    }
    const dados = r.dados || {};
    if (r.status === 409 && dados.codigo === "credito") return bloqueioCredito($m, estado, aoConcluir, dados);
    const erros = Array.isArray(dados.erros) ? dados.erros : [];
    if ((r.status === 422 || r.status === 409) && erros.length) {
        return Swal.fire({ icon: "warning", title: r.status === 409 ? "Não foi possível faturar" : "Corrija antes de faturar", html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
    }
    return avisarErroApi(r, "Não foi possível faturar o pedido");
}

/** Venda bloqueada para o cliente: mostra os motivos; quem pode liberar (017.21 ou supervisor) libera e fatura. */
async function bloqueioCredito($m, estado, aoConcluir, dados) {
    const motivos = (dados.motivos || []).map((m) => `<li>${escapar(m)}</li>`).join("");
    const caminho = dados.permissao && dados.permissao.caminho
        ? `<p class="small text-left mt-3 mb-0"><b>Para liberar, peça a um supervisor a permissão no caminho:</b><br>${dados.permissao.caminho} &gt; Marcar ${escapar(dados.permissao.nome || "Liberar venda")} (${escapar(dados.permissao.codigo)})</p>` : "";
    const resposta = await Swal.fire({
        icon: "warning",
        title: "Venda bloqueada para este cliente",
        html: `<ul class="text-left mb-0">${motivos}</ul>${dados.pode_liberar ? '<p class="small text-left mt-3 mb-0">Você pode liberar a venda deste pedido: a liberação fica registrada no histórico.</p>' : caminho}`,
        showCancelButton: !!dados.pode_liberar,
        confirmButtonText: dados.pode_liberar ? "Liberar e faturar" : "Entendi",
        confirmButtonColor: dados.pode_liberar ? "#d97706" : "#758da6",
        cancelButtonText: "Voltar",
        focusCancel: !!dados.pode_liberar,
    });
    if (resposta.isConfirmed && dados.pode_liberar) return enviar($m, estado, aoConcluir, true);
}

/** Nota gravada: resumo, avisos e "Transmitir agora" (automático quando a transação manda). */
async function concluido(d) {
    const nota = d.nota;
    const titulos = Array.isArray(d.titulos) ? d.titulos : [];
    const avisos = Array.isArray(d.avisos) ? d.avisos : [];
    const fiscal = d.serie && d.serie.modelo && d.serie.modelo !== "00";
    const html = `
        <p class="mb-2">Nota <b>${escapar(d.serie ? d.serie.nome : "")}-${escapar(d.numero)}</b> gravada, total <b>${moeda(d.total)}</b>.</p>
        ${titulos.length ? `<p class="small text-left mb-2">${titulos.length} título(s) a receber: ${titulos.map((t) => `${escapar(t.documento)} ${moeda(t.valor)}${t.responsavel ? " (responsável)" : ""}`).join("; ")}.</p>` : ""}
        ${avisos.length ? `<div class="text-left small"><b>Confira:</b><ul class="mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></div>` : ""}`;
    if (fiscal && d.transmitir_automatico) {
        await Swal.fire({ icon: "success", title: "Pedido faturado", html, confirmButtonText: "Transmitir" });
        return await transmitir(nota);
    }
    const r = await Swal.fire({
        icon: avisos.length ? "warning" : "success",
        title: "Pedido faturado",
        html,
        showDenyButton: true,
        showCancelButton: !!fiscal,
        confirmButtonText: fiscal ? "Transmitir agora" : "Abrir a nota",
        denyButtonText: fiscal ? "Abrir a nota" : "Fechar",
        cancelButtonText: "Depois",
        confirmButtonColor: "#375265",
        denyButtonColor: "#6c757d",
    });
    if (r.isConfirmed && fiscal) return await transmitir(nota);
    if ((r.isConfirmed && !fiscal) || (r.isDenied && fiscal)) return abrirNota(nota);
}

function abrirNota(nota) {
    window.location.href = `${base()}/financial/billings/view/${encodeURIComponent(nota)}`;
    return "navegou";
}

/** Transmite pelo mesmo caminho do Gerenciador de faturamentos (POST /faturamentos/transmitir, 033.20). */
async function transmitir(nota) {
    Swal.fire({ title: "Transmitindo a nota…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const r = await api_requisicao("POST", "/faturamentos/transmitir", { nota_fiscal_id: nota, xml: false, pdf: false, email: false });
    if (!r.ok) return await avisarErroApi(r, "Não foi possível transmitir a nota");
    const resposta = r.dados || {};
    if (resposta.erro) {
        return await Swal.fire({ icon: "error", title: "A nota não foi autorizada", html: `${escapar(resposta.mensagem || "")}<p class="small mt-2 mb-0">A nota continua gravada: corrija e transmita de novo pelo Gerenciador de faturamentos.</p>`, confirmButtonText: "Abrir a nota" })
            .then((x) => (x.isConfirmed ? abrirNota(nota) : undefined));
    }
    Swal.close();
    toastr["success"](`Nota ${nota} transmitida.`, "Sucesso");
}
