import { criarListagem } from "./utils/listagem.js";
import { atualizarEstatisticas } from "./utils/estatisticas.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Vendas > Relatórios gerenciais > Ocorrências da separação (venda) e da conferência do recebimento (compra; filtro
 * "Tipo de pedido"): filtros na tela (período padrão: últimos 30 dias),
 * painel de estatísticas e grid seguindo os mesmos filtros. Clicar num produto ou colaborador do ranking filtra a grid.
 */

const CHAVE_FILTROS = "separacao_ocorrencias_filtros";
const CHAVE_AVANCADO = "separacao_ocorrencias_filtro_avancado";
let filtroAvancado = null;

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function padrao() {
    const hoje = new Date();
    const inicio = new Date(hoje);
    inicio.setDate(inicio.getDate() - 29);
    return { texto: "", data_inicial: iso(inicio), data_final: iso(hoje), tipo_pedido: "", tipo: "", usuario: "", empresa: "", produto: "", orcamento: "" };
}
const soDigitos = (v) => String(v || "").replace(/\D/g, "").slice(0, 9);

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        tipo_pedido: $("#filtro_tipo_pedido").val() || "",
        tipo: $("#filtro_tipo").val() || "",
        usuario: $("#filtro_usuario").val() || "",
        empresa: $("#filtro_empresa").val() || "",
        produto: soDigitos($("#filtro_produto").val()),
        orcamento: soDigitos($("#filtro_orcamento").val()),
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    $("#filtro_produto").val(f.produto || "");
    $("#filtro_orcamento").val(f.orcamento || "");
    // Opção que não existe mais na lista volta a "Todos"
    for (const [id, valor] of [["#filtro_tipo_pedido", f.tipo_pedido], ["#filtro_tipo", f.tipo], ["#filtro_usuario", f.usuario], ["#filtro_empresa", f.empresa]]) {
        $(id).val(valor || "");
        if ($(id).val() === null) $(id).val("");
    }
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

const textoOpcao = (id) => ($(id).val() ? $(id).find("option:selected").text().trim() : "");
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.data_inicial || f.data_final) partes.push(`${dataBr(f.data_inicial) || "início"} a ${dataBr(f.data_final) || "hoje"}`);
    if (f.tipo_pedido) partes.push(f.tipo_pedido === "C" ? "pedidos de compra" : "pedidos de venda");
    if (f.tipo) partes.push(textoOpcao("#filtro_tipo"));
    if (f.usuario) partes.push(textoOpcao("#filtro_usuario"));
    if (f.empresa) partes.push(textoOpcao("#filtro_empresa"));
    if (f.produto) partes.push(`produto ${f.produto}`);
    if (f.orcamento) partes.push(`pedido ${f.orcamento}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "ocorrência" : "ocorrências";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/** Colaboradores com separação e empresas liberadas para o usuário (do catálogo do filtro avançado). */
async function carregarOpcoes() {
    const r = await api_get("/separacao_ocorrencia/filtros", {}).catch(() => null);
    const opcoes = (r && r.opcoes) || {};
    const preencher = (id, lista) => {
        const $s = $(id);
        (lista || []).forEach((o) => $s.append(new Option(o.texto, o.valor)));
    };
    preencher("#filtro_usuario", opcoes.usuario);
    preencher("#filtro_empresa", opcoes.empresa);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let temporizadorResumo = null;

    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
        clearTimeout(temporizadorResumo);
        temporizadorResumo = setTimeout(() => atualizarEstatisticas(lerFiltros()), 150);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "separacao_ocorrencias",
        catalogo: "/separacao_ocorrencia/filtros",
        nomeSingular: "ocorrência",
        nomePlural: "ocorrências",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/separacao_ocorrencia/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });

    const [, colunasGrid] = await Promise.all([
        carregarOpcoes().then(() => aplicarFiltros(lerSalvo(CHAVE_FILTROS) || padrao())),
        carregarColunasGrid("separacao_ocorrencias"),
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)),
    ]);

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    atualizarEstatisticas(lerFiltros());
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "separacao_ocorrencias", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto, #filtro_produto, #filtro_orcamento").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 400);
    });
    $("#filtro_data_inicial, #filtro_data_final, #filtro_tipo_pedido, #filtro_tipo, #filtro_usuario, #filtro_empresa").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(padrao());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Rankings: clicar filtra a grid pelo produto/colaborador (de novo no mesmo item tira o filtro)
    $("#rank_produtos").on("click", ".so-item", function () {
        const produto = String($(this).data("produto"));
        $("#filtro_produto").val($("#filtro_produto").val() === produto ? "" : produto);
        recarregar();
    });
    $("#rank_colaboradores").on("click", ".so-item", function () {
        const usuario = String($(this).data("usuario"));
        if ($("#filtro_usuario option").filter((_, o) => o.value === usuario).length === 0) {
            $("#filtro_usuario").append(new Option(`${usuario}`, usuario));
        }
        $("#filtro_usuario").val($("#filtro_usuario").val() === usuario ? "" : usuario);
        recarregar();
    });

    // Exporta todos os registros com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = {
            colunas: colunasGrid.atuais.join(","),
            usuario_nome: textoOpcao("#filtro_usuario"),
            empresa_nome: textoOpcao("#filtro_empresa"),
            produto_nome: $(`#rank_produtos .so-item[data-produto="${filtros.produto}"]`).data("nome") || "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "data_hora", direcao });
        for (const [k, v] of [...params.entries()]) if (v === "") params.delete(k);
        const url = `${window.base_url || ""}/sales/separation_occurrences/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: "Ocorrências da separação" });
    });
});
