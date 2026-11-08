import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base, moeda } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";
import { registros, qtd, dataBr, seloEntSai, seloSituacao, quantidadeHtml, nomeLotes } from "./listagem.js";

/*
 * Prévia do acerto na listagem (GET /acerto_estoque/:item/resumo): produto, setor, entrada/saída, quantidade e unidade,
 * saldo atual do produto no setor, lotes, usuário, data/hora, histórico e o estorno. "Abrir acerto" (duplo clique ou
 * Enter) abre a visualização.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

export async function carregarAcerto(item) {
    const r = await api_requisicao("GET", `/acerto_estoque/${item}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
    registros.set(String(r.dados.item), { ...(registros.get(String(r.dados.item)) || {}), ...r.dados });
    return r.dados;
}

function desenhar(d) {
    const estorno = d.estornado_por
        ? `Estornado pelo <a href="${base()}/purchase/stock_adjustments/view/${escapar(d.estornado_por)}">acerto ${escapar(d.estornado_por)}</a>`
        : d.estorno_de ? `Estorno do <a href="${base()}/purchase/stock_adjustments/view/${escapar(d.estorno_de)}">acerto ${escapar(d.estorno_de)}</a>` : "";
    const corpo = [
        `<div class="mb-2">${seloEntSai(d.ent_sai)} ${d.estornado_por || d.estorno_de ? seloSituacao(d) : ""} ${d.produto_ativo === "N" ? '<span class="badge badge-light border">Produto inativo</span>' : ""}</div>`,
        bloco("Acerto", [
            linha("Data", `${dataBr(d.data)} ${escapar(d.hora || "")}`),
            linha("Setor", escapar(d.setor_nome)),
            linha("Quantidade", quantidadeHtml(d)),
            linha("Usuário", escapar(d.usuario_nome || "")),
            linha("Situação", estorno),
            d.por_grade === "S" ? linha("Origem", "Lançado pela grade") : "",
        ].join("")),
        bloco("Histórico", d.historico ? `<p class="mb-0" style="white-space:pre-wrap">${escapar(d.historico)}</p>` : ""),
        bloco("Lotes/séries", d.lotes && d.lotes.length ? `<p class="mb-0">${escapar(nomeLotes(d.lotes))}</p>` : ""),
        bloco("Estoque do produto no setor", linha("Saldo atual", `<b>${qtd(d.saldo_atual && d.saldo_atual.saldo)}</b> ${escapar((d.saldo_atual && d.saldo_atual.unidade) || "")}`)),
        d.ver_custos ? bloco("Custo gravado no acerto", [
            linha("Custo médio", `${moeda(d.custo_medio)} <small class="text-muted">por unidade base</small>`),
            linha("Último custo", moeda(d.ult_custo)),
            linha("Valor (custo médio)", moeda(d.valor_medio)),
        ].join("")) : "",
    ].join("");
    return {
        titulo: `Acerto ${escapar(d.item)}`,
        subtitulo: `${escapar(d.produto)} - ${escapar(d.produto_descricao || "")}`,
        corpo,
        rodape: rodapePrevia({ abrir: `${base()}/purchase/stock_adjustments/view/${encodeURIComponent(d.item)}`, rotuloAbrir: "Abrir acerto", menu: menuAcoes(d) }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({ chave: "acertos_estoque", carregar: carregarAcerto, desenhar });
}
