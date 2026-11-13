import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do lançamento extra do proprietário (linha da listagem e prévia). O menu de contexto da consulta
 * do desktop (u_consultaExtrasContratoAdm.pas) não tem ações próprias; a ação escolhida para a web é:
 *   - Replicar lançamento (450.02): copia o lançamento para os meses seguintes até dezembro, pulando os meses que já
 *     têm o mesmo lançamento (como o "Replicar" do cadastro do desktop).
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-replicar da .tela); a API confere de novo.
 */

const lancamentos = new Map();
let aoMudar = null;
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** O que fazer depois de mudar os lançamentos (recarregar a grid e a prévia). */
export function configurarAcoes({ depoisDeMudar }) {
    aoMudar = depoisDeMudar || null;
}

export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    lancamentos.set(String(r.codigo), { ...(lancamentos.get(String(r.codigo)) || {}), ...r });
}

export function itensMenu(r) {
    lembrar(r);
    return montarItens([
        ["Ações", [["replicar", "fa-clone", "Replicar nos meses seguintes"]]],
    ], { atributo: "acao-extra", codigo: r.codigo });
}

/** Mais ações > Replicar: confirma os meses e grava (POST /contrato_adm_extra/:id/replicar). */
async function replicar(r) {
    const mes = Number(String(r.referencia || "").slice(5, 7));
    const ano = String(r.referencia || "").slice(0, 4);
    if (!mes) return toastr["warning"]("Abra a prévia do lançamento e tente de novo.");
    if (mes >= 12) return Swal.fire({ icon: "info", title: "Nada a replicar", text: "O lançamento é de dezembro: não há meses seguintes no mesmo ano." });
    const resposta = await Swal.fire({
        icon: "question",
        title: "Replicar o lançamento?",
        html: `${escapar(r.servico_nome || `Serviço ${r.servico}`)} de <b>${escapar(r.proprietario_nome || `Fornecedor ${r.proprietario}`)}</b>
            será lançado de <b>${MESES[mes]}</b> até <b>dezembro de ${escapar(ano)}</b> (dia 1 de cada mês, em aberto).
            <div class="small text-muted mt-2">Os meses que já têm este lançamento ficam de fora.</div>`,
        showCancelButton: true, confirmButtonText: "Replicar", cancelButtonText: "Cancelar",
    });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/contrato_adm_extra/${encodeURIComponent(r.codigo)}/replicar`, {});
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível replicar o lançamento");
    toastr["success"](resultado.dados.message, "Sucesso");
    if (aoMudar) aoMudar(r.codigo);
}

export function ligarAcoesExtra() {
    $(document).on("click", "[data-acao-extra]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-extra");
        const r = lancamentos.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        if (acao === "replicar") replicar(r);
    });
}
