import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, escapar, moeda } from "../../../helpers/acoes_registro.js";

/*
 * Mais ações de Contábil > Lote de lançamentos: as ações do menu de contexto da consulta do desktop
 * (u_consultaLoteContabil.pas, PopupGridConsulta) que valem na web:
 *   - Relatório de conferência do lote (164.05; o desktop imprime pelo menu Relatórios);
 *   - Recalcular lote ("Recalculo do Lote Contábil..", 164.06): só nos lotes gerados pela integração.
 * "Corrigir HP.." e "Limpar lotes sem movimento.." continuam no SAX desktop.
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-relatorio / data-aviso-integracao na .tela).
 */

const base = () => window.base_url || "";

/** Itens do menu "Mais ações" de um lote da grid, da prévia ou da tela do registro. */
export function itensMenu(r) {
    const naoRecalcula = !r.integracao
        ? "Lote lançado à mão: só os lotes gerados pela integração (pagar, receber e arquivo retorno) são recalculados."
        : r.bloqueio || "";
    return montarItens([
        ["Relatórios", [
            ["conferencia", "fa-clipboard-check", "Relatório de conferência", { permissao: "relatorio" }],
        ]],
        ["Integração", [
            ["recalcular", "fa-sync-alt", "Recalcular lote", { permissao: "integracao", indisponivel: naoRecalcula }],
        ]],
    ], { atributo: "acao-lote", codigo: r.codigo });
}

/**
 * Relatório de conferência (PDF em outra aba): os lotes de `ids` ou, sem ids, os dos filtros da listagem. Pergunta se
 * entram o histórico dos lançamentos e o resumo por conta, como as opções do relatório do desktop.
 */
export async function abrirConferencia({ ids = [], filtros = {}, total = null } = {}) {
    if (!ids.length && total !== null && total > 200) {
        Swal.fire({
            icon: "info",
            title: "Muitos lotes para o relatório",
            text: `O relatório de conferência sai com até 200 lotes por vez e os filtros trazem ${total.toLocaleString("pt-BR")}. Selecione os lotes na grid ou filtre mais (empresa, período...).`,
        });
        return;
    }
    const escolha = await Swal.fire({
        title: "Relatório de conferência",
        html: `<p class="mb-2">${ids.length ? `${ids.length} lote(s) selecionado(s)` : "Lotes dos filtros aplicados"}, com os lançamentos de cada um.</p>
            <div class="text-left d-inline-block">
                <div class="custom-control custom-checkbox mb-1">
                    <input type="checkbox" class="custom-control-input" id="conf_historico" checked>
                    <label class="custom-control-label" for="conf_historico">Mostrar o histórico de cada lançamento</label>
                </div>
                <div class="custom-control custom-checkbox">
                    <input type="checkbox" class="custom-control-input" id="conf_resumo">
                    <label class="custom-control-label" for="conf_resumo">Incluir o resumo por conta (débitos e créditos)</label>
                </div>
            </div>`,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-file-pdf mr-1"></i> Gerar PDF',
        cancelButtonText: "Cancelar",
        preConfirm: () => ({ historico: $("#conf_historico").is(":checked"), resumo: $("#conf_resumo").is(":checked") }),
    });
    if (!escolha.isConfirmed) return;
    const params = new URLSearchParams({
        ...(ids.length ? { ids: ids.join(",") } : filtros),
        historico: escolha.value.historico ? "1" : "0",
        resumo: escolha.value.resumo ? "1" : "0",
    });
    window.open(`${base()}/accounting/lots/conferencia?${params}`, "_blank", "noopener");
}

/** Avisos do recálculo (contas que faltam nos parâmetros da integração...) numa caixa com rolagem: podem ser dezenas. */
const caixaAvisos = (avisos, classe = "") => (avisos.length
    ? `<div class="alert alert-warning text-left small mb-0 ${classe}">
        <div class="font-weight-bold mb-1"><i class="fas fa-exclamation-triangle mr-1"></i>${avisos.length === 1 ? "1 aviso" : `${avisos.length} avisos`}</div>
        <ul class="mb-0 pl-3" style="max-height:150px;overflow-y:auto">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>
    </div>`
    : "");

const contaTexto = (codigo, nomes) => (codigo ? `${codigo}${nomes && nomes[codigo] ? ` - ${nomes[codigo]}` : ""}` : "—");

