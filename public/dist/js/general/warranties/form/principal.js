import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de garantia (criar, editar e visualizar). Só a descrição, gravada em maiúsculas como no desktop;
 * a API confere de novo a descrição repetida (422 com a lista dos problemas).
 */

let alterado = false;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/warranties");

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    if ($("#descricao").val().trim()) return true;

    $("#descricao").addClass("is-invalid");
    Swal.fire({ icon: "warning", title: "Revise os campos", html: '<ul class="text-left mb-0"><li>Descrição</li></ul>' })
        .then(() => $("#descricao").trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { descricao: $("#descricao").val().trim().toUpperCase() };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/garantia/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/garantia/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a garantia");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Garantia atualizada." : "Garantia cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const g = await api_get_id("/garantia/", $("#id").val());
    if (!g || typeof g !== "object" || !g.descricao) {
        Swal.fire({ icon: "error", title: "Garantia não encontrada" }).then(voltar);
        return;
    }
    $("#descricao").val(g.descricao);
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "garantia", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-garantia").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-garantia").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#descricao").trigger("focus");
    });
}
