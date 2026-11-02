import { criarGrade, parametros } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesCaixa, excluirCaixas } from "./utils/acoes.js";

/*
 * Financeiro > Movimentação > Resumo de caixa/balcão: filtros na tela (com o avançado e os salvos), colunas escolhidas,
 * indicadores com os totais por espécie, grid com seleção, prévia lateral, Mais ações e exportação.
 */

const CHAVE_FILTROS = "caixa_balcao_filtros";
const CHAVE_AVANCADO = "caixa_balcao_filtro_avancado";
const CAMPOS = ["texto", "situacao", "tipo_data", "data_inicial", "data_final", "filial", "operador", "caixa"];
const PADRAO = { tipo_data: "abertura" };
const SITUACOES = { A: "abertos", F: "fechados", E: "encerrados" };

let tabela = null;
let ordenacao = {};
let filtroAvancado = null;
let colunasGrid = null;

function lerFiltrosRapidos() {
    const f = {};
    CAMPOS.forEach((c) => (f[c] = String($("#filtro_" + c).val() ?? "").trim()));
    return f;
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

function guardar(chave, valor) {
    try { sessionStorage.setItem(chave, typeof valor === "string" ? valor : JSON.stringify(valor)); } catch (e) { /* armazenamento indisponível */ }
}

function ler(chave) {
    try { return sessionStorage.getItem(chave); } catch (e) { return null; }
}

const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [f.situacao ? SITUACOES[f.situacao] : "todas as situações"];
    if (f.data_inicial || f.data_final) partes.push(`${$("#filtro_tipo_data option:selected").text().toLowerCase()} ${[dataBr(f.data_inicial), dataBr(f.data_final)].filter(Boolean).join(" a ")}`);
    ["filial", "operador", "caixa"].forEach((c) => { if (f[c]) partes.push($(`#filtro_${c} option:selected`).text()); });
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "caixa" : "caixas"} · ${partes.join(" · ")}`);
}

/** Empresas (só as liberadas), operadores e caixas: as listas do catálogo do filtro avançado. */
async function carregarListas(salvos) {
    const r = await api_get("/caixa_balcao/filtros", {}).catch(() => null);
    const campos = r && Array.isArray(r.campos) ? r.campos : [];
    const opcoes = (campo) => (campos.find((c) => c.campo === campo) || {}).opcoes || [];
    const montar = (campo, vazio) => {
        $(`#filtro_${campo}`).html(`<option value="">${vazio}</option>` + opcoes(campo)
            .map((o) => `<option value="${o.valor}">${$("<span>").text(o.texto).html()}</option>`).join(""));
        $(`#filtro_${campo}`).val(salvos[campo] || "");
        if ($(`#filtro_${campo}`).val() === null) $(`#filtro_${campo}`).val("");
    };
    montar("filial", "Todas");
    montar("operador", "Todos");
    montar("caixa", "Todos");
}

function recarregar() {
    guardar(CHAVE_FILTROS, lerFiltrosRapidos());
    guardar(CHAVE_AVANCADO, filtroAvancado ? filtroAvancado.estado() : null);
    tabela.ajax.reload();
}

function atualizarBotaoRemover() {
    const qtd = tabela ? tabela.column(0).checkboxes.selected().count() : 0;
    $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
}

function atualizarDepoisDeAcao() {
    if (tabela) tabela.ajax.reload(null, false);
    if (window._previaCaixa && window._previaCaixa.aberto()) window._previaCaixa.abrir(window._previaCaixa.atual());
}

$(async function () {
    let salvos = {};
    try { salvos = JSON.parse(ler(CHAVE_FILTROS) || "null") || {}; } catch (e) { salvos = {}; }
    CAMPOS.filter((c) => !["filial", "operador", "caixa"].includes(c)).forEach((c) => $("#filtro_" + c).val(salvos[c] ?? PADRAO[c] ?? ""));

    filtroAvancado = criarFiltroAvancado({
        tela: "caixa_balcao",
        catalogo: "/caixa_balcao/filtros",
        nomeSingular: "caixa",
        nomePlural: "caixas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/caixa_balcao/", parametros(lerFiltrosRapidos, { avancado: JSON.stringify(definicao), somente_total: 1 }))
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { if (tabela) recarregar(); },
    });
    let avancadoSalvo = null;
    try { avancadoSalvo = JSON.parse(ler(CHAVE_AVANCADO) || "null"); } catch (e) { avancadoSalvo = null; }
    [, , colunasGrid] = await Promise.all([carregarListas(salvos), filtroAvancado.restaurar(avancadoSalvo), carregarColunasGrid("caixa_balcao")]);

    const montarGrade = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarGrade({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrade();
    tabela.ajax.reload();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({
        tela: "caixa_balcao", estado: colunasGrid,
        aoAplicar: () => { montarGrade(); tabela.ajax.reload(); },
    }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_situacao, #filtro_tipo_data, #filtro_data_inicial, #filtro_data_final, #filtro_filial, #filtro_operador, #filtro_caixa").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        CAMPOS.forEach((c) => $("#filtro_" + c).val(PADRAO[c] ?? ""));
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: clique na linha abre o painel; duplo clique ou Enter abre o caixa
    ligarAcoesCaixa({
        aoAlterar: atualizarDepoisDeAcao,
        aoExcluir: () => {
            if (window._previaCaixa && window._previaCaixa.aberto()) window._previaCaixa.fechar();
            tabela.column(0).checkboxes.deselectAll();
            tabela.ajax.reload(null, false);
        },
    });
    window._previaCaixa = criarPainelDetalhe({ chave: "caixa_balcao", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel: window._previaCaixa, container: "#datatable-list-caixas", grid: "#datatable-caixas-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/financial/cash_summary/view/" + encodeURIComponent(codigo); },
    });

    $("#datatable-list-caixas").on("change", "#datatable-caixas-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Remoção dos selecionados, tudo ou nada (409 lista os caixas com movimento)
    $("#btnAbrirRemover").on("click", () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().map(String);
        excluirCaixas(ids, () => {
            if (window._previaCaixa && window._previaCaixa.aberto()) window._previaCaixa.fechar();
            tabela.column(0).checkboxes.deselectAll();
            tabela.ajax.reload(null, false);
        });
    });

    const urlComFiltros = (rota, extras = {}) => {
        const filtros = lerFiltros();
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const p = new URLSearchParams();
        Object.entries({ ...filtros, ...extras }).forEach(([k, v]) => { if (v !== "" && v !== undefined) p.set(k, v); });
        return `${window.base_url || ""}/financial/cash_summary/${rota}?${p}`;
    };

    // Exportação: todos os caixas com os filtros e a ordem da grid (planilha e CSV com as colunas do usuário)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const url = urlComFiltros(`exportar/${formato}`, { colunas: colunasGrid.atuais.join(","), ordem: ordenacao[coluna] || "codigo", direcao });
        abrirExportacao({ url, formato, tabela, titulo: "Resumo de caixa/balcão" });
    });
    $("#btnTipoRecebimento").on("click", (e) => {
        e.preventDefault();
        window.open(urlComFiltros("tipo_recebimento"), "_blank");
    });

    $("#filtro_texto").trigger("focus");
});
