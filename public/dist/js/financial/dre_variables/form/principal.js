import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de variável de DRE (criar, editar e visualizar). A variável calculada pelo sistema (como o CMV) não
 * troca o identificador nem a origem; a API confere de novo (422 com a lista dos problemas).
 */

let alterado = false;
let salvando = false;
let calculaveis = ["cmv"];

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/financial/dre_variables");
const dataBr = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? String(iso).slice(0, 10).split("-").reverse().join("/") : "—");
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function explicarOrigem() {
    const calculada = $("#origem").val() === "C";
    $("#ajuda_origem").text(calculada
        ? "Calculada: o DRE Gerencial calcula o valor sozinho (hoje só o CMV, identificador \"cmv\"): custo dos produtos das notas de venda do período, menos as devoluções."
        : "Digitada: o valor é informado no DRE Gerencial, por mês e empresa, e fica gravado para o DRE e a exportação repetirem o número.");
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = [];
    const identificador = $("#identificador").val().trim().toLowerCase();
    if (!$("#nome").val().trim()) {
        $("#nome").addClass("is-invalid");
        faltando.push("Nome da variável");
    }
    if (!identificador) {
        $("#identificador").addClass("is-invalid");
        faltando.push("Identificador");
    } else if (!/^[a-z][a-z0-9_]{0,49}$/.test(identificador)) {
        $("#identificador").addClass("is-invalid");
        faltando.push("Identificador: comece com letra e use só letras sem acento, números e sublinhado");
    }
    if ($("#origem").val() === "C" && !calculaveis.includes(identificador)) {
        $("#origem").addClass("is-invalid");
        faltando.push(`Origem "Calculada pelo sistema" só vale para: ${calculaveis.join(", ")}`);
    }
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((f) => `<li>${escapar(f)}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (salvando || !validar()) return;
    salvando = true;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    // Textos como o usuário digitou; o identificador é um código (minúsculas)
    const dados = {
        nome: $("#nome").val().trim(),
        identificador: $("#identificador").val().trim().toLowerCase(),
        origem: $("#origem").val(),
        descricao: $("#descricao").val().trim(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/dre_variavel/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/dre_variavel/", dados);
    if (!resultado.ok) {
        salvando = false;
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a variável");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Variável atualizada." : "Variável cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar(modo) {
    const v = await api_get_id("/dre_variavel/", $("#id").val());
    if (!v || typeof v !== "object" || !v.nome) {
        Swal.fire({ icon: "error", title: "Variável não encontrada" }).then(voltar);
        return;
    }
    if (Array.isArray(v.calculaveis)) calculaveis = v.calculaveis;
    $("#nome").val(v.nome || "");
    $("#identificador").val(v.identificador || "");
    $("#origem").val(v.origem === "C" ? "C" : "D");
    $("#descricao").val(v.descricao || "");
    $("#ativo").prop("checked", v.ativo !== "N");
    $("#data_cadastro").text(dataBr(v.data_cadastro));
    $("#uso_modelos").html(v.modelos ? `${v.modelos} · <span class="grid-subtitulo">${escapar(v.nomes_modelos)}</span>` : '<span class="grid-subtitulo">Nenhum</span>');
    $("#uso_valores").text(v.valores_digitados ? `${Number(v.valores_digitados).toLocaleString("pt-BR")} valor(es)` : "Nenhum");
    if (v.calculada_pelo_sistema) {
        // Calculada pelo sistema: o identificador e a origem ficam travados (o DRE depende deles)
        $("#identificador, #origem").prop("disabled", true);
        $("#alerta_identificador").removeClass("d-none").html(`<i class="fas fa-lock mr-1"></i>Calculada pelo sistema: o identificador e a origem não podem ser trocados. ${escapar(v.como_calcula)}`);
    }
    explicarOrigem();
    if (modo === "view") $("#form-dre-variavel :input").not(".btn, a").prop("disabled", true);
}

export function iniciarFormulario(modo) {
    $(function () {
        $("#origem").on("change", explicarOrigem);
        explicarOrigem();
        if (modo !== "create") {
            carregar(modo);
            iniciarHistorico({ tabela: "dre_variavel", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-dre-variavel").on("input change", () => (alterado = true));
        $("#identificador").on("blur", function () { $(this).val($(this).val().trim().toLowerCase()); });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-dre-variavel").on("keydown", "input", (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            salvar(modo);
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#nome").trigger("focus");
    });
}
