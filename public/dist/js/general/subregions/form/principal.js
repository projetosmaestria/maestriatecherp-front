import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";

let alterado = false;
let cidades = [];

function urlBase() {
    return window.base_url || "";
}

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || 0);
    $("#" + campo + "_texto").val(valor && valor !== "0" ? texto : "");
}

// ---------- Cidades ----------

function desenharCidades(leitura) {
    cidades.sort((a, b) => `${a.uf} ${a.cidade}`.localeCompare(`${b.uf} ${b.cidade}`, "pt-BR"));
    $("#cidades_vazio").toggleClass("d-none", cidades.length > 0);
    $("#resumo_cidades").text(cidades.length ? `(${cidades.length})` : "");
    $("#lista_cidades").html(cidades.map((c) => `
        <span class="badge badge-light border p-2" data-ibge="${c.ibge}" title="IBGE ${c.ibge}">
            ${escapar(c.cidade)}/${escapar(c.uf)}
            ${leitura ? "" : '<a href="#" class="text-danger ml-1 btn-remover-cidade" title="Remover"><i class="fas fa-times"></i></a>'}
        </span>`).join(""));
}

let buscaAtual = 0;
async function buscarCidades() {
    const texto = $("#busca_cidade").val().trim();
    const uf = $("#busca_uf").val();
    if (texto.length < 2 && !uf) {
        $("#resultado_cidades").empty();
        return;
    }
    const pedido = ++buscaAtual;
    const resposta = await api_get("/subregiao/municipios", { texto, uf, limit: 12 }).catch(() => null);
    if (pedido !== buscaAtual) return;
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    if (!lista.length) {
        $("#resultado_cidades").html('<div class="list-group-item text-muted">Nenhuma cidade encontrada.</div>');
        return;
    }
    const total = Number(resposta.total) || lista.length;
    $("#resultado_cidades").html(lista.map((m) => {
        const incluida = cidades.some((c) => c.ibge === m.ibge);
        return `
            <button type="button" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center btn-adicionar-cidade" data-ibge="${m.ibge}" data-cidade="${escapar(m.cidade)}" data-uf="${escapar(m.uf)}" ${incluida ? "disabled" : ""}>
                <span><span class="grid-titulo">${escapar(m.cidade)}/${escapar(m.uf)}</span>${m.capital ? ' <span class="badge badge-info">Capital</span>' : ""} <small class="text-muted ml-1">IBGE ${m.ibge}</small></span>
                ${incluida ? '<small class="text-muted">já incluída</small>' : '<i class="fas fa-plus text-primary"></i>'}
            </button>`;
    }).join("") + (total > lista.length ? `<div class="list-group-item small text-muted">Mostrando ${lista.length} de ${total}. Continue digitando para refinar.</div>` : ""));
}

// ---------- Gravação ----------

function coletar() {
    return {
        nome: $("#nome").val().trim().toUpperCase(),
        regiao_id: Number($("#regiao_id").val()) || 0,
        vendedor_id: Number($("#vendedor_id").val()) || 0,
        cidades: cidades.map((c) => ({ ibge: c.ibge })),
    };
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
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/subregiao/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/subregiao/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a sub-região");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Sub-região atualizada." : `Sub-região ${resultado.dados.codigo} cadastrada.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/subregions/view/" + resultado.dados.codigo), 600);
}

const BUSCAS = {
    regiao_id: () => abrirBusca({
        titulo: "Região",
        endpoint: "/regiao/",
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: `${Number(r.qtd_subregioes) || 0} sub-região(ões)` }),
        aoSelecionar: (r) => { definir("regiao_id", r.codigo, `${r.codigo} - ${r.nome}`); alterado = true; },
        aoLimpar: () => { definir("regiao_id", 0, ""); alterado = true; },
        temValor: () => !!Number($("#regiao_id").val()),
    }),
    vendedor_id: () => abrirBusca({
        titulo: "Vendedor",
        endpoint: "/colaborador/",
        params: { ativo: "S" },
        placeholder: "Nome, apelido ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (v) => ({
            codigo: v.codigo,
            titulo: v.apelido || v.nome,
            subtitulo: v.apelido && v.apelido !== v.nome ? v.nome : "",
            detalhes: [{ icone: "fa-map-marker-alt", texto: [v.cidade, v.estado].filter(Boolean).join(" - ") }],
        }),
        aoSelecionar: (v) => { definir("vendedor_id", v.codigo, `${v.codigo} - ${v.apelido || v.nome}`); alterado = true; },
        aoLimpar: () => { definir("vendedor_id", 0, ""); alterado = true; },
        temValor: () => !!Number($("#vendedor_id").val()),
    }),
};

async function carregar() {
    const resultado = await api_requisicao("GET", "/subregiao/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Sub-região não encontrada." }, "Sub-região não disponível");
        location.href = urlBase() + "/general/subregions";
        return false;
    }
    const s = resultado.dados;
    $("#nome").val(s.nome || "");
    definir("regiao_id", s.regiao_id, `${s.regiao_id} - ${s.regiao_nome || ""}`);
    definir("vendedor_id", s.vendedor_id, `${s.vendedor_id} - ${s.vendedor_nome || ""}`);
    cidades = (s.cidades || []).map((c) => ({ ibge: Number(c.ibge), cidade: c.cidade, uf: c.uf }));
    const qtd = Number(s.qtd_clientes) || 0;
    $("#uso").text(qtd ? `${qtd.toLocaleString("pt-BR")} cliente(s)` : "Nenhum cliente");
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        const leitura = modo === "view";
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "subregioes", registroId: $("#id").val() });
        }
        desenharCidades(leitura);
        if (leitura) return;

        $("#form-cadastro").on("click", ".btn-buscar, .campo-busca", function () {
            const nome = $(this).data("campo");
            if (BUSCAS[nome]) BUSCAS[nome]();
        });
        $("#form-cadastro").on("click", ".btn-limpar", function () {
            definir($(this).data("campo"), 0, "");
            alterado = true;
        });

        let temporizador = null;
        $("#busca_cidade").on("input", () => {
            clearTimeout(temporizador);
            temporizador = setTimeout(buscarCidades, 300);
        });
        $("#busca_uf").on("change", buscarCidades);
        $("#resultado_cidades").on("click", ".btn-adicionar-cidade", function () {
            const ibge = Number($(this).data("ibge"));
            if (!cidades.some((c) => c.ibge === ibge)) cidades.push({ ibge, cidade: String($(this).data("cidade")), uf: String($(this).data("uf")) });
            desenharCidades(false);
            alterado = true;
            buscarCidades();
            $("#busca_cidade").trigger("focus");
        });
        $("#lista_cidades").on("click", ".btn-remover-cidade", function (e) {
            e.preventDefault();
            const ibge = Number($(this).closest(".badge").data("ibge"));
            cidades = cidades.filter((c) => c.ibge !== ibge);
            desenharCidades(false);
            alterado = true;
            buscarCidades();
        });

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input:not(#busca_cidade)", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#busca_cidade").on("keydown", (e) => {
            // Enter na busca adiciona o primeiro resultado disponível
            if (e.key !== "Enter") return;
            e.preventDefault();
            $("#resultado_cidades .btn-adicionar-cidade:not(:disabled)").first().trigger("click");
        });
        $("#nome").on("input", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#nome").trigger("focus");
    });
}
