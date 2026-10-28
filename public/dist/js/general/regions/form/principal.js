import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";

let alterado = false;

function urlBase() {
    return window.base_url || "";
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    if ($("#nome").val().trim()) return true;
    $("#nome").addClass("is-invalid");
    Swal.fire({ icon: "warning", title: "Revise os campos", html: '<ul class="text-left mb-0"><li>Nome</li></ul>' })
        .then(() => $("#nome").trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { nome: $("#nome").val().trim().toUpperCase() };
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/regiao/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/regiao/", dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a região");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Região atualizada." : `Região ${resultado.dados.codigo} cadastrada.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/regions/view/" + resultado.dados.codigo), 600);
}

// Sub-regiões da região (somente consulta)
async function carregarSubregioes() {
    const resposta = await api_get("/subregiao/", { regiao_id: $("#id").val(), limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#resumo_lista").text(lista.length ? `(${lista.length})` : "");
    if (!lista.length) {
        $("#lista_status").text(resposta ? "Nenhuma sub-região nesta região." : "Não foi possível carregar as sub-regiões.");
        return;
    }
    $("#lista_status").addClass("d-none");
    $("#lista_vinculos").html(`
        <table class="table grid-padrao mb-0">
            <thead><tr><th>Cód.</th><th>Sub-região</th><th>Vendedor</th><th>Cidades</th></tr></thead>
            <tbody>${lista.map((s) => `
                <tr class="linha-link" data-href="${urlBase()}/general/subregions/view/${s.codigo}" style="cursor:pointer">
                    <td class="grid-numero">${escapar(s.codigo)}</td>
                    <td><div class="grid-titulo">${escapar(s.nome)}</div></td>
                    <td>${escapar(s.vendedor_nome) || "—"}</td>
                    <td class="grid-numero">${Number(s.qtd_cidades) || 0}</td>
                </tr>`).join("")}
            </tbody>
        </table>`);
    $("#lista_vinculos").on("click", ".linha-link", function () { location.href = $(this).data("href"); });
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/regiao/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Região não encontrada." }, "Região não disponível");
        location.href = urlBase() + "/general/regions";
        return false;
    }
    $("#nome").val(resultado.dados.nome || "");
    const qtd = Number(resultado.dados.qtd_subregioes) || 0;
    $("#uso").text(qtd ? `${qtd} sub-região(ões)` : "Nenhuma sub-região");
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            if (!(await carregar())) return;
            carregarSubregioes();
            iniciarHistorico({ tabela: "regioes", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-cadastro").on("input change", "input", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#nome").trigger("focus");
    });
}
