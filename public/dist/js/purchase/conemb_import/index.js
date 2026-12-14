import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr } from "../../helpers/acoes_registro.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";

/*
 * Compras > Importação do arquivo CONEMB (466.01), como a tela do SAX desktop: escolhe o arquivo da transportadora e
 * os dados do faturamento (empresa, transação, série, fornecedor emitente, embarcador, comprador, plano, centro de
 * custo, forma e tipo de pagamento). Cada mudança no arquivo, na empresa, na série ou no fornecedor refaz a prévia da
 * API (POST /conemb/previa, sem gravar), que mostra os conhecimentos, os já lançados e as notas da transportadora.
 * "Importar" grava o arquivo inteiro numa transação (POST /conemb/importar) e mostra o resultado, que pode ser impresso.
 */

const MAX_BYTES = 5 * 1024 * 1024;
const CORES_NOTA = { E: "success", N: "warning", M: "warning", S: "secondary", P: "light border" };
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const plural = (v, um, varios) => `${numero(v)} ${Number(v) === 1 ? um : varios}`;
const cnpj = (t) => { const d = String(t || "").toUpperCase().replace(/[^0-9A-Z]/g, ""); return d.length === 14 ? d.replace(/^([0-9A-Z]{2})([0-9A-Z]{3})([0-9A-Z]{3})([0-9A-Z]{4})(\d{2})$/, "$1.$2.$3/$4-$5") : d; }; // CNPJ alfanumérico: letras ficam
const opcao = (v, t, sel) => `<option value="${escapar(v)}"${String(v) === String(sel) ? " selected" : ""}>${escapar(t)}</option>`;

const estado = { arquivo: null, transacoes: [], previa: null, versao: 0 };

function lerBase64(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result).replace(/^data:[^,]*,/, ""));
        leitor.onerror = () => reject(leitor.error);
        leitor.readAsDataURL(arquivo);
    });
}

function preencher($select, lista, { vazio = "Selecione", valor = "" } = {}) {
    $select.html(opcao("", vazio, valor) + lista.map((x) => opcao(x.codigo, x.nome, valor)).join(""));
}

/** Dados do rodapé, no formato da API. */
function dados() {
    const n = (id) => Number($(id).val()) || 0;
    return {
        empresa: n("#ce_empresa"), transacao: n("#ce_transacao"), serie: n("#ce_serie"), fornecedor: n("#ce_fornecedor"),
        remetente: n("#ce_remetente"), vendedor: n("#ce_vendedor"), plano: n("#ce_plano"), centro_custo: n("#ce_centro"),
        forma: n("#ce_forma"), tipo_pagamento: n("#ce_tipo_pagamento"),
    };
}

const transacaoAtual = () => estado.transacoes.find((t) => t.codigo === Number($("#ce_transacao").val())) || null;

/* ---------- Opções ---------- */

async function carregarOpcoes() {
    const r = await api_requisicao("GET", "/conemb/opcoes");
    if (!r.ok) {
        ["#ce_empresa", "#ce_plano", "#ce_centro", "#ce_forma", "#ce_tipo_pagamento"].forEach((id) => $(id).html(opcao("", "—")));
        return avisarErroApi(r, "Não foi possível carregar as opções");
    }
    const o = r.dados;
    preencher($("#ce_empresa"), o.empresas, { valor: o.empresas.length === 1 ? o.empresas[0].codigo : "" });
    preencher($("#ce_plano"), o.planos);
    preencher($("#ce_centro"), o.centros_custo, { vazio: "Nenhum" });
    preencher($("#ce_forma"), o.formas.map((f) => ({ ...f, nome: `${f.nome} (${plural(f.parcelas, "parcela", "parcelas")})` })));
    preencher($("#ce_tipo_pagamento"), o.tipos_pagamento);
    if (o.empresas.length === 1) await carregarTransacoes();
}

