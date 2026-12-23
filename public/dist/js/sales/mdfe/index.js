import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { criarAcoes } from "./utils/acoes.js";
import { criarPrevia } from "./utils/detalhe.js";
import { abrirAbertosSefaz } from "./utils/abertos_sefaz.js";

/*
 * Consulta de MDF-e (SAX desktop: _Shared/uConsMDFe.pas). Os filtros rápidos são os do desktop; a busca por
 * número, chave ou placa vale junto com os demais (no desktop ela os anulava).
 * "Mais ações" de cada linha: transmitir, consultar na SEFAZ, encerrar, cancelar, DAMDFE e XML (utils/acoes.js); no
 * cabeçalho, "Encerrar por XML" e "MDF-e em aberto na SEFAZ", que não dependem de registro da lista. O clique na linha abre a
 * prévia (utils/detalhe.js); duplo clique ou Enter, o registro.
 */

const TELA = "mdfe";
const CHAVE_FILTROS = "mdfe_filtros";
const CHAVE_AVANCADO = "mdfe_filtro_avancado";
const SELECTS = ["filial", "serie", "transacao", "cancelada"];
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = {
        texto: $("#filtro_texto").val().trim(),
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        situacoes: ($("#filtro_situacoes").val() || []).join(","),
    };
    SELECTS.forEach((c) => (filtros[c] = $("#filtro_" + c).val() || ""));
    return filtros;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        $("#filtro_data_inicial").val(salvos.data_inicial || "");
        $("#filtro_data_final").val(salvos.data_final || "");
        SELECTS.forEach((c) => {
            if ($(`#filtro_${c} option[value='${salvos[c]}']`).length) $("#filtro_" + c).val(salvos[c]);
        });
        $("#filtro_situacoes").val(String(salvos.situacoes || "").split(",").filter(Boolean)).trigger("change.select2");
    } catch (e) { /* armazenamento indisponível */ }
}

const dataBr = (iso) => iso.split("-").reverse().join("/");

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.data_inicial || f.data_final) partes.push(`emissão ${f.data_inicial ? "de " + dataBr(f.data_inicial) : ""}${f.data_final ? " até " + dataBr(f.data_final) : ""}`.trim());
    if (f.serie) partes.push($("#filtro_serie option:selected").text());
    if (f.transacao) partes.push($("#filtro_transacao option:selected").text());
    if (f.cancelada) partes.push($("#filtro_cancelada option:selected").text().toLowerCase());
    if (f.situacoes) partes.push($("#filtro_situacoes option:selected").map((_, o) => o.text.toLowerCase()).get().join(", "));
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text(partes.length ? `${qtd} MDF-e · ${partes.join(" · ")}` : `${qtd} MDF-e`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Empresas do usuário, séries de MDF-e, transações usadas e situações
    const opcoes = await api_get("/mdfe/opcoes").catch(() => null);
    const preencher = (seletor, lista) => (lista || []).forEach((o) => $(seletor).append(new Option(o.texto, o.valor)));
    preencher("#filtro_filial", opcoes && opcoes.empresas);
    preencher("#filtro_serie", opcoes && opcoes.series);
    preencher("#filtro_transacao", opcoes && opcoes.transacoes);
    preencher("#filtro_situacoes", opcoes && opcoes.situacoes);
    $("#filtro_situacoes").select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", placeholder: "Todas", closeOnSelect: false });

    // Filtro avançado: condições com qualquer campo do MDF-e (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/mdfe/filtros",
        nomeSingular: "MDF-e",
        nomePlural: "MDF-e",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/mdfe/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    // Só os MDF-e que podem ser removidos ficam selecionáveis (a API confere de novo)
    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    const previa = criarPrevia();
    // A situação pode ter mudado: recarrega a lista e a prévia aberta
    const acoes = criarAcoes({
        atualizar: () => {
            tabela.ajax.reload(null, false);
            if (previa.aberto()) previa.abrir(previa.atual());
        },
    });
    $("#btnEncerrarXml").on("click", () => acoes.encerrarXml());
    $("#btnAbertosSefaz").on("click", () => {
        if (!opcoes || !Array.isArray(opcoes.empresas)) { toastr["error"]("As empresas não foram carregadas. Recarregue a página."); return; }
        abrirAbertosSefaz({ empresas: opcoes.empresas, filial: $("#filtro_filial").val() || "", acoes });
    });
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    $("#filtro_filial, #filtro_serie, #filtro_transacao, #filtro_cancelada, #filtro_situacoes, #filtro_data_inicial, #filtro_data_final").on("change", recarregar);

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_data_inicial, #filtro_data_final").val("");
        SELECTS.forEach((c) => $("#filtro_" + c).val(""));
        $("#filtro_situacoes").val([]).trigger("change.select2");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre a prévia; duplo clique ou Enter abre o MDF-e
    const abrirMdfe = (codigo) => { location.href = `${window.base_url || ""}/sales/mdfe/view/${encodeURIComponent(codigo)}`; };
    ligarPreviaGrid({ painel: previa, container: "#datatable-list-mdfe", grid: "#datatable-mdfe-lista", tabela: () => tabela, abrir: abrirMdfe });
    // Ao abrir, a prévia estreita a tela e a lista desce: o segundo clique pode cair fora da linha. Vale a linha do primeiro
    let primeiroClique = null;
    document.addEventListener("click", (e) => {
        if (e.detail !== 1) return;
        primeiroClique = null;
        const linha = e.target.closest("#datatable-mdfe-lista tbody tr");
        const td = e.target.closest("td");
        if (!linha || !td || td.querySelector("input[type=checkbox]") || e.target.closest("a, button, input, .dropdown-menu")) return;
        const dados = tabela.row(linha).data();
        if (dados) primeiroClique = dados[0];
    }, true);
    document.addEventListener("dblclick", (e) => {
        if (primeiroClique === null) return;
        e.stopPropagation();
        abrirMdfe(primeiroClique);
    }, true);

    $("#datatable-list-mdfe").on("change", "#datatable-mdfe-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Tudo ou nada: a API devolve o motivo (403 com o caminho da permissão, 409 com os que não podem ser removidos)
        const resultado = await api_requisicao("DELETE", "/mdfe/" + ids);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os MDF-e com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "data_emissao", direcao });
        const url = `${window.base_url || ""}/sales/mdfe/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
