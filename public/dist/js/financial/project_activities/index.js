import { criarListagem, escapar, rotaTela } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaProjeto, textoProjeto } from "../../helpers/buscas/financeiro.js";

const CHAVE_FILTROS = "projeto_atividades_filtros";
const CHAVE_AVANCADO = "projeto_atividades_filtro_avancado";
const PADRAO = { texto: "", andamento: "", projeto_id: "", projeto_texto: "" };
const NOMES_ANDAMENTO = { N: "não iniciadas", A: "em andamento", C: "concluídas" };
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        andamento: $("#filtro_andamento").val() ?? "",
        projeto_id: $("#filtro_projeto").val() || "",
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function definirProjeto(codigo, texto) {
    $("#filtro_projeto").val(codigo || "");
    $("#filtro_projeto_texto").val(codigo ? texto : "");
    $("#btnLimparProjeto").toggleClass("d-none", !codigo);
    // "Nova atividade" já começa no projeto filtrado
    const base = (window.base_url || "") + "/" + rotaTela() + "/create";
    $("#btnNovaAtividade[href]").attr("href", codigo ? `${base}?projeto=${codigo}` : base);
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_andamento").val(f.andamento ?? "");
    if ($("#filtro_andamento").val() === null) $("#filtro_andamento").val("");
    definirProjeto(f.projeto_id, f.projeto_texto);
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), projeto_texto: $("#filtro_projeto_texto").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

/** Filtros guardados ao voltar para a tela; vindo do cadastro do projeto (?projeto=ID), só aquele projeto. */
async function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (salvos) aplicarFiltros(salvos);
    } catch (e) { /* armazenamento indisponível */ }
    const pedido = Number(new URLSearchParams(location.search).get("projeto")) || 0;
    if (pedido > 0) {
        // Atalho com projeto (cadastro ou Mais ações do projeto): o filtro avançado guardado não vale, como em abrirTelaFiltrada
        try { sessionStorage.removeItem(CHAVE_AVANCADO); } catch (e) { /* armazenamento indisponível */ }
        const p = await api_get("/projeto/" + pedido).catch(() => null);
        aplicarFiltros({ ...PADRAO, projeto_id: pedido, projeto_texto: p && p.id_projeto ? textoProjeto(p) : `Projeto ${pedido}` });
        history.replaceState(null, "", location.pathname);
    }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.projeto_id) partes.push($("#filtro_projeto_texto").val());
    if (f.andamento) partes.push(NOMES_ANDAMENTO[f.andamento]);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "atividade" : "atividades";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/** Atividades em uso (409 da API): nenhuma das selecionadas foi removida. */
function avisarEmUso(mensagem) {
    return Swal.fire({
        icon: "warning",
        title: "Atividade em uso",
        html: `<p class="text-left">${escapar(mensagem)}</p>`
            + `<p class="text-left small mb-0">Atividade com movimento ou vínculo não pode ser removida: desmarque-a e remova as demais.</p>`,
        confirmButtonColor: "#06afa8",
        confirmButtonText: "Entendi",
    });
}

$(async function () {
    await restaurarFiltros();
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo da atividade (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "projeto_atividades",
        catalogo: "/projeto_atividade/filtros",
        nomeSingular: "atividade",
        nomePlural: "atividades",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/projeto_atividade/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("projeto_atividades")]);

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "projeto_atividades", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_andamento").on("change", recarregar);

    // Projeto: busca padrão de projetos (ativos e inativos)
    $("#btnBuscarProjeto, #filtro_projeto_texto").on("click", () => abrirBusca({
        ...configBuscaProjeto({ titulo: "Projeto das atividades" }),
        params: {},
        aoSelecionar: (r) => { definirProjeto(r.id_projeto, textoProjeto(r)); recarregar(); },
        aoLimpar: () => { definirProjeto("", ""); recarregar(); },
        temValor: () => !!$("#filtro_projeto").val(),
    }));
    $("#btnLimparProjeto").on("click", () => { definirProjeto("", ""); recarregar(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o registro; caixa de seleção e botões mantêm o próprio comportamento
    $("#grid-lista").on("click", "#datatable-atividades-lista tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/" + rotaTela() + "/view/" + dados[0];
    });

    $("#grid-lista").on("change", "#datatable-atividades-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;

        // Se alguma selecionada estiver em uso, a API não remove nenhuma e responde 409 com onde é usada
        const resultado = await api_requisicao("DELETE", "/projeto_atividade/" + ids.join(","));
        if (!resultado.ok) {
            if (resultado.status === 409) return avisarEmUso(resultado.mensagem || "Atividade em uso.");
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.mensagem || "Registro(s) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os registros com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [2, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.projeto_id) extras.projeto_nome = $("#filtro_projeto_texto").val();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "descricao", direcao });
        const url = `${window.base_url || ""}/${rotaTela()}/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
