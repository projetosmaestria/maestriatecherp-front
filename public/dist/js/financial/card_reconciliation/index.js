import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../helpers/buscas/financeiro.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { itensMenu, botaoMaisAcoes } from "../../helpers/acoes_registro.js";
import { blocoHistorico } from "../../helpers/historico.js";
import { abrirImportacaoIugu } from "./importar_iugu.js";

/*
 * Financeiro > Movimentação > Conciliação de cartões (Conciliadora).
 * A API consulta a Conciliadora e localiza cada pagamento nos lançamentos de cartão (GET /conciliacao_cartao/previa);
 * a grid filtra por grupo e busca na própria tela, sem nova consulta. O clique na linha abre a prévia (painel lateral)
 * com a comparação, o histórico e o menu "Mais ações" (também na linha). Fase 3: na prévia, o vínculo
 * manual a um lançamento (candidato ou buscado) e a remoção do vínculo (POST/DELETE /conciliacao_cartao/vinculo).
 * Fase 4: "Conciliar selecionados" (só os prontos sem pendência; POST /conciliacao_cartao/conciliar) e
 * "Conciliações feitas" (lotes, itens e estorno: /conciliacao_cartao/conciliacoes).
 * Ajustes da adquirente (valor negativo, sem venda): "Lançar despesa" grava cada um como conta a pagar já baixada e
 * conciliada na conta de cartão escolhida (POST /conciliacao_cartao/ajustes/lancar); o estorno do lote desfaz.
 * Planilha da Iugu (importar_iugu.js, POST /conciliacao_cartao/arquivo): a prévia vem do arquivo (previa.origem = "iugu"),
 * sem a Conciliadora, e segue o mesmo caminho. O arquivo fica em `importacao` para reler depois de conciliar.
 */

const CHAVE_FILTROS = "conciliacao_cartoes_filtros";
const CHAVE_PAINEL = "conciliacao_cartoes";
const GRUPOS = {
    prontos: { rotulo: "Pronto para conciliar", cor: "#16a34a" },
    atencao: { rotulo: "Atenção", cor: "#d97706" },
    nao_localizados: { rotulo: "Não localizado", cor: "#dc2626" },
    ajustes: { rotulo: "Ajuste da adquirente", cor: "#7c3aed" },
    baixados: { rotulo: "Já baixado", cor: "#6b7280" },
};
const PENDENCIAS = {
    sem_plano_titulo: "o título do cartão está sem plano financeiro",
    conta_sem_taxa: "a conta movimento está sem o fornecedor, o plano financeiro ou o tipo de pagamento da taxa",
    conta_sem_antecipacao: "a conta movimento está sem o plano financeiro da antecipação",
    base_sem_campos: "a base ainda não tem os campos da Conciliadora (atualize o SAX desktop)",
};
const REGRAS = {
    pix: "PIX: data, autorização e valor",
    pix_venda: "PIX: data da venda e valor",
    pix_venda_valor: "PIX: data da venda e valor",
    pix_pagamento: "PIX: data do pagamento e valor",
    pix_pagamento_valor: "PIX: data do pagamento e valor",
    nsu_autorizacao: "NSU, autorização e parcela",
    nsu_autorizacao_valor: "NSU, autorização, parcela e valor",
    nsu_ou_autorizacao: "NSU (ou autorização, sem NSU no lançamento) e parcela",
    nsu_ou_autorizacao_valor: "NSU (ou autorização), parcela e valor",
    pix_valor: "PIX: data, autorização e valor",
    codigo_iugu: "código da fatura (no NSU ou no Controle do cartão) e parcela",
    manual: "vínculo manual",
};

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const reais = (v) => `R$ ${moeda(v)}`;
const data = (v) => (v ? v.slice(0, 10).split("-").reverse().join("/") : "");
const hojeISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const inicioDoMesISO = () => hojeISO().slice(0, 8) + "01";
const base = () => window.base_url || "";

let previa = null;
let grupoAtual = "prontos";
let tabela = null;
let empresas = [];
let painelSalvo = null;
let mostrarNoPainel = () => {};
let importacao = null; // { empresa, conta, nome, conteudo } da planilha da Iugu aberta na tela

const daIugu = () => !!previa && previa.origem === "iugu";
const fonte = () => (daIugu() ? "Iugu" : "Conciliadora");
const temConciliadora = (codigo) => empresas.some((e) => String(e.codigo) === String(codigo) && e.conciliadora);
/** O que identifica a prévia na API: a chave do arquivo importado ou o período consultado. */
const chaveDaPrevia = () => (daIugu() ? { empresa: previa.empresa, arquivo: previa.arquivo }
    : { empresa: previa.empresa, data_inicial: previa.data_inicial, data_final: previa.data_final });

function lerFiltros() {
    return {
        empresa: $("#filtro_empresa").val() || "",
        data_inicial: $("#filtro_data_inicial").val(),
        data_final: $("#filtro_data_final").val(),
        texto: $("#filtro_texto").val().trim(),
        grupo: grupoAtual,
    };
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    try {
        return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) {
        return null;
    }
}

const parcela = (i) => (i.total_parcelas ? `${i.parcela}/${i.total_parcelas}` : String(i.parcela || ""));
const documento = (l) => (l.documento ? l.documento : `Lançamento ${l.id}`);

function textoBusca(i) {
    const l = i.lancamento || (i.candidatos && i.candidatos[0]) || {};
    return [i.nsu, i.tid, i.autorizacao, i.produto, i.modalidade, i.adquirente, i.id, i.resumo_venda, i.tipo_transacao, i.observacao, l.documento, l.conta, l.cartao, l.id].join(" ").toLowerCase();
}

/** Tipo e observação do ajuste da adquirente (ex.: "Cancelamento · Ajuste Taxas e encargos"). */
const textoAjuste = (i) => [i.tipo_transacao, i.observacao].filter(Boolean).join(" · ");

function seloSituacao(i) {
    const g = GRUPOS[i.grupo] || GRUPOS.nao_localizados;
    let detalhe = "";
    if (i.vinculo_manual && i.lancamento) {
        detalhe = `<div class="grid-subtitulo"><i class="fas fa-link mr-1"></i>Vínculo manual${i.diferenca_aceita ? ` · diferença aceita de ${reais(Math.abs(i.diferenca))}` : ""}</div>`;
        if (i.pendencias) detalhe += '<div class="grid-subtitulo text-warning"><i class="fas fa-exclamation-triangle mr-1"></i>Com pendência para a baixa</div>';
    } else if (i.grupo === "prontos" && i.pendencias) detalhe = '<div class="grid-subtitulo text-warning"><i class="fas fa-exclamation-triangle mr-1"></i>Com pendência para a baixa</div>';
    else if (i.motivo === "varios_lancamentos") detalhe = `<div class="grid-subtitulo">${i.ocorrencias} lançamentos possíveis</div>`;
    else if (i.motivo === "diferenca_valor") detalhe = `<div class="grid-subtitulo">Diferença de ${reais(Math.abs(i.diferenca))}</div>`;
    else if (i.motivo === "ajuste_lancado" && i.despesa) detalhe = `<div class="grid-subtitulo">Despesa lançada · lote ${i.despesa.lote}${i.despesa.lote_estornado ? " (estornado no desktop)" : ""}</div>`;
    else if (i.motivo === "ajuste_adquirente") detalhe = `<div class="grid-subtitulo">${escapar(textoAjuste(i) || "Ajuste sem venda")}</div>`;
    else if (i.motivo === "parcela_diferente") detalhe = `<div class="grid-subtitulo">Venda localizada, sem a parcela ${i.parcela}</div>`;
    else if (i.motivo === "lancamento_disputado") detalhe = '<div class="grid-subtitulo">Mesmo lançamento de outra fatura</div>';
    else if (i.motivo === "sem_lancamento" && daIugu()) detalhe = '<div class="grid-subtitulo">Sem lançamento com este código</div>';
    else if (i.motivo === "sem_lancamento") detalhe = `<div class="grid-subtitulo">${i.pix ? "Sem lançamento com este valor e data" : "Sem lançamento com este NSU"}</div>`;
    else if (i.grupo === "baixados" && i.conciliacao_id) detalhe = `<div class="grid-subtitulo">Lote ${i.conciliacao_id}</div>`;
    return `<span class="conc-selo" style="background:${g.cor}">${g.rotulo}</span>${detalhe}`;
}

