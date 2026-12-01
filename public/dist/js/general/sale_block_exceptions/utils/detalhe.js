import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloPrioridade } from "./listagem.js";

/*
 * Prévia da exceção de bloqueio de vendas na listagem (GET /excecao_bloqueio/:id): situação, etapas, validade e
 * valores e cada lista de aplicação com os itens, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const MAX_ITENS = 8;

/** Texto de uma dimensão: "Geral", "Condicional" ou a lista (rótulo + os primeiros itens). */
function textoDimensao(dim, a, aplicacoes) {
    if (a.tipo !== "E") return escapar(aplicacoes[a.tipo] || a.tipo);
    const lista = dim.listas[a.lista] || Object.values(dim.listas)[0];
    const nomes = a.itens.slice(0, MAX_ITENS).map((x) => escapar(`${x.codigo} - ${x.nome}`)).join("<br>");
    const resto = a.itens.length > MAX_ITENS ? `<br><small class="text-muted">e mais ${a.itens.length - MAX_ITENS}</small>` : "";
    return `<b>${escapar(lista.rotulo)}</b><br><span class="pd-itens">${nomes}</span>${resto}`;
}

function desenhar(d, meta) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const dims = meta.dimensoes.map((dim) => linha(escapar(dim.rotulo), textoDimensao(dim, d.aplicacao[dim.chave], meta.aplicacoes))).join("");
    const todas = d.texto_etapas.length === meta.etapas.length;
    return {
        titulo: `${seloPrioridade(d.prioridade)} ${escapar(d.descricao || "(sem descrição)")}`,
        subtitulo: `Exceção ${d.codigo} · ${d.ativo === "N" ? "Inativa" : "Ativa"}`,
        corpo: [
            bloco("Libera o bloqueio em", todas ? '<p class="small mb-0">Todas as etapas</p>' : d.texto_etapas.map((t) => `<div class="small">${escapar(t)}</div>`).join("")),
            bloco("Validade e valores", d.texto_condicoes.length ? d.texto_condicoes.map((t) => `<div class="small">${escapar(t)}</div>`).join("") : '<p class="small mb-0">Sempre, para qualquer valor.</p>'),
            bloco("Aplicação", dims),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/sale_block_exceptions/view/${d.codigo}`, rotuloAbrir: "Abrir exceção",
            editar: linkPermitido(`${base()}/general/sale_block_exceptions/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

/** meta() devolve o GET /excecao_bloqueio/filtros (dimensões, etapas e rótulos das aplicações). */
export function criarPrevia(meta) {
    return criarPainelDetalhe({
        chave: "excecoes_bloqueio",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/excecao_bloqueio/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (d) => desenhar(d, meta()),
    });
}
