import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base, moeda } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, qtd, dataBr, seloSituacao } from "./listagem.js";

/*
 * Prévia da requisição na listagem (GET /requisicoes/:codigo/resumo): situação, setor requisitante, setor da baixa
 * (depois de efetuada), requerente, responsável, pedido, centro de custo, histórico e os produtos com os lotes.
 * "Abrir requisição" (duplo clique ou Enter) abre a visualização; "Editar" só em aberto ou aguardando.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

export async function carregarRequisicao(codigo) {
    const r = await api_requisicao("GET", `/requisicoes/${codigo}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
    registros.set(String(r.dados.codigo), { ...(registros.get(String(r.dados.codigo)) || {}), ...r.dados });
    return r.dados;
}

function itemHtml(d, it) {
    const lotes = (it.lotes || []).map((l) => `${escapar([l.lote, l.serie].filter(Boolean).join(" / "))} (${qtd(l.quantidade)})`).join(", ");
    return `<div class="border-bottom py-1">
        <div class="d-flex justify-content-between" style="gap:.5rem"><span>${escapar(it.produto)} - ${escapar(it.descricao)}${it.ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}</span>
            <b class="text-nowrap">${qtd(it.quantidade)} ${escapar(it.unidade)}</b></div>
        ${lotes ? `<div class="small text-muted">Lotes: ${lotes}</div>` : it.controla_lote === "S" && ["A", "R"].includes(d.situacao) ? '<div class="small text-muted">Controla lote/série: escolhido ao efetuar</div>' : ""}
        ${d.ver_custo && it.valor_custo !== undefined && d.situacao !== "A" && d.situacao !== "R" ? `<div class="small text-muted">Valor pelo custo: ${moeda(it.valor_custo)}</div>` : ""}
    </div>`;
}

const pendente = (s) => s === "A" || s === "R";

function desenhar(d) {
    const corpo = [
        `<div class="mb-2">${seloSituacao(d.situacao)}</div>`,
        bloco("Requisição", [
            linha("Data", dataBr(d.data_mov)),
            linha("Setor requisitante", escapar(d.destino_nome || "")),
            linha("Setor da baixa", escapar(d.origem_nome || "")),
            linha("Requerente", escapar(d.requerente_nome || "")),
            d.situacao === "R" ? linha("Aguardando desde", dataBr(d.data_aguardando)) : "",
            !pendente(d.situacao) ? linha(d.situacao === "C" ? "Cancelada por" : "Responsável", `${escapar(d.responsavel_nome || "")}${d.data_efetuacao ? ` em ${dataBr(d.data_efetuacao)}` : ""}`) : "",
            linha("Centro de custo", escapar(d.centro_custo_nome || "")),
            d.pedido ? linha("Pedido", `${escapar(d.pedido)}${d.pedido_dados && d.pedido_dados.cliente_nome ? ` · ${escapar(d.pedido_dados.cliente_nome)}` : ""}`) : "",
        ].join("")),
        bloco("Histórico", d.historico ? `<p class="mb-0" style="white-space:pre-wrap">${escapar(d.historico)}</p>` : ""),
        bloco(`Produtos (${(d.itens || []).length})`, (d.itens || []).map((it) => itemHtml(d, it)).join("")),
    ].join("");
    return {
        titulo: `Requisição ${escapar(d.codigo)}`,
        subtitulo: escapar(d.destino_nome || ""),
        corpo,
        rodape: rodapePrevia({
            abrir: `${base()}/purchase/stock_requisitions/view/${encodeURIComponent(d.codigo)}`, rotuloAbrir: "Abrir requisição",
            editar: pendente(d.situacao) ? linkPermitido(`${base()}/purchase/stock_requisitions/edit/${encodeURIComponent(d.codigo)}`, "alterar") : "",
            menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({ chave: "requisicoes", carregar: carregarRequisicao, desenhar });
}
