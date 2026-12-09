import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Despesa da composição de outras despesas acessórias (criar, editar e visualizar), como o SAX desktop
 * (VENDAS/CadCompOutrasDesp.pas): descrição e tipo; na edição, também a situação (inativar a que já foi usada em
 * faturamentos). A API confere de novo a descrição repetida e os valores (422 com a lista).
 */

let alterado = false;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/other_expenses");

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    $("#alerta_tipo").addClass("d-none");
    const faltando = [];
    const descricao = $("#descricao").val().trim();
    if (!descricao) {
        $("#descricao").addClass("is-invalid");
        faltando.push("Descrição");
    } else if (/[^\u0000-ÿ]/.test(descricao)) {
        $("#descricao").addClass("is-invalid");
        faltando.push("Descrição (sem emojis ou símbolos especiais)");
    }
    if (!$("input[name=tipo]:checked").length) {
        $("#alerta_tipo").removeClass("d-none");
        $("input[name=tipo]").addClass("is-invalid");
        faltando.push("Tipo de despesa");
    }
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((f) => `<li>${f}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    // Descrição como digitada (maiúsculas e minúsculas)
    const dados = { descricao: $("#descricao").val().trim(), tipo: $("input[name=tipo]:checked").val() };
    if (modo === "edit") dados.situacao = $("#situacao").val();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/composicao_despesa/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/composicao_despesa/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a despesa");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Despesa atualizada." : "Despesa cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const d = await api_get_id("/composicao_despesa/", $("#id").val());
    if (!d || typeof d !== "object" || !d.descricao) {
        Swal.fire({ icon: "error", title: "Despesa não encontrada" }).then(voltar);
        return;
    }
    $("#descricao").val(d.descricao);
    $(`input[name=tipo][value=${["A", "I", "O"].includes(d.tipo) ? d.tipo : "O"}]`).prop("checked", true);
    $("#situacao").val(d.situacao === "I" ? "I" : "A");
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "comp_outras_desp", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-outra-despesa").on("input change", () => (alterado = true));
        $("input[name=tipo]").on("change", () => {
            $("input[name=tipo]").removeClass("is-invalid");
            $("#alerta_tipo").addClass("d-none");
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-outra-despesa").on("keydown", "input[type=text]", (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            salvar(modo);
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") {
            // Como o desktop, a despesa nova começa como "Outra"
            $("#tipo_o").prop("checked", true);
            $("#descricao").trigger("focus");
        }
    });
}
