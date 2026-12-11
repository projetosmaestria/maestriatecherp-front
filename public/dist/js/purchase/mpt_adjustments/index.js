import { criarListagem, criarSaldos, registros } from "./utils/listagem.js";
import { ligarAcoes, mostrarMovimentos } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { base } from "../../helpers/acoes_registro.js";

/*
 * Compras > Estoque > Acertos MPT (mercadoria em poder de terceiros): clientes ou fornecedores (os dois itens do menu
 * abrem a tela já no lado certo, ?tipo=C|F), visão "Movimentos" (notas e acertos manuais, com filtro avançado, colunas
 * escolhidas, seleção e "Mais ações") ou "Saldos por produto", e a exportação (planilha, CSV e PDF) da visão atual.
 * Sem período padrão: traz todos os movimentos, paginados no servidor. Clique na linha abre o movimento.
 */

const CHAVE_FILTROS = "acertos_mpt_filtros";
const CHAVE_AVANCADO = "acertos_mpt_filtro_avancado";
const PADRAO = () => ({ cli_for: "C", visao: "movimentos", texto: "", origem: "", ent_sai: "", situacao: "", data_inicial: "", data_final: "", saldo: "" });
const CAMPOS = ["cli_for", "visao", "origem", "ent_sai", "situacao", "data_inicial", "data_final", "saldo"];
const SO_MOVIMENTOS = ["origem", "ent_sai", "situacao", "data_inicial", "data_final"];
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    CAMPOS.forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
    return f;
}

/** Parâmetros da API para a visão atual. */
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const visao = f.visao;
    delete f.visao;
    if (visao === "saldos") {
        SO_MOVIMENTOS.forEach((c) => delete f[c]);
        return f;
    }
    delete f.saldo;
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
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
const visaoAtual = () => $("#filtro_visao").val() || "movimentos";

function descreverFiltros(total) {
    const f = lerFiltrosRapidos();
    const saldos = f.visao === "saldos";
    const partes = [$("#filtro_cli_for option:selected").text().toLowerCase()];
    if (!saldos) {
        if (f.origem) partes.push($("#filtro_origem option:selected").text().toLowerCase());
        if (f.ent_sai) partes.push($("#filtro_ent_sai option:selected").text().toLowerCase());
        if (f.situacao) partes.push($("#filtro_situacao option:selected").text().toLowerCase());
        if (f.data_inicial || f.data_final) partes.push(`${f.data_inicial ? f.data_inicial.split("-").reverse().join("/") : "início"} a ${f.data_final ? f.data_final.split("-").reverse().join("/") : "hoje"}`);
        if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    } else if (f.saldo === "todos") {
        partes.push("inclusive zerados");
    }
    if (f.texto) partes.push(`"${f.texto}"`);
    const nome = saldos ? (total === 1 ? "saldo" : "saldos") : (total === 1 ? "movimento" : "movimentos");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome} · ${partes.join(" · ")}`);
}

/** Mostra os filtros da visão atual e aponta o "Novo acerto" para clientes ou fornecedores. */
function ajustarTela() {
    const saldos = visaoAtual() === "saldos";
    $(".so-movimentos").toggleClass("d-none", saldos);
    $(".so-saldos").toggleClass("d-none", !saldos);
    if (saldos) $("#etiquetas_filtro_avancado").addClass("d-none");
    const $novo = $("#btn_novo_acerto");
    if ($novo.attr("href")) $novo.attr("href", `${base()}/purchase/mpt_adjustments/create?tipo=${$("#filtro_cli_for").val() || "C"}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let visaoDaGrid = null;

    // O item do menu (?tipo=C|F) vale sobre o último filtro guardado
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    const doMenu = $(".tela").data("tipo-inicial");
    if (doMenu && doMenu !== salvo.cli_for) Object.assign(salvo, { cli_for: doMenu, texto: "" });
    aplicarFiltros({ ...PADRAO(), ...salvo });

    filtroAvancado = criarFiltroAvancado({
        tela: "acertos_mpt",
        catalogo: "/acerto_mpt/filtros",
        nomeSingular: "movimento",
        nomePlural: "movimentos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/acerto_mpt/", { ...lerFiltros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("acertos_mpt")]);

    function montarGrid() {
        if (tabela) {
            tabela.destroy();
            tabela = null;
        }
        visaoDaGrid = visaoAtual();
        ({ tabela, ordenacao } = visaoDaGrid === "saldos"
            ? criarSaldos({ getFiltros: lerFiltros, aoCarregar: descreverFiltros })
            : criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
    }
    function recarregar() {
        guardarFiltros();
        ajustarTela();
        if (!tabela || visaoDaGrid !== visaoAtual()) montarGrid();
        else tabela.ajax.reload(null, false);
    }
    ajustarTela();
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "acertos_mpt", estado: colunasGrid, aoAplicar: montarGrid }));

    // Clique na linha (fora da caixa de seleção, dos botões e dos links) ou Enter abre o movimento
    const abrirMovimento = (codigo) => { location.href = `${base()}/purchase/mpt_adjustments/view/${codigo}`; };
    $("#grid-lista")
        .on("click", ".btn-ver-movimento", function () { abrirMovimento($(this).data("codigo")); })
        .on("click", "#datatable-mpt-lista tbody td:not(:first-child)", function (e) {
            if ($(e.target).closest("a, button, .dropdown-menu, .dtr-control").length) return;
            const linha = tabela.row($(this).closest("tr")).data();
            if (linha) abrirMovimento(linha[0]);
        })
        .on("click", ".btn-ver-movimentos", function () {
            const d = $(this).data();
            mostrarMovimentos({ cli_for: d.cliFor, cod_cli_for: d.terceiro, terceiro_nome: d.terceiroNome, produto: d.produto, produto_descricao: d.produtoNome });
        });

    ligarAcoes({ registro: async (codigo) => registros.get(String(codigo)), aoEstornar: () => recarregar() });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(CAMPOS.map((c) => `#filtro_${c}`).join(", ")).on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros({ ...PADRAO(), cli_for: $("#filtro_cli_for").val() || "C", visao: visaoAtual() });
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Exporta a visão atual com os filtros e a ordem da grid; o PDF dos movimentos usa os selecionados, se houver
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const visao = visaoAtual();
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const filtros = lerFiltros();
        const extras = { visao };
        let total = null;
        if (visao === "movimentos") {
            extras.colunas = colunasGrid.atuais.join(",");
            if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
            const selecionados = tabela.column(0).checkboxes.selected().toArray();
            if (formato === "pdf" && selecionados.length) {
                extras.codigos = selecionados.join(",");
                total = selecionados.length;
            }
        }
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || (visao === "saldos" ? "terceiro" : "data"), direcao });
        const url = `${base()}/purchase/mpt_adjustments/exportar/${formato}?${params}`;
        const titulo = `Acertos MPT - ${visao === "saldos" ? "saldos" : "movimentos"} de ${$("#filtro_cli_for option:selected").text().toLowerCase()}`;
        abrirExportacao(total === null ? { url, formato, tabela, titulo } : { url, formato, total, titulo });
    });

    $("#filtro_texto").trigger("focus");
});
