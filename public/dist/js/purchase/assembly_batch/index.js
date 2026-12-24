import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, imprimir, excluir, MAX_IMPRIMIR } from "./utils/acoes.js";
import { finalizarSelecionados } from "./utils/finalizar_selecionados.js";
import { escolherRelacao } from "./utils/relatorios.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { base } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";

/*
 * Compras e Estoque > Lotes de montagem: listagem com filtros na tela (situação "Aberto" por padrão, como o desktop),
 * filtro avançado, colunas escolhidas, seleção (exclusão em lote, tudo ou nada), exportação (planilha, CSV, lista em
 * PDF, relação de lotes e a ficha de cada lote selecionado), finalização dos selecionados, prévia ao lado e o menu "Mais ações" (finalizar, reabrir, consultas...).
 */

const CHAVE_FILTROS = "lotes_montagem_filtros";
const CHAVE_AVANCADO = "lotes_montagem_filtro_avancado";
const PADRAO = () => ({ texto: "", situacao: "A", automaticos: "", setor: "", produto: "", produto_texto: "", responsavel: "", tipo_data: "abertura", data_inicial: "", data_final: "" });
const CAMPOS = ["situacao", "automaticos", "setor", "responsavel", "tipo_data", "data_inicial", "data_final"];
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim(), produto: $("#filtro_produto").val() || "" };
    CAMPOS.forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
    if (f.tipo_data === "abertura") f.tipo_data = "";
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
    $("#filtro_produto").val(f.produto || "");
    $("#filtro_produto_texto").val(f.produto ? f.produto_texto || f.produto : "");
    CAMPOS.forEach((c) => {
        const $c = $(`#filtro_${c}`);
        $c.val(f[c] || PADRAO()[c]);
        if ($c.val() === null) $c.val(PADRAO()[c]);
        $c.trigger("change.segmentos");
    });
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), tipo_data: $("#filtro_tipo_data").val(), produto_texto: $("#filtro_produto_texto").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    partes.push(f.situacao ? `${$("#filtro_situacao option:selected").text().toLowerCase()}s` : "todas as situações");
    if (f.automaticos) partes.push(f.automaticos === "S" ? "só os automáticos" : "com os automáticos");
    if (f.setor !== "") partes.push($("#filtro_setor option:selected").text());
    if (f.produto) partes.push($("#filtro_produto_texto").val());
    if (f.responsavel) partes.push(`responsável ${$("#filtro_responsavel option:selected").text()}`);
    if (f.data_inicial || f.data_final) partes.push(`${f.tipo_data === "finalizacao" ? "finalizados" : "abertos"} de ${f.data_inicial ? f.data_inicial.split("-").reverse().join("/") : "início"} a ${f.data_final ? f.data_final.split("-").reverse().join("/") : "hoje"}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "lote" : "lotes"} · ${partes.join(" · ")}`);
}

