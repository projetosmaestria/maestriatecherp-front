import { criarListagem } from "./utils/listagem.js";
import { ligarAcoes } from "./utils/acoes.js";
import { config } from "./utils/config.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Listagem de CRM e BI > Mídias, Campanhas, Eventos, Estratégias e Status de oportunidades (mesmo módulo; o tipo vem
 * do data-tipo da .tela). Filtros: busca, situação (nos status: abertos/encerram), vigência (campanhas e eventos),
 * mídia e campanha (eventos), empresa (estratégias) e o filtro avançado.
 */

const cfg = config();
const CHAVE_FILTROS = `${cfg.tela}_filtros`;
const CHAVE_AVANCADO = `${cfg.tela}_filtro_avancado`;
const PADRAO = { texto: "", situacao: cfg.situacaoPadrao ?? "S", vigencia: "", midia: "", campanha: "", empresa: "" };
let filtroAvancado = null;

const campo = (nome) => $(`#filtro_${nome}`);
const existe = (nome) => campo(nome).length > 0;

function lerFiltrosRapidos() {
    const f = { texto: campo("texto").val().trim(), situacao: campo("situacao").val() };
    for (const nome of ["vigencia", "midia", "campanha", "empresa"]) if (existe(nome)) f[nome] = campo(nome).val() || "";
    return f;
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

function aplicarFiltros(valores) {
    for (const [nome, valor] of Object.entries({ ...PADRAO, ...valores })) {
        if (!existe(nome)) continue;
        campo(nome).val(valor ?? "");
        if (campo(nome).hasClass("select2-hidden-accessible")) campo(nome).trigger("change.select2");
    }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (salvos) aplicarFiltros(salvos);
    } catch (e) { /* armazenamento indisponível */ }
}

const textoSelecionado = (nome) => (existe(nome) && campo(nome).val() ? campo(nome).find("option:selected").text().trim() : "");

function descreverFiltros(total) {
    const f = lerFiltros();
    const a = cfg.artigo;
    const partes = [];
    if (f.situacao === "S") partes.push(`ativ${a}s`);
    if (f.situacao === "N") partes.push(`inativ${a}s`);
    if (f.situacao === "A") partes.push("abertos");
    if (f.situacao === "E") partes.push("encerram a oportunidade");
    if (f.empresa) partes.push(`empresa ${textoSelecionado("empresa")}`);
    if (f.vigencia) partes.push(textoSelecionado("vigencia").toLowerCase());
    if (f.midia) partes.push(`mídia ${textoSelecionado("midia")}`);
    if (f.campanha) partes.push(f.campanha === "sem" ? "sem campanha" : `campanha ${textoSelecionado("campanha")}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? cfg.singular : cfg.plural;
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

// Opções dos filtros de mídia e campanha da listagem de eventos (inativas por último, marcadas)
async function carregarOpcoes(nome, endpoint) {
    if (!existe(nome)) return;
    const resposta = await api_get(endpoint, { situacao: "", limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) });
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    lista.sort((x, y) => (x.ativo === "N") - (y.ativo === "N"));
    campo(nome).append(lista.map((r) => new Option(`${r.descricao}${r.ativo === "N" ? " (inativa)" : ""}`, r.codigo)));
    campo(nome).select2({ theme: "bootstrap4", width: "100%", language: "pt-BR" });
}

// Empresas liberadas ao usuário, para o filtro da listagem de estratégias
async function carregarEmpresas() {
    if (!existe("empresa")) return;
    const resposta = await api_get("/crm_estrategia/opcoes");
    const lista = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    campo("empresa").append(lista.map((e) => new Option(e.texto, e.codigo)));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let registro = () => null;
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: cfg.tela,
        catalogo: `${cfg.api}/filtros`,
        nomeSingular: cfg.singular,
        nomePlural: cfg.plural,
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get(`${cfg.api}/`, { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([
        filtroAvancado.restaurar(lerAvancadoSalvo()),
        carregarColunasGrid(cfg.tela),
        carregarOpcoes("midia", "/crm_midia/"),
        carregarOpcoes("campanha", "/crm_campanha/"),
        carregarEmpresas(),
    ]);
    restaurarFiltros();

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : ` selecionad${cfg.artigo}s`}`
        );
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao, registro } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    if (!cfg.semAcoes) ligarAcoes((codigo) => registro(codigo));
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: cfg.tela, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    campo("texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_situacao, #filtro_vigencia, #filtro_midia, #filtro_campanha, #filtro_empresa").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        campo("texto").trigger("focus");
    });

    // Clique na linha abre o registro; caixa de seleção, menus e botões mantêm o próprio comportamento
    $("#datatable-list-cadastro").on("click", "#datatable-cadastro-lista tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dropdown-menu, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = `${window.base_url || ""}/${cfg.rota}/view/${dados[0]}`;
    });
    $("#datatable-list-cadastro").on("change", "#datatable-cadastro-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;
        // Tudo ou nada: 403 com o caminho da permissão; 409 com os registros em uso e onde (inativar em vez de remover)
        const resultado = await api_requisicao("DELETE", `${cfg.api}/${ids}`);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.mensagem || "Removido.", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os registros com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const filtros = lerFiltros();
        const [coluna, direcao] = tabela.order()[0] || [];
        const extras = { colunas: colunasGrid.atuais.join(","), midia_texto: textoSelecionado("midia"), campanha_texto: textoSelecionado("campanha"), empresa_texto: textoSelecionado("empresa") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (ordenacao[coluna]) Object.assign(extras, { ordem: ordenacao[coluna], direcao });
        const params = new URLSearchParams(Object.fromEntries(Object.entries({ ...filtros, ...extras }).filter(([, v]) => v !== "" && v !== undefined)));
        const url = `${window.base_url || ""}/${cfg.rota}/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    campo("texto").trigger("focus");
});
