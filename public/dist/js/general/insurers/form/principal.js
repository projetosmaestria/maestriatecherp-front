import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de seguradora (criar, editar e visualizar), como o SAX desktop (VENDAS/forms_consulta/
 * uFrmConsultaSeguradora.pas). A API confere de novo o nome repetido e os documentos (422 com a lista).
 */

let alterado = false;

const CAMPOS = ["nome", "cnpj", "nome_responsavel", "cpf_responsavel", "numero_apolice", "numero_averbacao"];
const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/insurers");
const dataBr = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const limpar = (valor) => String(valor || "").toUpperCase().replace(/[^0-9A-Z]/g, "");

/** CPF 000.000.000-00 ou CNPJ 00.000.000/0000-00 (o CNPJ pode ter letras); outro tamanho fica como digitado. */
function formatarDocumento(valor) {
    const doc = limpar(valor);
    if (doc.length === 11 && /^\d+$/.test(doc)) return doc.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
    if (doc.length === 14) return doc.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, "$1.$2.$3/$4-$5");
    return String(valor || "").trim().toUpperCase();
}

/**
 * Código lido com 40 ou mais caracteres traz a apólice e a averbação juntas (como o desktop):
 * os caracteres 1 a 19 vão para a apólice e os 20 a 40 para a averbação.
 */
function dividirApolice() {
    const lido = $("#numero_apolice").val().trim();
    if (lido.length < 40) return;
    $("#numero_averbacao").val(lido.substring(19, 40).toUpperCase());
    $("#numero_apolice").val(lido.substring(0, 19).toUpperCase());
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = [];
    if (!$("#nome").val().trim()) {
        $("#nome").addClass("is-invalid");
        faltando.push("Nome");
    }
    if ($("#numero_apolice").val().trim().length > 20) {
        $("#numero_apolice").addClass("is-invalid");
        faltando.push("Número da apólice (até 20 caracteres)");
    }
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((f) => `<li>${f}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    dividirApolice();
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    // Nome e responsável como digitados; apólice e averbação são códigos da seguradora (maiúsculas)
    const MAIUSCULAS = ["numero_apolice", "numero_averbacao"];
    const dados = Object.fromEntries(CAMPOS.map((c) => [c, MAIUSCULAS.includes(c) ? $("#" + c).val().trim().toUpperCase() : $("#" + c).val().trim()]));
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/seguradora/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/seguradora/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a seguradora");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Seguradora atualizada." : "Seguradora cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const s = await api_get_id("/seguradora/", $("#id").val());
    if (!s || typeof s !== "object" || !s.nome) {
        Swal.fire({ icon: "error", title: "Seguradora não encontrada" }).then(voltar);
        return;
    }
    // Cada campo no seu lugar (o desktop carregava a averbação no campo da apólice)
    CAMPOS.forEach((c) => $("#" + c).val(s[c] || ""));
    $("#data_cadastro").text(dataBr(s.data_cadastro));
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "seguradora", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-seguradora").on("input change", () => (alterado = true));
        $("#cnpj, #cpf_responsavel").on("blur", function () {
            $(this).val(formatarDocumento($(this).val()));
        });
        $("#numero_apolice").on("blur", dividirApolice);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-seguradora").on("keydown", "input", (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            // Enter no número da apólice (leitor de código) só divide o código, como no desktop
            if (e.target.id === "numero_apolice") return dividirApolice();
            salvar(modo);
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#nome").trigger("focus");
    });
}
