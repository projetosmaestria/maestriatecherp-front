/*
 * Formatação e pequenos blocos de HTML usados pelas telas de mala direta (faturamentos, grades, veículos, pedidos e
 * séries/lotes). Funções puras.
 */

export const MAX_DADOS = 200;
export const COR_CONFIRMAR = "#1e1d3f";
export const NOME_DOCUMENTO = { ORCAMENTO: "Orçamento", PEDIDO: "Pedido", FATURAMENTO: "NF", LOTE_MONTAGEM: "Lote" };

const ENTIDADES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ENTIDADES[c]);
export const inteiroBr = (n) => Number(n || 0).toLocaleString("pt-BR");
export const numeroBr = (v) => (v === null || v === undefined || v === "" ? "" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 4 }));
export const dinheiro = (v) => (Number(v) ? Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : "");
export const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
export const contar = (n, um, varios) => `${inteiroBr(n)} ${n === 1 ? um : varios}`;

/** Data de hoje (fuso do navegador) no formato dos campos de data. */
export function hoje() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Inteiro dentro dos limites, ou o padrão quando o texto não é número. */
export function inteiroEntre(v, min, max, padrao) {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : padrao;
}

/** Quantidade digitada ("1,5") ou o padrão quando é inválida ou negativa. */
export function decimalOu(v, padrao) {
    const texto = String(v ?? "").trim();
    const n = Number(texto.includes(",") ? texto.replace(/\./g, "").replace(",", ".") : texto);
    return texto !== "" && Number.isFinite(n) && n >= 0 ? Math.min(n, 999999) : padrao;
}

export const opcao = (valor, texto, selecionada = false) => `<option value="${escapar(valor)}" ${selecionada ? "selected" : ""}>${escapar(texto)}</option>`;
/** <option> de uma lista da API: enum ({ valor, rotulo }), cadastro ({ codigo, nome }) ou texto simples. */
export const opcoesDe = (lista) => (lista || []).map((x) => {
    if (typeof x !== "object") return opcao(x, x);
    return x.valor !== undefined && x.rotulo !== undefined ? opcao(x.valor, x.rotulo) : opcao(x.codigo, `${x.codigo} - ${x.nome}`);
}).join("");

export function comSelect2(seletor, placeholder) {
    $(seletor).select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder, allowClear: true });
}

/**
 * Select curto como botões (helpers/segmentos.js) com as opções vindas da API. Os botões são montados uma vez só, a partir
 * das opções: a view não declara data-segmentos, senão eles sairiam vazios no carregamento da página.
 */
export function comSegmentos(seletor, opcoes) {
    $(seletor).html(opcoesDe(opcoes)).attr("data-segmentos", "").each((_, select) => window.iniciarSegmentos(select.parentElement));
}
