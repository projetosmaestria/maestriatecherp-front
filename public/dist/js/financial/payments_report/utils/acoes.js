import { avisoPermissao } from "../../../helpers/permissao.js";
import { base, abrirTelaFiltrada, condicaoEm, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";

/*
 * Ações de cada linha do Relatório de pagamentos:
 *   analítico   abrir o título (115.01) e o cadastro do fornecedor (002.01)
 *   sintético   ver os títulos do grupo na listagem de Pagamentos, já filtrada pelo grupo, pela situação, pela empresa e
 *               pelo período de vencimento da tela (115.01); por fornecedor, também abrir o cadastro (002.01)
 * Sem a permissão do item (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a tela de destino
 * confere de novo.
 */

const registros = new Map();
// Agrupamento do relatório → campo do filtro avançado de Pagamentos (empresa e vencimento vão nos filtros da tela)
const CAMPO_PAGAMENTOS = {
    fornecedor: "fornecedor", plano_financeiro: "plano_financeiro", centro_custo: "centro_custo", tipo_pagamento: "tipo_pagamento",
    comprador: "comprador", projeto: "projeto",
};
const COM_PAGAMENTOS = new Set([...Object.keys(CAMPO_PAGAMENTOS), "empresa", "vencimento"]);

/** Itens do menu da linha (vazio quando não há ação). */
export function itensMenu(l, tipo, agrupar) {
    const chave = tipo === "analitico" ? String(l.linha) : String(l.chave);
    registros.set(chave, { ...l, tipo, agrupar });
    const grupos = [];
    if (tipo === "analitico") {
        grupos.push(["Título", [["ver-titulo", "fa-file-invoice", "Abrir o título"]]]);
        if (Number(l.fornecedor)) grupos.push(["Fornecedor", [["ver-fornecedor", "fa-truck", "Abrir o cadastro do fornecedor"]]]);
    } else {
        if (agrupar === "fornecedor" && Number(l.chave)) grupos.push(["Fornecedor", [["ver-fornecedor", "fa-truck", "Abrir o cadastro do fornecedor"]]]);
        if (COM_PAGAMENTOS.has(agrupar) && l.chave !== "") grupos.push(["Títulos", [["ver-pagamentos", "fa-list", "Ver os títulos em Pagamentos"]]]);
    }
    return grupos.length ? montarItens(grupos, { atributo: "acao-relatorio", codigo: chave }) : "";
}

const negado = (acao) => {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    return true;
};

/** Situação da listagem de Pagamentos a partir das marcadas no relatório. */
function situacaoPagamentos(situacoes) {
    const lista = String(situacoes || "").split(",").filter(Boolean);
    return lista.length === 1 ? lista[0] : "todos";
}

/** Abre Pagamentos com o grupo da linha e a situação, a empresa e o período de vencimento da tela. */
function verPagamentos(l, f) {
    // A listagem de Pagamentos filtra o período só pelo vencimento
    const porVencimento = f.tipo_data === "vencimento";
    const filtros = {
        situacao: situacaoPagamentos(f.situacoes), texto: "", aprovado: "", filial: f.filial || "",
        data_inicial: porVencimento ? f.data_inicial || "" : "", data_final: porVencimento ? f.data_final || "" : "",
        agrupamento: f.agrupamento === "originadores" ? "originadores" : f.agrupamento === "todos" ? "todos" : "gerado",
    };
    let condicao = null;
    if (l.agrupar === "empresa") filtros.filial = String(l.chave);
    else if (l.agrupar === "vencimento") Object.assign(filtros, { data_inicial: l.chave, data_final: l.chave });
    else condicao = condicaoEm(CAMPO_PAGAMENTOS[l.agrupar], l.chave, l.nome || String(l.chave));
    abrirTelaFiltrada({ chave: "pagamentos", rota: "financial/payments", condicao, filtros });
}

/**
 * Grupo com parte de título rateado (plano, centro de custo ou projeto do rateio): a listagem mostra o título inteiro,
 * então a soma dela pode passar da do grupo. Avisa antes de abrir.
 */
function avisarRateio(l, tela, abrir) {
    if (!l.com_rateio) return abrir();
    Swal.fire({
        icon: "info", title: "Títulos com rateio",
        html: `Alguns títulos deste grupo têm rateio e entram aqui só com a parte do grupo. Em ${tela} eles aparecem com o valor inteiro, então a soma pode ser maior que a do relatório.`,
        showCancelButton: true, confirmButtonText: `Abrir ${tela}`, cancelButtonText: "Cancelar",
    }).then((r) => { if (r.isConfirmed) abrir(); });
}

/** Executa a ação do menu de uma linha. */
export function executar(acao, chave, filtrosTela) {
    const l = registros.get(String(chave));
    if (!l || negado(acao)) return;
    if (acao === "ver-titulo") location.href = `${base()}/financial/payments/view/${encodeURIComponent(l.codigo)}`;
    else if (acao === "ver-fornecedor") location.href = `${base()}/general/providers/view/${encodeURIComponent(l.tipo === "analitico" ? l.fornecedor : l.chave)}`;
    else if (acao === "ver-pagamentos") avisarRateio(l, "Pagamentos", () => verPagamentos(l, filtrosTela));
}
