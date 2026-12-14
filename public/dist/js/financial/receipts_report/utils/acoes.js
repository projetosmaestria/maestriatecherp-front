import { avisoPermissao } from "../../../helpers/permissao.js";
import { base, abrirTelaFiltrada, condicaoEm, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";

/*
 * Ações de cada linha do Relatório de recebimentos:
 *   analítico   abrir o título (102.01) e o cadastro do cliente (001.01)
 *   sintético   ver os títulos do grupo na listagem de Recebimentos, já filtrada pelo grupo, pela situação, pela empresa e
 *               pelo período da tela (102.01); por cliente, também abrir o cadastro (001.01)
 * Sem a permissão do item (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a tela de destino
 * confere de novo.
 */

const registros = new Map();
// Agrupamento do relatório → campo do filtro avançado de Recebimentos (empresa e vencimento vão nos filtros da tela)
const CAMPO_RECEBIMENTOS = {
    cliente: "cliente", plano_financeiro: "plano_financeiro", centro_custo: "centro_custo", tipo_recebimento: "tipo_recebimento",
    vendedor: "vendedor", projeto: "projeto",
};
const COM_RECEBIMENTOS = new Set([...Object.keys(CAMPO_RECEBIMENTOS), "empresa", "vencimento"]);
// Datas que a listagem de Recebimentos aceita
const TIPOS_DATA = new Set(["vencimento", "lancamento", "recebimento"]);

/** Itens do menu da linha (vazio quando não há ação). */
export function itensMenu(l, tipo, agrupar) {
    const chave = tipo === "analitico" ? String(l.linha) : String(l.chave);
    registros.set(chave, { ...l, tipo, agrupar });
    const grupos = [];
    if (tipo === "analitico") {
        grupos.push(["Título", [["ver-titulo", "fa-file-invoice-dollar", "Abrir o título"]]]);
        if (Number(l.cliente)) grupos.push(["Cliente", [["ver-cliente", "fa-user", "Abrir o cadastro do cliente"]]]);
    } else {
        if (agrupar === "cliente" && Number(l.chave)) grupos.push(["Cliente", [["ver-cliente", "fa-user", "Abrir o cadastro do cliente"]]]);
        if (COM_RECEBIMENTOS.has(agrupar) && l.chave !== "") grupos.push(["Títulos", [["ver-recebimentos", "fa-list", "Ver os títulos em Recebimentos"]]]);
    }
    return grupos.length ? montarItens(grupos, { atributo: "acao-relatorio", codigo: chave }) : "";
}

const negado = (acao) => {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    return true;
};

/** Situação da listagem de Recebimentos a partir das marcadas no relatório. */
function situacaoRecebimentos(situacoes) {
    const lista = String(situacoes || "").split(",").filter(Boolean);
    if (lista.length === 1 && lista[0] === "pendentes") return "pendentes";
    if (lista.length === 1 && lista[0] === "recebidos") return "recebidos";
    return "todos";
}

/** Abre Recebimentos com o grupo da linha e a situação, a empresa e o período da tela. */
function verRecebimentos(l, f) {
    const usarData = TIPOS_DATA.has(f.tipo_data);
    const filtros = {
        situacao: situacaoRecebimentos(f.situacoes), texto: "", filial: f.filial || "",
        tipo_data: usarData ? f.tipo_data : "vencimento",
        data_inicial: usarData ? f.data_inicial || "" : "", data_final: usarData ? f.data_final || "" : "",
        agrupamento: f.agrupamento === "originadores" ? "originadores" : f.agrupamento === "todos" ? "todos" : "gerado",
    };
    let condicao = null;
    if (l.agrupar === "empresa") filtros.filial = String(l.chave);
    else if (l.agrupar === "vencimento") Object.assign(filtros, { tipo_data: "vencimento", data_inicial: l.chave, data_final: l.chave });
    else condicao = condicaoEm(CAMPO_RECEBIMENTOS[l.agrupar], l.chave, l.nome || String(l.chave));
    abrirTelaFiltrada({ chave: "recebimentos", rota: "financial/receipts", condicao, filtros });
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
    if (acao === "ver-titulo") location.href = `${base()}/financial/receipts/view/${encodeURIComponent(l.codigo)}`;
    else if (acao === "ver-cliente") location.href = `${base()}/general/clients/view/${encodeURIComponent(l.tipo === "analitico" ? l.cliente : l.chave)}`;
    else if (acao === "ver-recebimentos") avisarRateio(l, "Recebimentos", () => verRecebimentos(l, filtrosTela));
}
