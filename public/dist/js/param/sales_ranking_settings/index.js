import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { criarEditorParametros } from "../../helpers/parametros_catalogo.js";

/*
 * Parâmetros > Parâmetros de ranque de vendas (desktop: u_cadastroParametrosRanqueVendas.pas): o assunto
 * "ranqueamento_vendas" de Parâmetros do sistema numa tela própria, com a mesma API (/parametros_sistema).
 */

const ASSUNTO = "ranqueamento_vendas";
const editor = criarEditorParametros({ container: "#assuntos", nivel: "sistema" });

/** O valor mínimo só vale com o mínimo fixo, como no desktop. */
function liberarValorMinimo() {
    $("#sistema_ranque_valor_minimo").prop("disabled", $("#sistema_ranque_tipo_minimo").val() !== "FIXO");
}

async function carregar() {
    const r = await api_requisicao("GET", "/parametros_sistema");
    const assunto = r.ok && r.dados ? r.dados.assuntos.find((a) => a.chave === ASSUNTO) : null;
    if (!assunto) {
        $("#parametros_status").text("Não foi possível carregar os parâmetros agora. Tente novamente.");
        return;
    }
    const valores = Object.fromEntries(assunto.sistema.map((p) => [p.chave, r.dados.sistema[p.chave]]));
    $("#parametros_status").addClass("d-none");
    $("#form-parametros").removeClass("d-none");
    editor.carregar([assunto], valores);
    liberarValorMinimo();
}

async function salvar() {
    if (!editor.alterado()) {
        toastr["info"]("Nenhum parâmetro foi alterado.");
        return;
    }
    const $botao = $("#btn_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", "/parametros_sistema/sistema", editor.mudancas());
    $botao.prop("disabled", false);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível gravar os parâmetros");
        return;
    }
    toastr["success"]("Parâmetros gravados. Valem no Maestria ERP e no SAX desktop.", "Sucesso");
    await carregar();
}

$(function () {
    carregar();
    iniciarHistorico({ tabela: "parametros", registroId: 1 });
    $("#assuntos").on("change", "#sistema_ranque_tipo_minimo", liberarValorMinimo);
    $("#btn_salvar").on("click", salvar);
    $("#btn_desfazer").on("click", () => { editor.desfazer(); liberarValorMinimo(); });
    window.addEventListener("beforeunload", (e) => {
        if (!editor.alterado()) return;
        e.preventDefault();
        e.returnValue = "";
    });
});
