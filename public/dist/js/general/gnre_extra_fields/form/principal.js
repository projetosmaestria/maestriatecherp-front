import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de campo extra GNRe (criar, editar e visualizar), como o SAX desktop
 * (_Shared/forms_consulta/uFrmCadastroCampoExtraGNRe.pas). Todos os campos são obrigatórios; a API confere
 * de novo e recusa o mesmo código na mesma UF e receita (422 com a lista dos problemas).
 */

let alterado = false;

const CAMPOS = { uf: "UF", receita: "Receita", codigo_gnre: "Código do campo", tipo: "Tipo", descricao: "Descrição" };
const MAIUSCULOS = ["receita", "codigo_gnre", "descricao"];
const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/gnre_extra_fields");

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = Object.keys(CAMPOS).filter((c) => !String($("#" + c).val() || "").trim());
    if (!faltando.length) return true;
    faltando.forEach((c) => $("#" + c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((c) => `<li>${CAMPOS[c]}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = Object.fromEntries(Object.keys(CAMPOS).map((c) => {
        const valor = String($("#" + c).val() || "").trim();
        return [c, MAIUSCULOS.includes(c) ? valor.toUpperCase() : valor];
    }));
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/campo_extra_gnre/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/campo_extra_gnre/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o campo extra GNRe");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Campo extra atualizado." : "Campo extra cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const c = await api_get_id("/campo_extra_gnre/", $("#id").val());
    if (!c || typeof c !== "object" || !c.uf) {
        Swal.fire({ icon: "error", title: "Campo extra GNRe não encontrado" }).then(voltar);
        return;
    }
    Object.keys(CAMPOS).forEach((campo) => $("#" + campo).val(c[campo] || ""));
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "campoextra_gnre", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-campo-extra").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-campo-extra").on("keydown", "input", (e) => {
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
