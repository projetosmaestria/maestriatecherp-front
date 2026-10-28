import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";

let alterado = false;

function urlBase() {
    return window.base_url || "";
}

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || 0);
    $("#" + campo + "_texto").val(valor ? texto : "");
}

function coletar() {
    return {
        nome: $("#nome").val().trim().toUpperCase(),
        email: $("#email").val().trim().toLowerCase(),
        centro_custo_id: Number($("#centro_custo_id").val()) || null,
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (!d.nome) pendentes.push({ campo: "#nome", texto: "Nome" });
    if (d.email && !/^\S+@\S+\.\S+$/.test(d.email.split(/[;,]/)[0].trim())) pendentes.push({ campo: "#email", texto: "E-mail inválido" });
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
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/rede_grupo/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/rede_grupo/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a rede/grupo");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Rede/grupo atualizado." : `Rede/grupo ${resultado.dados.codigo} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/group_mesh/view/" + resultado.dados.codigo), 600);
}

const BUSCAS = {
    centro_custo_id: () => abrirBusca({
        titulo: "Centro de custo",
        endpoint: "/centro_custo/",
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (c) => ({ codigo: c.codigo, titulo: c.nome, selo: c.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null }),
        aoSelecionar: (c) => { definir("centro_custo_id", c.codigo, `${c.codigo} - ${c.nome}`); alterado = true; },
        aoLimpar: () => { definir("centro_custo_id", 0, ""); alterado = true; },
        temValor: () => !!Number($("#centro_custo_id").val()),
    }),
};

// Clientes da rede (os 20 primeiros; a carteira do vendedor é respeitada pela API)
async function carregarClientes() {
    const resposta = await api_get("/cliente/", { rede_grupo_id: $("#id").val(), ativo: "", limit: 20, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    const total = resposta ? Number(resposta.total) || 0 : 0;
    $("#resumo_lista").text(total ? `(${total.toLocaleString("pt-BR")})` : "");
    if (!lista.length) {
        $("#lista_status").text(resposta ? "Nenhum cliente nesta rede." : "Não foi possível carregar os clientes.");
        return;
    }
    $("#lista_status").text(total > lista.length ? `Mostrando ${lista.length} de ${total.toLocaleString("pt-BR")}. Use o filtro de rede/grupo na tela de clientes para ver todos.` : "");
    $("#lista_vinculos").html(`
        <table class="table grid-padrao mb-0">
            <thead><tr><th>Cód.</th><th>Cliente</th><th>Cidade/UF</th><th>Situação</th></tr></thead>
            <tbody>${lista.map((c) => `
                <tr class="linha-link" data-href="${urlBase()}/general/clients/view/${c.codigo}" style="cursor:pointer">
                    <td class="grid-numero">${escapar(c.codigo)}</td>
                    <td><div class="grid-titulo">${escapar(c.apelido || c.nome)}</div>${c.apelido && c.apelido !== c.nome ? `<div class="grid-subtitulo">${escapar(c.nome)}</div>` : ""}</td>
                    <td>${escapar([c.cidade, c.estado].filter(Boolean).join(" - ")) || "—"}</td>
                    <td>${c.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'}</td>
                </tr>`).join("")}
            </tbody>
        </table>`);
    $("#lista_vinculos").on("click", ".linha-link", function () { location.href = $(this).data("href"); });
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/rede_grupo/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Rede/grupo não encontrado." }, "Rede/grupo não disponível");
        location.href = urlBase() + "/general/group_mesh";
        return false;
    }
    const r = resultado.dados;
    $("#nome").val(r.nome || "");
    $("#email").val(r.email || "");
    $("#ativo").prop("checked", r.ativo !== "N");
    definir("centro_custo_id", r.centro_custo_id, `${r.centro_custo_id} - ${r.centro_custo_nome || ""}`);
    const qtd = Number(r.qtd_clientes) || 0;
    $("#uso").text(qtd ? `${qtd.toLocaleString("pt-BR")} cliente(s)` : "Nenhum cliente");
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            if (!(await carregar())) return;
            carregarClientes();
            iniciarHistorico({ tabela: "redes_grupos", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-cadastro").on("click", ".btn-buscar, .campo-busca", function () {
            const nome = $(this).data("campo");
            if (BUSCAS[nome]) BUSCAS[nome]();
        });
        $("#form-cadastro").on("click", ".btn-limpar", function () {
            definir($(this).data("campo"), 0, "");
            alterado = true;
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-cadastro").on("input change", "input", () => (alterado = true));
        $("#ativo").on("change", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#nome").trigger("focus");
    });
}
