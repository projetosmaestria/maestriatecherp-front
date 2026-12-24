import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, escapar } from "../../../helpers/acoes_registro.js";

/*
 * Mais ações de Contábil > Competências: as ações do menu de contexto da consulta do desktop
 * (u_ConsultaCompetencia.pas, PopupMenu) que valem na web. Estornar encerramento exige a 176.01 (Apuração de
 * Resultados), como no desktop; sem ela o item aparece e o clique mostra o aviso (data-aviso-estornar na .tela).
 * "Balancete desta competência" abre Contábil > Balancete já na empresa e na competência (167.01, data-aviso-balancete).
 * "Condomínio e publicidade a receber" abre a tela na empresa e no mês da competência (169.02, data-aviso-condominio).
 * A apuração continua no SAX desktop.
 */

/** Itens do menu "Mais ações" de uma competência da grid ou da tela do registro. */
export function itensMenu(r) {
    const encerrada = r.situacao === "E";
    return montarItens([
        ["Encerramento", [
            ["estornar", "fa-undo-alt", "Estornar encerramento", encerrada ? {} : { indisponivel: "Esta competência não está encerrada: não há encerramento para estornar." }],
        ]],
        ["Relatórios", [
            ["balancete", "fa-balance-scale", "Balancete desta competência"],
            ["condominio", "fa-file-invoice-dollar", "Condomínio e publicidade a receber"],
        ]],
    ], { atributo: "acao-competencia", codigo: r.codigo });
}

/**
 * Estorno do encerramento: mostra o que será desfeito (lotes de encerramento e lançamentos do período), pede a
 * confirmação e chama a API, que faz tudo numa transação. Devolve true quando estornou.
 */
export async function estornarEncerramento(codigo) {
    const r = await api_get_id("/competencia/", codigo);
    if (!r || r.codigo === undefined) {
        Swal.fire({ icon: "error", title: "Competência não encontrada" });
        return false;
    }
    if (r.situacao !== "E") {
        Swal.fire({ icon: "info", title: "Competência aberta", text: `A competência ${r.competencia} não está encerrada: não há encerramento para estornar.` });
        return false;
    }
    const mov = r.movimento || {};
    const lotes = Number(mov.lotes_encerramento) || 0;
    const empresa = r.filial ? `${r.filial}${r.empresa_nome ? " - " + r.empresa_nome : ""}` : "sem empresa";
    const confirmacao = await Swal.fire({
        icon: "warning",
        title: `Estornar o encerramento de ${escapar(r.competencia)}?`,
        html: `<p class="mb-2">Empresa ${escapar(empresa)}.</p>
            <ul class="text-left mb-2">
                <li>${lotes ? `${lotes} lote(s) de encerramento e os lançamentos deles serão <b>excluídos</b>` : "Não há lote de encerramento no período"};</li>
                <li>os lançamentos, os lotes e os saldos do mês voltam a ficar <b>abertos</b>;</li>
                <li>a competência fica aberta, sem a data do encerramento.</li>
            </ul>
            <p class="text-muted small mb-0">Para encerrar de novo, faça a apuração de resultados no SAX desktop.</p>`,
        showCancelButton: true,
        confirmButtonText: "Estornar encerramento",
        cancelButtonText: "Cancelar",
        focusCancel: true,
    });
    if (!confirmacao.isConfirmed) return false;

    // A API devolve o motivo (403 com o caminho da permissão, 422 se não está encerrada)
    const resultado = await api_requisicao("POST", `/competencia/${encodeURIComponent(codigo)}/estornar`, {});
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível estornar o encerramento");
        return false;
    }
    Swal.fire({ icon: "success", title: "Encerramento estornado", text: resultado.dados.message });
    return true;
}

/** Abre o Balancete (mensal) na empresa e na competência, pelos filtros salvos da tela do balancete. */
export async function abrirBalancete(codigo) {
    const r = await api_get_id("/competencia/", codigo);
    if (!r || r.codigo === undefined) {
        Swal.fire({ icon: "error", title: "Competência não encontrada" });
        return;
    }
    let salvo = {};
    try { salvo = JSON.parse(sessionStorage.getItem("contabil_balancete_filtros") || "{}") || {}; } catch (e) { salvo = {}; }
    sessionStorage.setItem("contabil_balancete_filtros", JSON.stringify({
        ...salvo,
        filial: String(r.filial || ""),
        modo: "mensal",
        competencia: `${r.exercicio}-${String(r.mes).padStart(2, "0")}`,
    }));
    location.href = `${window.base_url}/accounting/trial_balance`;
}

/** Abre Condomínio e publicidade a receber na empresa e no mês da competência. */
export async function abrirCondominio(codigo) {
    const r = await api_get_id("/competencia/", codigo);
    if (!r || r.codigo === undefined) {
        Swal.fire({ icon: "error", title: "Competência não encontrada" });
        return;
    }
    sessionStorage.setItem("contabil_condominio_publicidade_filtros", JSON.stringify({
        filiais: String(r.filial || ""),
        mes: `${r.exercicio}-${String(r.mes).padStart(2, "0")}`,
    }));
    location.href = `${window.base_url}/accounting/condominium_receivable`;
}

/** Liga os cliques dos itens do menu (grid e tela do registro); aoConcluir recarrega o que estiver na tela. */
export function ligarAcoes(container, aoConcluir) {
    $(container).on("click", "[data-acao-competencia]", async function (e) {
        e.preventDefault();
        const acao = $(this).attr("data-acao-competencia");
        const codigo = $(this).attr("data-codigo");
        if (acao === "balancete") {
            abrirBalancete(codigo);
            return;
        }
        if (acao === "condominio") {
            abrirCondominio(codigo);
            return;
        }
        if (acao === "estornar" && (await estornarEncerramento(codigo)) && aoConcluir) aoConcluir();
    });
}
