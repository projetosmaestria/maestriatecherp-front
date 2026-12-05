import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { janela, falhou, tabela } from "../../../helpers/acoes_registro.js";
import { abrirRastreamento } from "../../../financial/billings/utils/alteracoes.js";

/*
 * Vendas > Controle de pedidos: notas de saída do pedido e o rastreamento de cada uma (API GET /controle_pedidos/:id/entregas).
 * Usado no bloco "Notas e rastreamento" da prévia e na janela do "Mais ações". O rastreamento é gravado pela janela do
 * Gerenciador de faturamentos (financial/billings, PUT /faturamentos/:id/rastreamento, permissão 033.07).
 */

const base = () => window.base_url || "";
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export const ETAPAS = {
    pedido: { nome: "Pedido", cor: "secondary", icone: "fa-clipboard-list" },
    faturado: { nome: "Faturado", cor: "primary", icone: "fa-file-invoice" },
    transito: { nome: "Em trânsito", cor: "warning", icone: "fa-truck" },
    entregue: { nome: "Entregue", cor: "success", icone: "fa-check-circle" },
};

const NFE = { N: "Não transmitida", T: "Aguardando a SEFAZ", R: "Rejeitada", P: "Pendente de transmissão", A: "Autorizada", D: "Denegada", C: "Cancelada" };

export function seloEtapa(etapa) {
    const e = ETAPAS[etapa] || { nome: etapa || "", cor: "light", icone: "fa-circle" };
    return `<span class="badge badge-${e.cor}"><i class="fas ${e.icone} mr-1" aria-hidden="true"></i>${escapar(e.nome)}</span>`;
}

/** Texto do prazo: "atrasado 3 dias", "vence hoje", "em 5 dias" (classe para a cor). */
export function textoPrazo(r) {
    if (r.dias_para_entrega === null || r.dias_para_entrega === undefined) return { texto: "", classe: "" };
    const d = Number(r.dias_para_entrega);
    if (d < 0) return { texto: `atrasado ${Math.abs(d)} ${Math.abs(d) === 1 ? "dia" : "dias"}`, classe: "atrasado" };
    if (d === 0) return { texto: "vence hoje", classe: "proximo" };
    return { texto: `em ${d} ${d === 1 ? "dia" : "dias"}`, classe: r.prazo === "proximo" ? "proximo" : "" };
}

export async function carregarEntregas(codigo) {
    const r = await api_requisicao("GET", `/controle_pedidos/${encodeURIComponent(codigo)}/entregas`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar as notas e o rastreamento." };
    return r.dados;
}

const nomeNota = (n) => [n.serie, n.numero].filter((x) => x !== null && x !== undefined && x !== "").join("-");

function linhaRastreio(x) {
    const partes = [
        x.cod_rastreio ? `<span class="grid-numero">${escapar(x.cod_rastreio)}</span>` : "",
        x.data_coleta ? `coleta ${dataBr(x.data_coleta)}` : "",
        x.previsao ? `previsão ${dataBr(x.previsao)}` : "",
        x.data_entrega ? `<b class="text-success">entregue ${dataBr(x.data_entrega)}</b>` : "",
        x.status_transportadora ? escapar(x.status_transportadora) : "",
    ].filter(Boolean);
    return `<div class="grid-subtitulo"><i class="fas fa-truck fa-fw mr-1" aria-hidden="true"></i>${partes.join(" · ") || "rastreamento sem datas"}</div>`;
}

/** Bloco "Notas e rastreamento" da prévia (HTML). */
export function blocoEntregas(d) {
    if (!d) return '<p class="text-muted mb-0">Não foi possível carregar as notas agora.</p>';
    const notas = (d.notas || []).map((n) => `
        <div class="pd-linha"><span><a href="${base()}/financial/billings/view/${encodeURIComponent(n.codigo)}" title="Abrir no Gerenciador de faturamentos">NF ${escapar(nomeNota(n))}</a></span>
            <span>${dataBr(n.emissao)}</span></div>
        ${(n.rastreamento || []).map(linhaRastreio).join("") || '<div class="grid-subtitulo">Sem rastreamento</div>'}`).join("");
    const doPedido = (d.rastreamento_pedido || []).map(linhaRastreio).join("");
    return notas || doPedido ? `${notas}${doPedido}` : '<p class="text-muted mb-0">Nenhuma nota de saída emitida para este pedido.</p>';
}

/** Janela "Notas e rastreamento" (Mais ações): cada nota com o rastreamento e o botão para registrar/alterar. */
export async function janelaEntregas(codigo, aoMudar) {
    const $m = janela("Notas e rastreamento", `Pedido ${escapar(codigo)}`);
    let d;
    try {
        d = await carregarEntregas(codigo);
    } catch (e) {
        return falhou($m, e);
    }
    const linhas = (d.notas || []).map((n) => {
        const rastreios = (n.rastreamento || []);
        return `<tr>
            <td><a href="${base()}/financial/billings/view/${encodeURIComponent(n.codigo)}" class="grid-titulo">NF ${escapar(nomeNota(n))}</a>
                <div class="grid-subtitulo">${escapar(NFE[n.situacao_nfe] || n.situacao_nfe || "")}</div></td>
            <td class="text-nowrap">${dataBr(n.emissao)}</td>
            <td class="text-right text-nowrap grid-numero">${moeda(n.total)}</td>
            <td>${rastreios.map(linhaRastreio).join("") || '<span class="grid-subtitulo">Sem rastreamento</span>'}</td>
            <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-rastreio" data-nota="${escapar(n.codigo)}" data-titulo="NF ${escapar(nomeNota(n))}">
                <i class="fas fa-truck mr-1"></i>${rastreios.length ? "Alterar" : "Registrar"} rastreamento</button></td>
        </tr>`;
    });
    const doPedido = (d.rastreamento_pedido || []).length
        ? `<h6 class="mt-3">Rastreamento gravado só com o pedido</h6>${d.rastreamento_pedido.map(linhaRastreio).join("")}` : "";
    $m.find(".modal-body").html(`
        <div class="mb-2">Etapa atual: ${seloEtapa(d.etapa)}</div>
        ${tabela([["Nota"], ["Emissão"], ["Total", true], ["Rastreamento"], [""]], linhas, "Nenhuma nota de saída emitida para este pedido. O rastreamento é registrado na nota, depois do faturamento.")}
        ${doPedido}
        <p class="ajuda mt-2 mb-0">O pedido passa para "Em trânsito" quando a nota tem a data da coleta e para "Entregue" quando tem a data da entrega
            (também atualizadas pelas ocorrências de entrega das transportadoras).</p>`);
    $m.on("click", ".btn-rastreio", function () {
        const nota = $(this).data("nota");
        const titulo = $(this).data("titulo");
        $m.modal("hide");
        $m.one("hidden.bs.modal", () => abrirRastreamento(nota, titulo, aoMudar));
    });
}
