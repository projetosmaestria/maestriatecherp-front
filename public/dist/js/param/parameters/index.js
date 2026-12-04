import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { criarEditorParametros } from "../../helpers/parametros_catalogo.js";

/*
 * Parâmetros > Parâmetros do sistema: parâmetros do desktop que valem para a aplicação inteira, independente da
 * empresa, um card por assunto (Clientes, Fornecedores...) com a explicação de cada um (catálogo e valores em
 * GET /parametros_sistema). Os parâmetros de cada empresa ficam em Empresas > Parâmetros da empresa, como no
 * desktop. Sem a permissão, os campos continuam visíveis e gravar mostra o aviso com o caminho para liberar.
 */

let carregado = false;
const editor = criarEditorParametros({ container: "#assuntos", nivel: "sistema", busca: "#busca_parametro", vazio: "#busca_vazia" });

async function carregar() {
    const r = await api_requisicao("GET", "/parametros_sistema");
    if (!r.ok || !r.dados) {
        $("#parametros_status").text("Não foi possível carregar os parâmetros agora. Tente novamente.");
        return;
    }
    carregado = true;
    $("#parametros_status").addClass("d-none");
    $("#form-parametros").removeClass("d-none");
    editor.carregar(r.dados.assuntos.filter((a) => a.sistema.length), r.dados.sistema);
    // ?busca=... (links de outras telas, ex.: Avaliação de fornecedores) já abre filtrado pelo assunto
    const busca = new URLSearchParams(location.search).get("busca");
    if (busca && !$("#busca_parametro").val()) $("#busca_parametro").val(busca).trigger("input");
}

async function salvar() {
    const corpo = editor.mudancas();
    if (!Object.keys(corpo).length) {
        toastr["info"]("Nenhum parâmetro foi alterado.");
        return;
    }
    const aviso = avisoPermissao("sistema");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        return;
    }
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const r = await api_requisicao("PUT", "/parametros_sistema/sistema", corpo);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível gravar os parâmetros do sistema");
        return;
    }
    toastr["success"]("Parâmetros gravados. Valem no Maestria ERP e no SAX desktop.", "Sucesso");
    await carregar();
}

$(function () {
    carregar();
    iniciarHistorico({ tabela: "parametros", registroId: 1 });

    $("#btn_salvar").on("click", salvar);
    $("#btn_desfazer").on("click", () => editor.desfazer());
    window.addEventListener("beforeunload", (e) => {
        if (!carregado || !editor.alterado()) return;
        e.preventDefault();
        e.returnValue = "";
    });
});
