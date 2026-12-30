import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { linhaOcultas } from "../../../helpers/transacoes_ocultas.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloPrioridade } from "./listagem.js";

/*
 * Prévia da regra de IBS e CBS na listagem (GET /regra_ibscbs/:id): tributação (CST, classificação e os três
 * tributos), tributação regular e a aplicação (ou as UFs do CT-e), sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MAX_ITENS = 8;
const ROTULOS = { ibs_estadual: "IBS estadual", ibs_municipal: "IBS municipal", cbs: "CBS" };

/** Lista de itens: os primeiros e "e mais N". */
export function textoItens(itens) {
    const nomes = itens.slice(0, MAX_ITENS).map((x) => escapar(`${x.tipo ? `${x.tipo} ` : ""}${x.codigo} - ${x.nome}${x.detalhe ? ` (${x.detalhe})` : ""}`)).join("<br>");
    const resto = itens.length > MAX_ITENS ? `<br><small class="text-muted">e mais ${itens.length - MAX_ITENS}</small>` : "";
    return `<span class="pd-itens">${nomes}</span>${resto}`;
}

/** Produtos da regra em HTML: aplicação + lista ou condições. */
function textoProdutos(p, tela) {
    if (p.tipo === "E") return `<b>Específica por ${escapar(((tela.listas_produto || {})[p.lista] || "").toLowerCase())}</b><br>${textoItens(p.itens)}`;
    if (p.tipo === "N") return "Não vale para produtos";
    if (p.tipo !== "C") return "Todos";
    const c = p.condicional;
    const n = c.nomes || {};
    const filtros = [["grupo", "Grupo"], ["subgrupo", "Subgrupo"], ["marca", "Marca"], ["classificacao_fiscal", "Classif. fiscal"]]
        .filter(([k]) => c[k]).map(([k, r]) => `${r}: ${escapar(`${c[k]} - ${n[k] || ""}`)}`);
    const tipos = (tela.tipos_produto || []).filter((_, i) => c.tipos[i]).map(escapar);
    return `<b>Condicional</b><br>${filtros.join("<br>") || "Todos os grupos e marcas"}<br><small>Tipos: ${tipos.join(", ")}</small>`;
}

function tributo(x) {
    const partes = [`${num(x.aliquota)}%`];
    if (Number(x.reducao)) partes.push(`redução ${num(x.reducao)}% → ${num(x.efetiva)}%`);
    if (Number(x.diferimento)) partes.push(`diferimento ${num(x.diferimento)}%`);
    if (x.devolucao === "S") partes.push("devolução");
    return escapar(partes.join(" · "));
}

function desenhar(d, tela) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const tx = d.textos;
    const tr = d.tributacao;
    const cte = d.documento === "CTE";
    const aplicacao = cte
        ? bloco("Transporte (CT-e)", [linha("Empresa", escapar(tx.empresa)), linha("Destinatário", escapar(tx.destinatario)), linha("Origem → destino", escapar(tx.destino))].join(""))
        : bloco("Aplicação", [
            linha("Empresa", escapar(tx.empresa)), linha("Emitente", escapar(tx.emitente)), linha("Destinatário", escapar(tx.destinatario)),
            linha("Origens", d.origens.length ? escapar(d.origens.join(", ")) : "Todas"),
            linha("UFs e cidades", escapar(tx.destino) + (d.localidades.tipo === "E" ? `<br>${textoItens(d.localidades.itens)}` : "")),
            linha("Transações", d.transacoes.tipo === "E" ? textoItens(d.transacoes.itens) + linhaOcultas(Number(d.transacoes.ocultas) || 0, d.transacoes.itens.length > 0) : escapar(tx.transacoes)),
            linha("Produtos", textoProdutos(d.produtos, tela)),
            linha("Serviços", d.servicos.tipo === "C" ? textoItens(d.servicos.itens) : escapar(tx.servicos)),
            linha("Atividades (CNAE)", d.atividades.tipo === "E" ? textoItens(d.atividades.itens) : escapar(tx.atividades)),
        ].join(""));
    return {
        titulo: `${seloPrioridade(d.prioridade)} ${escapar(d.descricao || "(sem descrição)")}`,
        subtitulo: `Regra ${d.codigo} · ${escapar(tx.operacao)} · CST ${escapar(tr.cst)}`,
        corpo: [
            bloco("Tributação", [
                linha("Classificação", escapar(tr.classificacao_texto.slice(0, 160))),
                ...Object.entries(ROTULOS).map(([k, r]) => linha(r, tributo(tr[k]))),
            ].join("")),
            d.regular.exigida ? bloco("Tributação regular", [
                linha("CST e classificação", escapar(`${d.regular.cst} · ${d.regular.classificacao_texto.slice(0, 120)}`)),
                linha("Alíquotas", escapar(`IBS UF ${num(d.regular.ibs_estadual)}% · IBS mun. ${num(d.regular.ibs_municipal)}% · CBS ${num(d.regular.cbs)}%`)),
            ].join("")) : "",
            aplicacao,
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/ibs_cbs_rules/view/${d.codigo}`, rotuloAbrir: "Abrir regra",
            editar: linkPermitido(`${base()}/general/ibs_cbs_rules/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

/** meta() devolve o GET /regra_ibscbs/filtros (usa o "tela": listas e tipos de produto). */
export function criarPrevia(meta) {
    return criarPainelDetalhe({
        chave: "regras_ibscbs",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/regra_ibscbs/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (d) => desenhar(d, (meta() || {}).tela || {}),
    });
}