async function carregarTransacoes() {
    const empresa = Number($("#ce_empresa").val()) || 0;
    estado.transacoes = [];
    $("#ce_transacao").prop("disabled", true).html(opcao("", empresa ? "Carregando…" : "Escolha a empresa"));
    $("#ce_serie").prop("disabled", true).html(opcao("", "Escolha a transação"));
    if (!empresa) return mostrarFinanceiro();
    const r = await api_requisicao("GET", `/conemb/opcoes?empresa=${empresa}`);
    if (!r.ok) {
        $("#ce_transacao").html(opcao("", "—"));
        return avisarErroApi(r, "Não foi possível carregar as transações");
    }
    estado.transacoes = r.dados.transacoes || [];
    const unica = estado.transacoes.length === 1 ? estado.transacoes[0].codigo : "";
    preencher($("#ce_transacao"), estado.transacoes, { vazio: estado.transacoes.length ? "Selecione" : "Nenhuma transação de entrada de conhecimento", valor: unica });
    $("#ce_transacao").prop("disabled", !estado.transacoes.length);
    escolherTransacao();
}

function escolherTransacao() {
    const t = transacaoAtual();
    const series = t ? t.series : [];
    preencher($("#ce_serie"), series.map((s) => ({ codigo: s.codigo, nome: s.nome || s.serie })), {
        vazio: t ? (series.length ? "Selecione" : "Transação sem série") : "Escolha a transação", valor: series.length === 1 ? series[0].codigo : "",
    });
    $("#ce_serie").prop("disabled", !series.length);
    if (t && t.plano && !$("#ce_plano").val()) $("#ce_plano").val(String(t.plano));
    mostrarFinanceiro();
}

/** Plano, forma e tipo de pagamento só são obrigatórios quando a transação gera financeiro (a API confere de novo). */
function mostrarFinanceiro() {
    const t = transacaoAtual();
    const gera = !t || t.gera_financeiro;
    $(".ce-obrigatorio-fin").toggle(gera);
    $("#ce_transacao_ajuda").text(t ? (t.gera_financeiro ? "Gera contas a pagar pela forma de pagamento." : "Esta transação não gera financeiro: não haverá contas a pagar.") : "");
}

/* ---------- Prévia ---------- */

function contagens(itens) {
    return `<div class="ce-contagens">${itens.map(([t, v]) => `<div><small>${escapar(t)}</small><strong>${v}</strong></div>`).join("")}</div>`;
}

function selosNotas(notas) {
    if (!notas.length) return '<span class="text-muted">—</span>';
    return `<div class="ce-notas">${notas.map((x) => {
        const rotulo = `${x.serie ? `${x.serie}-` : ""}${x.numero}`;
        const titulo = x.mensagem || x.situacao_texto || "";
        return `<span class="badge badge-${CORES_NOTA[x.situacao] || "secondary"}" title="${escapar(titulo)}">${escapar(rotulo)}${x.situacao === "E" && x.pedido ? ` · ped. ${escapar(x.pedido)}` : ""}</span>`;
    }).join("")}</div>`;
}

function tabelaPrevia(linhas) {
    return `
        <div class="ce-tabela table-responsive">
            <table class="table table-sm grid-padrao mb-0 w-100">
                <thead><tr><th>Linha</th><th>Conhecimento</th><th>Emissão</th><th>Frete</th><th class="text-right">Peso (kg)</th><th class="text-right">Valor</th><th>Emitente / embarcador</th><th>Notas transportadas</th><th>Situação</th></tr></thead>
                <tbody>${linhas.map((l) => `
                    <tr>
                        <td class="grid-numero">${escapar(l.linha)}</td>
                        <td><span class="grid-numero">${escapar(l.serie ? `${l.serie} - ` : "")}${escapar(l.numero)}</span><div class="grid-subtitulo">${escapar(l.tipo_descricao || "")}${l.cfop ? ` · CFOP ${escapar(l.cfop)}` : ""}</div></td>
                        <td class="text-nowrap">${escapar(dataBr(l.emissao))}</td>
                        <td>${escapar(l.condicao_frete || "")}</td>
                        <td class="text-right grid-numero">${escapar(numero(l.peso))}</td>
                        <td class="text-right grid-numero">${escapar(moeda(l.valor_frete))}<div class="grid-subtitulo">ICMS ${escapar(moeda(l.valor_icms))}</div></td>
                        <td class="grid-quebra"><div>${l.emitente ? escapar(`${l.emitente.codigo} - ${l.emitente.nome}`) : `<span class="text-warning">Sem cadastro</span> ${escapar(l.cnpj_emissor_formatado || "")}`}</div>
                            <div class="grid-subtitulo">${l.remetente ? escapar(`${l.remetente.codigo} - ${l.remetente.nome}`) : escapar(l.cnpj_embarcador_formatado || "")}</div></td>
                        <td>${selosNotas(l.notas || [])}</td>
                        <td>${l.existente
                            ? `<span class="badge badge-info">Já lançado</span><div class="grid-subtitulo">${escapar(l.existente.rotulo)}${l.existente.cancelada ? " (cancelado)" : ""}</div>`
                            : '<span class="badge badge-success">Será importado</span>'}</td>
                    </tr>`).join("")}</tbody>
            </table>
        </div>`;
}

