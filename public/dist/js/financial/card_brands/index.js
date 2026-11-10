import { criarListagem } from "./utils/listagem.js";
import { carregarRedes, preencherSelectRedes, abrirJanelaRedes } from "./utils/redes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

const TELA = "bandeiras_cartao";
const CHAVE_FILTROS = "bandeiras_cartao_filtros";
const CHAVE_AVANCADO = "bandeiras_cartao_filtro_avancado";
const TIPOS = { "01": "Débito", "02": "Crédito", "03": "Voucher", "06": "PIX/QR Code" };
const AVISO_SEM_TABELA = "O banco desta empresa ainda não tem o cadastro de redes e bandeiras de cartão. Peça ao suporte para rodar o script de atualização do banco e tente de novo.";
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    const rede = $("#filtro_rede").val() ?? "";
    const tipo = $("#filtro_tipo").val() ?? "";
    if (rede !== "") filtros.rede = rede;
    if (tipo !== "") filtros.tipo = tipo;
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

function filtrosSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; }
}

function restaurarFiltros(salvos) {
    $("#filtro_texto").val(salvos.texto || "");
    $("#filtro_tipo").val(TIPOS[salvos.tipo] ? salvos.tipo : "");
    $("#filtro_rede").val(salvos.rede ?? "");
    if ($("#filtro_rede").val() === null) $("#filtro_rede").val("");
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.rede !== undefined) partes.push(`rede ${$("#filtro_rede option:selected").text()}`);
    if (f.tipo) partes.push(TIPOS[f.tipo]);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "bandeira" : "bandeiras";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

// Aviso visível no topo quando o banco da empresa não tem as tabelas (a grid fica vazia)
function mostrarSemTabela(mensagem) {
    $("#aviso_sem_tabela").removeClass("d-none").find(".texto").text(mensagem || AVISO_SEM_TABELA);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Redes no filtro (e detecção do banco sem as tabelas, com a mensagem da API)
    const atualizarRedes = async () => {
        const r = await carregarRedes();
        if (r.semTabela) mostrarSemTabela(r.mensagem);
        if (r.ok) preencherSelectRedes($("#filtro_rede"), r.redes);
        return r;
    };

    // Filtro avançado: condições com qualquer campo da bandeira (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/cartao_bandeira/filtros",
        nomeSingular: "bandeira",
        nomePlural: "bandeiras",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/cartao_bandeira/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), atualizarRedes()]);
    restaurarFiltros(filtrosSalvos());

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros, aoCarregar: descreverFiltros, aoSemTabela: () => mostrarSemTabela(), colunas: colunasEscolhidas(colunasGrid),
        }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_rede, #filtro_tipo").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        restaurarFiltros({});
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Janela "Redes": depois de cada mudança, atualiza o filtro de rede e a grid
    $("#btnRedes").on("click", () => abrirJanelaRedes({
        aoAlterar: async () => {
            await atualizarRedes();
            tabela.ajax.reload(null, false);
        },
    }));

    // Clique na linha abre a bandeira; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-list-card-brands").on("click", "#datatable-bandeiras-lista tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/financial/card_brands/view/" + dados[0];
    });

    $("#datatable-list-card-brands").on("change", "#datatable-bandeiras-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Tudo ou nada: a API devolve o motivo (403 com o caminho da permissão, 409 com as bandeiras usadas em cartões)
        const resultado = await api_requisicao("DELETE", "/cartao_bandeira/" + ids);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todas as bandeiras com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.rede !== undefined) extras.rede_texto = $("#filtro_rede option:selected").text();
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "nome", direcao });
        const url = `${window.base_url || ""}/financial/card_brands/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
