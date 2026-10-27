import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_post } from "../../../helpers/api/post.js";
import { api_put } from "../../../helpers/api/put.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";

let alterado = false;

function urlBase() {
    return window.base_url || "";
}

function definirMarca(marca) {
    $("#marca_id").val(marca ? marca.codigo : "");
    $("#marca_texto").val(marca ? `${marca.codigo} - ${marca.descricao}` : "");
}

// Lista pequena: ordem alfabética, com a quantidade de modelos de cada marca
function abrirBuscaMarca() {
    abrirBusca({
        titulo: "Selecionar marca",
        endpoint: "/marca_veic/",
        placeholder: "Nome ou código da marca",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (m) => ({
            codigo: m.codigo,
            titulo: m.descricao,
            subtitulo: `${Number(m.qtd_modelos) || 0} modelo(s) · ${Number(m.qtd_veiculos) || 0} veículo(s)`,
        }),
        aoSelecionar: (m) => {
            definirMarca(m);
            alterado = true;
            $("#marca_texto").removeClass("is-invalid");
            $("#descricao").trigger("focus");
        },
    });
}

function preencher(m) {
    $("#descricao").val(m.descricao || "");
    definirMarca(m.marca);
    const veiculos = Number(m.qtd_veiculos) || 0;
    $("#uso_modelo").text(veiculos ? `${veiculos} veículo(s)` : "Nenhum");
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    if (!$("#marca_id").val()) pendentes.push({ campo: "#marca_texto", foco: "#btn_buscar_marca", texto: "Marca" });
    if (!$("#descricao").val().trim()) pendentes.push({ campo: "#descricao", foco: "#descricao", texto: "Descrição" });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${p.texto}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].foco).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = JSON.stringify({ descricao: $("#descricao").val().trim().toUpperCase(), marca_id: $("#marca_id").val() });
    let resposta = null;

    try {
        resposta = modo === "edit" ? await api_put("/modelo_veic/", $("#id").val(), dados) : await api_post("/modelo_veic/", dados);
    } catch (e) {
        resposta = e && e.status ? e : null;
    }

    const restaurarBotao = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (resposta === "HTTP error: 403" || (resposta instanceof Error && resposta.status === 403)) {
        restaurarBotao();
        Swal.fire({ icon: "error", title: "Sem permissão", text: `Seu usuário não tem a permissão ${modo === "edit" ? "Alterar (008.03)" : "Novo (008.02)"} em Modelos de veículos.` });
        return;
    }
    if (resposta === "HTTP error: 422" || resposta instanceof Error) {
        restaurarBotao();
        Swal.fire({ icon: "warning", title: "Não foi possível salvar", text: resposta instanceof Error ? resposta.message : "Já existe este modelo nesta marca, ou há dados inválidos." });
        return;
    }
    if (!resposta || typeof resposta !== "object") {
        restaurarBotao();
        Swal.fire({ icon: "error", title: "Não foi possível salvar o modelo", text: "Os dados continuam na tela. Verifique a conexão e tente novamente." });
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Modelo atualizado." : "Modelo cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/vehicles_models"), 600);
}

async function carregar() {
    const m = await api_get_id("/modelo_veic/", $("#id").val());
    if (!m || typeof m !== "object" || !m.descricao) {
        Swal.fire({ icon: "error", title: "Modelo não encontrado" }).then(() => (location.href = urlBase() + "/general/vehicles_models"));
        return;
    }
    preencher(m);
}

// "Novo modelo" aberto pela tela da marca já vem com ela escolhida
async function aplicarMarcaInicial() {
    const codigo = $("#form-modelo").data("marca-inicial");
    if (!codigo) return;
    const marca = await api_get_id("/marca_veic/", codigo).catch(() => null);
    if (marca && marca.descricao) definirMarca(marca);
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "cad_mode", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#btn_buscar_marca, #marca_texto").on("click", abrirBuscaMarca);
        $("#form-modelo").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-modelo").on("keydown", "#descricao", (e) => {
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
        if (modo === "create") {
            aplicarMarcaInicial().then(() => $($("#marca_id").val() ? "#descricao" : "#btn_buscar_marca").trigger("focus"));
        }
    });
}
