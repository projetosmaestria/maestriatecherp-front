import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_post } from "../../../helpers/api/post.js";
import { api_put } from "../../../helpers/api/put.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { api_get } from "../../../helpers/api/get.js";

let alterado = false;

function urlBase() {
    return window.base_url || "";
}

function preencher(m) {
    $("#descricao").val(m.descricao || "");
    const veiculos = Number(m.qtd_veiculos) || 0;
    const modelos = Number(m.qtd_modelos) || 0;
    $("#uso_marca").text(veiculos || modelos ? `${veiculos} veículo(s) e ${modelos} modelo(s)` : "Nenhum veículo ou modelo");
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    if ($("#descricao").val().trim()) return true;

    $("#descricao").addClass("is-invalid");
    Swal.fire({ icon: "warning", title: "Revise os campos", html: '<ul class="text-left mb-0"><li>Descrição</li></ul>' })
        .then(() => $("#descricao").trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = JSON.stringify({ descricao: $("#descricao").val().trim().toUpperCase() });
    let resposta = null;

    try {
        resposta = modo === "edit" ? await api_put("/marca_veic/", $("#id").val(), dados) : await api_post("/marca_veic/", dados);
    } catch (e) {
        resposta = e && e.status ? e : null;
    }

    const restaurarBotao = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (resposta === "HTTP error: 403" || (resposta instanceof Error && resposta.status === 403)) {
        restaurarBotao();
        Swal.fire({ icon: "error", title: "Sem permissão", text: `Seu usuário não tem a permissão ${modo === "edit" ? "Alterar (007.03)" : "Novo (007.02)"} em Marcas de veículos.` });
        return;
    }
    if (resposta === "HTTP error: 422" || resposta instanceof Error) {
        restaurarBotao();
        Swal.fire({ icon: "warning", title: "Não foi possível salvar", text: resposta instanceof Error ? resposta.message : "Já existe uma marca com esta descrição." });
        return;
    }
    if (!resposta || typeof resposta !== "object") {
        restaurarBotao();
        Swal.fire({ icon: "error", title: "Não foi possível salvar a marca", text: "Os dados continuam na tela. Verifique a conexão e tente novamente." });
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Marca atualizada." : "Marca cadastrada.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/vehicles_brands"), 600);
}

// Modelos da marca, com link para cada um (card só existe com a permissão Consultar de 008 - Modelos)
async function carregarModelos() {
    if (!$("#tabela_modelos").length) return;
    const resposta = await api_get("/modelo_veic/", { marca_id: $("#id").val(), limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : null;
    if (!lista) {
        $("#modelos_status").text("Não foi possível carregar os modelos.");
        return;
    }
    $("#resumo_modelos").text(lista.length ? `· ${lista.length}` : "");
    if (!lista.length) {
        $("#modelos_status").text("Nenhum modelo cadastrado para esta marca.");
        return;
    }
    const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    $("#modelos_status").addClass("d-none");
    $("#tabela_modelos").removeClass("d-none").find("tbody").html(lista.map((m) => `
        <tr>
            <td class="grid-numero">${escapar(m.codigo)}</td>
            <td><a href="${urlBase()}/general/vehicles_models/view/${m.codigo}" class="grid-titulo">${escapar(m.descricao)}</a></td>
            <td class="grid-numero">${Number(m.qtd_veiculos) || 0}</td>
        </tr>`).join(""));
}

async function carregar() {
    const m = await api_get_id("/marca_veic/", $("#id").val());
    if (!m || typeof m !== "object" || !m.descricao) {
        Swal.fire({ icon: "error", title: "Marca não encontrada" }).then(() => (location.href = urlBase() + "/general/vehicles_brands"));
        return;
    }
    preencher(m);
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            carregarModelos();
            iniciarHistorico({ tabela: "cad_marc", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-marca").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-marca").on("keydown", "input", (e) => {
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
