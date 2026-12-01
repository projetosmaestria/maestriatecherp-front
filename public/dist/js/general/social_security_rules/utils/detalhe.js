import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloPrioridade, seloVigencia } from "./listagem.js";

/*
 * Prévia da regra de contribuição previdenciária na listagem (GET /regra_contribprev/:id): alíquota, vigência,
 * condições, produtos, serviços e CNAEs, sem sair da grid.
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
function textoProdutos(p, tela) {
    if (p.tipo === "E") return `<b>Específica por ${escapar(((tela.listas_produto || {})[p.lista] || "").toLowerCase())}</b><br>${textoItens(p.itens)}`;
    if (p.tipo === "N") return '<span class="text-muted">Não se aplica a produtos</span>';
    if (p.tipo !== "C") return "Todos";
    const c = p.condicional;
    const n = c.nomes || {};
    const filtros = [["grupo", "Grupo"], ["subgrupo", "Subgrupo"], ["marca", "Marca"], ["classificacao_fiscal", "Classif. fiscal"], ["fornecedor", "Fornecedor"]]
        .filter(([k]) => c[k]).map(([k, r]) => `${r}: ${escapar(`${c[k]} - ${n[k] || ""}`)}`);
    const tipos = (tela.tipos_produto || []).filter((_, i) => c.tipos[i]).map(escapar);
    return `<b>Condicional</b><br>${filtros.join("<br>") || "Todos os grupos, marcas e fornecedores"}<br><small>Tipos: ${tipos.join(", ")}</small>`;
}

function textoServicos(s, tela) {
    if (s.tipo === "E") return `<b>Específica por ${escapar(((tela.listas_servico || {})[s.lista] || "").toLowerCase())}</b><br>${textoItens(s.itens)}`;
    return s.tipo === "G" ? "Todos" : '<span class="text-muted">Não se aplica a serviços</span>';
}

function desenhar(d, tela) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const tx = d.textos;
    return {
        titulo: `${seloPrioridade(d.prioridade)} ${escapar(d.descricao || "(sem descrição)")}`,
        subtitulo: `Regra ${d.codigo} · ${escapar(tx.aliquota.texto)} · ${escapar(tx.vigencia.texto)}`,
        corpo: [
            d.atividades.tipo === "N" ? '<p class="small text-warning mb-2"><b>CNAE "não aplicável":</b> esta regra não entra no cálculo. Abra e escolha CNAE geral ou específico.</p>' : "",
            bloco("Contribuição", [
                linha("Alíquota", `<b>${escapar(tx.aliquota.texto)}</b>`), linha("Vigência", `${escapar(tx.vigencia.texto)} ${seloVigencia(tx.vigencia)}`),
            ].join("")),
            bloco("Condições", [
                linha("Transação", escapar(tx.transacao)), linha("Emitente", escapar(tx.emitente)), linha("Destinatário", escapar(tx.destinatario)),
            ].join("")),
            bloco("Aplicação", [
                linha("Produtos", textoProdutos(d.produtos, tela)), linha("Serviços", textoServicos(d.servicos, tela)),
                linha("Atividades (CNAE)", d.atividades.tipo === "E" ? textoItens(d.atividades.itens) : escapar(tx.atividades.texto)),
            ].join("")),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/social_security_rules/view/${d.codigo}`, rotuloAbrir: "Abrir regra",
            editar: linkPermitido(`${base()}/general/social_security_rules/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

/** meta() devolve o GET /regra_contribprev/filtros (usa o "tela": listas e tipos de produto). */
export function criarPrevia(meta) {
    return criarPainelDetalhe({
        chave: "regras_contribprev",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/regra_contribprev/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (d) => desenhar(d, (meta() || {}).tela || {}),
    });
}
