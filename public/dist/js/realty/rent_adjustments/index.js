import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { configurarAcoes, ligarAcoesReajuste, lembrar } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Imobiliária > Reajuste anual de aluguel: listagem com filtros na tela (situação, ano, empresa, índice), filtro
 * avançado, colunas escolhidas, prévia lateral, menu "Mais ações" (prévia, definitivo, estorno e relatório),
 * exportação e remoção dos selecionados (tudo ou nada; definitivo não é removido).
 */

const TELA = "reajuste_aluguel";
const CHAVE_FILTROS = "reajuste_aluguel_filtros";
const CHAVE_AVANCADO = "reajuste_aluguel_filtro_avancado";
// Como a consulta do desktop abre: todos os reajustes, os mais novos primeiro
const SELETORES = { situacao: "#filtro_situacao", ano: "#filtro_ano", filial: "#filtro_filial", indice: "#filtro_indice" };
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.entries(SELETORES).forEach(([campo, seletor]) => { if ($(seletor).val()) filtros[campo] = $(seletor).val(); });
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

function filtrosPadrao() {
    $("#filtro_texto").val("");
    Object.values(SELETORES).forEach((s) => $(s).val(""));
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        Object.entries(SELETORES).forEach(([campo, seletor]) => {
            const valor = String(salvos[campo] || "");
            if ($(seletor).is("select")) {
                // Valor que deixou de existir (ex.: empresa não liberada) volta para o padrão
                $(seletor).val($(seletor).find("option").filter((_, o) => o.value === valor).length ? valor : "");
            } else {
                $(seletor).val(/^\d{4}$/.test(valor) ? valor : "");
            }
        });
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros({ total }) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    partes.push($("#filtro_situacao option:selected").text());
    if (f.ano) partes.push(`ano ${f.ano}`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.indice) partes.push($("#filtro_indice option:selected").text());
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "reajuste" : "reajustes"} · ${partes.join(" · ")}`);
}

/** Empresas liberadas e índices financeiros (filtros). */
async function carregarOpcoes() {
    const resposta = await api_get("/reajuste_aluguel/opcoes").catch(() => null);
    (resposta && Array.isArray(resposta.empresas) ? resposta.empresas : []).forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    (resposta && Array.isArray(resposta.indices) ? resposta.indices : []).forEach((i) => $("#filtro_indice").append(new Option(i.nome, i.codigo)));
}

/** 409: reajustes definitivos na seleção. */
function avisarBloqueados(bloqueados, mensagem, qtdSelecionados) {
    if (!bloqueados.length) return Swal.fire({ icon: "warning", title: "Nenhum reajuste foi removido", html: escapar(mensagem || "") });
    const itens = bloqueados.map((b) => `<li><b>${escapar(b.nome)}</b>: ${escapar(b.usos.join(", "))}</li>`).join("");
    return Swal.fire({
        icon: "warning",
        title: "Nenhum reajuste foi removido",
        html: `<p class="text-left">${bloqueados.length === qtdSelecionados ? "Os reajustes selecionados não podem" : `${bloqueados.length} dos ${qtdSelecionados} reajustes selecionados não podem`} ser removidos:</p>
            <ul class="text-left small mb-2" style="max-height:240px;overflow:auto">${itens}</ul>
            <p class="text-left small text-muted mb-0">Desmarque esses reajustes e remova os demais. Para remover um reajuste aplicado, estorne antes (Mais ações &gt; Estornar).</p>`,
    });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/reajuste_aluguel/filtros",
        nomeSingular: "reajuste",
        nomePlural: "reajustes",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/reajuste_aluguel/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();

    const urlExportacao = (formato) => {
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const complemento = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) complemento.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) complemento.filial_nome = $("#filtro_filial option:selected").text();
        if (filtros.indice) complemento.indice_nome = $("#filtro_indice option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...complemento, ordem: ordenacao[coluna] || "referencia", direcao });
        return `${window.base_url || ""}/realty/rent_adjustments/exportar/${formato}?${params}`;
    };

    configurarAcoes({ depoisDeMudar: () => { if (painel.aberto()) painel.abrir(painel.atual()); recarregar(); } });
    ligarAcoesReajuste();

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid), aoLinha: lembrar }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto, #filtro_ano").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 350);
    });
    $("#filtro_situacao, #filtro_filial, #filtro_indice").on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    const painel = criarPainelDetalhe({ chave: "reajuste_aluguel", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-reajuste", grid: "#datatable-reajuste-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/realty/rent_adjustments/view/" + codigo; },
    });

    $("#datatable-list-reajuste").on("change", "#datatable-reajuste-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));
    $("#btnAbrirRemover").on("click", () => { if (selecionados().length) $("#modalDelete").modal("show"); });

    $("#btnRemover").on("click", async () => {
        const ids = selecionados().join(",");
        if (!ids) return;
        // Tudo ou nada: se algum selecionado for definitivo, a API não exclui nenhum e responde 409
        const resultado = await api_requisicao("DELETE", "/reajuste_aluguel/" + ids);
        if (!resultado.ok) {
            if (resultado.status === 409) return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.split(",").length);
            return avisarErroApi(resultado, "Não foi possível remover");
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        if (painel.aberto()) painel.fechar();
        tabela.ajax.reload(null, false);
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        abrirExportacao({ url: urlExportacao(formato), formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