/** Responsáveis que já estão em algum lote (opções do catálogo do filtro avançado). */
async function carregarResponsaveis() {
    const r = await api_get("/lote_montagem/filtros").catch(() => null);
    const campo = r && Array.isArray(r.campos) ? r.campos.find((c) => c.campo === "responsavel") : null;
    const salvo = (lerSalvo(CHAVE_FILTROS) || {}).responsavel || "";
    (campo && campo.opcoes ? campo.opcoes : []).forEach((o) => $("#filtro_responsavel").append(new Option(o.texto, o.valor, false, String(o.valor) === String(salvo))));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    await carregarResponsaveis();
    aplicarFiltros({ ...PADRAO(), ...(lerSalvo(CHAVE_FILTROS) || {}) });

    filtroAvancado = criarFiltroAvancado({
        tela: "lotes_montagem",
        catalogo: "/lote_montagem/filtros",
        nomeSingular: "lote",
        nomePlural: "lotes",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/lote_montagem/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("lotes_montagem")]);

    const atualizarBotoesSelecao = () => {
        const n = tabela ? tabela.column(0).checkboxes.selected().count() : 0;
        [["#btnRemover", "Excluir"], ["#btnFinalizarSelecionados", "Finalizar"]].forEach(([id, texto]) => {
            $(id).prop("disabled", !n && !$(id).attr("data-sem-permissao")).find("span").text(n ? `${texto} (${n})` : texto);
        });
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: (total) => { descreverFiltros(total); atualizarBotoesSelecao(); }, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "lotes_montagem", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotoesSelecao));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir lote" abre a visualização
    const abrirLote = (codigo) => { location.href = `${base()}/purchase/assembly_batch/view/${codigo}`; };
    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-lotes-montagem", tabela: () => tabela, abrir: abrirLote });
    $("#grid-lista").on("click", ".btn-ver-lote", function () { previa.abrir(String($(this).data("codigo"))); });

    const aposExcluir = () => {
        tabela.column(0).checkboxes.deselectAll();
        previa.fechar && previa.fechar();
        recarregar();
    };
    ligarAcoes({
        registro: async (codigo) => registros.get(String(codigo)) || { codigo },
        aoMudar: (codigo) => {
            recarregar();
            previa.abrir(String(codigo));
        },
        aoExcluir: aposExcluir,
    });

    // Exclusão dos selecionados: tudo ou nada (a API responde 409 com os que impedem)
    $("#btnRemover").on("click", function () {
        if (this.hasAttribute("data-sem-permissao")) return;
        excluir(tabela.column(0).checkboxes.selected().toArray(), aposExcluir);
    });

    // Finalização dos selecionados: um por vez, e o que não puder continua aberto, com o motivo
    $("#btnFinalizarSelecionados").on("click", function () {
        if (this.hasAttribute("data-sem-permissao")) return;
        finalizarSelecionados(tabela.column(0).checkboxes.selected().toArray(), () => {
            tabela.column(0).checkboxes.deselectAll();
            previa.fechar && previa.fechar();
            recarregar();
        });
    });

    $("#btn_filtro_produto").on("click", () => buscarProduto({
        titulo: "Produto do lote",
        params: {},
        aoSelecionar: (p) => { $("#filtro_produto").val(p.codigo); $("#filtro_produto_texto").val(textoProduto(p)); recarregar(); },
        temValor: () => !!$("#filtro_produto").val(),
        aoLimpar: () => { $("#filtro_produto").val(""); $("#filtro_produto_texto").val(""); recarregar(); },
    }));
    $("#filtro_produto_texto").on("click", () => $("#btn_filtro_produto").trigger("click"));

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

    // Exporta todos os lotes com os filtros e a ordem atuais (selecionados, se houver)
    const exportar = (formato, relatorio = {}) => {
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = {
            colunas: colunasGrid.atuais.join(","),
            setor_texto: filtros.setor !== "" ? $("#filtro_setor option:selected").text() : "",
            produto_texto: filtros.produto ? $("#filtro_produto_texto").val() : "",
            responsavel_texto: filtros.responsavel ? $("#filtro_responsavel option:selected").text() : "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const selecionados = tabela.column(0).checkboxes.selected().toArray();
        if (selecionados.length) extras.codigos = selecionados.join(",");
        const params = new URLSearchParams({ ...filtros, ...extras, ...relatorio, ordem: ordenacao[coluna] || "codigo", direcao });
        const url = `${base()}/purchase/assembly_batch/exportar/${formato}?${params}`;
        const titulo = relatorio.relatorio ? "Relação de lotes de montagem" : $(".tela-cabecalho h1").first().text().trim();
        abrirExportacao(selecionados.length ? { url, formato, total: selecionados.length, titulo } : { url, formato, tabela, titulo });
    };
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
    // Relação de lotes: um produto por linha, agrupada, com os mesmos filtros (ou os selecionados)
    $(".btn-relacao").on("click", async (e) => {
        e.preventDefault();
        const o = await escolherRelacao(tabela.column(0).checkboxes.selected().count());
        if (o) exportar(o.formato, { relatorio: "relacao", agrupar: o.agrupar, composicao: o.composicao ? 1 : "" });
    });

    // Ficha de cada lote selecionado (até 10 por vez)
    $(".btn-imprimir-selecionados").on("click", (e) => {
        e.preventDefault();
        const aviso = avisoPermissao("imprimir");
        if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" }); return; }
        const selecionados = tabela.column(0).checkboxes.selected().toArray();
        if (!selecionados.length) { Swal.fire({ icon: "info", title: "Selecione os lotes", text: `Marque na primeira coluna da grid os lotes que vão ser impressos (até ${MAX_IMPRIMIR} por vez).` }); return; }
        imprimir(selecionados);
    });

    // Link do Log de usuário e de outras telas: ?abrir=<nº do lote>
    const abrir = new URLSearchParams(location.search).get("abrir");
    if (abrir) previa.abrir(String(abrir));

    $("#filtro_texto").trigger("focus");
});
