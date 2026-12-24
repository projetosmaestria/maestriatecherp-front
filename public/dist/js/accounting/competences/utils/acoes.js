import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, escapar, moeda, dataBr, janela, consultar, falhou } from "../../../helpers/acoes_registro.js";

/*
 * Mais ações de Contábil > Competências: as ações do menu de contexto da consulta do desktop
 * (u_ConsultaCompetencia.pas, PopupMenu) que valem na web. Encerrar (prévia numa janela, com a
 * confirmação no rodapé) e estornar o encerramento exigem a 176.01 (Apuração de Resultados), como no desktop; sem ela o
 * item aparece e o clique mostra o aviso (data-aviso-encerrar e data-aviso-estornar na .tela).
 * "Balancete desta competência" abre Contábil > Balancete já na empresa e na competência (167.01, data-aviso-balancete).
 * "Condomínio e publicidade a receber" abre a tela na empresa e no mês da competência (169.02, data-aviso-condominio).
 */

/** Itens do menu "Mais ações" de uma competência da grid ou da tela do registro. */
export function itensMenu(r) {
    const encerrada = r.situacao === "E";
    return montarItens([
        ["Encerramento", [
            ["encerrar", "fa-lock", "Encerrar competência", encerrada ? { indisponivel: "Esta competência já está encerrada." } : {}],
            ["estornar", "fa-undo-alt", "Estornar encerramento", encerrada ? {} : { indisponivel: "Esta competência não está encerrada: não há encerramento para estornar." }],
        ]],
        ["Relatórios", [
            ["balancete", "fa-balance-scale", "Balancete desta competência"],
            ["condominio", "fa-file-invoice-dollar", "Condomínio e publicidade a receber"],
        ]],
    ], { atributo: "acao-competencia", codigo: r.codigo });
}

const lista = (itens, classe, titulo) => (itens.length
    ? `<div class="alert ${classe}"><b>${titulo}</b><ul class="mb-0 pl-3">${itens.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul></div>` : "");
const quadro = (rotulo, valor, detalhe = "") => `<div class="col-6 col-lg-3 mb-2"><div class="grid-subtitulo">${rotulo}</div><div class="font-weight-bold">${valor}</div>${detalhe ? `<div class="grid-subtitulo">${detalhe}</div>` : ""}</div>`;
const nomeConta = (c) => (c ? `${escapar(c.cod_contabil)} ${escapar(c.nome)}` : "Não informada");

function desenharPrevia(p) {
    // No celular, débitos e créditos ficam embaixo do nome, para o saldo caber
    const linhas = p.contas.map((c) => `<tr><td><div class="grid-titulo">${escapar(c.nome)}</div><div class="grid-subtitulo">${escapar(c.cod_contabil)}</div>
            <div class="grid-subtitulo d-md-none">Déb. ${moeda(c.debitos)}<br>Créd. ${moeda(c.creditos)}</div></td>
        <td class="text-right grid-numero d-none d-md-table-cell">${moeda(c.debitos)}</td><td class="text-right grid-numero d-none d-md-table-cell">${moeda(c.creditos)}</td>
        <td class="text-right grid-numero">${moeda(c.saldo)} ${escapar(c.saldo_dc)}</td></tr>`);
    const contas = linhas.length
        ? `<table class="table table-sm grid-padrao mb-0"><thead><tr><th>Conta</th><th class="text-right d-none d-md-table-cell">Débitos</th><th class="text-right d-none d-md-table-cell">Créditos</th><th class="text-right">Saldo a zerar</th></tr></thead><tbody>${linhas.join("")}</tbody></table>`
        : '<p class="text-muted mb-0">Nenhuma conta de resultado com movimento: o período é encerrado sem lançamento.</p>';
    const meses = p.meses.length > 1 ? `${p.meses[0]} a ${p.meses[p.meses.length - 1]}` : p.meses[0];
    const parametros = `${window.base_url}/param/companies/parameters/${encodeURIComponent(p.filial)}?assunto=contabil_encerramento`;
    return `
        ${lista(p.problemas, "alert-danger", "Resolva antes de encerrar")}
        ${lista(p.avisos, "alert-warning", "Atenção")}
        <div class="row">
            ${quadro("Período", escapar(meses), `Encerramento ${escapar(p.tipo_texto.toLowerCase())}`)}
            ${quadro("Lançamentos", Number(p.lancamentos).toLocaleString("pt-BR"), `${Number(p.lotes).toLocaleString("pt-BR")} lote(s)`)}
            ${quadro("Contas credoras / devedoras", `${moeda(p.total_credor)} / ${moeda(p.total_devedor)}`)}
            ${quadro(escapar(p.resultado_texto), `<span class="${p.resultado < 0 ? "text-danger" : "text-success"}">${moeda(Math.abs(p.resultado))}</span>`, `Lançado em ${dataBr(p.data_lancamento)}`)}
        </div>
        <p class="mb-3"><b>Conta de apuração:</b> ${nomeConta(p.conta_apuracao)}<br><b>Conta de lucro ou prejuízo:</b> ${nomeConta(p.conta_resultado)}
            <br><a href="${parametros}" target="_blank" rel="noopener">Ver as contas do encerramento</a></p>
        <h6>Contas de resultado que serão zeradas</h6>
        ${contas}`;
}

/** Encerramento: prévia numa janela; "Encerrar" grava tudo ou nada. Chama aoConcluir quando encerrou. */
export async function encerrarCompetencia(codigo, aoConcluir) {
    const $m = janela("Encerrar competência", "Confira o resultado antes de gravar");
    const carregar = async () => {
        let p;
        try { p = await consultar(`/competencia/${encodeURIComponent(codigo)}/encerramento`); } catch (r) { falhou($m, r); return; }
        $m.find(".modal-title").text(`Encerrar ${p.periodo_texto}`);
        $m.find(".modal-header .grid-subtitulo").text(`Empresa ${p.filial}${p.empresa_nome ? " - " + p.empresa_nome : ""}`);
        $m.find(".modal-body").html(desenharPrevia(p));
        $m.find(".encerrar-confirmar").remove();
        if (!p.pode_encerrar) return;
        $(`<button type="button" class="btn btn-primary encerrar-confirmar"><i class="fas fa-lock mr-1"></i>Encerrar</button>`)
            .appendTo($m.find(".modal-footer"))
            .on("click", async function () {
                const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Encerrando…');
                const r = await api_requisicao("POST", `/competencia/${encodeURIComponent(codigo)}/encerrar`, { conferencia: p.conferencia });
                if (!r.ok) {
                    avisarErroApi(r, "Não foi possível encerrar a competência");
                    $b.remove();
                    carregar(); // mostra a situação de agora (ex.: lançamento novo depois da prévia)
                    return;
                }
                $m.modal("hide");
                await Swal.fire({ icon: "success", title: "Competência encerrada", text: r.dados.message });
                if (aoConcluir) aoConcluir();
            });
    };
    await carregar();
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
                <li>a competência fica aberta, sem a data do encerramento;</li>
                <li>no encerramento anual, os outros meses do ano encerrados junto também são reabertos.</li>
            </ul>
            <p class="text-muted small mb-0">Para encerrar de novo, use Mais ações &gt; Encerrar competência.</p>`,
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
    await Swal.fire({ icon: "success", title: "Encerramento estornado", text: resultado.dados.message });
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
        if (acao === "encerrar") {
            encerrarCompetencia(codigo, aoConcluir);
            return;
        }
        if (acao === "estornar" && (await estornarEncerramento(codigo)) && aoConcluir) aoConcluir();
    });
}
