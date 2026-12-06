import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir, exportarRgbsys } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Financeiro > Recebimentos > Cheques recebidos (TForm_Cheques do desktop): situações (as caixas de marcar do desktop,
 * com a quantidade de cada uma), texto, cliente, vencimento, cadastro, baixa, valor, histórico, alínea e empresa (com o
 * parâmetro "Empresa no cheque descontado"), mais o filtro avançado, as colunas, a prévia, o menu de ocorrências, a
 * exclusão em lote, a exportação para o RGBsys (selecionados ou filtrados), a exportação e o relatório simples ou
 * detalhado (agrupado também pela conta de destino).
 */

const CHAVE_FILTROS = "cheques_recebidos_filtros";
const CHAVE_AVANCADO = "cheques_recebidos_filtro_avancado";
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const DATAS = ["vencimento_inicial", "vencimento_final", "cadastro_inicial", "cadastro_final", "baixa_inicial", "baixa_final"];
// Abre nos que ainda não saíram (em carteira e em caixa), como o desktop
const PADRAO = () => ({ situacoes: ["C", "X"], texto: "", cliente: "", cliente_texto: "", filial: "", valor_inicial: "", valor_final: "", historico: "", alinea: "", ...Object.fromEntries(DATAS.map((c) => [c, ""])) });
let filtroAvancado = null;

function valorDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.]/g, "");
    if (!limpo) return "";
    const n = parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo);
    return n > 0 ? String(Math.round(n * 100) / 100) : "";
}
const valorTexto = (v) => (v === "" || v === undefined ? "" : (parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const situacoesMarcadas = () => $(".chip-situacao[aria-pressed=true]").map((_, b) => $(b).data("situacao")).get();

function lerFiltrosRapidos() {
    const f = { situacoes: situacoesMarcadas().join(",") };
    ["texto", "historico"].forEach((c) => { f[c] = $(`#filtro_${c}`).val().trim(); });
    ["cliente", "alinea", "filial", ...DATAS].forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
    f.valor_inicial = valorDigitado($("#filtro_valor_inicial").val());
    f.valor_final = valorDigitado($("#filtro_valor_final").val());
    return f;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function mostrarCliente(codigo, texto) {
    $("#filtro_cliente").val(codigo || "");
    $("#filtro_cliente_texto").val(codigo ? texto : "");
    $("#btnLimparCliente").toggleClass("d-none", !codigo);
}

function aplicarFiltros(f) {
    const marcadas = new Set(f.situacoes && f.situacoes.length ? f.situacoes : ["C", "X"]);
    $(".chip-situacao").each((_, b) => $(b).attr("aria-pressed", marcadas.has($(b).data("situacao")) ? "true" : "false"));
    ["texto", "historico", ...DATAS].forEach((c) => $(`#filtro_${c}`).val(f[c] || ""));
    ["alinea", "filial"].forEach((c) => {
        $(`#filtro_${c}`).val(f[c] || "");
        if ($(`#filtro_${c}`).val() === null) $(`#filtro_${c}`).val("");
    });
    mostrarCliente(f.cliente, f.cliente_texto);
    $("#filtro_valor_inicial").val(valorTexto(f.valor_inicial));
    $("#filtro_valor_final").val(valorTexto(f.valor_final));
}

function guardarFiltros() {
    try {
        const f = lerFiltrosRapidos();
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...f, situacoes: situacoesMarcadas(), cliente_texto: $("#filtro_cliente_texto").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

/** Resumo do resultado e a quantidade de cada situação (com os outros filtros) nos botões. */
function mostrarResumo(total, resumo) {
    const r = resumo || {};
    const nome = total === 1 ? "cheque" : "cheques";
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome}${resumo ? ` · ${moeda(r.valor)}` : ""}`);
    Object.entries(r.situacoes || {}).forEach(([s, v]) => $(`.chip-situacao[data-situacao=${s}] .qtd`).text(Number(v.qtd).toLocaleString("pt-BR")));
}

$(async function () {
    await Promise.all([
        // Alíneas do filtro (catálogo da API)
        api_get("/cheque_recebido/filtros").then((r) => {
            (r && r.alineas ? r.alineas : []).forEach((a) => $("#filtro_alinea").append(`<option value="${a.codigo}">${String(a.codigo).padStart(2, "0")} - ${escapar(a.descricao)}</option>`));
        }).catch(() => {}),
        // Empresa do cheque: só com o parâmetro "Empresa no cheque descontado"
        api_get("/cheque_recebido/novo").then((r) => {
            if (!r || !r.empresa_no_cheque) return;
            (r.empresas || []).forEach((e) => $("#filtro_filial").append(`<option value="${e.filial}">${String(e.filial).padStart(3, "0")} - ${escapar(e.nome)}</option>`));
            $("#grupo_filtro_filial").removeClass("d-none");
        }).catch(() => {}),
    ]);
    aplicarFiltros(lerSalvo(CHAVE_FILTROS) || PADRAO());

    let tabela = null;
    let campoOrdem = () => "vencimento";
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "cheques_recebidos",
        catalogo: "/cheque_recebido/filtros",
        nomeSingular: "cheque",
        nomePlural: "cheques",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/cheque_recebido/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("cheques_recebidos")]);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        // O menu fica sempre disponível: sem seleção, a exportação para o RGBsys leva os filtrados
        $("#btnSelecionados").find("span").text(qtd ? `${qtd} selecionado(s)` : "Selecionados");
        $("#btnRgbsys span").text(qtd ? `Exportar para o RGBsys (TXT) (${qtd})` : "Exportar para o RGBsys (TXT): os filtrados");
        $("#btnExcluirSelecionados").html(`<i class="fas fa-trash-alt fa-fw mr-2"></i>Excluir cheques${qtd ? ` (${qtd})` : ""}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, campoOrdem } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "cheques_recebidos", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-cheques-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    const abrir = (codigo) => { location.href = `${window.base_url || ""}/financial/received_checks/view/${codigo}`; };
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-cheques-lista", tabela: () => tabela, abrir });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ registro: (codigo) => registros.get(String(codigo)), aoConcluir: aposAcao });

    // Situações: ao menos uma marcada (como as caixas do desktop)
    $("#situacoes").on("click", ".chip-situacao", function () {
        const marcada = $(this).attr("aria-pressed") === "true";
        if (marcada && situacoesMarcadas().length === 1) return;
        $(this).attr("aria-pressed", marcada ? "false" : "true");
        recarregar();
    });

    $("#btnBuscarCliente, #filtro_cliente_texto").on("click", () => buscarCliente({
        titulo: "Filtrar pelo cliente",
        params: {},
        aoSelecionar: (c) => { mostrarCliente(c.codigo, textoCliente(c)); recarregar(); },
        aoLimpar: () => { mostrarCliente("", ""); recarregar(); },
        temValor: () => !!$("#filtro_cliente").val(),
    }));
    $("#btnLimparCliente").on("click", () => { mostrarCliente("", ""); recarregar(); });

    let temporizador = null;
    $("#filtro_texto, #filtro_historico").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(DATAS.map((c) => `#filtro_${c}`).concat(["#filtro_alinea", "#filtro_filial"]).join(", ")).on("change", recarregar);
    $("#filtro_valor_inicial, #filtro_valor_final").on("change", function () {
        $(this).val(valorTexto(valorDigitado($(this).val())));
        recarregar();
    }).on("keydown", function (e) { if (e.key === "Enter") $(this).trigger("change"); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Selecionados: excluir (tudo ou nada)
    $("#btnExcluirSelecionados").on("click", async (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        const ids = selecionados();
        if (!ids.length) { toastr["info"]("Marque na grid os cheques que deseja excluir."); return; }
        const descricao = ids.length === 1 ? `o cheque nº ${(registros.get(String(ids[0])) || {}).numero || ids[0]}` : `os ${ids.length} cheques selecionados`;
        if (ids.length && (await excluir(ids, descricao))) aposAcao();
    });

    // Selecionados: exportar para o RGBsys (sem seleção, os filtrados na ordem da grid; até 500)
    $("#btnRgbsys").on("click", async (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        const ids = selecionados();
        // Antes de a grid existir, os filtrados vão na ordem padrão (vencimento)
        const [coluna, direcao] = (tabela && tabela.order()[0]) || [null, "asc"];
        const filtros = { ...lerFiltros(), ordem: JSON.stringify([{ campo: coluna === null ? "vencimento" : campoOrdem(coluna), ordem: direcao }]) };
        const descricao = ids.length === 1 ? `o cheque nº ${(registros.get(String(ids[0])) || {}).numero || ids[0]}` : "";
        await exportarRgbsys(ids.length ? { codigos: ids, descricao } : { filtros });
    });

    const parametrosExportacao = () => {
        const filtros = lerFiltros();
        const extras = { cliente_texto: $("#filtro_cliente_texto").val() };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        return { ...filtros, ...extras };
    };
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const params = new URLSearchParams({ ...parametrosExportacao(), colunas: colunasGrid.atuais.join(","), ordem: campoOrdem(coluna), direcao });
        abrirExportacao({ url: `${window.base_url || ""}/financial/received_checks/exportar/${formato}?${params}`, formato, tabela, titulo: "Cheques recebidos" });
    });
    $("#btnRelatorio").on("click", (e) => { e.preventDefault(); $("#modalRelatorio").modal("show"); });
    $("#btnGerarRelatorio").on("click", () => {
        const params = new URLSearchParams({ ...parametrosExportacao(), agrupar: $("#rel_agrupar").val(), tipo: $("#rel_tipo").val() });
        $("#modalRelatorio").modal("hide");
        abrirExportacao({ url: `${window.base_url || ""}/financial/received_checks/relatorio?${params}`, formato: "pdf", total: 0, titulo: "Relatório de cheques recebidos" });
    });

    $("#filtro_texto").trigger("focus");
});
