import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { linhaItensOcultos } from "../../../helpers/itens_ocultos.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloPrioridade } from "./listagem.js";

/*
 * Prévia da regra de Cofins, PIS/Pasep e CSLL na listagem (GET /regra_cofins/:id): PIS, Cofins, CSLL, emitente e
 * destinatário e as listas de aplicação, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MAX_ITENS = 8;

/** Lista de itens: os primeiros e "e mais N". */
export function textoItens(itens) {
    const nomes = itens.slice(0, MAX_ITENS).map((x) => escapar(`${x.codigo} - ${x.nome}${x.detalhe ? ` (${x.detalhe})` : ""}`)).join("<br>");
    const resto = itens.length > MAX_ITENS ? `<br><small class="text-muted">e mais ${itens.length - MAX_ITENS}</small>` : "";
    return `<span class="pd-itens">${nomes}</span>${resto}`;
}

/** Produtos da regra em HTML: aplicação + lista ou condições. */
export function textoProdutos(p, tela) {
    if (p.tipo === "E") return `<b>Específica por ${escapar(((tela.listas_produto || {})[p.lista] || {}).rotulo || "").toLowerCase()}</b><br>${textoItens(p.itens)}`;
    if (p.tipo === "N") return '<span class="text-muted">Não aplicável</span>';
    if (p.tipo !== "C") return "Todos";
    const c = p.condicional;
    const n = c.nomes || {};
    const filtros = [["grupo", "Grupo"], ["subgrupo", "Subgrupo"], ["marca", "Marca"], ["classificacao_fiscal", "Classif. fiscal"], ["fornecedor", "Fornecedor"]]
        .filter(([k]) => c[k]).map(([k, r]) => `${r}: ${escapar(`${c[k]} - ${n[k] || ""}`)}`);
    const tipos = (tela.tipos_produto || []).filter((_, i) => c.tipos[i]).map(escapar);
    return `<b>Condicional</b><br>${filtros.join("<br>") || "Todos os grupos e marcas"}<br><small>Tipos: ${tipos.join(", ")}</small>`;
}

/** Lista simples (serviços, CFOP, transações): itens quando específica, senão o texto. */
const textoParte = (parte, texto, tela, listas) => (parte.tipo === "E"
    ? `${listas ? `<b>Específica por ${escapar(((tela[listas] || {})[parte.lista] || {}).rotulo || "").toLowerCase()}</b><br>` : ""}${textoItens(parte.itens)}${linhaItensOcultos(Number(parte.ocultas) || 0, "transacoes", parte.itens.length > 0)}`
    : `<span class="${parte.tipo === "N" ? "text-muted" : ""}">${escapar(texto)}</span>`);

function contribuicao(c, tx) {
    const sn = (v) => (v === "S" ? "sim" : "não");
    const base = [["ICMS", c.icms_na_base], ["IPI", c.ipi_na_base], ["II", c.ii_na_base], ["outras despesas", c.outras_na_base]].filter(([, v]) => v === "S").map(([n]) => n);
    return [
        linha("Alíquota", `${num(c.aliquota)}%`), linha("CST", escapar(`${tx.cst} - ${tx.nome_cst}`)),
        linha("Na base", escapar(base.join(", ") || "nenhum")), c.subtrair_st === "S" ? linha("Subtrai o ICMS ST", "sim") : "",
        linha("Soma no total da venda", sn(c.somar_total)), c.justificativa ? linha("Justificativa", escapar(c.justificativa)) : "",
    ].join("");
}

function desenhar(d, tela) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const tx = d.textos;
    return {
        titulo: `${seloPrioridade(d.prioridade)} ${escapar(d.descricao || "(sem descrição)")}`,
        subtitulo: `Regra ${d.codigo} · ${escapar(tx.operacao)} · PIS ${escapar(tx.pis.texto)} · Cofins ${escapar(tx.cofins.texto)}`,
        corpo: [
            bloco("PIS/Pasep", contribuicao(d.pis, tx.pis)),
            bloco("Cofins", contribuicao(d.cofins, tx.cofins)),
            bloco("CSLL, frete e retenção", [
                linha("CSLL", `${num(d.csll.aliquota)}%`), linha("Frete, seguro e outras desp. na base", d.frete_base === "S" ? "Sim" : "Não"),
                d.reter === "S" ? linha("Retenção", Number(d.valor_minimo_retencao) ? `acima de R$ ${num(d.valor_minimo_retencao)}` : "sim") : "",
            ].join("")),
            bloco("Aplicação", [
                linha("Emitente", escapar(tx.emitente)), linha("Destinatário", escapar(tx.destinatario)),
                linha("UFs", d.sem_uf ? '<span class="text-danger">Sem UF: não entra no cálculo</span>' : escapar(tx.destino)),
                linha("Produtos", textoProdutos(d.produtos, tela)), linha("Serviços", textoParte(d.servicos, tx.servicos, tela, "listas_servico")),
                linha("CFOP", textoParte(d.cfop, tx.cfop, tela)), linha("Transações", textoParte(d.transacoes, tx.transacoes, tela)),
            ].join("")),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/cofins_rules/view/${d.codigo}`, rotuloAbrir: "Abrir regra",
            editar: linkPermitido(`${base()}/general/cofins_rules/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

/** meta() devolve o GET /regra_cofins/filtros (usa o "tela": listas e tipos de produto). */
export function criarPrevia(meta) {
    return criarPainelDetalhe({
        chave: "regras_cofins",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/regra_cofins/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (d) => desenhar(d, (meta() || {}).tela || {}),
    });
}
