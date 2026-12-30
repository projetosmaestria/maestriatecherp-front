import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela, cartao } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirGeracaoEtiquetas } from "../../../helpers/etiquetas.js";
import { abrirBaixa, estornarBaixa } from "../../baixa/baixa_titulos.js";
import { abrirAgrupamento, cancelarAgrupamento } from "../../title_grouping/acoes.js";
import { abrirRateio } from "../../rateio/rateio.js";
import { itensSituacao, ehSituacao, abrirSituacao } from "../../titulos_situacoes.js";
import { itensCorrecao, ehCorrecao, abrirCorrecao } from "../../titulos_correcao.js";
import { abrirAnexosRegistro } from "../../../helpers/anexos_registro.js";
import { cancelarDesconto, estornarCancelamento } from "../../bill_discounts/acoes_titulo.js";
import { integracaoAtiva as projurisAtiva } from "../../../helpers/projuris_campo.js";
import { itensBoletoBanco, executarAcaoBanco } from "../../cobranca_bancaria/boleto_banco.js";
import { ITEM_TAREFA, abrirTarefa } from "../../titulos_tarefas.js";
import { abrirPromessas } from "../../../helpers/promessas_cliente.js";
import { itensCobranca, ehCobranca, executarAcaoCobranca } from "./cobranca.js";
import { abrirGerarLink, linkDePagamentoAtivo } from "../../payment_links/gerar.js";
import { abrirFaturarRecebimento, abrirContratoOrigem } from "./faturar.js";
import { gerarContabilidade } from "../../baixa/lote_contabil.js";
import { recursos } from "../../baixa/recursos.js";

/*
 * Menu "Mais ações" do título a receber (linha da grid, card e prévia), com as ações do menu da consulta de
 * recebimentos do SAX desktop que fazem sentido na web (etapa 1): baixar/estornar, recibo em PDF, WhatsApp de
 * cobrança, copiar a linha digitável, detalhes da baixa, agrupamento (origem e destino), rateio, histórico de
 * cobrança, faturamento de origem, histórico do cliente e duplicar. Sem a permissão o item aparece e o clique mostra
 * o aviso (data-aviso-<ação> da .tela); a API confere de novo.
 * Grupo "Cobrança" (boleto, envio, duplicata, comprovante e recibo personalizado): ./cobranca.js.
 * "Promessas do cliente": ../../../helpers/promessas_cliente.js; "Adicionar tarefa": ../../titulos_tarefas.js.
 * Grupo "Situação de cobrança" (cartório, protesto, caução e perdido): ../../titulos_situacoes.js.
 * Grupo "Juros e atualização" (juros, índice financeiro e atualização monetária): ../../titulos_correcao.js.
 * "Gerar faturamento" e "Contrato de origem": ./faturar.js. "Gerar contabilidade": ../../baixa/lote_contabil.js. Os que
 * dependem da empresa seguem ../../baixa/recursos.js.
 * Grupo "Boleto no banco" (cobrança registrada pelo Maestria ERP, ../../cobranca_bancaria/boleto_banco.js): só aparece
 * quando a empresa usa a cobrança registrada (a listagem e a prévia devolvem cobranca_registrada) ou o título já tem
 * boleto do Maestria ERP, como os itens de integração.
 */

const titulos = new Map();
export const lembrado = (codigo) => titulos.get(String(codigo));
export function lembrar(t) {
    if (!t || t.codigo === undefined) return;
    titulos.set(String(t.codigo), { ...(titulos.get(String(t.codigo)) || {}), ...t });
}

