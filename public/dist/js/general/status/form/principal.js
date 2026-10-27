import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_post } from "../../../helpers/api/post.js";
import { api_put } from "../../../helpers/api/put.js";
import { corParaHex, hexParaCor, corDoTexto } from "../utils/cores.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

let alterado = false;

function urlBase() {
    return window.base_url || "";
}

// Selo de prévia com a descrição e a cor escolhidas
function atualizarPrevia() {
    const fundo = $("#cor").val() || "#3d5170";
    const texto = $("#descricao").val().trim().toUpperCase() || "STATUS";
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
    // Abre "Outros módulos" quando algum uso de lá estiver marcado
    if ($("#secao_outros .campo-uso:checked").length) $("#secao_outros").addClass("show");
    atualizarPrevia();
}

function coletar() {
    const dados = {
        descricao: $("#descricao").val().trim().toUpperCase(),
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
    let resposta = null;

    try {
        resposta = modo === "edit"
            ? await api_put("/status/", $("#id").val(), JSON.stringify(dados))
            : await api_post("/status/", JSON.stringify(dados));
    } catch (e) {
        resposta = e && e.status === 422 ? e : null;
    }

    const restaurarBotao = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // 422: descrição + cor repetidas ou dado inválido (a mensagem vem da API no cadastro)
    if (resposta === "HTTP error: 422" || resposta instanceof Error) {
        restaurarBotao();
        Swal.fire({
            icon: "warning",
            title: "Não foi possível salvar",
            text: resposta instanceof Error ? resposta.message : "Já existe um status com esta descrição e esta cor, ou há dados inválidos.",
        });
        return;
    }

    if (!resposta || typeof resposta !== "object") {
        restaurarBotao();
        Swal.fire({
            icon: "error",
            title: "Não foi possível salvar o status",
            text: "Os dados continuam na tela. Verifique a conexão e tente novamente.",
        });
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Status atualizado." : "Status cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/status"), 600);
}

async function carregar() {
    const s = await api_get_id("/status/", $("#id").val());
    if (!s || typeof s !== "object" || !s.descricao) {
        Swal.fire({ icon: "error", title: "Status não encontrado" }).then(() => (location.href = urlBase() + "/general/status"));
        return;
    }
    preencher(s);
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
