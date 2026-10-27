import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

// Código COMPE com dígito, igual ao SAX desktop (ex.: 001-9, 341-7, M41-5)
const FORMATO_CODIGO = /^[0-9A-Z]{3}-[0-9X]$/;

let alterado = false;

function urlBase() {
    return window.base_url || "";
}

function preencher(b) {
    $("#codigo").val(b.codigo || "");
    $("#nome").val(b.nome || "");
    $("#ativo").prop("checked", b.ativo !== "N");
}

// Lista todos os campos pendentes numa única mensagem e foca o primeiro
function validar(modo) {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];

    if (modo === "create") {
        const codigo = $("#codigo").val().trim().toUpperCase();
        if (!FORMATO_CODIGO.test(codigo)) pendentes.push(["#codigo", "Código no formato 000-0 (ex.: 001-9)"]);
    }
    if (!$("#nome").val().trim()) pendentes.push(["#nome", "Nome do banco"]);

    if (!pendentes.length) return true;

    pendentes.forEach(([campo]) => $(campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map(([, texto]) => `<li>${texto}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar(modo)) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        nome: $("#nome").val().trim().replace(/\s+/g, " ").toUpperCase(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
    if (modo === "create") dados.codigo = $("#codigo").val().trim().toUpperCase();

    // A API valida a permissão (114.02 / 114.03), o formato e a duplicidade; os dados ficam na tela se houver erro
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/banco/" + encodeURIComponent($("#id").val()), dados)
        : await api_requisicao("POST", "/banco/", dados);

    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o banco");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Banco atualizado." : "Banco cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/financial/banks"), 600);
}

async function carregar() {
    const b = await api_get_id("/banco/", encodeURIComponent($("#id").val()));
    if (!b || typeof b !== "object" || !b.codigo) {
        Swal.fire({ icon: "error", title: "Banco não encontrado" }).then(() => (location.href = urlBase() + "/financial/banks"));
        return;
    }
    preencher(b);
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "bancos", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        if (modo === "create" && $.fn.inputmask) {
            // 3 posições (dígitos ou letra, ex.: M41) + dígito verificador (número ou X)
            $("#codigo").inputmask({ mask: "***-*", definitions: { "*": { validator: "[0-9A-Za-z]", casing: "upper" } }, placeholder: "_", clearIncomplete: false });
        }

        $("#form-banco").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-banco").on("keydown", "input", (e) => {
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
        $(modo === "create" ? "#codigo" : "#nome").trigger("focus");
    });
}