const GRUPOS = [
    ["Consultar", [
        ["baixa", "fa-receipt", "Detalhes da baixa"],
        ["agrupamento", "fa-object-group", "Agrupamento (origem e destino)"],
        ["cobranca", "fa-comment-dollar", "Histórico de cobrança"],
        ["promessas", "fa-calendar-check", "Promessas do cliente"],
        ["faturamento", "fa-file-invoice", "Faturamento de origem"],
        ["contrato-origem", "fa-file-contract", "Contrato de origem"],
        ["historico-cliente", "fa-user-clock", "Histórico do cliente"],
    ]],
    ["Ações", [
        ["ratear", "fa-chart-pie", "Ratear"],
        ["gerar-faturamento", "fa-file-invoice-dollar", "Gerar faturamento"],
        ["contabilidade", "fa-book", "Gerar contabilidade"],
        ["anexos", "fa-paperclip", "Anexos"],
        ITEM_TAREFA,
        ["duplicar", "fa-clone", "Duplicar título"],
        ["etiquetas", "fa-tags", "Imprimir etiqueta"],
        ["agrupar", "fa-object-group", "Agrupar/desmembrar a partir deste título"],
        ["cancelar-agrupamento", "fa-object-ungroup", "Cancelar agrupamento/desmembramento"],
        ["projuris", "fa-balance-scale", "Vínculo ProJuris"],
    ]],
    ["Desconto de duplicatas", [
        ["cancelar-desconto", "fa-ban", "Cancelar desconto (título devolvido pelo banco)"],
        ["estornar-cancelamento-desconto", "fa-undo", "Estornar cancelamento do desconto"],
    ]],
];

// Itens de integração só aparecem com a integração ligada (regra dos cadastros base): o "Vínculo ProJuris" depende de
// alguma empresa liberada ao usuário ter o ProJuris ligado (GET /projuris/ativa, consultada uma vez ao abrir a tela).
let projurisLigado = false;
projurisAtiva().then((ativa) => { projurisLigado = ativa; });
// "Link de pagamento" só com o MaestriaTech Pagamentos ou o PIX Sicredi ligado em alguma empresa liberada (GET /link_pagamento/ativa)
let linkLigado = false;
linkDePagamentoAtivo().then((s) => { linkLigado = s.titulos.length > 0; });
// "Gerar contabilidade" (módulo Contábil) e "Gerar faturamento" (empresa que fatura ao receber a parcela) seguem os
// recursos da empresa; em título não recebido "Gerar faturamento" explica e "Gerar contabilidade" faz o lote da criação
// do título (a API explica quando a estrutura contábil não contabiliza a criação).
const CONDICAO = { projuris: () => projurisLigado, contabilidade: () => recursos.contabil, "gerar-faturamento": () => recursos.faturar_parcela };
const SO_RECEBIDO = { "gerar-faturamento": "Só títulos já recebidos são faturados pelo recebimento." };
function gruposVisiveis(t) {
    return GRUPOS.map(([nome, itens]) => [nome, itens.filter(([acao]) => !CONDICAO[acao] || CONDICAO[acao]()).map(([acao, icone, texto]) => {
        const rotulo = acao === "contrato-origem" && recursos.escola ? "Contrato pedagógico" : texto;
        return [acao, icone, rotulo, SO_RECEBIDO[acao] && !recebido(t) ? { indisponivel: SO_RECEBIDO[acao] } : {}];
    })]);
}

let cobrancaRegistrada = false;
/** A empresa usa a cobrança registrada pelo Maestria ERP (GET /cobranca, GET /contas_receber e o resumo devolvem cobranca_registrada). */
export function definirCobrancaRegistrada(usa) {
    if (usa !== undefined) cobrancaRegistrada = !!usa;
}
let usaIndice = false;
/** Atualização dos títulos pelo índice financeiro ligada (parâmetro do sistema; usa_indice da listagem e da prévia). */
export function definirUsaIndice(usa) {
    if (usa !== undefined) usaIndice = !!usa;
}
function gruposDoTitulo(t) {
    const [consultar, acoes, ...outros] = gruposVisiveis(t);
    const grupos = [["Cobrança", itensCobranca(t)], consultar, acoes, ["Juros e atualização", itensCorrecao("R", t, { usaIndice })], ["Situação de cobrança", itensSituacao("R", t)], ...outros];
    return cobrancaRegistrada || t.boleto_banco ? [["Boleto no banco", itensBoletoBanco(t)], ...grupos] : grupos;
}

const recebido = (t) => t.situacao === "recebido" || Number(t.valor_pago) > 0 || (/^\d{4}-\d{2}-\d{2}/.test(String(t.data_pagamento || "")) && String(t.data_pagamento) > "1900-01-01");
const digitos = (t) => String(t || "").replace(/\D/g, "");
const celularDe = (t) => {
    const c = t.cliente && typeof t.cliente === "object" ? t.cliente : {};
    return [c.celular, c.telefone].map(digitos).find((d) => d.length === 11 && !/^0+$/.test(d.slice(2))) || "";
};
const nomeCliente = (t) => {
    const c = t.cliente && typeof t.cliente === "object" ? t.cliente : {};
    return String(c.apelido || c.nome || t.cliente_nome || "").trim();
};

