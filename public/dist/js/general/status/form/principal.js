import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { corParaHex, hexParaCor, corDoTexto } from "../utils/cores.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

let alterado = false;

function urlBase() {
    return window.base_url || "";
}

// Selo de prévia com a descrição e a cor escolhidas
function atualizarPrevia() {
    const fundo = $("#cor").val() || "#3d5170";
    const texto = $("#descricao").val().trim() || "Status";
    $("#previa").text(texto).css({ background: fundo, color: corDoTexto(fundo), border: "1px solid rgba(0,0,0,.15)" });
}

function preencher(s) {
    $("#descricao").val(s.descricao || "");
    $("#cor").val(corParaHex(s.cor));
    $("#ordem").val(s.ordem === null || s.ordem === undefined ? "" : s.ordem);
    $("#situacao").prop("checked", s.situacao === "True");
    $(".campo-uso").each(function () {
        $(this).prop("checked", s[this.name] === $(this).data("marcado"));
    });
    // Abre "Outros módulos" e "Pedagógico" quando algum uso de lá estiver marcado
    ["#secao_outros", "#secao_pedagogico"].forEach((secao) => {
        if ($(`${secao} .campo-uso:checked`).length) $(secao).addClass("show");
    });
    atualizarPrevia();
}

function coletar() {
    const dados = {
        descricao: $("#descricao").val().trim(),
        cor: hexParaCor($("#cor").val()),
        ordem: $("#ordem").val() === "" ? "" : parseInt($("#ordem").val(), 10),
        situacao: $("#situacao").is(":checked") ? "True" : "False",
    };
    $(".campo-uso").each(function () {
        const marcado = $(this).data("marcado");
        dados[this.name] = $(this).is(":checked") ? marcado : marcado === "S" ? "N" : "False";
    });
    return dados;
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");

    if (!$("#descricao").val().trim()) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    const ordem = $("#ordem").val();
    if (ordem !== "" && !/^\d{1,2}$/.test(ordem)) pendentes.push({ campo: "#ordem", texto: "Ordem (número de 0 a 99)" });

    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${p.texto}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/status/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/status/", dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // 403 com o caminho da permissão; 422 com a descrição + cor repetidas ou o dado inválido (mensagens da API)
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar o status");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Status atualizado." : "Status cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/status"), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/status/" + $("#id").val());
    if (!resultado.ok || !resultado.dados || !resultado.dados.descricao) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Status não encontrado." }, "Status não disponível");
        location.href = urlBase() + "/general/status";
        return;
    }
    preencher(resultado.dados);
}

export function iniciarFormulario(modo) {
    $(function () {
        atualizarPrevia();
        $("#descricao, #cor").on("input change", atualizarPrevia);

        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "cad_status", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-status").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-status").on("keydown", "input", (e) => {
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