function errosLinhas(erros) {
    if (!erros || !erros.length) return "";
    return `<div class="alert alert-warning py-2 small mt-2 mb-0"><strong>${plural(erros.length, "linha não lida", "linhas não lidas")}</strong> (${erros.length === 1 ? "fica de fora" : "ficam de fora"}):
        <ul class="mb-0 pl-3">${erros.slice(0, 30).map((e) => `<li>Linha ${escapar(e.linha)}: ${escapar(e.mensagem)}</li>`).join("")}</ul>
        ${erros.length > 30 ? `<div>… e mais ${numero(erros.length - 30)}.</div>` : ""}</div>`;
}

function desenharPrevia(p) {
    const t = p.arquivo.transportadora || {};
    $("#ce_arquivo_info").html(`<i class="fas fa-file-alt text-muted mr-1"></i>${escapar(p.arquivo.nome)}${t.nome ? ` · ${escapar(t.nome)} <span class="text-muted">${escapar(cnpj(t.cnpj))}</span>` : ""}`);
    const r = p.resumo;
    const d = dados();
    const avisos = [];
    if (!d.empresa || !d.serie) avisos.push("Escolha a empresa, a transação e a série para conferir os conhecimentos já lançados e as notas transportadas.");
    if (r.notas && r.notas_encontradas < r.notas && d.empresa) avisos.push(`${plural(r.notas - r.notas_encontradas, "nota transportada não será ligada", "notas transportadas não serão ligadas")} (passe o mouse no número para ver o motivo).`);
    $("#ce_previa").html(
        contagens([
            ["Conhecimentos", numero(r.conhecimentos)], ["Serão importados", numero(r.importar)], ["Já lançados", numero(r.existentes)],
            ["Valor a importar", moeda(r.valor_frete)], ["Notas transportadas", numero(r.notas)], ["Notas encontradas", numero(r.notas_encontradas)], ["Linhas não lidas", numero(r.erros)],
        ])
        + avisos.map((a) => `<div class="small text-muted mb-1"><i class="fas fa-info-circle mr-1"></i>${escapar(a)}</div>`).join("")
        + tabelaPrevia(p.linhas)
        + errosLinhas(p.erros));
    atualizarBotao();
}

function atualizarBotao() {
    const qtd = estado.previa ? estado.previa.resumo.importar : 0;
    $("#ce_importar").prop("disabled", !estado.arquivo || !qtd)
        .html(`<i class="fas fa-check mr-1"></i>Importar${qtd ? ` ${plural(qtd, "conhecimento", "conhecimentos")}` : ""}`);
}

