import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, itensPlano, definirOpcoes, planoIdentico, opcoes, avisarPlanoIdentico } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > Plano contábil: listagem (u_consultaPlanoContabil.pas do desktop). Busca por código contábil
 * (01.01 ou só os números), nome ou reduzido; filtros de tipo de conta, sintética/analítica, natureza e situação;
 * filtro avançado (nível, subcontas, relatórios, ligação com o plano financeiro, titular desatualizado...), colunas
 * escolhidas, prévia com o movimento, exportação, remoção das selecionadas (tudo ou nada) e as ações do plano.
 * Com o plano idêntico ao plano financeiro (parâmetro do sistema), incluir, alterar e excluir mostram que a conta é
 * cadastrada no plano financeiro, como no desktop.
 */

const TELA = "plano_contabil";
const CHAVE_FILTROS = "plano_contabil_filtros";
const CHAVE_AVANCADO = "plano_contabil_filtro_avancado";
const TIPOS = { A: "ativo", P: "passivo", R: "resultado", L: "patrimônio líquido", C: "compensação" };
const ANA_SIN = { S: "sintéticas", A: "analíticas" };
const NATUREZAS = { D: "devedoras", C: "credoras", N: "sem natureza" };
const SITUACOES = { S: "ativas", N: "inativas" };
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    if (TIPOS[$("#filtro_tipo_conta").val()]) filtros.tipo_conta = $("#filtro_tipo_conta").val();
    if (ANA_SIN[$("#filtro_ana_sin").val()]) filtros.ana_sin = $("#filtro_ana_sin").val();
    if (NATUREZAS[$("#filtro_deb_cre").val()]) filtros.deb_cre = $("#filtro_deb_cre").val();
    if (SITUACOES[$("#filtro_ativa").val()]) filtros.ativa = $("#filtro_ativa").val();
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
        $("#filtro_tipo_conta").val(TIPOS[salvos.tipo_conta] ? salvos.tipo_conta : "");
        $("#filtro_ana_sin").val(ANA_SIN[salvos.ana_sin] ? salvos.ana_sin : "");
        $("#filtro_deb_cre").val(NATUREZAS[salvos.deb_cre] ? salvos.deb_cre : "");
        $("#filtro_ativa").val(SITUACOES[salvos.ativa] ? salvos.ativa : "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.tipo_conta) partes.push(TIPOS[f.tipo_conta]);
    if (f.ana_sin) partes.push(ANA_SIN[f.ana_sin]);
    if (f.deb_cre) partes.push(NATUREZAS[f.deb_cre]);
    if (f.ativa) partes.push(SITUACOES[f.ativa]);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "conta" : "contas";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/** Parâmetro do plano idêntico: aviso no topo e os botões de incluir/excluir com a explicação (como o desktop). */
async function carregarOpcoes() {
    const r = await api_get("/plano_contabil/opcoes").catch(() => null);
    if (r && typeof r === "object") definirOpcoes(r);
    $("#menu_acoes_plano").html(itensPlano());
    if (!planoIdentico()) return;
    $("#aviso_identico").removeClass("d-none").html(
        `<i class="fas fa-info-circle mr-1"></i>${escapar(opcoes().mensagem_identico)} `
        + `<a href="${window.base_url || ""}/financial/financial_plan" class="alert-link">Abrir o plano financeiro</a>.`,
    );
    // Sem a permissão vale o aviso da permissão (data-sem-permissao); com ela, o do plano idêntico
    const $novo = $("#btnNovaConta");
    if (!$novo.attr("data-sem-permissao")) $novo.attr({ href: "#", "data-plano-identico": "1" });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    // Filtro avançado: condições com qualquer campo da conta (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/plano_contabil/filtros",
        nomeSingular: "conta",
        nomePlural: "contas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/plano_contabil/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => {
            guardarFiltros();
            if (tabela) tabela.ajax.reload();
        },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`);
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-plano").on("change", "#datatable-plano-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir conta" abre o registro
    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#datatable-list-plano", grid: "#datatable-plano-lista", tabela: () => tabela,
        abrir: (c) => { location.href = `${window.base_url || ""}/accounting/accounting_plan/view/${c}`; },
    });
    const aposAcao = () => {
        const aberto = previa.aberto() ? previa.atual() : null;
        tabela.ajax.reload(null, false);
        if (aberto !== null) previa.abrir(aberto);
    };
    // Ações do cabeçalho, da grid e da prévia (o painel fica fora do container da grid)
    ligarAcoes("body", { registro: (c) => registros.get(String(c)), aoConcluir: aposAcao });

    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };
    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_tipo_conta, #filtro_ana_sin, #filtro_deb_cre, #filtro_ativa").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_tipo_conta, #filtro_deb_cre").val("");
        $("#filtro_ana_sin, #filtro_ativa").val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Remover: com o plano idêntico, o aviso de que a conta sai pelo plano financeiro (o modal nem abre)
    $("#btnAbrirRemover").on("click", (e) => {
        if (!planoIdentico() || $(e.currentTarget).attr("data-sem-permissao")) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        avisarPlanoIdentico();
    });
    $("#btnRemover").on("click", async () => {
        const ids = selecionados().join(",");
        if (!ids) return;
        // Tudo ou nada: a API devolve o motivo (403 com o caminho da permissão, 409 com as contas em uso ou com subcontas)
        const resultado = await api_requisicao("DELETE", "/plano_contabil/" + ids);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        previa.fechar();
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todas as contas com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "cod_contabil", direcao });
        const url = `${window.base_url || ""}/accounting/accounting_plan/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
