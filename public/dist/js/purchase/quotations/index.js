import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesCotacao, excluirCotacoes } from "./utils/acoes.js";

/* Compras > Cotações: listagem no padrão das telas (filtros, filtro avançado, colunas, exportação, prévia e Mais ações). */

const CHAVE_FILTROS = "cotacoes_compra_filtros";
const CHAVE_AVANCADO = "cotacoes_compra_filtro_avancado";
let filtroAvancado = null;
const PADRAO = { texto: "", situacao: "EA", filial: "", data_inicio: "", data_fim: "" };
const NOMES_SITUACAO = {
    EA: "em aberto", "EA|aguardando": "aguardando respostas", "EA|respondidas": "todas respondidas", AP: "aprovadas", RE: "canceladas",
};

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        situacao: $("#filtro_situacao").val(),
        filial: $("#filtro_filial").val() || "",
        data_inicio: $("#filtro_data_inicio").val(),
        data_fim: $("#filtro_data_fim").val(),
    };
}

/** Filtros para a API: a opção "EA|aguardando" vira situacao=EA&etapa=aguardando. */
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const [situacao, etapa] = String(f.situacao || "").split("|");
    const filtros = { ...f, situacao: situacao || "", etapa: etapa || "" };
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_situacao").val(f.situacao ?? "EA");
    $("#filtro_filial").val(f.filial || "");
    $("#filtro_data_inicio").val(f.data_inicio || "");
    $("#filtro_data_fim").val(f.data_fim || "");
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function descreverFiltros(total) {
    const f = lerFiltrosRapidos();
    const partes = [];
    if (f.situacao) partes.push(NOMES_SITUACAO[f.situacao] || f.situacao);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.data_inicio || f.data_fim) {
        partes.push(`cadastro ${f.data_inicio ? "de " + dataBr(f.data_inicio) : ""}${f.data_inicio && f.data_fim ? " " : ""}${f.data_fim ? "até " + dataBr(f.data_fim) : ""}`);
    }
    if (f.texto) partes.push(`"${f.texto}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "cotação" : "cotações"}${partes.length ? " · " + partes.join(" · ") : ""}`);
}

async function carregarEmpresas() {
    const resposta = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#filtro_filial").append(lista.map((e) => $("<option>").val(e.codigo).text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)));
    if (lista.length <= 1) $("#filtro_filial").closest(".form-group").addClass("d-none");
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "cotacoes_compra",
        catalogo: "/cotacoes_compra/filtros",
        nomeSingular: "cotação",
        nomePlural: "cotações",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => {
            const f = lerFiltros();
            const params = { situacao: f.situacao || "todas", avancado: JSON.stringify(definicao), somente_total: 1 };
            ["etapa", "texto", "filial", "data_inicio", "data_fim"].forEach((k) => { if (f[k]) params[k] = f[k]; });
            return api_get("/cotacoes_compra/", params).then((r) => (r && r.total !== undefined ? Number(r.total) : null));
        },
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([carregarEmpresas(), filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("cotacoes_compra")]);
    const salvos = lerSalvo(CHAVE_FILTROS);
    if (salvos) aplicarFiltros(salvos);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecao = () => {
        const qtd = selecionados().length;
        $("#qtd_remover").text(qtd ? `(${qtd})` : "");
        if (!$("#btnRemoverSelecionados").is("[data-sem-permissao]")) $("#btnRemoverSelecionados").prop("disabled", !qtd);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecao);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "cotacoes_compra", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_situacao, #filtro_filial, #filtro_data_inicio, #filtro_data_fim").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: clique na linha abre o painel; duplo clique ou Enter abre a cotação
    const painel = criarPainelDetalhe({ chave: "cotacoes_compra", carregar: carregarResumo, desenhar: desenharResumo });
    const alterou = (codigo) => {
        if (tabela) tabela.ajax.reload(null, false);
        if (painel.aberto() && String(painel.atual()) === String(codigo)) painel.abrir(codigo);
    };
    ligarAcoesCotacao({
        alterou,
        excluiu: (codigo) => {
            if (painel.aberto() && String(painel.atual()) === String(codigo)) painel.fechar();
            if (tabela) tabela.ajax.reload(null, false);
        },
    });
    ligarPreviaGrid({
        painel, container: "#datatable-list-cotacoes", grid: "#datatable-cotacoes-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/purchase/quotations/view/" + codigo; },
    });
    $("#datatable-list-cotacoes").on("change", "#datatable-cotacoes-lista input[type=checkbox]", () => setTimeout(atualizarSelecao));

    // Remover os selecionados: tudo ou nada (a API lista as que impedem)
    $("#btnRemoverSelecionados").on("click", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const codigos = selecionados();
        if (!codigos.length) return;
        if (await excluirCotacoes(codigos)) {
            tabela.column(0).checkboxes.deselectAll();
            tabela.ajax.reload(null, false);
        }
    });

    // Exporta todas as cotações com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/purchase/quotations/exportar/${formato}?${params}`, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
