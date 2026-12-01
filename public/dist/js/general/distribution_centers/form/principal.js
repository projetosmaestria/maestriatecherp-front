import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de centro de distribuição (criar, editar e visualizar), como o SAX desktop
 * (VENDAS/uFrmCadCentrosdeDistribuicao.pas). A API confere de novo a descrição repetida e o código
 * TrayCorp (422 com a lista dos problemas).
 */

let alterado = false;

const CODIGOS = ["precode_id", "traycorp_id", "intelipost_id"];
const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/distribution_centers");
const dataHoraBr = (valor) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/.exec(valor || "");
    return m ? `${m[3]}/${m[2]}/${m[1]}${m[4] ? " " + m[4] : ""}` : "—";
};

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = [];
    if (!$("#descricao").val().trim()) {
        $("#descricao").addClass("is-invalid");
        faltando.push("Descrição");
    }
    if (!/^\d*$/.test($("#traycorp_id").val().trim())) {
        $("#traycorp_id").addClass("is-invalid");
        faltando.push("Código TrayCorp (só números)");
    }
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((f) => `<li>${f}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        descricao: $("#descricao").val().trim().toUpperCase(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        ...Object.fromEntries(CODIGOS.map((c) => [c, $("#" + c).val().trim()])),
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/centro_distribuicao/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/centro_distribuicao/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o centro de distribuição");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Centro de distribuição atualizado." : "Centro de distribuição cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const c = await api_get_id("/centro_distribuicao/", $("#id").val());
    if (!c || typeof c !== "object" || !c.descricao) {
        Swal.fire({ icon: "error", title: "Centro de distribuição não encontrado" }).then(voltar);
        return;
    }
    $("#descricao").val(c.descricao);
    $("#ativo").prop("checked", c.ativo !== "N");
    CODIGOS.forEach((campo) => $("#" + campo).val(c[campo] || ""));
    $("#data_cadastro").text(dataHoraBr(c.data_cadastro));
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "centro_distribuicao", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        // O interruptor "ativo" fica no cabeçalho, fora do formulário
        $("#form-centro, #ativo").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-centro").on("keydown", "input", (e) => {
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