function colunaLancamento(i) {
    const l = i.lancamento || (i.candidatos && i.candidatos.length === 1 ? i.candidatos[0] : null);
    if (!l) return '<span class="text-muted">—</span>';
    const candidato = i.lancamento ? "" : '<span class="text-muted">candidato: </span>';
    const valor = Math.round(l.valor_bruto * 100) !== Math.round(i.valor_bruto * 100) ? ` · <span class="conc-difere">${reais(l.valor_bruto)}</span>` : "";
    return `<div class="grid-titulo">${candidato}${escapar(documento(l))}</div><div class="grid-subtitulo">${escapar(l.conta)} · ${escapar(l.cartao)}${valor}</div>`;
}

function htmlTabela() {
    return `
        <table id="tabela-conciliacao" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Pagamento</th>
                    <th>Cartão</th>
                    <th>NSU / Autorização</th>
                    <th class="text-right">Bruto</th>
                    <th class="text-right">Taxa</th>
                    <th class="text-right">Líquido</th>
                    <th>Lançamento no Maestria ERP</th>
                    <th>Situação</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarTabela() {
    $("#grid-conciliacao").html(htmlTabela());
    tabela = $("#tabela-conciliacao").DataTable({
        data: [],
        responsive: true,
        autoWidth: false,
        searching: true,
        dom: "rtip",
        pageLength: 50,
        order: [[1, "asc"]],
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum pagamento nesta situação", zeroRecords: "Nenhum pagamento encontrado" },
        // Seleção múltipla: a conciliação dos selecionados chega na próxima etapa
        columnDefs: [{ targets: 0, checkboxes: { selectRow: true }, orderable: false, width: "1%" }],
        select: { style: "multi", selector: "td:first-child" },
        columns: [
            { data: "id", responsivePriority: 1 },
            {
                data: (i) => `${i.data_pagamento || ""}|${i.nsu}`,
                render: (v, tipo, i) => (tipo !== "display" ? v
                    : `<div class="grid-titulo grid-numero">${data(i.data_pagamento)}</div><div class="grid-subtitulo">${[i.data_venda ? `Venda ${data(i.data_venda)}` : "", i.ajuste && !i.parcela ? "" : `parcela ${parcela(i)}`].filter(Boolean).join(" · ")}</div>`),
                responsivePriority: 1,
            },
            {
                data: (i) => i.produto || i.modalidade,
                render: (v, tipo, i) => (tipo !== "display" ? v
                    : `<div class="grid-titulo">${escapar(i.produto || i.modalidade || (i.ajuste ? i.tipo_transacao : ""))}</div><div class="grid-subtitulo">${escapar(i.adquirente)}${i.produto && i.modalidade ? ` · ${escapar(i.modalidade)}` : ""}</div>`
                        + (i.resumo_venda ? `<div class="grid-subtitulo" title="Resumo de venda">RV ${escapar(i.resumo_venda)}</div>` : "")
                        + (i.ajuste && textoAjuste(i) ? `<div class="grid-subtitulo">${escapar(textoAjuste(i))}</div>` : "")),
                responsivePriority: 4,
            },
            {
                data: "nsu",
                render: (v, tipo, i) => (tipo !== "display" ? v
                    : `<div class="grid-numero"${daIugu() ? ` title="${escapar(i.tid)}"` : ""}>${escapar(i.nsu || "—")}</div><div class="grid-subtitulo grid-numero">${escapar(i.autorizacao)}</div>`),
                responsivePriority: 5,
            },
            { data: "valor_bruto", className: "text-right grid-numero", render: (v, tipo) => (tipo === "display" ? moeda(v) : v), responsivePriority: 2 },
            {
                data: "valor_taxa", className: "text-right",
                render: (v, tipo, i) => (tipo !== "display" ? v : `<div class="grid-numero">${moeda(v)}</div><div class="grid-subtitulo grid-numero">${moeda(i.taxa)}%</div>`),
                responsivePriority: 7,
            },
            { data: "valor_liquido", className: "text-right grid-numero", render: (v, tipo) => (tipo === "display" ? moeda(v) : v), responsivePriority: 6 },
            { data: (i) => (i.lancamento ? documento(i.lancamento) : ""), render: (v, tipo, i) => (tipo !== "display" ? v : colunaLancamento(i)), responsivePriority: 8 },
            { data: "grupo", render: (v, tipo, i) => (tipo !== "display" ? v : seloSituacao(i)), responsivePriority: 3 },
            {
                data: null, orderable: false, className: "text-right text-nowrap", responsivePriority: 2,
                render: (v, tipo, i) => (tipo !== "display" ? "" : `<div class="btn-group">
                    <button type="button" class="btn btn-sm btn-light border" data-acao-conc="ver" data-codigo="${escapar(i.id)}" title="Ver a comparação com o lançamento"><i class="fas fa-eye mr-1"></i>Ver</button>
                    ${botaoMaisAcoes(menuAcoes(i))}</div>`),
            },
        ],
    });

    // Clique na linha abre a prévia; a caixa de seleção mantém o próprio comportamento. A prévia aberta antes volta
    // quando os pagamentos chegarem (mostrarPrevia): aqui ainda não há nada para mostrar
    painelSalvo = painel.salvo();
    try { sessionStorage.removeItem(`painel_detalhe_${CHAVE_PAINEL}`); } catch (e) { /* armazenamento indisponível */ }
    mostrarNoPainel = ligarPreviaGrid({
        painel, container: "#grid-conciliacao", grid: "#tabela-conciliacao", tabela: () => tabela, chaveLinha: (i) => i.id, abrir: () => {},
    }).mostrar;
}

function linhaComparacao(rotulo, conciliadora, sax, difere = false) {
    return `<tr><th>${rotulo}</th><td>${conciliadora}</td><td class="${difere ? "conc-difere" : ""}">${sax}</td></tr>`;
}

function tabelaComparacao(i, l) {
    const igual = (a, b) => String(a ?? "").replace(/^0+(?=\d)/, "").toLowerCase() === String(b ?? "").replace(/^0+(?=\d)/, "").toLowerCase();
    return `
        <table class="table table-sm conc-comparacao mb-2">
            <thead><tr><th></th><th>${fonte()}</th><th>Maestria ERP (lançamento ${l ? l.id : "—"})</th></tr></thead>
            <tbody>
                ${daIugu() ? linhaComparacao("Código da fatura", escapar(i.tid || "—"), l ? `NSU ${escapar(l.nsu || "—")}${l.controle ? `<br>Controle ${escapar(l.controle)}` : ""}` : "—")
        : linhaComparacao("NSU", escapar(i.nsu || "—"), l ? escapar(l.nsu || "—") : "—", l && !igual(i.nsu, l.nsu))}
                ${daIugu() ? "" : linhaComparacao("Autorização", escapar(i.autorizacao || "—"), l ? escapar(l.autorizacao || "—") : "—", l && !igual(i.autorizacao, l.autorizacao))}
                ${linhaComparacao("Parcela", parcela(i), l ? String(l.parcela) : "—", l && Number(l.parcela) !== (i.parcela || 1))}
                ${linhaComparacao("Valor bruto", reais(i.valor_bruto), l ? reais(l.valor_bruto) : "—", l && Math.round(l.valor_bruto * 100) !== Math.round(i.valor_bruto * 100))}
                ${linhaComparacao("Data", `${i.data_venda ? `Venda ${data(i.data_venda)}<br>` : ""}Pagamento ${data(i.data_pagamento)}`, l ? `Lançamento ${data(l.data_lancamento)}<br>Crédito ${data(l.data_credito)}` : "—")}
                ${linhaComparacao("Cartão", `${escapar(i.produto || i.modalidade)}<br><small>${escapar(i.adquirente)}</small>`, l ? `${escapar(l.cartao)}<br><small>Conta ${l.conta_id} - ${escapar(l.conta)}</small>` : "—")}
                ${l ? linhaComparacao("Título", "", `${escapar(documento(l))}${l.conta_receber_id ? ` <small class="text-muted">(conta a receber ${l.conta_receber_id})</small>` : ""}${l.baixado ? '<br><span class="badge badge-secondary">baixado</span>' : ""}`) : ""}
            </tbody>
        </table>`;
}

const botaoVincular = (l) => (l.baixado ? "" : `<button type="button" class="btn btn-sm btn-outline-primary ml-2 conc-vincular" data-mov="${l.id}"><i class="fas fa-link mr-1"></i>Vincular a este lançamento</button>`);

const itemDaPrevia = (id) => (previa ? previa.itens.find((i) => String(i.id) === String(id)) : null);
const mostrarDetalhe = (i) => mostrarNoPainel(i.id);

/** Menu "Mais ações" do pagamento (linha da grid e rodapé da prévia). O que não vale para ele aparece com o motivo. */
function menuAcoes(i, { previaAberta = false } = {}) {
    const abertos = i.lancamento ? [] : (i.candidatos || []).filter((l) => !l.baixado);
    const l = i.lancamento;
    const baixado = i.ja_baixado || i.grupo === "baixados";
    let semVinculo = "";
    if (i.despesa) semVinculo = `O ajuste já foi lançado como despesa no lote ${i.despesa.lote}. Para desfazer, estorne o lote em "Conciliações feitas".`;
    else if (baixado) semVinculo = 'O pagamento já está baixado. Para desfazer, estorne o lote em "Conciliações feitas".';
    else if (l && !i.vinculo_manual) semVinculo = "O lançamento já foi localizado pelas regras automáticas.";
    const vinculo = [];
    if (abertos.length === 1 && !semVinculo) vinculo.push(["vincular", "fa-link", i.motivo === "diferenca_valor" ? "Aceitar a diferença e vincular" : "Vincular ao lançamento encontrado"]);
    vinculo.push(["buscar", "fa-search", i.vinculo_manual ? "Trocar lançamento..." : "Buscar outro lançamento...", { indisponivel: semVinculo }]);
    vinculo.push(["desvincular", "fa-unlink", "Remover vínculo manual...", { indisponivel: i.vinculo_manual ? semVinculo : "O pagamento não tem vínculo manual." }]);
    const lote = i.conciliacao_id || (i.despesa && i.despesa.lote);
    return itensMenu([
        ["Pagamento", previaAberta ? [] : [["ver", "fa-eye", "Ver comparação e histórico"]]],
        ["Vínculo", vinculo],
        ["Ajuste da adquirente", i.ajuste || i.grupo === "ajustes" ? [["lancar", "fa-file-invoice-dollar", "Lançar como despesa...", { indisponivel: podeLancarAjuste(i) ? "" : semVinculo || "O pagamento está vinculado a um lançamento de cartão." }]] : []],
        ["Abrir", [
            ["titulo", "fa-file-invoice", "Título a receber", { permissao: "receber", indisponivel: l && l.conta_receber_id ? "" : "O pagamento não tem título a receber ligado a ele." }],
            ["cartao", "fa-credit-card", "Cartão recebido", { permissao: "cartoes", indisponivel: l ? "" : "Nenhum lançamento de cartão ligado a este pagamento." }],
            ...(i.despesa ? [["pagar", "fa-file-invoice-dollar", "Conta a pagar da despesa", { permissao: "pagar" }]] : []),
            ...(lote ? [["lote", "fa-history", `Itens do lote ${lote}`]] : []),
        ]],
    ], { atributo: "acao-conc", codigo: i.id });
}

function executarAcao(acao, i) {
    const abrir = (rota) => window.open(`${base()}/${rota}`, "_blank"); // outra aba: a planilha da Iugu aberta aqui não se perde
    switch (acao) {
        case "ver": return mostrarDetalhe(i);
        case "vincular": return vincular(i, i.candidatos.find((l) => !l.baixado).id);
        case "buscar": return buscarLancamento(i);
        case "desvincular": return desvincular(i);
        case "lancar": return lancarAjustes([i]);
        case "titulo": return abrir(`financial/receipts/view/${i.lancamento.conta_receber_id}`);
        case "cartao": return abrir(`financial/received_cards?lancamento=${i.lancamento.id}`);
        case "pagar": return abrir(`financial/payments/view/${i.despesa.ct_pagar}`);
        case "lote": return verItensLote(i.conciliacao_id || i.despesa.lote, false);
        default: return null;
    }
}

/** Conteúdo da prévia do pagamento: totais, comparação com o lançamento, o que falta e o histórico. */
function desenharDetalhe(i) {
    const g = GRUPOS[i.grupo] || GRUPOS.nao_localizados;
    const partes = [];
    const totais = `<p class="small text-left mb-2">Taxa ${moeda(i.taxa)}% = <b>${reais(i.valor_taxa)}</b>${i.outras_despesas ? ` · outras despesas ${reais(i.outras_despesas)}` : ""}${i.valor_antecipacao ? ` · antecipação ${reais(i.valor_antecipacao)}` : ""} · líquido <b>${reais(i.valor_liquido)}</b></p>`;
    const acoes = [];
    if (i.lancamento) {
        partes.push(`<p class="text-left small mb-2">Localizado por ${escapar(REGRAS[i.regra] || i.regra || "vínculo já gravado")}${i.conciliacao_id ? ` (conciliado no lote ${i.conciliacao_id})` : ""}.</p>`);
        if (i.diferenca_aceita) {
            partes.push(`<div class="alert alert-info small text-left py-2">A diferença de <b>${reais(Math.abs(i.diferenca))}</b> no valor bruto, acima da margem aceita, foi aceita ao fazer o vínculo manual.</div>`);
        }
        partes.push(tabelaComparacao(i, i.lancamento));
        if (i.pendencias) {
            const conta = i.lancamento.conta_id;
            const itens = i.pendencias.map((p) => `<li>${escapar(PENDENCIAS[p] || p)}${p.startsWith("conta_") ? ` — <a href="${base()}/financial/movement_accounts/edit/${conta}#conciliadora" target="_blank">configurar a conta ${conta}</a>` : ""}</li>`);
            partes.push(`<div class="alert alert-warning small text-left py-2"><b>Para conciliar este pagamento:</b><ul class="mb-0 pl-3">${itens.join("")}</ul></div>`);
        }
        if (i.vinculo_manual && !i.ja_baixado) {
            acoes.push(`<button type="button" class="btn btn-sm btn-outline-secondary" data-acao-conc="buscar" data-codigo="${escapar(i.id)}"><i class="fas fa-search mr-1"></i>Trocar lançamento</button>`);
            acoes.push(`<button type="button" class="btn btn-sm btn-outline-danger" data-acao-conc="desvincular" data-codigo="${escapar(i.id)}"><i class="fas fa-unlink mr-1"></i>Remover vínculo manual</button>`);
        }
    } else if (i.despesa) {
        const d = i.despesa;
        partes.push(`<p class="text-left small">Ajuste da adquirente${textoAjuste(i) ? ` (<b>${escapar(textoAjuste(i))}</b>)` : ""} lançado como despesa no <b>lote ${d.lote}</b>: conta a pagar <b>${d.ct_pagar}</b>${d.documento ? ` (${escapar(d.documento)})` : ""} de ${reais(d.valor)}, já baixada e conciliada em ${data(d.data)} na conta ${d.conta_id} - ${escapar(d.conta)}. Para desfazer, estorne o lote em "Conciliações feitas".</p>`);
        if (d.lote_estornado) {
            partes.push(`<div class="alert alert-warning small text-left py-2">O lote ${d.lote} foi estornado no SAX desktop, que não exclui as despesas de ajuste: a conta a pagar ${d.ct_pagar} continua lançada. Para lançar este ajuste de novo, estorne a baixa e exclua essa conta a pagar no SAX desktop.</div>`);
        }
    } else {
        if (i.motivo === "ajuste_adquirente") {
            partes.push(`<p class="text-left small">Ajuste lançado pela adquirente${textoAjuste(i) ? ` (<b>${escapar(textoAjuste(i))}</b>)` : ""}, sem venda nem NSU: não há lançamento de cartão para conciliar. Costuma ser uma cobrança mensal por maquininha (cada cobrança é um registro diferente). Lance-o como despesa na conta de cartão (conta a pagar já baixada e conciliada) ou, se ele corresponde a um lançamento do Maestria ERP, busque-o e faça o vínculo.</p>`);
            partes.push(tabelaComparacao(i, null));
            acoes.push(`<button type="button" class="btn btn-sm btn-primary" data-acao-conc="lancar" data-codigo="${escapar(i.id)}"><i class="fas fa-file-invoice-dollar mr-1"></i>Lançar como despesa</button>`);
        } else if (i.motivo === "sem_lancamento" && i.pix) {
            partes.push('<p class="text-left small">Nenhum lançamento de cartão desta empresa tem este valor bruto na data da venda nem na do pagamento do PIX (quando a Conciliadora informa o terminal, ele também precisa ser igual à autorização do lançamento; lançamentos já conciliados com outro pagamento não entram). Confira se a venda foi lançada no Maestria ERP, ou busque o lançamento e faça o vínculo.</p>');
            partes.push(tabelaComparacao(i, null));
        } else if (i.motivo === "sem_lancamento" && daIugu()) {
            partes.push('<p class="text-left small">Nenhum lançamento desta conta tem o código desta fatura (inteiro ou os 6 primeiros caracteres ou mais) no NSU nem no Controle do cartão. Confira se a venda foi lançada no Maestria ERP com o código da Iugu, ou busque o lançamento e faça o vínculo.</p>');
            partes.push(tabelaComparacao(i, null));
        } else if (i.motivo === "lancamento_disputado") {
            partes.push('<p class="text-left small">O lançamento abaixo também serve para outra fatura desta planilha, porque os dois códigos começam igual. Confira de qual delas ele é e faça o vínculo.</p>');
            partes.push(tabelaComparacao(i, i.candidatos[0]));
            acoes.push(`<button type="button" class="btn btn-sm btn-primary conc-vincular" data-mov="${i.candidatos[0].id}"><i class="fas fa-link mr-1"></i>É desta fatura: vincular</button>`);
        } else if (i.motivo === "sem_lancamento") {
            partes.push('<p class="text-left small">Nenhum lançamento de cartão desta empresa tem este NSU (ou, nos lançamentos sem NSU, esta autorização) com a mesma parcela. Confira se a venda foi lançada no Maestria ERP e se o NSU e a autorização foram digitados como no comprovante, ou busque o lançamento e faça o vínculo.</p>');
            partes.push(tabelaComparacao(i, null));
        } else if (i.motivo === "diferenca_valor") {
            const l = i.candidatos[0];
            partes.push(`<p class="text-left small">Há um lançamento com o mesmo ${daIugu() ? "código" : "NSU"} e parcela, mas o valor bruto difere em <b>${reais(Math.abs(i.diferenca))}</b>, acima da margem aceita${daIugu() ? ` (${reais(previa.margem)})` : " na integração"}. Confira o valor lançado no Maestria ERP. Se ele estiver certo, vincule para aceitar a diferença.</p>`);
            partes.push(tabelaComparacao(i, l));
            if (!l.baixado) acoes.push(`<button type="button" class="btn btn-sm btn-primary conc-vincular" data-mov="${l.id}"><i class="fas fa-check mr-1"></i>Aceitar a diferença e vincular</button>`);
            else partes.push('<p class="text-left small">Esse lançamento já está baixado e não pode receber este pagamento. Se a venda foi lançada com outro NSU, use "Buscar outro lançamento".</p>');
        } else if (i.motivo === "varios_lancamentos" || i.motivo === "parcela_diferente") {
            const todosBaixados = (i.candidatos || []).every((l) => l.baixado);
            const porque = i.motivo === "parcela_diferente" ? `A venda com este código está no Maestria ERP, mas sem a parcela ${parcela(i)}.`
                : `${i.ocorrencias} lançamentos têm ${daIugu() ? "este código e parcela" : i.pix ? "este valor na mesma data" : "este NSU (ou autorização) e parcela"}, e o valor não decide entre eles.`;
            partes.push(`<p class="text-left small">${porque} ${todosBaixados ? "Todos já estão baixados, então nenhum pode receber este pagamento: se a venda foi lançada com outro NSU, use \"Buscar outro lançamento\"." : "Escolha o certo:"}</p>`);
            partes.push(`<ul class="list-unstyled text-left small mb-2">${(i.candidatos || []).map((l) => `<li class="d-flex flex-wrap align-items-center justify-content-between border-bottom py-1"><span>${escapar(documento(l))} · ${escapar(l.conta)} · ${escapar(l.cartao)} · aut. ${escapar(l.autorizacao || "—")} · parcela ${l.parcela} · <b>${reais(l.valor_bruto)}</b> · lançado em ${data(l.data_lancamento)}${l.baixado ? " · baixado" : ""}</span>${botaoVincular(l)}</li>`).join("")}</ul>`);
        }
        acoes.push(`<button type="button" class="btn btn-sm btn-outline-secondary" data-acao-conc="buscar" data-codigo="${escapar(i.id)}"><i class="fas fa-search mr-1"></i>Buscar outro lançamento</button>`);
    }
    return {
        titulo: `<span class="conc-selo" style="background:${g.cor}">${g.rotulo}</span> <span class="grid-numero">${reais(i.valor_bruto)}</span>`,
        subtitulo: [`Pagamento de ${data(i.data_pagamento)}`, escapar(i.produto || i.modalidade || ""), i.nsu ? `NSU ${escapar(i.nsu)}` : ""].filter(Boolean).join(" · "),
        corpo: `<div class="pt-2">${totais}${partes.join("")}</div>
            <p class="text-muted small mb-0">${daIugu() ? "Referência na Iugu" : "ID na Conciliadora"}: ${escapar(daIugu() ? i.id.replace("IUGU:", "") : i.id)}${i.id_pagamento ? ` · pagamento ${escapar(i.id_pagamento)}` : ""}${i.resumo_venda ? ` · resumo de venda ${escapar(i.resumo_venda)}` : ""}</p>
            ${blocoHistorico({ endpoint: "/conciliacao_cartao/historico", parametros: { empresa: previa.empresa, id: i.id } })}`,
        rodape: `${acoes.join("")}
            <div class="btn-group dropup w-100">
                <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                <div class="dropdown-menu w-100 menu-acoes-registro">${menuAcoes(i, { previaAberta: true })}</div>
            </div>`,
    };
}

const painel = criarPainelDetalhe({
    chave: CHAVE_PAINEL,
    carregar: async (id) => {
        const i = itemDaPrevia(id);
        if (!i) throw { status: 404, mensagem: "Este pagamento não está na consulta atual." };
        return i;
    },
    desenhar: desenharDetalhe,
});
painel.elemento.on("click", ".conc-vincular", function () {
    const i = itemDaPrevia(painel.atual());
    if (i) vincular(i, Number($(this).data("mov")));
});
$(document).on("click", "[data-acao-conc]", function (e) {
    e.preventDefault();
    const i = itemDaPrevia($(this).attr("data-codigo"));
    if (i) executarAcao($(this).attr("data-acao-conc"), i);
});

/** Troca o item na prévia da tela pelo devolvido pela API, atualiza grupos e grid e reabre a prévia dele. */
function aplicarItem(r, mensagem) {
    const pos = previa.itens.findIndex((x) => x.id === r.dados.item.id);
    if (pos >= 0) previa.itens[pos] = r.dados.item;
    previa.resumo = r.dados.resumo;
    mostrarGrupos();
    filtrarGrid();
    toastr.success(mensagem);
    mostrarDetalhe(r.dados.item);
}

async function vincular(i, movimento) {
    const r = await api_requisicao("POST", "/conciliacao_cartao/vinculo", { empresa: previa.empresa, id: i.id, movimento_cartao_id: movimento });
    if (!r.ok) return avisarErroApi(r, "Não foi possível vincular");
    aplicarItem(r, "Vínculo gravado.");
}

async function desvincular(i) {
    const ok = await Swal.fire({
        icon: "question", title: "Remover o vínculo manual?",
        text: `O pagamento volta a ser localizado pelas regras automáticas (${daIugu() ? "código da fatura e parcela" : "NSU, autorização, parcela e valor"}).`,
        showCancelButton: true, confirmButtonText: "Remover vínculo", cancelButtonText: "Voltar", confirmButtonColor: "#dc3545",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/conciliacao_cartao/vinculo?${new URLSearchParams({ empresa: previa.empresa, id: i.id })}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível remover o vínculo");
    aplicarItem(r, "Vínculo removido.");
}

function buscarLancamento(i) {
    abrirBusca({
        titulo: `Lançamento do pagamento de ${reais(i.valor_bruto)} (NSU ${i.nsu || "—"}, parcela ${parcela(i)})`,
        endpoint: "/conciliacao_cartao/candidatos",
        params: { empresa: previa.empresa, id: i.id },
        placeholder: "NSU, autorização, documento ou valor (ex.: 150,00)",
        filtros: [{
            nome: "escopo", rotulo: "Empresas", padrao: "empresa",
            opcoes: [{ valor: "empresa", texto: "Desta empresa" }, { valor: "todas", texto: "Todas as minhas" }],
        }],
        item: (l) => ({
            codigo: l.id,
            titulo: `${documento(l)} · ${reais(l.valor_bruto)}`,
            subtitulo: `${l.conta} · ${l.cartao}`,
            detalhes: [
                { icone: "fa-hashtag", texto: `NSU ${l.nsu || "—"} · aut. ${l.autorizacao || "—"} · parcela ${l.parcela}` },
                { icone: "fa-calendar", texto: `Lançado em ${data(l.data_lancamento)} · crédito ${data(l.data_credito)}` },
            ],
            selo: l.em_uso ? { texto: l.em_uso === "vinculo_manual" ? "Vinculado a outro pagamento" : "Localizado para outro pagamento", cor: "warning" }
                : Math.round(l.valor_bruto * 100) === Math.round(i.valor_bruto * 100) ? { texto: "Mesmo valor", cor: "success" } : null,
        }),
        aoSelecionar: (l) => vincular(i, l.id),
    });
}

// ---------- Fase 4: conciliar e estornar ----------

const podeConciliar = (i) => i && i.grupo === "prontos" && !i.pendencias;

function selecionados() {
    if (!previa || !tabela) return [];
    const ids = new Set(tabela.column(0).checkboxes.selected().toArray().map(String));
    return previa.itens.filter((i) => ids.has(String(i.id)));
}

function atualizarBotaoConciliar() {
    const marcados = selecionados();
    const aptos = marcados.filter(podeConciliar).length;
    $("#btnConciliar").prop("disabled", aptos === 0)
        .html(`<i class="fas fa-check-double mr-1"></i> Conciliar${aptos ? ` (${aptos})` : " selecionados"}`);
    // "Lançar despesa": no grupo dos ajustes (ou quando há ajustes marcados em "Todos")
    const ajustes = marcados.filter(podeLancarAjuste).length;
    $("#btnLancarAjustes").toggleClass("d-none", !(grupoAtual === "ajustes" || ajustes > 0)).prop("disabled", ajustes === 0)
        .html(`<i class="fas fa-file-invoice-dollar mr-1"></i> Lançar despesa${ajustes ? ` (${ajustes})` : ""}`);
}

async function conciliarSelecionados() {
    const marcados = selecionados();
    const aptos = marcados.filter(podeConciliar);
    if (!aptos.length) return;
    const soma = (campo) => aptos.reduce((t, i) => t + (Number(i[campo]) || 0), 0);
    const ignorados = marcados.length - aptos.length;
    const ok = await Swal.fire({
        icon: "question",
        title: `Conciliar ${aptos.length} pagamento(s)?`,
        html: `<p class="text-left small mb-2">Para cada pagamento: crédito do valor bruto na conta movimento (já conciliado na data do pagamento), contas a pagar da taxa e da antecipação já baixadas, e a baixa do lançamento de cartão — como a conciliação do SAX desktop.</p>
            <table class="table table-sm small mb-2"><tbody>
                <tr><th class="text-left">Valor bruto</th><td class="text-right">${reais(soma("valor_bruto"))}</td></tr>
                <tr><th class="text-left">Taxas</th><td class="text-right">${reais(soma("valor_taxa"))}</td></tr>
                <tr><th class="text-left">Antecipação</th><td class="text-right">${reais(soma("valor_antecipacao"))}</td></tr>
                <tr><th class="text-left">Valor líquido</th><td class="text-right"><b>${reais(soma("valor_liquido"))}</b></td></tr>
            </tbody></table>
            ${ignorados ? `<p class="text-left small text-warning mb-0"><i class="fas fa-exclamation-triangle mr-1"></i>${ignorados} selecionado(s) não estão prontos ou têm pendência e ficam de fora.</p>` : ""}`,
        showCancelButton: true,
        confirmButtonText: "Conciliar",
        cancelButtonText: "Voltar",
        confirmButtonColor: "#16a34a",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("POST", "/conciliacao_cartao/conciliar", {
        ...chaveDaPrevia(), ids: aptos.map((i) => i.id),
    });
    if (!r.ok) {
        if (r.status === 409 || r.status === 422) {
            await Swal.fire({ icon: "warning", title: "Nada foi conciliado", text: r.mensagem });
            return consultar(true);
        }
        return avisarErroApi(r, "Não foi possível conciliar");
    }
    await Swal.fire({ icon: "success", title: "Conciliação gravada", text: r.mensagem, confirmButtonColor: "#06afa8" });
    consultar(true);
}

// ---------- Ajustes da adquirente lançados como despesa ----------

const podeLancarAjuste = (i) => i && i.grupo === "ajustes" && !i.despesa;

function semPermissaoLancar() {
    const aviso = $(".tela").attr("data-aviso-lancar");
    if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return !!aviso;
}

function configuracaoConta(c) {
    if (!c) return "";
    if (!c.taxa_configurada) {
        const falta = [c.fornecedor_id ? "" : "fornecedor", c.plano_id ? "" : "plano financeiro", c.tipo_pagamento_id ? "" : "tipo de pagamento"].filter(Boolean).join(", ");
        return `<div class="alert alert-warning small text-left py-2 mb-0"><i class="fas fa-exclamation-triangle mr-1"></i>A conta ${c.id} está sem ${escapar(falta)} da taxa do cartão, que a despesa usa. <a href="${base()}/financial/movement_accounts/edit/${c.id}#conciliadora" target="_blank">Configurar a conta ${c.id}</a> e depois escolha-a de novo.</div>`;
    }
    const linha = (rotulo, valor, codigo) => `<div class="d-flex justify-content-between border-bottom py-1" style="gap:.5rem"><span class="text-muted">${rotulo}</span><span class="text-right" style="overflow-wrap:anywhere">${escapar(valor || "—")}${codigo ? ` <small class="text-muted">(${codigo})</small>` : ""}</span></div>`;
    return `<div class="small text-left">${linha("Fornecedor", c.fornecedor, c.fornecedor_id)}${linha("Tipo de pagamento", c.tipo_pagamento, c.tipo_pagamento_id)}</div>`;
}

/** Campo de busca (texto só leitura + lupa) do plano financeiro e do centro de custo da janela de lançamento. */
const campoBusca = (id, rotulo, ajuda) => `
    <div class="form-group mb-2">
        <label for="${id}" class="mb-1">${rotulo}</label>
        <div class="input-group">
            <input type="text" id="${id}" class="form-control" readonly style="cursor:pointer;background:#fff">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="${id}" aria-label="Buscar ${rotulo.toLowerCase()}"><i class="fas fa-search"></i></button></div>
        </div>
        <small class="ajuda">${ajuda}</small>
    </div>`;

/**
 * Janela de lançamento: quantidade, total, conta de cartão (com a configuração da taxa), plano financeiro e centro de
 * custo (vêm os da taxa da conta e podem ser trocados só neste lançamento) e confirmação.
 * Modal Bootstrap (não Swal) para o modal de busca do plano e do centro abrir por cima dele.
 */
async function lancarAjustes(lista) {
    const aptos = (lista || selecionados()).filter(podeLancarAjuste);
    if (!aptos.length || semPermissaoLancar()) return;
    const params = new URLSearchParams({ empresa: previa.empresa, data_inicial: previa.data_inicial, data_final: previa.data_final });
    const rc = await api_requisicao("GET", `/conciliacao_cartao/ajustes/contas?${params}`);
    if (!rc.ok) return avisarErroApi(rc, "Não foi possível listar as contas de cartão");
    const contas = rc.dados.data || [];
    if (!contas.length) {
        return Swal.fire({ icon: "warning", title: "Nenhuma conta de cartão", text: "Nenhuma conta movimento ativa desta empresa tem cartões cadastrados.", confirmButtonColor: "#06afa8" });
    }
    const total = aptos.reduce((t, i) => t + Math.abs(Number(i.valor_bruto) || 0), 0);
    const porId = new Map(contas.map((c) => [String(c.id), c]));

    $("#modal-lancar-ajustes").remove();
    $("body").append(`
        <div class="modal fade" id="modal-lancar-ajustes" tabindex="-1" role="dialog" aria-labelledby="titulo_lancar_ajustes" aria-hidden="true">
            <div class="modal-dialog modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title" id="titulo_lancar_ajustes">Lançar ${aptos.length} ajuste(s) como despesa</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <p class="small mb-2">Cada ajuste vira uma conta a pagar já baixada e conciliada na conta de cartão, pelo valor do ajuste e na data do pagamento, com o fornecedor e o tipo de pagamento da taxa da conta — como a taxa na conciliação. O plano financeiro e o centro de custo vêm os da conta e podem ser trocados só neste lançamento. O estorno do lote (em "Conciliações feitas") desfaz.</p>
                        <table class="table table-sm small mb-2"><tbody>
                            <tr><th>Ajustes</th><td class="text-right">${aptos.length}</td></tr>
                            <tr><th>Total das despesas</th><td class="text-right"><b>${reais(total)}</b></td></tr>
                        </tbody></table>
                        <div class="form-group mb-2">
                            <label for="conc_conta_ajuste" class="mb-1">Conta de cartão</label>
                            <select id="conc_conta_ajuste" class="form-control">${contas.map((c) => `<option value="${c.id}">${c.id} - ${escapar(c.nome)}${c.taxa_configurada ? "" : " (sem a taxa configurada)"}</option>`).join("")}</select>
                        </div>
                        <div id="conc_conta_config" class="mb-2"></div>
                        <div id="conc_escolhas">
                            ${campoBusca("conc_plano_ajuste", "Plano financeiro", "Vem o plano da taxa da conta. Troque se estas despesas forem de outro plano.")}
                            ${campoBusca("conc_centro_ajuste", "Centro de custo", "Vem o centro da taxa da conta. Pode ficar sem centro.")}
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-light border" data-dismiss="modal">Voltar</button>
                        <button type="button" class="btn btn-primary" id="conc_confirmar_ajustes"><i class="fas fa-file-invoice-dollar mr-1"></i>Lançar despesa</button>
                    </div>
                </div>
            </div>
        </div>`);
    const $m = $("#modal-lancar-ajustes");
    const escolha = { plano: null, centro: null }; // { codigo, texto } escolhidos; null = o da conta
    const contaAtual = () => porId.get(String($("#conc_conta_ajuste").val()));
    const mostrar = () => {
        const c = contaAtual();
        $("#conc_conta_config").html(configuracaoConta(c));
        const ok = !!(c && c.taxa_configurada);
        $("#conc_escolhas").toggle(ok);
        $("#conc_confirmar_ajustes").prop("disabled", !ok);
        if (!c) return;
        const plano = escolha.plano || (c.plano_id ? { codigo: c.plano_id, texto: `${c.plano_id} - ${c.plano}` } : null);
        const centro = escolha.centro || (c.centro_id ? { codigo: c.centro_id, texto: `${c.centro_id} - ${c.centro}` } : { codigo: 0, texto: "" });
        $("#conc_plano_ajuste").val(plano ? plano.texto : "").data("codigo", plano ? plano.codigo : 0);
        $("#conc_centro_ajuste").val(centro.texto).data("codigo", centro.codigo).attr("placeholder", "Sem centro de custo");
    };
    const buscar = (campo) => {
        if (campo === "conc_plano_ajuste") {
            abrirBusca({
                ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro das despesas", params: { tipo: "O" } }),
                aoSelecionar: (r) => { escolha.plano = { codigo: Number(r.codigo), texto: textoPlanoFinanceiro(r) }; mostrar(); },
            });
        } else {
            abrirBusca({
                ...configBuscaCentroCusto({ titulo: "Centro de custo das despesas" }),
                aoSelecionar: (r) => { escolha.centro = { codigo: Number(r.codigo), texto: textoCentroCusto(r) }; mostrar(); },
                aoLimpar: () => { escolha.centro = { codigo: 0, texto: "" }; mostrar(); },
                temValor: () => Number($("#conc_centro_ajuste").data("codigo")) > 0,
            });
        }
    };
    if (daIugu() && porId.has(String(previa.conta.id))) $("#conc_conta_ajuste").val(String(previa.conta.id));
    else if (rc.dados.padrao) $("#conc_conta_ajuste").val(String(rc.dados.padrao));
    $("#conc_conta_ajuste").on("change", () => { escolha.plano = null; escolha.centro = null; mostrar(); });
    $m.on("click", "[data-busca]", function () { buscar($(this).data("busca")); });
    $m.on("click", "#conc_plano_ajuste, #conc_centro_ajuste", function () { buscar(this.id); });
    mostrar();

    const valor = await new Promise((resolver) => {
        let escolhido = null;
        $("#conc_confirmar_ajustes").on("click", () => {
            const plano = Number($("#conc_plano_ajuste").data("codigo")) || 0;
            if (!plano) {
                $("#conc_plano_ajuste").addClass("is-invalid");
                return Swal.fire({ icon: "warning", title: "Escolha o plano financeiro", text: "Informe o plano financeiro das despesas.", confirmButtonColor: "#06afa8" });
            }
            escolhido = { conta: Number($("#conc_conta_ajuste").val()) || 0, plano, centro: Number($("#conc_centro_ajuste").data("codigo")) || 0 };
            $m.modal("hide");
        });
        $m.on("hidden.bs.modal", () => { $m.remove(); resolver(escolhido); });
        $m.modal("show");
    });
    if (!valor || !valor.conta) return;
    const r = await api_requisicao("POST", "/conciliacao_cartao/ajustes/lancar", {
        ...chaveDaPrevia(), ids: aptos.map((i) => i.id),
        conta: valor.conta, plano: valor.plano, centro: valor.centro,
    });
    if (!r.ok) {
        if (r.status === 409 || r.status === 422) {
            const conta = r.dados && r.dados.configurar ? `<p class="small mb-0"><a href="${base()}/financial/movement_accounts/edit/${r.dados.conta}#conciliadora" target="_blank">Configurar a conta ${r.dados.conta}</a></p>` : "";
            await Swal.fire({ icon: "warning", title: "Nenhum ajuste foi lançado", html: `<p>${escapar(r.mensagem)}</p>${conta}`, confirmButtonColor: "#06afa8" });
            if (r.status === 409) consultar(true);
            return;
        }
        return avisarErroApi(r, "Não foi possível lançar os ajustes");
    }
    await Swal.fire({ icon: "success", title: "Despesas lançadas", text: r.mensagem, confirmButtonColor: "#06afa8" });
    consultar(true);
}

const SITUACAO_LOTE = { PROCESSADO: ["Processado", "success"], ESTORNADO: ["Estornado", "secondary"] };

async function abrirConciliacoes() {
    const empresa = $("#filtro_empresa").val();
    if (!empresa) return;
    const r = await api_requisicao("GET", `/conciliacao_cartao/conciliacoes?empresa=${encodeURIComponent(empresa)}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível listar as conciliações");
    const lotes = r.dados.data || [];
    const linhas = lotes.map((l) => {
        const [rotulo, cor] = SITUACAO_LOTE[l.status] || [l.status, "secondary"];
        return `<li class="d-flex flex-wrap align-items-center justify-content-between border-bottom py-2" style="gap:.5rem">
            <span class="text-left"><b>Lote ${l.id}</b> <span class="badge badge-${cor}">${rotulo}</span>${l.tipo === "ajustes" ? ' <span class="conc-selo" style="background:#7c3aed">Ajustes da adquirente</span>' : ""}<br>
                <small class="text-muted">Pagamentos de ${data(l.data_inicial)} a ${data(l.data_final)} · gravado em ${escapar(l.processado_em.split(" ")[0].split("-").reverse().join("/"))} ${escapar(l.processado_em.split(" ")[1] || "")} · ${l.tipo === "ajustes" ? `${l.itens} despesa(s) de ajuste · ${reais(l.valor_despesas)}` : `${l.itens} item(ns) · ${reais(l.valor_bruto)}`}</small></span>
            <span><button type="button" class="btn btn-sm btn-outline-secondary conc-lote-itens" data-lote="${l.id}">Ver itens</button>
            ${l.status === "PROCESSADO" ? `<button type="button" class="btn btn-sm btn-outline-danger conc-lote-estornar" data-lote="${l.id}" data-tipo="${l.tipo || ""}"><i class="fas fa-undo mr-1"></i>Estornar</button>` : ""}</span>
        </li>`;
    });
    Swal.fire({
        title: "Conciliações feitas",
        html: lotes.length
            ? `<p class="small text-left text-muted mb-2">Lotes gravados nesta empresa (na web ou no SAX desktop), dos mais recentes para os mais antigos.</p><ul class="list-unstyled mb-0" style="max-height:60vh;overflow:auto">${linhas.join("")}</ul>`
            : '<p class="text-muted mb-0">Nenhuma conciliação gravada para esta empresa.</p>',
        width: 760,
        confirmButtonColor: "#06afa8",
        confirmButtonText: "Fechar",
        didOpen: (janela) => {
            $(janela).on("click", ".conc-lote-itens", function () { verItensLote(Number($(this).data("lote"))); });
            $(janela).on("click", ".conc-lote-estornar", function () { estornarLote(Number($(this).data("lote")), $(this).data("tipo")); });
        },
    });
}

