import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Financeiro > Cartões corporativos > Faturas: listagem das faturas (aberta, fechada, paga em parte, paga), com filtros
 * na tela, colunas, filtro avançado, seleção (exportar só as escolhidas), prévia e Mais ações. A tela de Cartões abre esta
 * já filtrada pelo cartão (sessionStorage "cartoes_corporativos_faturas_filtro_avancado" ou "_filtros" com `cartao`).
 */

const TELA = "cartoes_corporativos_faturas";
const CHAVE_FILTROS = `${TELA}_filtros`;
const CHAVE_AVANCADO = `${TELA}_filtro_avancado`;
const PADRAO = () => ({ texto: "", cartao: "", situacao: "", vencimento_inicial: "", vencimento_final: "" });
let filtroAvancado = null;

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        cartao: $("#filtro_cartao").val() || "",
        situacao: $("#filtro_situacao").val() || "",
        vencimento_inicial: $("#filtro_vencimento_inicial").val() || "",
        vencimento_final: $("#filtro_vencimento_final").val() || "",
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
    $("#filtro_vencimento_inicial").val(f.vencimento_inicial || "");
    $("#filtro_vencimento_final").val(f.vencimento_final || "");
    ["cartao", "situacao"].forEach((c) => {
        const $s = $(`#filtro_${c}`);
        // Cartão gravado que ainda não está na lista (ex.: vindo da tela de Cartões): acrescenta até a lista carregar
        if (c === "cartao" && f.cartao && !$s.find(`option[value="${String(f.cartao).replace(/"/g, "")}"]`).length) {
            $s.append(new Option(f.cartao_texto || `Cartão ${f.cartao}`, f.cartao));
        }
        $s.val(f[c] || "");
        if ($s.val() === null) $s.val("");
    });
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), cartao_texto: $("#filtro_cartao option:selected").text() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

function descreverFiltros(total, selecionadas) {
    const f = lerFiltros();
    const br = (d) => d.split("-").reverse().join("/");
    const partes = [];
    if (f.cartao) partes.push($("#filtro_cartao option:selected").text());
    if (f.situacao) partes.push($("#filtro_situacao option:selected").text().toLowerCase());
    if (f.vencimento_inicial || f.vencimento_final) {
        partes.push(f.vencimento_inicial && f.vencimento_final ? `vencem de ${br(f.vencimento_inicial)} a ${br(f.vencimento_final)}`
            : f.vencimento_inicial ? `vencem desde ${br(f.vencimento_inicial)}` : `vencem até ${br(f.vencimento_final)}`);
    }
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    if (selecionadas) partes.push(`${selecionadas} selecionada(s)`);
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "fatura" : "faturas";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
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
        tela: TELA,
        catalogo: "/cartao_corporativo/faturas/filtros",
        nomeSingular: "fatura",
        nomePlural: "faturas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/cartao_corporativo/faturas", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, catalogo] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)),
        carregarColunasGrid(TELA),
        api_get("/cartao_corporativo/faturas/filtros").catch(() => null),
    ]);

    // Cartões do filtro rápido (só os das empresas liberadas, como o catálogo do filtro avançado)
    const campoCartao = catalogo && Array.isArray(catalogo.campos) ? catalogo.campos.find((c) => c.campo === "cartao") : null;
    if (campoCartao && Array.isArray(campoCartao.opcoes)) {
        const atual = $("#filtro_cartao").val();
        $("#filtro_cartao").html('<option value="">Todos</option>');
        campoCartao.opcoes.forEach((o) => $("#filtro_cartao").append(new Option(o.texto, o.valor)));
        $("#filtro_cartao").val(atual || "");
        if ($("#filtro_cartao").val() === null) $("#filtro_cartao").val("");
    }

    const selecionadas = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecao = () => {
        const qtd = selecionadas().length;
        $("#exportar_cabecalho").text(qtd ? `Só as ${qtd} selecionada(s)` : "Com os filtros aplicados");
        descreverFiltros(tabela.page.info().recordsDisplay, qtd);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros,
            aoCarregar: (total) => descreverFiltros(total, selecionadas().length),
            colunas: colunasEscolhidas(colunasGrid),
        }));
        tabela.on("select deselect", () => setTimeout(atualizarSelecao));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-faturas-lista input[type=checkbox]", () => setTimeout(atualizarSelecao));

    // Prévia: clique na linha abre ao lado; duplo clique ou Enter abre a fatura
    const previa = criarPrevia();
    const abrirFatura = (id) => { location.href = `${window.base_url || ""}/financial/corporate_card_invoices/view/${id}`; };
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-faturas-lista", tabela: () => tabela, abrir: abrirFatura });
    ligarAcoes({ registro: (id) => registros.get(String(id)) });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_cartao, #filtro_situacao, #filtro_vencimento_inicial, #filtro_vencimento_final").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Exporta todas as faturas dos filtros e da ordem atuais (ou só as selecionadas)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const filtros = lerFiltros();
        const ids = selecionadas();
        const extras = { colunas: colunasGrid.atuais.join(","), cartao_texto: filtros.cartao ? $("#filtro_cartao option:selected").text() : "" };
        if (ids.length) extras.ids = ids.join(",");
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "vencimento", direcao });
        const url = `${window.base_url || ""}/financial/corporate_card_invoices/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, total: ids.length || null, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
