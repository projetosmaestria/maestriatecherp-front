import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de item da tabela ANP (criar, editar e visualizar), como o SAX desktop (_Shared/u_cadastroTabelaANP.pas):
 * código ANP, descrição e "indicar origem do combustível". A API confere de novo o código (formato, repetido e
 * troca de código usado em produtos) e devolve 422 com os problemas.
 */

let alterado = false;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/anp_table");
const somenteDigitos = (valor) => String(valor || "").replace(/\D/g, "");
const quantidade = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const problemas = [];
    if (!/^\d{1,9}$/.test($("#codigo_anp").val()) || Number($("#codigo_anp").val()) < 1) {
        $("#codigo_anp").addClass("is-invalid");
        problemas.push("Código ANP (só números, de 1 a 9 dígitos)");
    }
    if (!$("#descricao").val().trim()) {
        $("#descricao").addClass("is-invalid");
        problemas.push("Descrição");
    }
    if (!problemas.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${p}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        codigo_anp: $("#codigo_anp").val(),
        descricao: $("#descricao").val().trim(),
        indicador_origem_combustivel: $("#indicador_origem_combustivel").is(":checked") ? "S" : "N",
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os problemas, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/tabela_anp/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/tabela_anp/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o item da tabela ANP");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Item da tabela ANP atualizado." : "Item da tabela ANP cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar(modo) {
    const item = await api_get_id("/tabela_anp/", $("#id").val());
    if (!item || typeof item !== "object" || !item.codigo_anp) {
        Swal.fire({ icon: "error", title: "Item da tabela ANP não encontrado" }).then(voltar);
        return;
    }
    $("#codigo_anp").val(item.codigo_anp);
    $("#descricao").val(item.descricao);
    $("#indicador_origem_combustivel").prop("checked", item.indicador_origem_combustivel !== "N");
    $("#produtos").text(item.produtos ? quantidade(item.produtos, "produto", "produtos") : "Nenhum");
    if (item.mesmo_codigo) {
        $("#aviso_repetido").removeClass("d-none").html(`<i class="fas fa-clone mr-1"></i> Há ${quantidade(item.mesmo_codigo, "outra linha", "outras linhas")} com o código ${item.codigo_anp} na tabela (carga repetida). Você pode excluir as linhas repetidas.`);
    }
    // Código usado em produtos (e sem outra linha igual) não pode ser trocado: os produtos guardam o código
    if (modo === "edit" && item.produtos && !item.mesmo_codigo) {
        $("#codigo_anp").prop("readonly", true);
        $("#ajuda_codigo").text("Em uso nos produtos: para trocar o código, altere-o antes nesses produtos.");
    }
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            await carregar(modo);
            iniciarHistorico({ tabela: "cad_anp", registroId: $("#id").val() });
        } else {
            $("#indicador_origem_combustivel").prop("checked", true);
        }
        if (modo === "view") return;

        $("#form-tabela-anp").on("input change", () => (alterado = true));
        $("#codigo_anp").on("input", function () { this.value = somenteDigitos(this.value).slice(0, 9); });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-tabela-anp").on("keydown", "input", (e) => {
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
        if (modo === "create") $("#codigo_anp").trigger("focus");
    });
}
