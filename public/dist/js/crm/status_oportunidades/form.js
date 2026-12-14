import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { corDoTexto } from "../../general/status/utils/cores.js";

/*
 * Cadastro de CRM e BI > Configurações > Status de oportunidades (1049; um módulo para os três modos).
 * Nome obrigatório e único (sem diferenciar maiúsculas), cor única e a situação: continua aberta ou encerra a
 * oportunidade. A API confere de novo (422 com nome ou cor repetidos).
 */

const API = "/crm_status_oportunidade";
const ROTA = "crm/status_oportunidades";
const base = () => window.base_url || "";

let modo = "create";
let alterado = false;

function atualizarPrevia() {
    const cor = $("#cor").val();
    $("#previa").text($("#descricao").val().trim() || "Status").css({ background: cor, color: corDoTexto(cor) });
}

function preencher(r) {
    $("#descricao").val(r.descricao || "");
    $("#cor").val(r.cor_hex || "#2e86de");
    $("#encerrado").val(r.encerrado === "S" ? "S" : "N").trigger("change");
    $("#aviso_padrao").toggleClass("d-none", r.padrao_encerramento !== "S");
    const qtd = Number(r.oportunidades) || 0;
    if (qtd) $("#aviso_uso").removeClass("d-none").text(`Usado em ${qtd.toLocaleString("pt-BR")} oportunidade(s): não pode ser excluído.`);
    atualizarPrevia();
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    if ($("#descricao").val().trim()) return true;
    $("#descricao").addClass("is-invalid");
    Swal.fire({ icon: "warning", title: "Revise os campos", html: '<ul class="text-left mb-0"><li>Nome</li></ul>' })
        .then(() => $("#descricao").trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { descricao: $("#descricao").val().trim(), cor: $("#cor").val(), encerrado: $("#encerrado").val() };
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", `${API}/${$("#id").val()}`, dados)
        : await api_requisicao("POST", `${API}/`, dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar o status");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Status atualizado." : "Status cadastrado.", "Sucesso");
    setTimeout(() => (location.href = `${base()}/${ROTA}`), 600);
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        if (modo !== "create") {
            const resultado = await api_requisicao("GET", `${API}/${$("#id").val()}`);
            if (!resultado.ok || !resultado.dados || resultado.dados.codigo === undefined) {
                await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Status não encontrado." }, "Status não disponível");
                location.href = `${base()}/${ROTA}`;
                return;
            }
            preencher(resultado.dados);
            iniciarHistorico({ tabela: "status_oportunidade_crm", registroId: $("#id").val() });
        } else {
            atualizarPrevia();
        }
        if (modo === "view") return;
        $("#descricao, #cor").on("input change", atualizarPrevia);
        $("#form-cadastro").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", salvar);
        $("#descricao").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(); } });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#descricao").trigger("focus");
    });
}
