import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { linhaItensOcultos } from "../../../helpers/itens_ocultos.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloPrioridade, seloSituacao } from "./listagem.js";

/*
 * Prévia da regra de CFOP na listagem (GET /regra_cfop/:id): os CFOPs que a regra gera, as condições, os produtos, os
 * serviços e as transações que a usam, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const MAX_ITENS = 8;

/** Lista de itens: os primeiros e "e mais N". */
export function textoItens(itens, rotulo = (x) => `${x.codigo} - ${x.nome}${x.detalhe ? ` (${x.detalhe})` : ""}`) {
    const nomes = itens.slice(0, MAX_ITENS).map((x) => escapar(rotulo(x))).join("<br>");
    const resto = itens.length > MAX_ITENS ? `<br><small class="text-muted">e mais ${itens.length - MAX_ITENS}</small>` : "";
    return `<span class="pd-itens">${nomes}</span>${resto}`;
}

/** Produtos da regra em HTML: aplicação + lista ou condições. */
export function textoProdutos(p, tela) {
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

export function textoServicos(s, tela) {
    if (s.tipo === "E") return `<b>Específica por ${escapar(((tela.listas_servico || {})[s.lista] || "").toLowerCase())}</b><br>${textoItens(s.itens)}`;
    return s.tipo === "G" ? "Todos" : '<span class="text-muted">Não se aplica a serviços</span>';
}

export const textoTransacao = (x) => `${x.codigo} - ${x.nome} (empresa ${x.filial})`;

function desenhar(d, tela) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const tx = d.textos;
    return {
        titulo: `${seloPrioridade(d.prioridade)} ${escapar(d.descricao || "(sem descrição)")}`,
        subtitulo: `Regra ${d.codigo} · ${escapar(tx.cfop.rotulo)} ${escapar(d.cfop)} · ${d.ativo === "S" ? "ativa" : "inativa"}`,
        corpo: [
            d.transacoes_outro_sentido ? `<p class="small text-warning mb-2"><b>Atenção:</b> ${d.transacoes_outro_sentido} transação(ões) de outro sentido listam esta regra; nelas ela nunca é escolhida.</p>` : "",
            bloco("CFOP", [
                linha("Gera", escapar(tx.cfop.gerados.join(", "))), linha("Situação", seloSituacao(tx.situacao)),
                linha("Inventário", d.inventario === "S" ? "Considerada" : "Não considerada"),
            ].join("")),
            bloco("Condições", [
                linha("Operação", escapar(tx.condicoes)), linha("Emitente", escapar(tx.emitente)), linha("Destinatário", escapar(tx.destinatario)),
            ].join("")),
            bloco("Aplicação", [linha("Produtos", textoProdutos(d.produtos, tela)), linha("Serviços", textoServicos(d.servicos, tela))].join("")),
            bloco("Transações", d.transacoes.length || d.transacoes_ocultas
                ? textoItens(d.transacoes, textoTransacao) + linhaItensOcultos(d.transacoes_ocultas, "transacoes", d.transacoes.length > 0)
                : '<span class="text-muted">Nenhuma transação lista esta regra.</span>'),
            d.aplicacao ? bloco("Texto da aplicação", `<p class="small mb-0" style="white-space: pre-line">${escapar(d.aplicacao)}</p>`) : "",
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/cfop_rules/view/${d.codigo}`, rotuloAbrir: "Abrir regra",
            editar: linkPermitido(`${base()}/general/cfop_rules/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

/** meta() devolve o GET /regra_cfop/filtros (usa o "tela": listas e tipos de produto). */
export function criarPrevia(meta) {
    return criarPainelDetalhe({
        chave: "regras_cfop",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/regra_cfop/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (d) => desenhar(d, (meta() || {}).tela || {}),
    });
}