/**
 * Recalcular lote da integração: simula na API (?simular=1), mostra o que fica (lançamentos e total, com os avisos) e,
 * confirmado, grava. A API refaz numa transação e registra no histórico do lote. Devolve true quando recalculou.
 */
export async function recalcularLote(codigo, registro) {
    Swal.fire({ title: "Calculando…", text: "Refazendo os lançamentos a partir dos títulos e das baixas.", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const simulacao = await api_requisicao("POST", `/contabil_lote/${encodeURIComponent(codigo)}/recalcular?simular=1`, {});
    if (!simulacao.ok) {
        Swal.close();
        avisarErroApi(simulacao, "Não foi possível recalcular o lote");
        return false;
    }
    const s = simulacao.dados || {};
    const novos = Array.isArray(s.lancamentos) ? s.lancamentos : [];
    const avisos = Array.isArray(s.avisos) ? s.avisos : [];
    const antes = registro ? `${registro.qtd_lancamentos} lançamento(s), total ${moeda(registro.total)}` : "";
    const linhas = novos.slice(0, 30).map((l) => `<tr><td>${escapar(contaTexto(l.lig_id_debito ?? l.conta_debito, s.contas))}</td><td>${escapar(contaTexto(l.lig_id_credito ?? l.conta_credito, s.contas))}</td><td class="text-right text-nowrap">${moeda(l.valor)}</td></tr>`).join("");
    const confirmacao = await Swal.fire({
        icon: "question",
        title: `Recalcular o lote ${escapar(registro ? registro.numero : codigo)}?`,
        width: 720,
        html: `<p class="mb-2">Os lançamentos do lote são refeitos a partir dos títulos e das baixas do financeiro, como no SAX desktop.</p>
            ${antes ? `<p class="mb-1"><b>Hoje:</b> ${escapar(antes)}</p>` : ""}
            <p class="mb-2"><b>Depois do recálculo:</b> ${novos.length} lançamento(s), total ${moeda(s.total)}</p>
            ${linhas ? `<div class="table-responsive text-left" style="max-height:240px"><table class="table table-sm mb-2"><thead><tr><th>Débito</th><th>Crédito</th><th class="text-right">Valor</th></tr></thead><tbody>${linhas}</tbody></table></div>` : ""}
            ${novos.length > 30 ? `<p class="small text-muted">… e mais ${novos.length - 30} lançamento(s).</p>` : ""}
            ${caixaAvisos(avisos)}
            ${registro && Number(registro.qtd_exportados) ? `<div class="alert alert-info text-left small mt-2 mb-0">${Number(registro.qtd_exportados)} lançamento(s) deste lote já foram exportados para a contabilidade: depois do recálculo, todos voltam a ficar pendentes de exportação.</div>` : ""}
            <p class="small text-muted mt-2 mb-0">Todos os lançamentos do lote são gravados de novo: ajustes feitos à mão neles são desfeitos e eles voltam a ficar pendentes de exportação para a contabilidade.</p>`,
        showCancelButton: true,
        confirmButtonText: "Recalcular",
        cancelButtonText: "Cancelar",
        focusCancel: true,
    });
    if (!confirmacao.isConfirmed) return false;

    const resultado = await api_requisicao("POST", `/contabil_lote/${encodeURIComponent(codigo)}/recalcular`, {});
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível recalcular o lote");
        return false;
    }
    const avisosFinais = (resultado.dados && resultado.dados.avisos) || [];
    Swal.fire({
        icon: "success",
        title: "Lote recalculado",
        html: `<p class="mb-0">${escapar(resultado.dados.message)}</p>${caixaAvisos(avisosFinais, "mt-2")}`,
    });
    return true;
}

/**
 * Liga os cliques dos itens do menu (grid, prévia e tela do registro).
 * registro(codigo): os dados do lote (para o resumo do recálculo); aoConcluir: recarrega o que estiver na tela.
 */
export function ligarAcoes(container, { registro = () => null, aoConcluir } = {}) {
    $(container).on("click", "[data-acao-lote]", async function (e) {
        e.preventDefault();
        const acao = $(this).attr("data-acao-lote");
        const codigo = $(this).attr("data-codigo");
        if (acao === "conferencia") abrirConferencia({ ids: [codigo] });
        if (acao === "recalcular" && (await recalcularLote(codigo, registro(codigo))) && aoConcluir) aoConcluir();
    });
}