async function atualizarPrevia() {
    if (!estado.arquivo) return;
    const versao = ++estado.versao;
    const r = await api_requisicao("POST", "/conemb/previa", { ...estado.arquivo, dados: dados() });
    if (versao !== estado.versao) return; // outra mudança já pediu uma prévia mais nova
    if (!r.ok) {
        estado.previa = null;
        atualizarBotao();
        $("#ce_previa").html("");
        return avisarErroApi(r, "Não foi possível ler o arquivo");
    }
    estado.previa = r.dados;
    // Como o desktop: fornecedor e embarcador vêm do CNPJ do arquivo quando ainda não foram escolhidos
    const s = r.dados.sugestoes || {};
    let sugeriu = false;
    if (s.fornecedor && !$("#ce_fornecedor").val()) { definir("fornecedor", s.fornecedor.codigo, `${s.fornecedor.codigo} - ${s.fornecedor.nome}`); sugeriu = true; }
    if (s.remetente && !$("#ce_remetente").val()) definir("remetente", s.remetente.codigo, `${s.remetente.codigo} - ${s.remetente.nome}`);
    if (sugeriu) return atualizarPrevia(); // os já lançados dependem do fornecedor
    desenharPrevia(r.dados);
}

function definir(campo, codigo, texto) {
    $(`#ce_${campo}`).val(codigo || "");
    $(`#ce_${campo}_texto`).val(codigo ? texto : "");
}

/* ---------- Importação ---------- */

function desenharResultado(r) {
    const s = r.resumo;
    $("#ce_resultado_info").text(`${estado.arquivo.nome} · ${new Date().toLocaleString("pt-BR")}${r.transacao ? ` · Transação ${r.transacao.nome || r.transacao.codigo}` : ""}`);
    const linhaNotas = (notas) => (notas || []).map((x) => {
        const rot = `${x.serie ? `${x.serie}-` : ""}${x.numero}`;
        if (x.situacao !== "E") return `<span class="badge badge-warning">${escapar(rot)} não ligada</span>`;
        const ras = x.rastreio || {};
        const extra = ras.pulado ? ` · ${ras.pulado}` : (ras.depois ? " · coleta marcada" : "");
        return `<span class="badge badge-success">${escapar(rot)}${escapar(extra)}</span>`;
    }).join(" ") || '<span class="text-muted">—</span>';
    $("#ce_resultado").html(
        contagens([
            ["Conhecimentos", numero(s.conhecimentos)], ["Importados", numero(s.importados)], ["Já existentes", numero(s.existentes)], ["Valor importado", moeda(s.valor)],
            ["Parcelas a pagar", numero(s.parcelas)], ["Notas ligadas", numero(s.notas_vinculadas)], ["Coletas marcadas", numero(s.coletas)],
        ])
        + (r.importados.length ? `
            <h3 class="h6 mt-2">Conhecimentos importados</h3>
            <div class="ce-tabela table-responsive"><table class="table table-sm grid-padrao mb-0 w-100">
                <thead><tr><th>Linha</th><th>Conhecimento</th><th>Emissão</th><th class="text-right">Valor</th><th>Emitente</th><th>Parcelas</th><th>Notas transportadas</th></tr></thead>
                <tbody>${r.importados.map((i) => `<tr>
                    <td class="grid-numero">${escapar(i.linha)}</td>
                    <td class="grid-numero">${escapar(i.rotulo)}<div class="grid-subtitulo">Nota ${escapar(i.nf)}</div></td>
                    <td class="text-nowrap">${escapar(dataBr(i.emissao))}</td>
                    <td class="text-right grid-numero">${escapar(moeda(i.valor))}</td>
                    <td>${escapar(i.emitente ? `${i.emitente.codigo} - ${i.emitente.nome}` : "—")}</td>
                    <td class="grid-quebra">${(i.parcelas || []).map((p) => `${escapar(dataBr(p.vencimento))} ${escapar(moeda(p.valor))}`).join("<br>") || '<span class="text-muted">Sem financeiro</span>'}</td>
                    <td>${linhaNotas(i.notas)}</td></tr>`).join("")}</tbody>
            </table></div>` : "")
        + (r.existentes.length ? `
            <h3 class="h6 mt-3">Já existentes (não importados)</h3>
            <ul class="small mb-0">${r.existentes.map((e) => `<li>Linha ${escapar(e.linha)}: conhecimento ${escapar(e.numero)} já lançado como ${escapar(e.rotulo)}</li>`).join("")}</ul>` : "")
        + errosLinhas(r.erros));
    $("#ce_card_dados, #ce_card_previa").addClass("d-none");
    $("#ce_card_resultado").removeClass("d-none");
    window.scrollTo({ top: 0, behavior: "smooth" });
}

