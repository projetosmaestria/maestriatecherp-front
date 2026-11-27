import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

/*
 * Parâmetros da Gestão de Vendas (GET/PUT /parametros_gestao_vendas), como o TFRM_CadastroParametrosGestaoVendas do
 * desktop: a quantidade múltipla para a impressão de etiquetas e o registro de contato ao efetuar venda.
 */

let gravado = null;

const lerTela = () => ({
    qtde_minima_etiquetas: $("#qtde_minima_etiquetas").val() === "" ? 0 : Number($("#qtde_minima_etiquetas").val()),
    registrar_contato_venda: $("#registrar_contato_venda").is(":checked") ? "S" : "N",
});

function mudou() {
    const t = lerTela();
    return t.qtde_minima_etiquetas !== gravado.qtde_minima_etiquetas || t.registrar_contato_venda !== gravado.registrar_contato_venda;
}

function atualizarBotoes() {
    const m = gravado && mudou();
    $("#btnGravar, #btnDesfazer").prop("disabled", !m);
    $("#situacao").text(m ? "Há alterações não gravadas." : gravado && gravado.gravado ? "" : "Nada gravado ainda: valem os padrões.");
}

function mostrar(p) {
    gravado = p;
    $("#qtde_minima_etiquetas").val(p.qtde_minima_etiquetas);
    $("#registrar_contato_venda").prop("checked", p.registrar_contato_venda === "S");
    atualizarBotoes();
}

async function gravar() {
    const corpo = lerTela();
    if (!Number.isInteger(corpo.qtde_minima_etiquetas) || corpo.qtde_minima_etiquetas < 0 || corpo.qtde_minima_etiquetas > 9999) {
        Swal.fire({ icon: "warning", title: "Parâmetros", text: "Informe uma quantidade inteira de 0 a 9999." });
        return;
    }
    const $b = $("#btnGravar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando…');
    const r = await api_requisicao("PUT", "/parametros_gestao_vendas/", corpo);
    $b.html('<i class="fas fa-check mr-1"></i> Gravar');
    if (!r.ok) { atualizarBotoes(); avisarErroApi(r, "Gravar os parâmetros"); return; }
    mostrar(r.dados);
    toastr["success"](r.dados.message);
}

$(async function () {
    const r = await consultarApi("/parametros_gestao_vendas/");
    if (!r.ok) {
        if (r.status === 409) { $("#aviso").removeClass("d-none").text(r.mensagem); $("#form-parametros :input").prop("disabled", true); return; }
        avisarErroApi(r, "Parâmetros da Gestão de Vendas");
        return;
    }
    mostrar(r.dados);
    $("#qtde_minima_etiquetas, #registrar_contato_venda").on("input change", atualizarBotoes);
    $("#btnDesfazer").on("click", () => mostrar(gravado));
    $("#btnGravar").on("click", gravar);
    window.addEventListener("beforeunload", (e) => { if (gravado && mudou()) { e.preventDefault(); e.returnValue = ""; } });
});
