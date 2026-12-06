import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir, visualizar } from "./utils/acoes.js";
import { buscar, textoConta } from "./utils/buscas.js";
import { textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Financeiro > Movimento de cheques > Descontos (TForm_DescCheques do desktop): situação, texto, conta, fornecedor,
 * período (desconto, cadastro ou efetivação), total dos cheques e empresa, mais o filtro avançado, as colunas, a prévia,
 * o menu Mais ações (alterar, efetuar, estornar, excluir, visualizar), a exclusão em lote, a exportação e o
 * "Visualizar..." dos selecionados ou dos filtrados.
 */

const CHAVE_FILTROS = "descontos_cheques_filtros";
const CHAVE_AVANCADO = "descontos_cheques_filtro_avancado";
const LIMITE_VISUALIZAR = 30;
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const DATAS = ["data_inicial", "data_final"];
const PADRAO = () => ({ situacao: "", texto: "", conta: "", conta_texto: "", fornecedor: "", fornecedor_texto: "", filial: "", campo_data: "desconto", valor_inicial: "", valor_final: "", ...Object.fromEntries(DATAS.map((c) => [c, ""])) });
let filtroAvancado = null;

function valorDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.]/g, "");
    if (!limpo) return "";
    const n = parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo);
    return n > 0 ? String(Math.round(n * 100) / 100) : "";
}
const valorTexto = (v) => (v === "" || v === undefined ? "" : (parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    ["situacao", "conta", "fornecedor", "filial", "campo_data", ...DATAS].forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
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

function mostrarConta(codigo, texto) {
    $("#filtro_conta").val(codigo || "");
    $("#filtro_conta_texto").val(codigo ? texto : "");
    $("#btnLimparConta").toggleClass("d-none", !codigo);
}

function mostrarFornecedor(codigo, texto) {
    $("#filtro_fornecedor").val(codigo || "");
    $("#filtro_fornecedor_texto").val(codigo ? texto : "");
    $("#btnLimparFornecedor").toggleClass("d-none", !codigo);
}

function aplicarFiltros(f) {
    ["texto", ...DATAS].forEach((c) => $(`#filtro_${c}`).val(f[c] || ""));
    ["situacao", "filial", "campo_data"].forEach((c) => {
        $(`#filtro_${c}`).val(f[c] || "");
        if ($(`#filtro_${c}`).val() === null) $(`#filtro_${c}`).val("");
    });
    mostrarConta(f.conta, f.conta_texto);
    mostrarFornecedor(f.fornecedor, f.fornecedor_texto);
    if (!$("#filtro_campo_data").val()) $("#filtro_campo_data").val("desconto");
    $("#filtro_valor_inicial").val(valorTexto(f.valor_inicial));
    $("#filtro_valor_final").val(valorTexto(f.valor_final));
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), conta_texto: $("#filtro_conta_texto").val(), fornecedor_texto: $("#filtro_fornecedor_texto").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

/** Resumo do resultado, com o que está aberto. */
function mostrarResumo(total, resumo) {
    const r = resumo || {};
    const nome = total === 1 ? "desconto" : "descontos";
    const s = r.situacoes || {};
    const partes = [`${total.toLocaleString("pt-BR")} ${nome}${resumo ? ` · ${moeda(r.valor)}` : ""}`];
    if (s.A && s.A.qtd) partes.push(`${Number(s.A.qtd).toLocaleString("pt-BR")} aberto(s) (${moeda(s.A.valor)})`);
    $("#resumo_filtros").text(partes.join(" · "));
}

$(async function () {
    // Empresa: só quando o usuário vê mais de uma
    await api_get("/desconto_cheque/novo").then((r) => {
        const empresas = (r && r.empresas) || [];
        if (empresas.length < 2) return;
        empresas.forEach((e) => $("#filtro_filial").append(`<option value="${e.filial}">${String(e.filial).padStart(3, "0")} - ${escapar(e.nome)}</option>`));
        $("#grupo_filtro_filial").removeClass("d-none");
    }).catch(() => {});
    aplicarFiltros(lerSalvo(CHAVE_FILTROS) || PADRAO());

    let tabela = null;
    let campoOrdem = () => "codigo";
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "descontos_cheques",
        catalogo: "/desconto_cheque/filtros",
        nomeSingular: "desconto",
        nomePlural: "descontos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/desconto_cheque/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("descontos_cheques")]);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnSelecionados").prop("disabled", qtd === 0).find("span").text(qtd ? `${qtd} selecionado(s)` : "Selecionados");
        $("#btnExcluirSelecionados").html(`<i class="fas fa-trash-alt fa-fw mr-2"></i>Excluir descontos${qtd ? ` (${qtd})` : ""}`);
        $("#btnVisualizarSelecionados").html(`<i class="fas fa-file-invoice-dollar fa-fw mr-2"></i>Visualizar descontos (PDF)${qtd ? ` (${qtd})` : ""}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, campoOrdem } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "descontos_cheques", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-descontos-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    const abrir = (codigo) => { location.href = `${window.base_url || ""}/financial/check_discounts/view/${codigo}`; };
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-descontos-lista", tabela: () => tabela, abrir });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ aoConcluir: aposAcao });

    $("#btnBuscarConta, #filtro_conta_texto").on("click", () => buscar("conta", {
        titulo: "Filtrar pela conta",
        aoSelecionar: (c) => { mostrarConta(c.codigo, textoConta(c)); recarregar(); },
        aoLimpar: () => { mostrarConta("", ""); recarregar(); },
        temValor: () => !!$("#filtro_conta").val(),
    }));
    $("#btnLimparConta").on("click", () => { mostrarConta("", ""); recarregar(); });
    $("#btnBuscarFornecedor, #filtro_fornecedor_texto").on("click", () => buscar("fornecedor", {
        titulo: "Filtrar pelo fornecedor",
        aoSelecionar: (f) => { mostrarFornecedor(f.codigo, textoFornecedor(f)); recarregar(); },
        aoLimpar: () => { mostrarFornecedor("", ""); recarregar(); },
        temValor: () => !!$("#filtro_fornecedor").val(),
    }));
    $("#btnLimparFornecedor").on("click", () => { mostrarFornecedor("", ""); recarregar(); });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(DATAS.map((c) => `#filtro_${c}`).concat(["#filtro_situacao", "#filtro_filial", "#filtro_campo_data"]).join(", ")).on("change", recarregar);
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

    // Selecionados: excluir (tudo ou nada; só os abertos)
    $("#btnExcluirSelecionados").on("click", async (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        const ids = selecionados();
        const descricao = ids.length === 1 ? `o desconto ${ids[0]}` : `os ${ids.length} descontos selecionados`;
        if (ids.length && (await excluir(ids, descricao))) aposAcao();
    });

    const parametrosExportacao = () => {
        const filtros = lerFiltros();
        const extras = { conta_texto: $("#filtro_conta_texto").val(), fornecedor_texto: $("#filtro_fornecedor_texto").val() };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        return { ...filtros, ...extras };
    };
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const params = new URLSearchParams({ ...parametrosExportacao(), colunas: colunasGrid.atuais.join(","), ordem: campoOrdem(coluna), direcao });
        abrirExportacao({ url: `${window.base_url || ""}/financial/check_discounts/exportar/${formato}?${params}`, formato, tabela, titulo: "Descontos de cheques" });
    });
    // "Visualizar..." do desktop: os selecionados ou, sem seleção, os filtrados (até LIMITE_VISUALIZAR por vez)
    $("#btnVisualizarSelecionados").on("click", (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        const ids = selecionados();
        if (ids.length > LIMITE_VISUALIZAR) {
            Swal.fire("Muitos descontos", `Visualize até ${LIMITE_VISUALIZAR} descontos por vez (há ${ids.length} selecionados).`, "info");
            return;
        }
        visualizar(ids);
    });
    $("#btnVisualizarFiltrados").on("click", (e) => {
        e.preventDefault();
        const total = tabela.page.info().recordsDisplay;
        if (total > LIMITE_VISUALIZAR) toastr["info"](`O PDF leva os primeiros ${LIMITE_VISUALIZAR} de ${total} descontos: selecione ou refine os filtros para os outros.`);
        visualizar([], parametrosExportacao());
    });

    $("#filtro_texto").trigger("focus");
});
