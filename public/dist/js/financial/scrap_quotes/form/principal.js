import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cotação de sucata (criar, editar e visualizar), como o SAX desktop (_Shared/forms_cadastro/uFrmCadastroCotacaoSucata.pas):
 * data e valor. A API confere de novo a data repetida e o valor (422 com a lista).
 */

let alterado = false;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/financial/scrap_quotes");
const hoje = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** "1.234,5" ou "1234.5" -> número; vazio ou inválido -> NaN. */
function lerValor(texto) {
    const t = String(texto || "").trim();
    if (!t) return NaN;
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
}

const formatarValor = (n) => Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = [];
    if (!$("#data").val()) {
        $("#data").addClass("is-invalid");
        faltando.push("Data");
    }
    const valor = lerValor($("#valor").val());
    if (!Number.isFinite(valor) || valor <= 0) {
        $("#valor").addClass("is-invalid");
        faltando.push("Valor da cotação (maior que zero)");
    }
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((f) => `<li>${f}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { data: $("#data").val(), valor: lerValor($("#valor").val()) };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/cotacao_sucata/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/cotacao_sucata/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a cotação");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Cotação atualizada." : "Cotação cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const c = await api_get_id("/cotacao_sucata/", $("#id").val());
    if (!c || typeof c !== "object" || !c.data) {
        Swal.fire({ icon: "error", title: "Cotação não encontrada" }).then(voltar);
        return;
    }
    $("#data").val(c.data);
    $("#valor").val(formatarValor(c.valor));
    $("#selo_vigente").toggleClass("d-none", c.vigente !== "S");
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "cotacao_sucata", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        if (modo === "create") $("#data").val(hoje());
        $("#form-cotacao").on("input change", () => (alterado = true));
        $("#valor").on("blur", function () {
            const valor = lerValor($(this).val());
            if (Number.isFinite(valor)) $(this).val(formatarValor(valor));
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cotacao").on("keydown", "input", (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            salvar(modo);
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#valor").trigger("focus");
    });
}
