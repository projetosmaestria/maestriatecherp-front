import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia, carregarCorretor } from "./utils/detalhe.js";
import { ligarAcoes } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { base } from "../../helpers/acoes_registro.js";

/*
 * Compras > Estoque > Corretor de estoque: listagem com filtros na tela, filtro avançado, colunas escolhidas, seleção,
 * exportação (planilha, CSV e a lista em PDF), prévia ao lado e o menu "Mais ações" (diferenças, movimento gerado,
 * produtos do filtro, relatório e movimentação do setor). Sem período padrão: traz todas as correções, paginadas.
 */

const CHAVE_FILTROS = "corretor_estoque_filtros";
const CHAVE_AVANCADO = "corretor_estoque_filtro_avancado";
const PADRAO = () => ({ texto: "", setor: "", tipo: "", com_diferenca: "", responsavel: "", situacao: "", data_inicial: "", data_final: "" });
const CAMPOS = ["setor", "tipo", "com_diferenca", "responsavel", "situacao", "data_inicial", "data_final"];
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    CAMPOS.forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
    return f;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    CAMPOS.forEach((c) => {
        const $c = $(`#filtro_${c}`);
        $c.val(f[c] || PADRAO()[c]);
        if ($c.val() === null) $c.val(PADRAO()[c]);
        $c.trigger("change.segmentos");
    });
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    ["setor", "tipo", "responsavel", "situacao"].forEach((c) => { if (f[c]) partes.push($(`#filtro_${c} option:selected`).text()); });
    if (f.com_diferenca) partes.push(f.com_diferenca === "S" ? "com diferenças" : "sem diferenças");
    if (f.data_inicial || f.data_final) partes.push(`${f.data_inicial ? f.data_inicial.split("-").reverse().join("/") : "início"} a ${f.data_final ? f.data_final.split("-").reverse().join("/") : "hoje"}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const nome = total === 1 ? "correção" : "correções";
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome}${partes.length ? " · " + partes.join(" · ") : ""}`);
}

/** Setores (das empresas liberadas) e responsáveis: as opções do catálogo do filtro avançado. */
async function carregarOpcoes() {
    const r = await api_get("/corretor_estoque/filtros").catch(() => null);
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    ["setor", "responsavel"].forEach((nome) => {
        const campo = r && Array.isArray(r.campos) ? r.campos.find((c) => c.campo === nome) : null;
        (campo && campo.opcoes ? campo.opcoes : []).forEach((o) => $(`#filtro_${nome}`).append(new Option(o.texto, o.valor, false, String(o.valor) === String(salvo[nome] || ""))));
    });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    await carregarOpcoes();
    aplicarFiltros({ ...PADRAO(), ...(lerSalvo(CHAVE_FILTROS) || {}) });

    filtroAvancado = criarFiltroAvancado({
        tela: "corretor_estoque",
        catalogo: "/corretor_estoque/filtros",
        nomeSingular: "correção",
        nomePlural: "correções",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/corretor_estoque/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("corretor_estoque")]);

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "corretor_estoque", estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir correção" abre a visualização
    const abrirCorretor = (codigo) => { location.href = `${base()}/purchase/stock_corrector/view/${codigo}`; };
    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-corretor-lista", tabela: () => tabela, abrir: abrirCorretor });
    $("#grid-lista").on("click", ".btn-ver-corretor", function () { previa.abrir(String($(this).data("codigo"))); });

    ligarAcoes({
        registro: async (codigo) => {
            const r = registros.get(String(codigo));
            return r && r.diferencas ? r : carregarCorretor(codigo).catch(() => r);
        },
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(CAMPOS.map((c) => `#filtro_${c}`).join(", ")).on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Exporta todas as correções com os filtros e a ordem atuais da grid; o PDF usa as selecionadas, se houver
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = {
            colunas: colunasGrid.atuais.join(","),
            setor_texto: filtros.setor ? $("#filtro_setor option:selected").text() : "",
            responsavel_texto: filtros.responsavel ? $("#filtro_responsavel option:selected").text() : "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        let total = null;
        if (formato === "pdf") {
            const selecionados = tabela.column(0).checkboxes.selected().toArray();
            if (selecionados.length) {
                extras.codigos = selecionados.join(",");
                total = selecionados.length;
            }
        }
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        const url = `${base()}/purchase/stock_corrector/exportar/${formato}?${params}`;
        const titulo = $(".tela-cabecalho h1").first().text().trim();
        abrirExportacao(total === null ? { url, formato, tabela, titulo } : { url, formato, total, titulo });
    });

    // Link do Log de usuário e da Nova correção: ?abrir=<nº da correção>
    const abrir = new URLSearchParams(location.search).get("abrir");
    if (abrir) previa.abrir(String(abrir));

    $("#filtro_texto").trigger("focus");
});
