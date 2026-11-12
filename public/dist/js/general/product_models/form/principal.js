import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { base, dataBr } from "../../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloSituacao } from "../utils/listagem.js";
import { htmlUso } from "../utils/detalhe.js";

/*
 * Modelo de produto (Novo, Alterar e Ver), como o TFRM_CadastroModeloProduto do desktop: descrição e situação (que o
 * desktop não gravava), mais o uso nos produtos e o histórico.
 */

let alterado = false;
let registro = null;
const tela = () => $(".tela").first();
const url = (caminho) => `${base()}/general/product_models/${caminho}`;

function preencher(d) {
    $("#descricao").val(d.descricao);
    $("#ativo").val(d.ativo === "N" ? "N" : "S");
    $("#cadastro").val(dataBr(d.cadastro));
    $("#titulo_codigo").text(`nº ${d.id}`);
    $("#selos_modelo").html(seloSituacao(d.ativo));
    $("#uso_modelo").html(htmlUso(d));
}

async function salvar(modo) {
    const d = { descricao: String($("#descricao").val() || "").trim().toUpperCase(), ativo: $("#ativo").val() };
    $(".is-invalid").removeClass("is-invalid");
    if (!d.descricao) {
        $("#descricao").addClass("is-invalid");
        await Swal.fire({ icon: "warning", title: "Revise os campos", text: "Informe a descrição." });
        $("#descricao").trigger("focus");
        return;
    }
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/modelo_produto/${tela().data("id")}`, d) : await api_requisicao("POST", "/modelo_produto/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 409) $("#descricao").addClass("is-invalid");
        return avisarErroApi(r, "Não foi possível gravar o modelo");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = url(`view/${r.dados.id}`)), 700);
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/modelo_produto/${tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Modelo não encontrado." }, "Modelo não disponível");
                location.href = url("");
                return;
            }
            registro = r.dados;
            preencher(registro);
            iniciarHistorico({ tabela: "modelo_produto", registroId: registro.historico_id });
        } else {
            $("#cadastro").val(new Date().toLocaleDateString("pt-BR"));
        }
        if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));
        if (modo === "view") {
            $("#menu_modelo").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => location.reload() });
            return;
        }
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#descricao").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(modo); } });
        $("#form-cadastro").on("input change", "input, select", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        $("#descricao").trigger("focus");
    });
}

