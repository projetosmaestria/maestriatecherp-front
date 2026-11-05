import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de detalhamento GNRe (criar, editar e visualizar), como o SAX desktop
 * (_Shared/forms_consulta/uFrmCadastroDetalhamentoGNRe.pas). UF, código e descrição obrigatórios; a API
 * confere de novo e recusa o mesmo código na mesma UF (422 com a lista dos problemas).
 */

let alterado = false;

const CAMPOS = { uf: "UF", codigo_gnre: "Código", descricao: "Descrição" };
const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/gnre_details");

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = Object.keys(CAMPOS).filter((c) => !$("#" + c).val().trim());
    if (!faltando.length) return true;
    faltando.forEach((c) => $("#" + c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((c) => `<li>${CAMPOS[c]}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        uf: $("#uf").val(),
        codigo_gnre: $("#codigo_gnre").val().trim().toUpperCase(),
        descricao: $("#descricao").val().trim(),
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/detalhamento_gnre/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/detalhamento_gnre/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o detalhamento GNRe");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Detalhamento atualizado." : "Detalhamento cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const d = await api_get_id("/detalhamento_gnre/", $("#id").val());
    if (!d || typeof d !== "object" || !d.uf) {
        Swal.fire({ icon: "error", title: "Detalhamento GNRe não encontrado" }).then(voltar);
        return;
    }
    Object.keys(CAMPOS).forEach((c) => $("#" + c).val(d[c] || ""));
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "detalhamentos_gnre", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-detalhamento").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-detalhamento").on("keydown", "input", (e) => {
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
        if (modo === "create") $("#uf").trigger("focus");
    });
}