function item(acao, icone, texto, aviso, codigo) {
    const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-receber="${acao}" data-codigo="${escapar(codigo)}"`;
    return `<a class="dropdown-item" href="#" ${atributos}><i class="${icone.startsWith("fab ") ? icone : `fas ${icone}`} fa-fw mr-2 text-muted"></i>${texto}</a>`;
}

export function itensMenu(t) {
    lembrar(t);
    const pago = recebido(t);
    const [acaoBaixa, iconeBaixa, textoBaixa] = pago ? ["estornar-baixa", "fa-undo", "Estornar baixa"] : ["baixar", "fa-hand-holding-usd", "Receber (baixar)"];
    const tela = document.querySelector(".tela");
    const avisoRecibo = (pago ? tela?.getAttribute("data-recibo-baixado") : tela?.getAttribute("data-recibo-aberto")) || "";
    const receber = [
        t.situacao === "agrupado" ? "" : item(acaoBaixa, iconeBaixa, textoBaixa, avisoPermissao(acaoBaixa), t.codigo),
        item("recibo", "fa-print", pago ? "Recibo (PDF)" : "Recibo antes da baixa (PDF)", avisoRecibo, t.codigo),
        pago ? "" : item("whatsapp", "fab fa-whatsapp", "Cobrar pelo WhatsApp", "", t.codigo),
        pago || t.situacao === "agrupado" || !linkLigado ? "" : item("link-pagamento", "fa-link", "Link de pagamento", avisoPermissao("link-pagamento"), t.codigo),
        t.linha_digitavel ? item("linha", "fa-barcode", "Copiar linha digitável", "", t.codigo) : "",
    ].join("");
    const completo = titulos.get(String(t.codigo)) || t;
    return `<h6 class="dropdown-header">Receber</h6>${receber}<div class="dropdown-divider"></div>${montarItens(gruposDoTitulo(completo), { atributo: "acao-receber", codigo: t.codigo })}`;
}

const titulo = (t) => `Título ${escapar(t.codigo)}${t.documento ? ` · doc. ${escapar(t.documento)}` : ""}`;
const linhaTitulo = (x) => `<tr><td><a href="${base()}/financial/receipts/view/${encodeURIComponent(x.codigo)}" target="_blank" rel="noopener">Título ${escapar(x.codigo)}</a><div class="grid-subtitulo">${escapar(x.documento || "")}${x.parcela ? ` · parcela ${x.parcela}` : ""}</div></td>
    <td class="text-nowrap">${dataBr(x.vencimento)}</td><td class="text-right grid-numero">${moeda(x.valor)}</td>
    <td>${x.data_pagamento ? `<span class="badge badge-success">Recebido em ${dataBr(x.data_pagamento)}</span>` : '<span class="badge badge-warning">Em aberto</span>'}</td></tr>`;

const ESPECIES_CAIXA = { X: "Pix", D: "Dinheiro", R: "Cheque", C: "Cartão", T: "Crédito do cliente", S: "Troco" };

async function baixa(t) {
    const $m = janela("Detalhes da baixa", titulo(t), "modal-lg");
    let d;
    try { d = await consultar(`/contas_receber/${encodeURIComponent(t.codigo)}/baixa`); } catch (r) { return falhou($m, r); }
    const contas = d.contas.map((c) => `<tr><td class="text-nowrap">${dataBr(c.data)}</td><td>${escapar(c.conta)}${c.conciliado ? ' <span class="badge badge-light border">Conciliado</span>' : ""}</td>
        <td class="small" style="white-space:pre-line">${escapar(c.historico)}</td><td class="text-right grid-numero">${moeda(c.valor)}</td></tr>`);
    const caixa = d.lancamentos_caixa.map((c) => `<tr><td class="text-nowrap">${dataBr(c.data)}</td><td>Caixa ${escapar(c.caixa)} (sessão ${escapar(c.sessao)})</td>
        <td class="small">${escapar(ESPECIES_CAIXA[c.especie] || c.especie)}</td><td class="text-right grid-numero">${moeda(c.valor)}</td></tr>`);
    const extras = [
        d.cheques.length ? `<h6 class="font-weight-bold mt-3">Cheques recebidos</h6>${tabela([["Número"], ["Emitente"], ["Vencimento"], ["Valor", 1]], d.cheques.map((c) => `<tr><td>${escapar(c.numero)}</td><td>${escapar(c.emitente)}</td><td>${dataBr(c.vencimento)}</td><td class="text-right grid-numero">${moeda(c.valor)}</td></tr>`), "")}` : "",
        d.cartoes.length ? `<h6 class="font-weight-bold mt-3">Cartões</h6>${tabela([["Data"], ["Valor", 1]], d.cartoes.map((c) => `<tr><td>${dataBr(c.data)}</td><td class="text-right grid-numero">${moeda(c.valor)}</td></tr>`), "")}` : "",
        d.creditos.length ? `<h6 class="font-weight-bold mt-3">Créditos do cliente usados</h6>${tabela([["Data"], ["Histórico"], ["Valor", 1]], d.creditos.map((c) => `<tr><td>${dataBr(c.data)}</td><td class="small">${escapar(c.historico)}</td><td class="text-right grid-numero">${moeda(c.valor)}</td></tr>`), "")}` : "",
    ].join("");
    $m.find(".modal-body").html(`
        <div class="pd-indicadores mb-3">
            <div class="pd-indicador"><small>Recebido em</small><strong>${dataBr(d.data_pagamento)}</strong></div>
            <div class="pd-indicador"><small>Valor recebido</small><strong>${moeda(d.valor_pago)}</strong><small>título ${moeda(d.valor)}</small></div>
            <div class="pd-indicador"><small>Juros / multa</small><strong>${moeda(d.juros + d.multa)}</strong><small>desconto ${moeda(d.desconto)}</small></div>
        </div>
        <h6 class="font-weight-bold">Lançamentos da baixa</h6>${tabela([["Data"], ["Conta / caixa"], ["Histórico"], ["Valor", 1]], [...caixa, ...contas], "Nenhum lançamento de conta ou de caixa registrado para esta baixa.")}${extras}
        <div class="text-right mt-3 d-print-none"><button type="button" class="btn btn-outline-secondary btn-sm" id="ac_imprimir_baixa"><i class="fas fa-print mr-1"></i>Imprimir</button></div>`);
    $m.on("click", "#ac_imprimir_baixa", () => {
        const w = window.open("", "_blank");
        if (!w) return toastr["warning"]("Libere as janelas pop-up do navegador para imprimir.");
        w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Detalhes da baixa - título ${escapar(t.codigo)}</title>
            <style>body{font-family:Arial,sans-serif;margin:24px;color:#222;font-size:0.75rem}table{width:100%;border-collapse:collapse;margin:8px 0}th,td{border-bottom:1px solid #ddd;padding:4px;text-align:left}
            .text-right{text-align:right}.pd-indicadores{display:flex;gap:24px;margin:12px 0}.pd-indicador small{display:block;color:#666}.d-print-none,button{display:none}</style></head>
            <body><h2>Detalhes da baixa</h2><p>${titulo(t)}${nomeCliente(t) ? ` · ${escapar(nomeCliente(t))}` : ""}</p>${$m.find(".modal-body").html()}</body></html>`);
        w.document.close();
        w.focus();
        w.print();
    });
}

