import { itensMenu, base, janela, tabela as tabelaHtml, abrirTelaFiltrada, condicaoEm, escapar } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { informarLotesPendentes } from "../../../helpers/buscas/lote_serie.js";

/*
 * Menu "Mais ações" de Compras > Estoque > Acertos de estoque (linha da grid, rodapé da prévia e visualização).
 * Do menu de contexto da consulta do desktop (ACERTOS.dfm, PopupMenu1) vem "Séries/Lotes deste acerto"; o
 * "Consultar endereçamento no armazém" fica só no desktop (o Maestria ERP não tem o armazém). Da web: abrir o produto, a
 * Movimentação de estoque e os Lotes e séries do produto, e o Estornar (novo acerto no sentido oposto, 049.02).
 * Sem a permissão de um item (data-aviso-<ação> na .tela) ele aparece e o clique mostra o aviso.
 */

const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

/** HTML dos itens do menu para um acerto (linha da API: item, produto, produto_descricao, situacao). */
export function menuAcoes(r) {
    const acerto = [
        ["ver", "fa-eye", "Abrir o acerto"],
        ["lotes-acerto", "fa-layer-group", "Séries/lotes deste acerto"],
    ];
    if (!r.estornado_por && !r.estorno_de) acerto.push(["estornar", "fa-undo", "Estornar acerto"]);
    return itensMenu([
        ["Acerto", acerto],
        ["Produto", [
            ["produto", "fa-box", "Abrir cadastro do produto"],
            ["movimentacao", "fa-exchange-alt", "Movimentação de estoque do produto"],
            ["lotes", "fa-tags", "Lotes e séries do produto"],
        ]],
    ], { atributo: "acao-acerto", codigo: r.item });
}

/** Janela com os lotes/séries do acerto (como "Séries/Lotes deste acerto..." do desktop). */
export function mostrarLotes(r) {
    const $m = janela(`Séries/lotes do acerto ${escapar(r.item)}`, `${escapar(r.produto)} - ${escapar(r.produto_descricao || "")}`, "modal-lg");
    const lotes = r.lotes || [];
    $m.find(".modal-body").html(tabelaHtml([["Lote"], ["Série"], ["Validade"], ["Quantidade", true]],
        lotes.map((l) => `<tr><td>${escapar(l.lote || "—")}</td><td>${escapar(l.serie || "—")}</td><td>${dataBr(l.validade) || "Sem validade"}</td>
            <td class="text-right">${r.ent_sai === "S" ? "−" : "+"} ${qtd(l.quantidade)} ${escapar(r.unidade || "")}</td></tr>`),
        "Este acerto não tem lotes nem séries (o produto não controlava lote/série ou o acerto foi feito sem eles no SAX desktop)."));
}

/**
 * Estorno: pede o motivo e grava um novo acerto no sentido oposto (POST /acerto_estoque/:item/estornar). Quando a API
 * pede os lotes (acerto antigo sem lotes de produto que controla), abre a distribuição e tenta de novo.
 */
export async function estornarAcerto(r, aoConcluir) {
    const oposto = r.ent_sai === "S" ? "entrada" : "saída";
    const confirmacao = await Swal.fire({
        icon: "question",
        title: `Estornar o acerto ${escapar(r.item)}?`,
        html: `<p class="mb-2">Será lançado um novo acerto de <b>${oposto}</b> de <b>${qtd(r.quantidade)} ${escapar(r.unidade || "")}</b> de
            ${escapar(r.produto)} - ${escapar(r.produto_descricao || "")} no setor ${escapar(r.setor_nome || r.setor)}${r.lotes && r.lotes.length ? ", com os mesmos lotes" : ""}.
            O acerto original continua no histórico, marcado como estornado.</p>`,
        input: "textarea",
        inputLabel: "Motivo do estorno",
        inputPlaceholder: "Ex.: quantidade digitada errada",
        inputAttributes: { maxlength: 900, "aria-label": "Motivo do estorno" },
        showCancelButton: true,
        confirmButtonText: "Estornar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#1e1d3f",
        inputValidator: (v) => (!String(v || "").trim() ? "Informe o motivo do estorno." : undefined),
    });
    if (!confirmacao.isConfirmed) return;
    const corpo = { motivo: String(confirmacao.value || "").trim() };
    let res = await api_requisicao("POST", `/acerto_estoque/${r.item}/estornar`, corpo);
    if (!res.ok && res.status === 422 && res.dados && Array.isArray(res.dados.lotes_necessarios)) {
        await Swal.fire({ icon: "info", title: "Informe os lotes", text: res.mensagem });
        const lotes = await informarLotesPendentes(res.dados.lotes_necessarios.map((p) => ({ ...p, tipo: "acerto", descricao: p.descricao })));
        if (!lotes) return;
        res = await api_requisicao("POST", `/acerto_estoque/${r.item}/estornar`, { ...corpo, lotes: lotes[0].lotes });
    }
    if (!res.ok) {
        avisarErroApi(res, "Não foi possível estornar");
        return;
    }
    const avisos = (res.dados.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("");
    await Swal.fire({
        icon: "success",
        title: "Acerto estornado",
        html: `${escapar(res.dados.message)}${avisos ? `<ul class="text-left small mt-2 mb-0">${avisos}</ul>` : ""}`,
        confirmButtonColor: "#1e1d3f",
    });
    if (aoConcluir) aoConcluir(res.dados.item);
}

function abrirMovimentacao(r) {
    try {
        const salvos = JSON.parse(sessionStorage.getItem("estoque_movimentacao_filtros") || "null") || {};
        sessionStorage.setItem("estoque_movimentacao_filtros", JSON.stringify({ ...salvos, produto: String(r.produto), produto_texto: `${r.produto} - ${r.produto_descricao || ""}`, visao: "movimentos", lote: "" }));
    } catch (erro) { /* armazenamento indisponível: abre a tela sem o filtro */ }
    location.href = `${base()}/purchase/stock_movement`;
}

/**
 * Liga os cliques do menu (grid, prévia e visualização). registro(item) devolve a linha da API (ou a promessa dela);
 * aoEstornar(novoItem) roda depois do estorno gravado.
 */
export function ligarAcoes({ registro, aoEstornar }) {
    $(document).on("click", "[data-acao-acerto]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-acerto");
        const item = String($(this).data("codigo"));
        const r = (await registro(item)) || { item };
        switch (acao) {
            case "ver": location.href = `${base()}/purchase/stock_adjustments/view/${item}`; return;
            case "lotes-acerto": return mostrarLotes(r);
            case "estornar": return estornarAcerto(r, aoEstornar);
            case "produto": location.href = `${base()}/general/products/view/${r.produto}`; return;
            case "movimentacao": return abrirMovimentacao(r);
            case "lotes":
                return abrirTelaFiltrada({
                    chave: "lotes_series", rota: "purchase/lot_series", condicao: condicaoEm("produto", r.produto, `${r.produto} - ${r.produto_descricao || ""}`),
                    filtros: { texto: "", setor: "", saldo: "todos", validade: "", divergencia: "" },
                });
            default:
        }
    });
}
