import { api_get } from "../../../helpers/api/get.js";
import { itensMenu as montarItens } from "../../../helpers/acoes_registro.js";
import { abrirConferencia } from "../../lots/utils/acoes.js";

/*
 * Mais ações de Contábil > Lançamentos contábeis. A consulta do desktop (u_consultaMvtoContabil.pas) não tem menu de
 * contexto: só a impressão (relatório de conferência do lote, 164.05). Na web o menu leva também ao lote do lançamento
 * e filtra a grid pelos lançamentos do mesmo lote. Sem a permissão o item aparece e o clique mostra o aviso
 * (data-aviso-relatorio na .tela).
 */

const base = () => window.base_url || "";

/** Itens do menu "Mais ações" de um lançamento da grid ou da prévia. */
export function itensMenu(r) {
    return montarItens([
        ["Lote", [
            ["abrir_lote", "fa-layer-group", `Abrir o lote ${r.lote}`],
            ["filtrar_lote", "fa-filter", "Lançamentos deste lote"],
        ]],
        ["Relatórios", [
            ["conferencia", "fa-clipboard-check", "Relatório de conferência do lote", { permissao: "relatorio" }],
        ]],
    ], { atributo: "acao-lancamento", codigo: r.codigo });
}

/**
 * Relatório de conferência (do Lote de lançamentos) com os lotes dos lançamentos: os selecionados ou, sem seleção,
 * os dos filtros. A API devolve os lotes (até 200).
 */
export async function conferenciaDosLancamentos({ ids = [], filtros = {} } = {}) {
    const params = ids.length ? { ids: ids.join(","), somente_lotes: 1 } : { ...filtros, somente_lotes: 1 };
    const r = await api_get("/contabil_lancamento/", params).catch(() => null);
    if (!r || !Array.isArray(r.lotes)) {
        toastr["error"]("Não foi possível montar o relatório de conferência agora. Tente novamente.");
        return;
    }
    if (!r.lotes.length) {
        Swal.fire({ icon: "info", title: "Nenhum lançamento", text: "Os filtros não trazem nenhum lançamento para o relatório." });
        return;
    }
    if (r.passou) {
        Swal.fire({
            icon: "info",
            title: "Muitos lotes para o relatório",
            text: `O relatório de conferência sai com até ${r.limite} lotes por vez e os lançamentos ${ids.length ? "selecionados" : "dos filtros"} são de mais lotes. Selecione menos lançamentos ou filtre mais (empresa, período, lote...).`,
        });
        return;
    }
    abrirConferencia({ ids: r.lotes });
}

/**
 * Liga os cliques dos itens do menu (grid e prévia).
 * registro(codigo): os dados do lançamento; filtrarLote(lote): filtra a grid pelo lote.
 */
export function ligarAcoes(container, { registro = () => null, filtrarLote } = {}) {
    $(container).on("click", "[data-acao-lancamento]", function (e) {
        e.preventDefault();
        const acao = $(this).attr("data-acao-lancamento");
        const r = registro($(this).attr("data-codigo"));
        if (!r) return;
        if (acao === "abrir_lote") location.href = `${base()}/accounting/lots/view/${r.lote_codigo}`;
        if (acao === "filtrar_lote" && filtrarLote) filtrarLote(r.lote);
        if (acao === "conferencia") abrirConferencia({ ids: [r.lote_codigo] });
    });
}