/** Itens e histórico do lote; voltarLista: reabre "Conciliações feitas" ao fechar. */
async function verItensLote(lote, voltarLista = true) {
    const historico = `<div class="text-left">${blocoHistorico({ endpoint: `/conciliacao_cartao/conciliacoes/${lote}/historico` })}</div>`;
    const r = await api_requisicao("GET", `/conciliacao_cartao/conciliacoes/${lote}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível listar os itens");
    const itens = r.dados.data || [];
    if (r.dados.tipo === "ajustes") {
        await Swal.fire({
            title: `Lote ${lote} · ajustes da adquirente`,
            html: `<ul class="list-unstyled text-left small mb-0" style="max-height:60vh;overflow:auto">${itens.map((i) => `<li class="border-bottom py-1">
                <b>${escapar(i.documento || `Ajuste ${i.registro}`)}</b> · ${escapar([i.tipo_transacao, i.observacao].filter(Boolean).join(" · ") || "Ajuste")}<br>
                Despesa ${reais(i.valor_despesa)} em ${data(i.data_pagamento)} · conta ${i.conta_id} - ${escapar(i.conta)} · conta a pagar ${i.ct_pagar}
                ${i.titulo_existe ? "" : ' <span class="badge badge-secondary">excluída</span>'} <span class="text-muted">· ${/^IUGU:/.test(i.registro) ? escapar(i.registro.replace("IUGU:", "Iugu ")) : `Conciliadora ${escapar(i.registro)}`}</span></li>`).join("")}</ul>${historico}`,
            width: 760,
            confirmButtonColor: "#06afa8",
            confirmButtonText: voltarLista ? "Voltar" : "Fechar",
        });
        return voltarLista ? abrirConciliacoes() : null;
    }
    await Swal.fire({
        title: `Lote ${lote}`,
        html: `<ul class="list-unstyled text-left small mb-0" style="max-height:60vh;overflow:auto">${itens.map((i) => `<li class="border-bottom py-1">
            <b>${escapar(i.documento || `Lançamento ${i.movimento_cartao_id}`)}</b> · ${escapar(i.conta)} · ${escapar(i.cartao)} · parcela ${i.parcela}<br>
            Bruto ${reais(i.valor_bruto)} · líquido ${reais(i.valor_liquido)} · taxa ${moeda(i.taxa)}%${i.valor_antecipacao ? ` · antecipação ${reais(i.valor_antecipacao)}` : ""}
            ${i.baixado ? "" : ' <span class="badge badge-secondary">não baixado</span>'} <span class="text-muted">· ${/^IUGU:/.test(i.registro) ? escapar(i.registro.replace("IUGU:", "Iugu ")) : `Conciliadora ${escapar(i.registro)}`}</span></li>`).join("")}</ul>${historico}`,
        width: 760,
        confirmButtonColor: "#06afa8",
        confirmButtonText: voltarLista ? "Voltar" : "Fechar",
    });
    return voltarLista ? abrirConciliacoes() : null;
}

async function estornarLote(lote, tipo) {
    const aviso = $(".tela").attr("data-aviso-estornar");
    if (aviso) {
        return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    }
    const ok = await Swal.fire({
        icon: "warning",
        title: `Estornar o lote ${lote}?`,
        html: tipo === "ajustes"
            ? '<p class="text-left small mb-0">Exclui as contas a pagar das despesas de ajuste da adquirente, com os lançamentos na conta movimento (acertando os saldos). Os ajustes voltam para "Ajustes da adquirente". O lote fica como estornado.</p>'
            : `<p class="text-left small mb-0">Apaga os lançamentos do valor bruto, da taxa e da antecipação na conta movimento (acertando os saldos), as contas a pagar da taxa e da antecipação, e desfaz a baixa dos lançamentos de cartão. O lote fica como estornado.</p>`,
        showCancelButton: true,
        confirmButtonText: "Estornar",
        cancelButtonText: "Voltar",
        confirmButtonColor: "#dc3545",
    });
    if (!ok.isConfirmed) return abrirConciliacoes();
    const r = await api_requisicao("POST", `/conciliacao_cartao/conciliacoes/${lote}/estornar`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível estornar");
    await Swal.fire({ icon: "success", title: "Estorno gravado", text: r.mensagem, confirmButtonColor: "#06afa8" });
    if (previa) consultar(true);
}

function filtrarGrid() {
    const texto = $("#filtro_texto").val().trim().toLowerCase();
    const itens = (previa ? previa.itens : []).filter((i) => (!grupoAtual || i.grupo === grupoAtual) && (!texto || textoBusca(i).includes(texto)));
    tabela.column(0).checkboxes.deselectAll();
    tabela.clear().rows.add(itens).draw();
    // Recalcula as colunas visíveis com o conteúdo novo (sem isso a grid podia passar da largura da tela)
    tabela.columns.adjust().responsive.recalc();
    $(".conc-grupo").removeClass("ativo").filter(`[data-grupo="${grupoAtual}"]`).addClass("ativo");
    descreverFiltros(itens);
    guardarFiltros();
}

function descreverFiltros(itens) {
    if (!previa) return;
    const f = lerFiltros();
    const partes = [`${itens.length.toLocaleString("pt-BR")} ${itens.length === 1 ? "pagamento" : "pagamentos"}`];
    partes.push(reais(itens.reduce((t, i) => t + i.valor_bruto, 0)) + " bruto");
    if (f.texto) partes.push(`"${f.texto}"`);
    const hora = new Date(previa.consultado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    partes.push(daIugu() ? `movimento de ${data(previa.data_inicial)} a ${data(previa.data_final)}, lido às ${hora}`
        : `pagamentos de ${data(previa.data_inicial)} a ${data(previa.data_final)}, consultados às ${hora}`);
    $("#resumo_filtros").text(partes.join(" · "));
}

function mostrarGrupos() {
    const r = previa.resumo;
    $(".conc-grupo").each(function () {
        const g = $(this).data("grupo");
        const dados = g ? r[g] : r.total;
        $(this).find(".conc-grupo-qtd").text(dados.quantidade.toLocaleString("pt-BR"));
        $(this).find(".conc-grupo-valor").text(reais(dados.valor_bruto) + (g === "prontos" && dados.com_pendencia ? ` · ${dados.com_pendencia} com pendência` : ""));
    });
    const avisos = [];
    if (r.prontos.com_pendencia) {
        avisos.push(`<i class="fas fa-exclamation-triangle mr-1"></i><b>${r.prontos.com_pendencia}</b> pagamento(s) pronto(s) têm pendência que impedirá a baixa (título sem plano financeiro ou conta movimento sem as contas da taxa/antecipação). Clique no pagamento para ver o que falta.`);
    }
    if (r.atencao.quantidade) {
        avisos.push(`<i class="fas fa-info-circle mr-1"></i><b>${r.atencao.quantidade}</b> pagamento(s) com lançamento parecido no Maestria ERP (valor diferente ou mais de um possível) estão em "Atenção".`);
    }
    const ignoradas = previa.ignoradas || [];
    if (ignoradas.length) {
        avisos.push(`<i class="fas fa-info-circle mr-1"></i><b>${ignoradas.length}</b> linha(s) da planilha não são fatura recebida nem tarifa e ficaram de fora (nada é lançado para elas):<ul class="mb-0 pl-4">${ignoradas.slice(0, 10).map((l) => `<li>linha ${l.linha}, ${data(l.data)}: ${escapar(l.historico || l.tipo || "sem histórico")}, ${reais(l.valor)}</li>`).join("")}</ul>${ignoradas.length > 10 ? `e mais ${ignoradas.length - 10}.` : ""}`);
    }
    $("#aviso_previa").toggleClass("d-none", !avisos.length).html(avisos.join("<br>"));
}

function limparPrevia(mensagem) {
    previa = null;
    if (painel.aberto()) painel.fechar();
    tabela.clear().draw();
    $(".conc-grupo-qtd").text("–");
    $(".conc-grupo-valor").html("&nbsp;");
    $("#btnExportar").prop("disabled", true);
    atualizarBotaoConciliar();
    $("#resumo_filtros").text(mensagem || "");
    $("#aviso_previa").addClass("d-none");
    mostrarOrigem();
}

/** Faixa com a planilha aberta; nela o período é o do arquivo, e os campos de data ficam travados. */
function mostrarOrigem() {
    const iugu = daIugu();
    $("#filtro_data_inicial, #filtro_data_final").prop("disabled", iugu || !temConciliadora($("#filtro_empresa").val()));
    $("#btnAtualizar").attr("title", iugu ? "Ler a planilha e localizar os lançamentos de novo" : "Consultar a Conciliadora de novo");
    $("#origem_arquivo").toggleClass("d-none", !iugu);
    if (!iugu) return;
    const s = previa.saldo || {};
    const voltar = temConciliadora(previa.empresa) ? "Voltar à Conciliadora" : "Fechar planilha";
    $("#origem_arquivo").html(`
        <div><i class="fas fa-file-excel text-success mr-1"></i><b>${escapar(previa.arquivo_nome)}</b> · Iugu, conta ${previa.conta.id} - ${escapar(previa.conta.nome)}
        <div class="small text-muted">${previa.linhas} linhas de ${data(previa.data_inicial)} a ${data(previa.data_final)}${s.confere ? ` · saldo conferido: de ${reais(s.inicial)} a ${reais(s.final)}` : " · planilha sem as colunas de saldo, não conferido"}</div></div>
        <button type="button" class="btn btn-sm btn-outline-secondary" id="btnFecharArquivo">${voltar}</button>`);
}

function mostrarPrevia(dados) {
    previa = dados;
    $("#btnExportar").prop("disabled", false);
    mostrarOrigem();
    atualizarBotaoConciliar();
    mostrarGrupos();
    filtrarGrid();
    // A prévia do pagamento segue aberta com os dados novos; se ele saiu da consulta, fecha
    const aberto = painel.aberto() ? painel.atual() : painelSalvo;
    painelSalvo = null;
    if (aberto !== null && itemDaPrevia(aberto)) mostrarNoPainel(aberto);
    else if (painel.aberto()) painel.fechar();
}

/** Abre a planilha da Iugu; `dados` = { empresa, conta, nome, conteudo }. Devolve true se a prévia foi montada. */
async function lerPlanilha(dados) {
    const minha = ++consultaAtual;
    $("#resumo_filtros").html('<i class="fas fa-spinner fa-spin mr-1"></i> Lendo a planilha e localizando os lançamentos...');
    const r = await api_requisicao("POST", "/conciliacao_cartao/arquivo", dados);
    if (minha !== consultaAtual) return false;
    if (!r.ok) {
        if (previa) descreverFiltros(tabela.rows().data().toArray()); else $("#resumo_filtros").text("");
        if (r.status === 422) Swal.fire({ icon: "warning", title: "Planilha não importada", text: r.mensagem, confirmButtonColor: "#06afa8" });
        else avisarErroApi(r, "Não foi possível importar a planilha");
        return false;
    }
    importacao = dados;
    mostrarPrevia(r.dados);
    return true;
}

/** Volta à consulta da Conciliadora (ou à tela vazia, quando a empresa não tem a integração). */
function fecharPlanilha() {
    importacao = null;
    grupoAtual = "prontos";
    consultar(false);
}

/** Mesmas regras da API, numa só mensagem. */
function validar(f) {
    const problemas = [];
    if (!f.empresa) problemas.push("Escolha a empresa.");
    if (!f.data_inicial || !f.data_final) problemas.push("Informe as datas de pagamento.");
    else if (f.data_final < f.data_inicial) problemas.push("A data final é anterior à inicial.");
    else if ((new Date(f.data_final) - new Date(f.data_inicial)) / 86400000 + 1 > 31) problemas.push("Consulte no máximo 31 dias por vez.");
    return problemas;
}

let consultaAtual = 0;
async function consultar(atualizar = false) {
    if (importacao) return lerPlanilha(importacao);
    const f = lerFiltros();
    if (f.empresa && !temConciliadora(f.empresa)) {
        consultaAtual++;
        guardarFiltros();
        limparPrevia("Importe a planilha da Iugu para começar.");
        return;
    }
    const problemas = validar(f);
    if (problemas.length) {
        limparPrevia(problemas.join(" "));
        return;
    }
    guardarFiltros();
    const minha = ++consultaAtual;
    $("#resumo_filtros").html('<i class="fas fa-spinner fa-spin mr-1"></i> Consultando a Conciliadora e localizando os lançamentos...');
    $("#btnAtualizar").prop("disabled", true);
    const params = new URLSearchParams({ empresa: f.empresa, data_inicial: f.data_inicial, data_final: f.data_final, ...(atualizar ? { atualizar: 1 } : {}) });
    const r = await api_requisicao("GET", `/conciliacao_cartao/previa?${params}`);
    $("#btnAtualizar").prop("disabled", false);
    if (minha !== consultaAtual) return;
    if (!r.ok) {
        limparPrevia("Não foi possível montar a prévia.");
        if (r.status === 502) return Swal.fire({ icon: "error", title: "Conciliadora indisponível", text: r.mensagem });
        if (r.status === 422) return Swal.fire({ icon: "warning", title: "Revise o período", html: r.mensagem });
        return avisarErroApi(r, "Não foi possível montar a prévia");
    }
    mostrarPrevia(r.dados);
}

async function carregarEmpresas(salvos) {
    const r = await api_requisicao("GET", "/conciliacao_cartao/empresas");
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível carregar as empresas");
        return false;
    }
    const lista = r.dados.data || [];
    empresas = lista;
    $("#btnImportar").prop("disabled", !lista.length);
    if (!lista.length) {
        $("#filtro_empresa").html('<option value="">Nenhuma empresa disponível</option>');
        $("#aviso_previa").removeClass("d-none").html(
            `<i class="fas fa-info-circle mr-1"></i>Nenhuma empresa sua tem a integração com a Conciliadora ativa nem conta movimento com cartões (para importar a planilha da Iugu). Ative a integração em <a href="${base()}/param/integracoes/loja">Parâmetros e Configurações &gt; Parâmetros &gt; Loja de integrações</a> e configure em Integrações &gt; Conciliadora.`);
        return false;
    }
    $("#filtro_empresa").html(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join(""));
    if (salvos && lista.some((e) => String(e.codigo) === String(salvos.empresa))) $("#filtro_empresa").val(salvos.empresa);
    else $("#filtro_empresa").val((lista.find((e) => e.conciliadora) || lista[0]).codigo);
    return true;
}

$(async function () {
    criarTabela();
    const salvos = restaurarFiltros();
    $("#filtro_data_inicial").val((salvos && salvos.data_inicial) || inicioDoMesISO());
    $("#filtro_data_final").val((salvos && salvos.data_final) || hojeISO());
    $("#filtro_texto").val((salvos && salvos.texto) || "");
    if (salvos && salvos.grupo !== undefined) grupoAtual = salvos.grupo;

    // Empresa e período consultam a Conciliadora (com espera); grupo e busca só filtram a grid
    let espera = null;
    $("#filtro_empresa, #filtro_data_inicial, #filtro_data_final").on("change", () => {
        importacao = null; // trocar a empresa fecha a planilha, que é da conta de uma empresa só
        clearTimeout(espera);
        espera = setTimeout(() => consultar(false), 500);
    });
    let esperaTexto = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(esperaTexto);
        esperaTexto = setTimeout(filtrarGrid, 300);
    });
    $("#grupos").on("click", ".conc-grupo", function () {
        grupoAtual = String($(this).data("grupo") || "");
        filtrarGrid();
    });
    $("#btnAtualizar").on("click", () => consultar(true));
    $("#btnImportar").on("click", () => abrirImportacaoIugu({
        empresa: $("#filtro_empresa").val(),
        aoConfirmar: async (dados) => {
            grupoAtual = "prontos";
            return lerPlanilha(dados);
        },
    }));
    $("#origem_arquivo").on("click", "#btnFecharArquivo", fecharPlanilha);
    $("#btnConciliar").on("click", conciliarSelecionados);
    $("#btnLancarAjustes").on("click", () => lancarAjustes());
    $("#btnConciliacoes").on("click", abrirConciliacoes);
    tabela.on("select deselect draw", atualizarBotaoConciliar);
    $("#tabela-conciliacao").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoConciliar));
    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        $("#filtro_data_inicial").val(inicioDoMesISO());
        $("#filtro_data_final").val(hojeISO());
        grupoAtual = "prontos";
        if (daIugu()) filtrarGrid(); else consultar(false);
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!previa) return;
        const formato = $(this).data("formato");
        const f = lerFiltros();
        const params = new URLSearchParams({ ...chaveDaPrevia(), grupo: f.grupo, texto: f.texto });
        const url = `${base()}/financial/card_reconciliation/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    // Lote pedido no endereço (Log de usuário)
    const lote = Number(new URLSearchParams(location.search).get("lote")) || 0;
    if (await carregarEmpresas(salvos)) consultar(false);
    if (lote) verItensLote(lote, false);
});
