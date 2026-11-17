import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base, moeda } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, qtd, dataBr, seloSituacao } from "./listagem.js";

/*
 * Prévia da transferência na listagem (GET /transferencia_setores/:codigo/resumo): situação, origem → destino,
 * requerente, responsável, OP/pedido, histórico e os produtos com os lotes (em aberto, com o estoque real da origem).
 * "Abrir transferência" (duplo clique ou Enter) abre a visualização; "Editar" só em aberto.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

export async function carregarTransferencia(codigo) {
    const r = await api_requisicao("GET", `/transferencia_setores/${codigo}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
    registros.set(String(r.dados.codigo), { ...(registros.get(String(r.dados.codigo)) || {}), ...r.dados });
    return r.dados;
}

function itemHtml(d, it) {
    const pos = d.posicao && d.posicao[it.produto];
    const falta = pos && it.quantidade_base > pos.real + 1e-7;
    const lotes = (it.lotes || []).map((l) => `${escapar([l.lote, l.serie].filter(Boolean).join(" / "))} (${qtd(l.quantidade)})`).join(", ");
    return `<div class="border-bottom py-1">
        <div class="d-flex justify-content-between" style="gap:.5rem"><span>${escapar(it.produto)} - ${escapar(it.descricao)}${it.ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}</span>
            <b class="text-nowrap">${qtd(it.quantidade)} ${escapar(it.unidade)}</b></div>
        ${lotes ? `<div class="small text-muted">Lotes: ${lotes}</div>` : ""}
        ${pos ? `<div class="small ${falta ? "text-danger" : "text-muted"}">Estoque real na origem: ${qtd(pos.real)} ${escapar(it.unidade_base)}${falta ? " (insuficiente)" : ""}</div>` : ""}
        ${d.ver_custo && it.valor_custo !== undefined ? `<div class="small text-muted">Valor pelo custo: ${moeda(it.valor_custo)}</div>` : ""}
    </div>`;
}

function desenhar(d) {
    const corpo = [
        `<div class="mb-2">${seloSituacao(d.situacao)}</div>`,
        bloco("Transferência", [
            linha("Data", dataBr(d.data_mov)),
            linha("Origem", escapar(d.origem_nome || "")),
            linha("Destino", escapar(d.destino_nome || "")),
            linha("Requerente", escapar(d.requerente_nome || "")),
            d.situacao !== "A" ? linha(d.situacao === "C" ? "Cancelada por" : "Responsável", `${escapar(d.responsavel_nome || "")}${d.data_efetuacao ? ` em ${dataBr(d.data_efetuacao)}` : ""}`) : "",
            linha("Centro de custo", escapar(d.centro_custo_nome || "")),
            linha("Requisição gravada em", escapar(d.data_requisicao || "")),
            linha("Impressa em", escapar(d.data_impressao || "")),
            linha("Transferida em", escapar(d.data_transferencia || "")),
            linha("Recebida por", escapar(d.recebedor_nome || "")),
            d.op ? linha("Ordem de produção", escapar(`${d.op.cod_producao || d.op.codigo} - ${d.op.produto_descricao || ""}`)) : d.producao ? linha("Ordem de produção", escapar(d.producao)) : "",
            d.pedido ? linha("Pedido", `${escapar(d.pedido)}${d.pedido_dados && d.pedido_dados.cliente_nome ? ` · ${escapar(d.pedido_dados.cliente_nome)}` : ""}`) : "",
        ].join("")),
        bloco("Histórico", d.historico ? `<p class="mb-0" style="white-space:pre-wrap">${escapar(d.historico)}</p>` : ""),
        bloco(`Produtos (${(d.itens || []).length})`, (d.itens || []).map((it) => itemHtml(d, it)).join("")),
    ].join("");
    return {
        titulo: `Transferência ${escapar(d.codigo)}`,
        subtitulo: `${escapar(d.origem_nome || "")} → ${escapar(d.destino_nome || "")}`,
        corpo,
        rodape: rodapePrevia({
            abrir: `${base()}/purchase/stock_transfers/view/${encodeURIComponent(d.codigo)}`, rotuloAbrir: "Abrir transferência",
            editar: d.situacao === "A" ? linkPermitido(`${base()}/purchase/stock_transfers/edit/${encodeURIComponent(d.codigo)}`, "alterar") : "",
            menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({ chave: "transferencias_setores", carregar: carregarTransferencia, desenhar });
}
