import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { recomecarHistorico } from "../utils_empresa.js";

/*
 * Parâmetros > Índice dos produtos indexados (desktop: Indice.pas): um número só, em GET e PUT /indice_produtos. Como
 * muda custos e preços de todos os produtos indexados, a gravação mostra quantos são e pede confirmação.
 */

let gravado = null; // { indice, produtos_indexados }

const texto = (v) => Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 7 });
/** "1,035" ou "1.035,5" → número (o ponto sozinho vale como vírgula decimal); NaN se não for número. */
function digitado() {
    const t = $("#indice").val().trim();
    const normal = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
    return /^\d+(\.\d+)?$/.test(normal) ? Number(normal) : NaN;
}
const quantidade = (n) => (n === 1 ? "1 produto indexado" : `${n.toLocaleString("pt-BR")} produtos indexados`);

function atualizar() {
    const mudou = !!gravado && $("#indice").val().trim() !== (gravado.indice ? texto(gravado.indice) : "");
    $("#btn_salvar, #btn_cancelar").prop("disabled", !mudou);
}

function receber(dados) {
    gravado = dados;
    $("#indice").val(dados.indice ? texto(dados.indice) : "").prop("disabled", false).removeClass("is-invalid");
    $("#produtos_indexados").text(`${quantidade(dados.produtos_indexados)}${dados.indice ? "." : ". O índice ainda não foi informado: vale 1, sem correção."}`);
    atualizar();
}

async function carregar() {
    const r = await api_requisicao("GET", "/indice_produtos");
    if (r.ok) receber(r.dados);
    else avisarErroApi(r, "Não foi possível carregar o índice");
}

async function salvar() {
    const indice = digitado();
    if (!(indice > 0)) {
        $("#indice").addClass("is-invalid").trigger("focus");
        toastr["warning"]("O valor do índice deve ser maior que zero.");
        return;
    }
    const r = await Swal.fire({
        icon: "warning", title: "Gravar o índice?",
        text: `O índice passa de ${gravado.indice ? texto(gravado.indice) : "não informado"} para ${texto(Number(indice.toFixed(3)))} e muda os custos e os preços de ${quantidade(gravado.produtos_indexados)}, em todas as empresas.`,
        showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
    });
    if (!r.isConfirmed) return;
    const gravacao = await api_requisicao("PUT", "/indice_produtos", { indice });
    if (!gravacao.ok) {
        avisarErroApi(gravacao, "Não foi possível gravar o índice");
        return;
    }
    receber(gravacao.dados);
    recomecarHistorico("parametros_indice", 1);
    toastr["success"](gravacao.dados.message, "Sucesso");
}

$(function () {
    carregar();
    recomecarHistorico("parametros_indice", 1);
    $("#indice").on("input", function () { $(this).removeClass("is-invalid"); atualizar(); });
    $("#form-indice").on("keydown", "#indice", (e) => { if (e.key === "Enter" && !$("#btn_salvar").prop("disabled")) salvar(); });
    $("#btn_salvar").on("click", salvar);
    $("#btn_cancelar").on("click", () => receber(gravado));
});
