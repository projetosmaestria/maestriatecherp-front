import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloPrioridade, textoValidade } from "./listagem.js";

/*
 * Prévia da regra de desconto na listagem (GET /regra_desconto/:id): desconto, quantidade, validade, produtos (a lista
 * ou as condições) e empresas, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const MAX_ITENS = 8;

/** Lista de itens: os primeiros e "e mais N". */
export function textoItens(itens) {
    const nomes = itens.slice(0, MAX_ITENS).map((x) => escapar(`${x.codigo} - ${x.nome}${x.detalhe ? ` (${x.detalhe})` : ""}`)).join("<br>");
    const resto = itens.length > MAX_ITENS ? `<br><small class="text-muted">e mais ${itens.length - MAX_ITENS}</small>` : "";
    return `<span class="pd-itens">${nomes}</span>${resto}`;
}

/** Produtos da regra em HTML: aplicação + lista ou condições. */
export function textoProdutos(p, meta) {
    const nome = escapar((meta.aplicacoes || {})[p.tipo] || p.tipo);
    if (p.tipo === "E") return `<b>${nome} por ${escapar(((meta.listas || {})[p.lista] || {}).rotulo || "").toLowerCase()}</b><br>${textoItens(p.itens)}`;
    if (p.tipo !== "C") return nome;
    const c = p.condicional;
    const n = c.nomes || {};
    const filtros = [["grupo", "Grupo"], ["subgrupo", "Subgrupo"], ["marca", "Marca"], ["classificacao_fiscal", "Classif. fiscal"], ["fornecedor", "Fornecedor"]]
        .filter(([k]) => c[k]).map(([k, r]) => `${r}: ${escapar(`${c[k]} - ${n[k] || ""}`)}`);
    const tipos = (meta.tipos_produto || []).filter((_, i) => c.tipos[i]).map(escapar);
    return `<b>${nome}</b><br>${filtros.join("<br>") || "Todos os grupos, marcas e fornecedores"}<br><small>Tipos: ${tipos.join(", ")}</small>`;
}

function desenhar(d, meta) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    return {
        titulo: `${seloPrioridade(d.prioridade)} ${escapar(d.descricao || "(sem descrição)")}`,
        subtitulo: `Regra ${d.codigo} · ${escapar(d.texto_desconto)} · ${escapar(d.texto_quantidade.toLowerCase())}`,
        corpo: [
            bloco("Desconto", [
                linha("Desconto", escapar(d.texto_desconto)), linha("Quantidade de produtos", escapar(d.texto_quantidade)),
                linha("Aplicar", escapar(d.texto_aplicar)), linha("Validade", textoValidade(d.situacao_validade)),
            ].join("")),
            bloco("Aplicação", [
                linha("Produtos", textoProdutos(d.produtos, meta)),
                linha("Empresas", d.empresas.tipo === "ESPECIFICO"
                    ? textoItens(d.empresas.itens) + (d.empresas.ocultas ? ` <span class="text-muted">+ ${d.empresas.ocultas} não liberada${d.empresas.ocultas === 1 ? "" : "s"} para você</span>` : "")
                    : "Todas"),
            ].join("")),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/discount_rules/view/${d.codigo}`, rotuloAbrir: "Abrir regra",
            editar: linkPermitido(`${base()}/general/discount_rules/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

/** meta() devolve o GET /regra_desconto/filtros (listas, tipos de produto e rótulos das aplicações). */
export function criarPrevia(meta) {
    return criarPainelDetalhe({
        chave: "regras_desconto",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/regra_desconto/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (d) => desenhar(d, meta()),
    });
}
