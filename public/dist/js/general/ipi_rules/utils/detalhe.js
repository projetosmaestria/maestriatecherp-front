import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloPrioridade } from "./listagem.js";

/*
 * Prévia da regra de IPI e II na listagem (GET /regra_ipi/:id): operação, emitente e destinatário, IPI, livro fiscal,
 * II e as listas de aplicação, sem sair da grid.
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

/** Transações da regra; as de empresas não liberadas ao usuário só como quantidade. */
function textoTransacoes({ itens, ocultas }) {
    const n = Number(ocultas) || 0;
    return textoItens(itens) + (n ? `${itens.length ? "<br>" : ""}<span class="text-muted">+ ${n} de empresa${n === 1 ? "" : "s"} não liberada${n === 1 ? "" : "s"} para você</span>` : "");
}

/** Produtos da regra em HTML: aplicação + lista ou condições. */
export function textoProdutos(p, tela) {
    if (p.tipo === "E") return `<b>Específica por ${escapar(((tela.listas_produto || {})[p.lista] || {}).rotulo || "").toLowerCase()}</b><br>${textoItens(p.itens)}`;
    if (p.tipo !== "C") return "Geral";
    const c = p.condicional;
    const n = c.nomes || {};
    const filtros = [["grupo", "Grupo"], ["subgrupo", "Subgrupo"], ["marca", "Marca"], ["classificacao_fiscal", "Classif. fiscal"]]
        .filter(([k]) => c[k]).map(([k, r]) => `${r}: ${escapar(`${c[k]} - ${n[k] || ""}`)}`);
    if (c.origem >= 0) filtros.push(`Origem: ${escapar(c.origem)}`);
    const tipos = (tela.tipos_produto || []).filter((_, i) => c.tipos[i]).map(escapar);
    return `<b>Condicional</b><br>${filtros.join("<br>") || "Todos os grupos e marcas"}<br><small>Tipos: ${tipos.join(", ")}</small>`;
}

function desenhar(d, tela) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const tx = d.textos;
    const ipi = d.ipi;
    const sn = (v) => (v === "S" ? "Sim" : "Não");
    return {
        titulo: `${seloPrioridade(d.prioridade)} ${escapar(d.descricao || "(sem descrição)")}`,
        subtitulo: `Regra ${d.codigo} · ${escapar(tx.operacao)} · CST ${escapar(ipi.cst)}`,
        corpo: [
            bloco("IPI", [
                linha("CST", escapar(`${tx.cst.codigo} - ${tx.cst.texto}`)), linha("IPI", escapar(tx.ipi)),
                linha("Frete, seguro e outras desp. na base", sn(ipi.frete_base)), linha("Subtrai o desconto da base", sn(ipi.subtrai_desconto)),
                linha("Livro fiscal", escapar(`${(tela.livros || {})[ipi.livro_fiscal] || ipi.livro_fiscal}; credita: ${sn(ipi.creditar)}`)),
                linha("Enquadramento legal", escapar(ipi.enquadramento)), ipi.selo ? linha("Selo de controle", escapar(`${ipi.selo} (${ipi.qtde_selos})`)) : "",
            ].join("")),
            d.dominio !== "N" && Number(d.ii.tec) ? bloco("II", linha("Alíquota (TEC)", `${num(d.ii.tec)}%`)) : "",
            bloco("Aplicação", [
                linha("Empresa", escapar(tx.empresa)), linha("Emitente", escapar(tx.emitente)), linha("Destinatário", escapar(tx.destinatario)),
                linha("UFs e cidades", escapar(tx.destino) + (d.localidades.tipo === "E" ? `<br>${textoItens(d.localidades.itens)}` : "")),
                linha("Transações", d.transacoes.tipo === "E" ? textoTransacoes(d.transacoes) : escapar(tx.transacoes)),
                linha("Produtos", textoProdutos(d.produtos, tela)),
            ].join("")),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/ipi_rules/view/${d.codigo}`, rotuloAbrir: "Abrir regra",
            editar: linkPermitido(`${base()}/general/ipi_rules/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

/** meta() devolve o GET /regra_ipi/filtros (usa o "tela": listas, livros e tipos de produto). */
export function criarPrevia(meta) {
    return criarPainelDetalhe({
        chave: "regras_ipi",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/regra_ipi/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (d) => desenhar(d, (meta() || {}).tela || {}),
    });
}