async function importar() {
    const p = estado.previa;
    if (!p || !estado.arquivo) return;
    const d = dados();
    const t = transacaoAtual();
    const confirma = await Swal.fire({
        icon: "question",
        title: "Importar o arquivo CONEMB?",
        html: `${plural(p.resumo.importar, "conhecimento será lançado", "conhecimentos serão lançados")} (${escapar(moeda(p.resumo.valor_frete))})`
            + `${t && t.gera_financeiro ? " com as contas a pagar" : ""}. Tudo é gravado de uma vez: se algum der erro, nada é gravado.`,
        showCancelButton: true, confirmButtonText: "Importar", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!confirma.isConfirmed) return;
    const r = await api_requisicao("POST", "/conemb/importar", { ...estado.arquivo, dados: d });
    if (!r.ok) return avisarErroApi(r, "Não foi possível importar o arquivo");
    toastr.success(r.dados.message || "Arquivo importado.");
    desenharResultado(r.dados);
}

function recomecar() {
    estado.arquivo = null;
    estado.previa = null;
    $("#ce_arquivo").val("");
    $(".custom-file-label[for=ce_arquivo]").text("Escolha o arquivo da transportadora");
    $("#ce_previa").html("");
    $("#ce_arquivo_info").text("Escolha o arquivo para ver a prévia.");
    definir("fornecedor"); definir("remetente");
    atualizarBotao();
    $("#ce_card_resultado").addClass("d-none");
    $("#ce_card_dados, #ce_card_previa").removeClass("d-none");
}

/* ---------- Eventos ---------- */

$(async function () {
    $("#ce_arquivo").on("change", async function () {
        const f = this.files[0];
        $(".custom-file-label[for=ce_arquivo]").text(f ? f.name : "Escolha o arquivo da transportadora");
        estado.arquivo = null;
        estado.previa = null;
        $("#ce_previa").html("");
        atualizarBotao();
        if (!f) return;
        if (f.size > MAX_BYTES) return Swal.fire({ icon: "warning", title: "Arquivo grande demais", text: "O arquivo CONEMB passa de 5 MB.", confirmButtonColor: "#758da6" });
        try {
            estado.arquivo = { nome: f.name, conteudo: await lerBase64(f) };
        } catch (e) {
            return Swal.fire({ icon: "error", title: "Não foi possível ler o arquivo", confirmButtonColor: "#758da6" });
        }
        // Outro arquivo pode ser de outra transportadora: as sugestões do anterior saem
        definir("fornecedor"); definir("remetente");
        atualizarPrevia();
    });
    $("#ce_empresa").on("change", async () => { await carregarTransacoes(); atualizarPrevia(); });
    $("#ce_transacao").on("change", () => { escolherTransacao(); atualizarPrevia(); });
    $("#ce_serie").on("change", atualizarPrevia);

    const busca = (campo, abrir, texto, titulo, aoMudar) => {
        const abrirBusca = () => abrir({
            titulo,
            temValor: !!$(`#ce_${campo}`).val(),
            aoSelecionar: (r) => { definir(campo, r.codigo, texto(r)); if (aoMudar) aoMudar(); },
            aoLimpar: () => { definir(campo); if (aoMudar) aoMudar(); },
        });
        $(`#ce_buscar_${campo}, #ce_${campo}_texto`).on("click", abrirBusca);
    };
    busca("fornecedor", buscarFornecedor, textoFornecedor, "Fornecedor emitente do conhecimento", atualizarPrevia);
    busca("remetente", buscarFornecedor, textoFornecedor, "Embarcador (remetente)", null);
    busca("vendedor", buscarColaborador, textoColaborador, "Comprador", null);

    $("#ce_importar").on("click", importar);
    $("#ce_imprimir").on("click", () => window.print());
    $("#ce_novo").on("click", recomecar);

    await carregarOpcoes();
});
