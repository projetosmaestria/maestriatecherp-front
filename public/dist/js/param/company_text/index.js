import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarEmpresas, recomecarHistorico } from "../utils_empresa.js";
import { criarEditorTags } from "../editor_tags.js";

/*
 * Parâmetros > textos dos documentos de cada empresa: declaração, recibo, termo dos livros fiscais e holerite (desktop:
 * ConfigDeclaracao, ConfigRecibo, ConfigTermo e ConfigHolerite). O documento vem da view; API /textos_empresa.
 */

const documento = document.getElementById("form-texto").dataset.documento;
const endpoint = `/textos_empresa/${documento}`;
let filial = "";
let gravado = "";
let configurado = false;

const editor = criarEditorTags({ endpoint, aoMudar: atualizar });
const razao = () => $("#formulario_razao").is(":checked");
const naTela = () => ({ ...editor.valores(), ...($("#formulario_razao").length ? { formulario_razao: razao() } : {}) });
const alterado = () => !!filial && JSON.stringify(naTela()) !== gravado;

function atualizar() {
    const { forma } = editor.valores();
    $("#grupo_razao").toggleClass("d-none", forma !== "M");
    $("#situacao_texto").text(configurado ? "" : "· a empresa ainda não tem texto configurado");
    $("#btn_salvar, #btn_cancelar").prop("disabled", !alterado());
}

function receber(dados) {
    configurado = dados.configurado;
    editor.preencher(dados);
    $("#formulario_razao").prop("checked", !!dados.formulario_razao);
    gravado = JSON.stringify(naTela());
    atualizar();
}

async function carregar(codigo) {
    filial = codigo;
    $("#conteudo_texto").addClass("d-none");
    $("#btn_salvar, #btn_cancelar").prop("disabled", true);
    if (!filial) return;
    const r = await api_requisicao("GET", `${endpoint}/${encodeURIComponent(filial)}`);
    if (!r.ok) {
        filial = "";
        $("#filial").val("");
        avisarErroApi(r, "Não foi possível carregar o texto");
        return;
    }
    $("#conteudo_texto").removeClass("d-none");
    receber(r.dados);
    recomecarHistorico(`empresas_${documento}`, filial);
}

async function confirmar(titulo, texto, botao) {
    const r = await Swal.fire({ icon: "warning", title: titulo, text: texto, showCancelButton: true, confirmButtonText: botao, cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
    return r.isConfirmed;
}
const confirmarDescarte = async () => !alterado() || confirmar("Alterações não salvas", "As mudanças no texto desta empresa serão perdidas. Continuar?", "Descartar");

async function salvar() {
    const dados = naTela();
    if (configurado && !dados.texto.trim() && !(await confirmar("Gravar sem texto?", "A empresa fica sem texto configurado para este documento, no Maestria ERP e no SAX desktop.", "Gravar sem texto"))) return;
    const r = await api_requisicao("PUT", `${endpoint}/${encodeURIComponent(filial)}`, dados);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível gravar o texto");
        return;
    }
    receber(r.dados);
    recomecarHistorico(`empresas_${documento}`, filial);
    toastr["success"](r.dados.message, "Sucesso");
}

$(async function () {
    $("#filial").on("change", async function () {
        const nova = $(this).val() || "";
        if (await confirmarDescarte()) await carregar(nova);
        else $(this).val(filial);
    });
    $("#formulario_razao").on("change", atualizar);
    $("#btn_salvar").on("click", salvar);
    $("#btn_cancelar").on("click", async () => { if (await confirmarDescarte()) carregar(filial); });
    window.addEventListener("beforeunload", (e) => {
        if (!alterado()) return;
        e.preventDefault();
        e.returnValue = "";
    });
    if (await editor.abrir()) await carregar(await carregarEmpresas("#filial"));
});