async function agrupamento(t) {
    const $m = janela("Agrupamento de títulos", titulo(t), "modal-lg");
    let d;
    try { d = await consultar(`/contas_receber/${encodeURIComponent(t.codigo)}/agrupamento`); } catch (r) { return falhou($m, r); }
    if (!d.origem.length && !d.destino.length) return $m.find(".modal-body").html('<p class="text-muted mb-0">Este título não faz parte de um agrupamento ou desmembramento.</p>');
    const cab = [["Título"], ["Vencimento"], ["Valor", 1], ["Situação"]];
    $m.find(".modal-body").html(`
        ${d.origem.length ? `<h6 class="font-weight-bold">Títulos de origem</h6><p class="ajuda mt-0">Este título foi gerado ao agrupar ou desmembrar os títulos abaixo. A baixa dele baixa junto os de origem.</p>${tabela(cab, d.origem.map(linhaTitulo), "")}` : ""}
        ${d.destino.length ? `<h6 class="font-weight-bold mt-3">Títulos de destino</h6><p class="ajuda mt-0">Este título foi agrupado ou desmembrado nos títulos abaixo; ele não é recebido diretamente.</p>${tabela(cab, d.destino.map(linhaTitulo), "")}` : ""}`);
}

async function cobranca(t, aoAlterar) {
    const $m = janela("Histórico de cobrança", titulo(t), "modal-lg");
    async function carregar() {
        let d;
        try { d = await consultar(`/contas_receber/${encodeURIComponent(t.codigo)}/historico_cobranca`); } catch (r) { return falhou($m, r); }
        const avisoExcluir = d.pode_excluir ? "" : "Você não tem permissão para excluir históricos de cobrança.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Financeiro &gt; Recebimentos &gt; Lançamentos/baixas &gt; 102 - Geral &gt; Marcar Excluir Histórico de Cobrança (102.23)</small>";
        $m.find(".modal-body").html(`
            <div class="form-row">
                <div class="form-group col-md-8">
                    <label for="ac_cobranca">Novo histórico de cobrança</label>
                    <textarea id="ac_cobranca" class="form-control" rows="2" maxlength="5000" placeholder="Ex.: Liguei para o financeiro; pagamento combinado para sexta."></textarea>
                </div>
                <div class="form-group col-md-4">
                    <label for="ac_promessa">Promessa de pagamento</label>
                    <input type="date" id="ac_promessa" class="form-control">
                    <div class="ajuda">Opcional: a data que o cliente prometeu pagar.</div>
                </div>
            </div>
            <div class="text-right mb-3"><button type="button" class="btn btn-primary btn-sm" id="ac_incluir_cobranca"><i class="fas fa-plus mr-1"></i>Incluir</button></div>
            ${d.data.map((h) => cartao(`<strong>${dataBr(h.data)} ${escapar(h.hora)}</strong><span class="grid-subtitulo">${escapar(h.usuario)}${h.promessa ? ` · promessa para ${dataBr(h.promessa)}` : ""}</span>
                <button type="button" class="btn btn-sm btn-link text-danger p-0 ml-auto" ${avisoExcluir ? `data-sem-permissao="${escapar(avisoExcluir)}"` : `data-excluir-cobranca="${h.id}"`} title="Excluir este histórico"><i class="fas fa-trash-alt"></i></button>`,
                `<div style="white-space:pre-line">${escapar(h.historico)}</div>`)).join("") || '<p class="text-muted mb-0">Nenhum histórico de cobrança registrado.</p>'}`);
    }
    $m.on("click", "#ac_incluir_cobranca", async () => {
        const historico = String($m.find("#ac_cobranca").val() || "").trim();
        if (!historico) return $m.find("#ac_cobranca").addClass("is-invalid").trigger("focus");
        const corpo = { historico };
        if ($m.find("#ac_promessa").val()) corpo.promessa = $m.find("#ac_promessa").val();
        const r = await api_requisicao("POST", `/contas_receber/${encodeURIComponent(t.codigo)}/historico_cobranca`, corpo);
        if (!r.ok) return avisarErroApi(r, "Não foi possível incluir o histórico de cobrança");
        toastr["success"]("Histórico de cobrança incluído.");
        carregar();
        if (aoAlterar) aoAlterar();
    });
    $m.on("click", "[data-excluir-cobranca]", async function () {
        const c = await Swal.fire({ icon: "warning", title: "Excluir este histórico?", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/contas_receber/${encodeURIComponent(t.codigo)}/historico_cobranca/${$(this).data("excluir-cobranca")}`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível excluir o histórico");
        toastr["success"]("Histórico excluído.");
        carregar();
    });
    carregar();
}

async function duplicar(t) {
    const c = await Swal.fire({
        icon: "question", title: "Duplicar título",
        html: `<p class="mb-2">${titulo(t)}</p><p class="small text-muted mb-0">O título novo recebe o cliente, o vendedor, o valor, o plano financeiro, o centro de custo e o histórico deste, com o documento terminado em "*" e o vencimento, o lançamento e a competência de hoje. Ele nasce em aberto, sem nota de origem e sem boleto; revise o vencimento.</p>`,
        showCancelButton: true, confirmButtonText: "Duplicar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", `/contas_receber/${encodeURIComponent(t.codigo)}/duplicar`, {});
    if (!r.ok) return avisarErroApi(r, "Não foi possível duplicar o título");
    await Swal.fire({ icon: "success", title: "Título duplicado", text: r.dados.message, confirmButtonColor: "#1e1d3f" });
    location.href = `${base()}/financial/receipts/edit/${encodeURIComponent(r.dados.codigo)}`;
}

async function copiar(texto, rotulo) {
    let ok = false;
    try { await navigator.clipboard.writeText(texto); ok = true; } catch (e) {
        // Sem HTTPS a API de área de transferência não existe: copia por seleção
        const campo = $("<textarea readonly>").val(texto).css({ position: "fixed", top: 0, left: 0, opacity: 0 }).appendTo("body");
        campo[0].select();
        try { ok = document.execCommand("copy"); } catch (erro) { ok = false; }
        campo.remove();
    }
    if (ok) toastr["success"](`${rotulo} copiada.`);
    else Swal.fire({ icon: "info", title: `Copie a ${rotulo.toLowerCase()}`, html: `<code style="font-size:.95rem;user-select:all;word-break:break-all">${escapar(texto)}</code>` });
}

function whatsapp(t) {
    const fone = celularDe(t);
    if (!fone) return Swal.fire({ icon: "info", title: "Cliente sem celular", text: "O cadastro do cliente não tem um celular válido para o WhatsApp. Atualize o cadastro do cliente.", confirmButtonColor: "#1e1d3f" });
    const venc = String(t.vencimento || "").slice(0, 10);
    const hoje = new Date().toLocaleDateString("sv-SE");
    const quando = venc && venc < hoje ? `venceu em ${dataBr(venc)}` : venc === hoje ? "vence hoje" : `vence em ${dataBr(venc)}`;
    const valor = (Number(t.valor) || 0) + (Number(t.acrescimo) || 0);
    let texto = `Olá${nomeCliente(t) ? `, ${nomeCliente(t)}` : ""}! Passando para lembrar do título ${t.documento || t.codigo} no valor de ${moeda(valor)}, que ${quando}.`;
    if (t.linha_digitavel) texto += `\nLinha digitável do boleto: ${t.linha_digitavel}`;
    texto += "\nSe já pagou, por favor desconsidere esta mensagem. Obrigado!";
    window.open(`https://wa.me/55${fone}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
}

/**
 * Vínculo do título com o ProJuris (aba ProJuris do título no desktop): título e parcela do ProJuris, baixa enviada,
 * pendência na fila. Alterar e desligar: 102.38 - Alterar Projuris (a API confere de novo e, com a integração ligada,
 * confere a parcela no ProJuris).
 */
async function vinculoProjuris(t, aoAlterar) {
    const $m = janela("Vínculo ProJuris", titulo(t), "modal-lg");
    let d;
    try { d = await consultar(`/contas_receber/${encodeURIComponent(t.codigo)}/projuris`); } catch (r) { return falhou($m, r); }
    const p = d.projuris && d.projuris.parcela;
    const pend = d.pendencia;
    const info = [
        !d.integracao_ligada ? '<div class="alert alert-secondary small py-2">A integração com o ProJuris está desligada na empresa deste título: nada é enviado.</div>' : "",
        d.vinculado ? `<div class="small mb-2">${d.data_baixa ? `<span class="badge badge-success">Baixa enviada ao ProJuris (${dataBr(d.data_baixa)})</span>` : '<span class="badge badge-light border">Em aberto no ProJuris</span>'}
            ${pend ? ` <span class="badge ${pend.situacao === "erro" ? "badge-danger" : "badge-warning"}">${pend.situacao === "erro" ? "Envio com erro" : "Aguardando envio"} desde ${dataBr(pend.data)}</span>` : ""}</div>` : '<p class="text-muted small">Este título não está ligado a um título do ProJuris.</p>',
        pend && pend.resultado ? `<div class="alert alert-danger small py-2">${escapar(pend.resultado)} <a href="${base()}/param/integracoes/pendencias?api=PROJURIS" target="_blank" rel="noopener">Pendências de integração</a></div>` : "",
        d.projuris ? `<div class="border rounded p-2 small mb-3"><b>No ProJuris:</b> ${escapar(d.projuris.identificador)}${d.projuris.documento ? ` · ${escapar(d.projuris.documento)}` : ""}${d.projuris.cliente ? ` · ${escapar(d.projuris.cliente)}` : ""}
            ${p ? `<br>Parcela ${escapar(p.numero)} de ${escapar(d.projuris.parcelas)}: ${moeda(p.valor)}, vencimento ${dataBr(p.vencimento)}, ${escapar(p.tipo)}${p.conta ? ` (${escapar(p.conta)})` : ""} · ${p.baixado ? "baixada" : "em aberto"}` : "<br>A parcela informada não está no título guardado do ProJuris."}</div>` : "",
    ].join("");
    const desabilitado = d.pode_alterar ? "" : "disabled";
    $m.find(".modal-body").html(`${info}
        <div class="row">
            <div class="col-sm-6 form-group"><label for="pj_titulo">Código do título no ProJuris</label><input id="pj_titulo" class="form-control" inputmode="numeric" maxlength="10" value="${escapar(d.projuris_id || "")}" ${desabilitado}></div>
            <div class="col-sm-6 form-group"><label for="pj_parcela">Código da parcela no ProJuris</label><input id="pj_parcela" class="form-control" inputmode="numeric" maxlength="10" value="${escapar(d.parcela_projuris_id || "")}" ${desabilitado}></div>
        </div>
        <p class="ajuda mb-0">${d.pode_alterar ? "Use para ligar um título ao ProJuris ou corrigir o vínculo. Com a integração ligada, o Maestria ERP confere a parcela no ProJuris antes de gravar. Se o título já estiver recebido, a baixa entra na fila para o ProJuris." : "Você pode consultar o vínculo. Para alterar, é preciso a permissão 102.38 - Alterar Projuris."}</p>`);
    const aviso = d.pode_alterar ? "" : `data-sem-permissao="${escapar(avisoPermissao("projuris-alterar") || "")}"`;
    $m.find(".modal-footer").prepend(`${d.vinculado ? `<button type="button" class="btn btn-outline-danger mr-auto" id="pj_desligar" ${aviso}><i class="fas fa-unlink mr-1"></i> Desligar</button>` : ""}
        <button type="button" class="btn btn-primary" id="pj_salvar" ${aviso}><i class="fas fa-save mr-1"></i> Salvar</button>`);
    $m.on("click", "#pj_salvar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const projuris_id = $("#pj_titulo").val().trim();
        const parcela_projuris_id = $("#pj_parcela").val().trim();
        const pendentes = [];
        if (!/^\d+$/.test(projuris_id)) pendentes.push(["pj_titulo", "Código do título no ProJuris (só números)"]);
        if (!/^\d+$/.test(parcela_projuris_id)) pendentes.push(["pj_parcela", "Código da parcela no ProJuris (só números)"]);
        $m.find(".is-invalid").removeClass("is-invalid");
        if (pendentes.length) {
            pendentes.forEach(([id]) => $("#" + id).addClass("is-invalid"));
            Swal.fire({ icon: "warning", title: "Revise o vínculo", html: `<ul class="text-left mb-0">${pendentes.map(([, m]) => `<li>${m}</li>`).join("")}</ul>` }).then(() => $("#" + pendentes[0][0]).trigger("focus"));
            return;
        }
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao("PUT", `/contas_receber/${encodeURIComponent(t.codigo)}/projuris`, { projuris_id, parcela_projuris_id });
        $b.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível salvar o vínculo");
        toastr["success"](r.dados.message || "Vínculo salvo.");
        $m.modal("hide");
        if (aoAlterar) aoAlterar();
    });
    $m.on("click", "#pj_desligar", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const c = await Swal.fire({ icon: "warning", title: "Desligar do ProJuris?", text: "O título deixa de ser enviado ao ProJuris (baixas e estornos). O título não é alterado.", showCancelButton: true, confirmButtonText: "Desligar", cancelButtonText: "Cancelar" });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/contas_receber/${encodeURIComponent(t.codigo)}/projuris`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível desligar");
        toastr["success"](r.dados.message || "Vínculo removido.");
        $m.modal("hide");
        if (aoAlterar) aoAlterar();
    });
}

export function ligarAcoesReceber({ aoAlterar } = {}) {
    $(document).on("click", "[data-acao-receber]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-receber");
        const t = titulos.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        switch (acao) {
            case "baixar": abrirBaixa({ tipo: "R", codigos: [String(t.codigo)], aoConcluir: aoAlterar }); break;
            case "estornar-baixa": estornarBaixa({ tipo: "R", codigo: t.codigo, documento: t.documento, aoConcluir: aoAlterar }); break;
            case "recibo": window.open(`${base()}/financial/receipts/recibo/${encodeURIComponent(t.codigo)}`, "_blank"); break;
            case "whatsapp": whatsapp(t); break;
            case "link-pagamento": abrirGerarLink({ origem: "RECEBER", codigo: t.codigo, subtitulo: titulo(t), aoAlterar }); break;
            case "etiquetas": abrirGeracaoEtiquetas({ origem: "RECEBIMENTO", ids: [t.codigo] }); break;
            case "linha": copiar(String(t.linha_digitavel || ""), "Linha digitável"); break;
            case "baixa":
                if (!recebido(t)) return toastr["info"]("Este título ainda não foi recebido.");
                baixa(t); break;
            case "agrupamento": agrupamento(t); break;
            case "ratear": abrirRateio({ tipo: "R", codigo: t.codigo, subtitulo: titulo(t), aoGravar: aoAlterar }); break;
            case "contabilidade": gerarContabilidade({ tipo: "R", codigo: t.codigo, criacao: !recebido(t), aoConcluir: aoAlterar }); break;
            case "gerar-faturamento": abrirFaturarRecebimento(t.codigo, { aoConcluir: aoAlterar }); break;
            case "contrato-origem": abrirContratoOrigem(t.codigo); break;
            case "anexos": abrirAnexosRegistro({ url: `/contas_receber/${encodeURIComponent(t.codigo)}/anexos`, subtitulo: titulo(t) }); break;
            case "cobranca": cobranca(t, aoAlterar); break;
            case "promessas":
                abrirPromessas({ codigo: t.cliente && typeof t.cliente === "object" ? t.cliente.codigo : t.cliente, nome: nomeCliente(t) }, aoAlterar); break;
            case "tarefa": abrirTarefa({ tipo: "R", codigos: [t.codigo], subtitulo: titulo(t), aoConcluir: aoAlterar }); break;
            case "faturamento":
                if (!t.cad_nf && !(t.nota && t.nota.codigo)) return toastr["info"]("Este título foi lançado manualmente; não tem faturamento de origem.");
                location.href = `${base()}/financial/billings/view/${encodeURIComponent(t.cad_nf || t.nota.codigo)}`; break;
            case "historico-cliente": {
                const c = t.cliente && typeof t.cliente === "object" ? t.cliente.codigo : t.cliente;
                if (!c) return toastr["info"]("Título sem cliente.");
                window.open(`${base()}/general/clients/view/${encodeURIComponent(c)}`, "_blank");
                break;
            }
            case "duplicar": duplicar(t); break;
            case "agrupar":
                if (recebido(t) || t.situacao === "agrupado") return toastr["info"]("Só títulos em aberto e ainda não agrupados podem ser agrupados ou desmembrados.");
                abrirAgrupamento("R", t); break;
            case "cancelar-agrupamento": cancelarAgrupamento("R", t, aoAlterar); break;
            case "cancelar-desconto": cancelarDesconto(t, aoAlterar); break;
            case "estornar-cancelamento-desconto": estornarCancelamento(t, aoAlterar); break;
            case "projuris": vinculoProjuris(t, aoAlterar); break;
            default:
                if (ehCobranca(acao)) executarAcaoCobranca(acao, t, { subtitulo: titulo(t), aoAlterar });
                else if (ehSituacao(acao)) abrirSituacao({ tipo: "R", acao, codigos: [t.codigo], aoConcluir: aoAlterar });
                else if (ehCorrecao(acao)) abrirCorrecao({ tipo: "R", acao, titulo: t, aoConcluir: aoAlterar });
                else executarAcaoBanco(acao, t, aoAlterar);
                break;
        }
    });
}
