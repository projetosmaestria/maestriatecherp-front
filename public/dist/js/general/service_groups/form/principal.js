import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de grupo de serviços (criar, editar e visualizar). Só o nome é editável; a data de cadastro é
 * gravada pela API na inclusão. A API confere de novo o nome repetido (422 com a lista dos problemas).
 */

let alterado = false;

const urlBase = () => window.base_url || "";
const dataBr = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    if ($("#nome").val().trim()) return true;

    $("#nome").addClass("is-invalid");
    Swal.fire({ icon: "warning", title: "Revise os campos", html: '<ul class="text-left mb-0"><li>Nome</li></ul>' })
        .then(() => $("#nome").trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { nome: $("#nome").val().trim() };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/grupo_servico/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/grupo_servico/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o grupo de serviços");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Grupo atualizado." : "Grupo cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/service_groups"), 600);
}

async function carregar() {
    const g = await api_get_id("/grupo_servico/", $("#id").val());
    if (!g || typeof g !== "object" || !g.nome) {
        Swal.fire({ icon: "error", title: "Grupo de serviços não encontrado" }).then(() => (location.href = urlBase() + "/general/service_groups"));
        return;
    }
    $("#nome").val(g.nome);
    $("#data_cadastro").text(dataBr(g.data_cadastro));
    const qtd = Number(g.qtd_servicos) || 0;
    $("#qtd_servicos").text(qtd ? `${qtd.toLocaleString("pt-BR")} serviço(s)` : "Nenhum serviço");
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "cad_sgru", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-grupo-servico").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-grupo-servico").on("keydown", "input", (e) => {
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
        if (modo === "create") $("#nome").trigger("focus");
    });
}
