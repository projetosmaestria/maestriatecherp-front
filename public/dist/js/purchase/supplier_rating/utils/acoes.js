import { escapar, moeda, qtd, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";
import { botoesRecebimento } from "./recebimento.js";

/*
 * Menu "Mais ações" do fornecedor no painel da avaliação (linha da grid e rodapé da prévia):
 *   - Recebimentos avaliados (1029.01, a da própria tela): janela com os recebimentos da janela de cálculo
 *     (GET /avaliacao_fornecedor/:fornecedor/recebimentos, até 500, mais recentes primeiro);
 *   - Registrar ocorrência (1030.02) e Ocorrências do fornecedor (1030.01): Compras > Ocorrências de fornecedor, nova já
 *     com o fornecedor ou a listagem filtrada por ele;
 *   - Pedidos de compra do fornecedor (028.01): abre Compras > Pedidos de compra com o filtro avançado do fornecedor
 *     e todas as situações.
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-pedidos da .tela); a API confere de novo.
 */

const fornecedores = new Map();

export function lembrar(r) {
    if (!r || r.fornecedor === undefined) return;
    fornecedores.set(String(r.fornecedor), { ...(fornecedores.get(String(r.fornecedor)) || {}), ...r });
}

const nomeDe = (r) => String(r.fornecedor_nome || r.nome || r.fornecedor_razao || r.razao || `Fornecedor ${r.fornecedor}`).trim();

export function itensMenu(r) {
    lembrar(r);
    return montarItens([
        ["Consultas", [["recebimentos", "fa-truck-loading", "Recebimentos avaliados"], ["homologacao", "fa-id-card", "Homologação e documentos"]]],
        ["Relatórios", [["scorecard", "fa-file-pdf", "Scorecard do fornecedor (PDF)"]]],
        ["Ocorrências", [["registrar_ocorrencia", "fa-plus-circle", "Registrar ocorrência"], ["ocorrencias", "fa-exclamation-triangle", "Ocorrências do fornecedor"]]],
        ["Outras telas", [["pedidos", "fa-file-invoice-dollar", "Pedidos de compra do fornecedor"]]],
    ], { atributo: "acao-avaliacao", codigo: r.fornecedor });
}

const ORIGEM = { C: "conferência do recebimento", N: "entrada da nota" };

/** Situação do prazo de um recebimento (sem previsão, no prazo, atraso justificado ou atrasado). */
export function prazo(x, tolerancia = 0) {
    if (!x.prevista) return '<span class="grid-subtitulo" title="Sem previsão de entrega: não conta no prazo">sem previsão</span>';
    const dias = Number(x.dias_atraso) || 0;
    if (x.atraso_empresa === "S" && dias > 0) return `<span class="text-muted" title="Atraso justificado como causado pela empresa: conta como no prazo">${dias} dia(s), justificado</span>`;
    if (dias <= 0) return `<span class="af-sobe">no prazo${dias < 0 ? ` (${-dias} dia(s) antes)` : ""}</span>`;
    if (dias <= tolerancia) return `<span class="af-sobe" title="Dentro da tolerância">${dias} dia(s), na tolerância</span>`;
    return `<span class="af-desce">${dias} dia(s) de atraso</span>`;
}

/** Resumo das divergências de um recebimento (itens divergentes, fora do pedido, avarias, incompleto). */
export function divergencias(x) {
    const partes = [];
    if (Number(x.divergentes)) partes.push(`${x.divergentes} item(ns) divergente(s)`);
    if (Number(x.fora_pedido)) partes.push(`${x.fora_pedido} fora do pedido`);
    if (Number(x.avarias)) partes.push(`${x.avarias} avaria(s)`);
    if (x.completo === "N") partes.push("entrega incompleta");
    return partes.length ? `<span class="text-warning">${escapar(partes.join(", "))}</span>` : '<span class="grid-subtitulo">nenhuma</span>';
}

export const linkPedido = (pedido) => `<a href="${base()}/purchase/purchase_orders/view/${encodeURIComponent(pedido)}" class="grid-numero" target="_blank" rel="noopener" title="Abrir o pedido de compra em outra aba">${escapar(pedido)}</a>`;

async function recebimentos(r) {
    const $m = janela("Recebimentos avaliados", `${escapar(r.fornecedor)} · ${escapar(nomeDe(r))}`);
    let d;
    try { d = await consultar(`/avaliacao_fornecedor/${encodeURIComponent(r.fornecedor)}/recebimentos`); } catch (e) { return falhou($m, e); }
    const lista = Array.isArray(d.data) ? d.data : [];
    const linhas = lista.map((x) => `
        <tr>
            <td>${linkPedido(x.pedido)}${Number(x.nota) ? `<div class="grid-subtitulo">Nota ${escapar(x.nota)}</div>` : ""}</td>
            <td>${escapar(x.categoria || "—")}</td>
            <td class="text-nowrap">${dataBr(x.prevista) || '<span class="grid-subtitulo">—</span>'}</td>
            <td class="text-nowrap">${dataBr(x.entrega)}<div class="grid-subtitulo">${escapar(ORIGEM[x.origem] || "")}</div></td>
            <td>${prazo(x)}${x.justificativa ? `<div class="grid-subtitulo">${escapar(x.justificativa)}</div>` : ""}</td>
            <td class="text-right text-nowrap">${qtd(x.qtd_recebida)} de ${qtd(x.qtd_pedida)}${Number(x.qtd_rejeitada) ? `<div class="text-danger small">${qtd(x.qtd_rejeitada)} rejeitada(s)</div>` : ""}</td>
            <td>${divergencias(x)}</td>
            <td class="text-right text-nowrap">${moeda(x.valor)}${x.preco_relativo !== null && x.preco_relativo !== undefined ? `<div class="grid-subtitulo" title="Preço pago (líquido dos descontos) em % da referência (média das cotações ou último preço pago a outro fornecedor)">${Number(x.preco_relativo).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% da ref.</div>` : ""}</td>
            <td class="text-right">${botoesRecebimento(x)}</td>
        </tr>`);
    $m.find(".modal-body").html(`
        <p class="tela-resumo mb-2">${lista.length.toLocaleString("pt-BR")} recebimento${lista.length === 1 ? "" : "s"} avaliado${lista.length === 1 ? "" : "s"}${lista.length >= 500 ? " (os 500 mais recentes)" : ""}.
            A entrega é a data da conferência do recebimento ou, sem conferência, a da entrada da nota.</p>
        ${tabela([["Pedido"], ["Categoria"], ["Previsão"], ["Entrega"], ["Prazo"], ["Recebido", true], ["Divergências"], ["Valor", true], ["", true]], linhas,
        "Nenhum recebimento deste fornecedor foi avaliado ainda.")}`);
}

function pedidos(r) {
    const condicao = condicaoEm("fornecedor", r.fornecedor, `${r.fornecedor} - ${nomeDe(r)}`);
    return abrirTelaFiltrada({
        chave: "pedidos_compra", rota: "purchase/purchase_orders",
        condicao, filtros: { texto: "", situacao: "", filial: "", data_inicio: "", data_fim: "" },
    });
}

/** Compras > Ocorrências de fornecedor já filtrada pelo fornecedor (todas as situações). */
function ocorrencias(r) {
    return abrirTelaFiltrada({
        chave: "fornecedor_ocorrencia", rota: "purchase/supplier_occurrences",
        condicao: { op: "E", itens: [{ campo: "fornecedor_codigo", operador: "igual", valor: Number(r.fornecedor) }] },
        filtros: { texto: "" },
    });
}

export function ligarAcoesAvaliacao() {
    $(document).on("click", "[data-acao-avaliacao]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-avaliacao");
        const r = fornecedores.get(String($(this).data("codigo"))) || { fornecedor: $(this).data("codigo") };
        if (acao === "recebimentos") recebimentos(r);
        if (acao === "homologacao") import("./homologacao.js").then((m) => m.abrirHomologacao(r.fornecedor, { nome: nomeDe(r) }));
        if (acao === "scorecard") {
            const periodo = $("#filtro_periodo").val() || "";
            window.open(`${base()}/purchase/supplier_rating/scorecard/${encodeURIComponent(r.fornecedor)}${periodo ? `?periodo=${encodeURIComponent(periodo)}` : ""}`, "_blank", "noopener");
        }
        if (acao === "pedidos") pedidos(r);
        if (acao === "ocorrencias") ocorrencias(r);
        if (acao === "registrar_ocorrencia") location.href = `${base()}/purchase/supplier_occurrences/create?fornecedor=${encodeURIComponent(r.fornecedor)}`;
    });
}
