import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Financeiro > Recebimentos > Links de pagamento (u_consultaLinkPagamento.pas do desktop): situação com a quantidade de
 * cada uma (os botões Todos/Aguardando/Pagos/Cancelados), busca, período de criação (padrão: últimos 30 dias, como o
 * desktop), tipo, liquidação, filtro avançado, colunas, prévia com o QR code e as ações, exportação e exclusão em lote.
 * Clique na linha abre a prévia; duplo clique abre o título no contas a receber (como o duplo clique do desktop).
 */

const CHAVE_FILTROS = "links_pagamento_filtros";
const CHAVE_AVANCADO = "links_pagamento_filtro_avancado";
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const PADRAO = () => {
    const hoje = new Date();
    const inicio = new Date(hoje);
    inicio.setDate(inicio.getDate() - 30);
    return { situacao: "", texto: "", data_inicial: iso(inicio), data_final: iso(hoje), tipo: "", liquidacao: "" };
};
let filtroAvancado = null;

const situacaoMarcada = () => String($(".chip-situacao[aria-checked=true]").data("situacao") || "");

function lerFiltrosRapidos() {
    return {
        situacao: situacaoMarcada(),
        texto: $("#filtro_texto").val().trim(),
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        tipo: $("#filtro_tipo").val() || "",
        liquidacao: $("#filtro_liquidacao").val() || "",
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $(".chip-situacao").each((_, b) => $(b).attr("aria-checked", String($(b).data("situacao") || "") === String(f.situacao || "") ? "true" : "false"));
    ["texto", "data_inicial", "data_final"].forEach((c) => $(`#filtro_${c}`).val(f[c] || ""));
    $("#filtro_tipo").val(f.tipo || "");
    $("#filtro_liquidacao").val(f.liquidacao || "");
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

/** Resumo do resultado e a quantidade de cada situação (com os outros filtros) nos botões. */
function mostrarResumo(total, contagem) {
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "link" : "links"}`);
    if (!contagem) return;
    $(".chip-situacao .qtd").each((_, el) => $(el).text(Number(contagem[$(el).data("qtd")] || 0).toLocaleString("pt-BR")));
}

$(async function () {
    aplicarFiltros(lerSalvo(CHAVE_FILTROS) || PADRAO());

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "links_pagamento",
        catalogo: "/link_pagamento/filtros",
        nomeSingular: "link",
        nomePlural: "links",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/link_pagamento/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("links_pagamento")]);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnSelecionados").prop("disabled", qtd === 0).find("span").text(qtd ? `${qtd} selecionado(s)` : "Selecionados");
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "links_pagamento", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-links-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    // Duplo clique / Enter: o título no contas a receber (link de orçamento sem título fica na prévia)
    const abrir = (id) => {
        const r = registros.get(String(id));
        if (r && r.ct_receb_id) location.href = `${window.base_url || ""}/financial/receipts/view/${r.ct_receb_id}`;
        else previa.abrir(id);
    };
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-links-lista", tabela: () => tabela, abrir });
    $("#grid-lista").on("click", ".btn-ver-link", function (e) {
        e.stopPropagation();
        previa.abrir($(this).data("id"));
    });
    const aposAcao = (recarregarGrid = true) => {
        const atual = previa.aberto() ? previa.atual() : null;
        if (recarregarGrid) {
            tabela.column(0).checkboxes.deselectAll();
            tabela.ajax.reload(null, false);
        }
        if (atual) previa.abrir(atual);
    };
    ligarAcoes({ registro: (id) => registros.get(String(id)), aoConcluir: aposAcao });

    // Situação: um botão marcado por vez (como o combo e os atalhos do desktop)
    $("#situacoes").on("click", ".chip-situacao", function () {
        $(".chip-situacao").attr("aria-checked", "false");
        $(this).attr("aria-checked", "true");
        recarregar();
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_data_inicial, #filtro_data_final, #filtro_tipo, #filtro_liquidacao").on("change", recarregar);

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
        const descricao = ids.length === 1 ? `o link ${(registros.get(String(ids[0])) || {}).slug || ids[0]}` : `os ${ids.length} links selecionados`;
        if (ids.length && (await excluir(ids, descricao))) {
            previa.fechar();
            aposAcao();
        }
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = filtros.avancado ? { avancado_texto: filtroAvancado.descricao() } : {};
        const params = new URLSearchParams({ ...filtros, ...extras, colunas: colunasGrid.atuais.join(","), ordem: ordenacao[coluna] || "criado_em", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/financial/payment_links/exportar/${formato}?${params}`, formato, tabela, titulo: "Links de pagamento" });
    });

    // Vindo do Log de usuário (?link=): abre a prévia do link
    const inicial = Number($(".tela").data("link-inicial")) || 0;
    if (inicial) previa.abrir(inicial);

    $("#filtro_texto").trigger("focus");
});
