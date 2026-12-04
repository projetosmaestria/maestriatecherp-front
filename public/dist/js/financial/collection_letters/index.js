import { criarListagem, escapar } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { abrirTelaFiltrada } from "../../helpers/acoes_registro.js";

/*
 * Financeiro > Modelos de carta de cobrança (desktop: Configuração de carta de cobrança). Listagem com filtros na tela,
 * colunas do usuário, filtro avançado, seleção para remover (tudo ou nada: a API responde 409 com os modelos em uso),
 * exportação e "Mais ações" (duplicar e envios no MaestriaTech Chat). Permissão 110 por função (.01 consultar, .02 novo/duplicar,
 * .03 alterar, .04 excluir, .05 exportar); a API confere de novo. Situação: começa em "Ativos".
 */

const TELA = "modelos_carta_cobranca";
const CHAVE_FILTROS = "modelos_carta_cobranca_filtros";
const CHAVE_AVANCADO = "modelos_carta_cobranca_filtro_avancado";
const FORMATOS = {
    EMAIL_HTML: "E-mail", WHATSAPP_TEXT: "WhatsApp texto", WHATSAPP_OFICIAL: "WhatsApp oficial", WHATSAPP_MODELO_MENSAGEM: "Modelo de mensagem",
};
const SITUACOES = { A: "ativos", I: "inativos" };
const SITUACAO_PADRAO = "A";
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    const filial = $("#filtro_filial").val() ?? "";
    const formato = $("#filtro_formato").val() ?? "";
    const situacao = $("#filtro_situacao").val() ?? "";
    if (filial !== "") filtros.filial = filial;
    if (formato !== "") filtros.formato = formato;
    if (situacao !== "") filtros.situacao = situacao;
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
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ situacao: "", ...lerFiltrosRapidos() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSalvo = (chave, padrao) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null") || padrao; } catch (e) { return padrao; } };

function restaurarFiltros(salvos) {
    $("#filtro_texto").val(salvos.texto || "");
    $("#filtro_formato").val(FORMATOS[salvos.formato] ? salvos.formato : "");
    // Sem filtro salvo: só os ativos; "Todos" fica salvo como situacao vazia
    $("#filtro_situacao").val(salvos.situacao === undefined ? SITUACAO_PADRAO : (SITUACOES[salvos.situacao] ? salvos.situacao : ""));
    $("#filtro_filial").val(salvos.filial ?? "");
    if ($("#filtro_filial").val() === null) $("#filtro_filial").val("");
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial) partes.push(`empresa ${$("#filtro_filial option:selected").text()}`);
    if (f.formato) partes.push(FORMATOS[f.formato]);
    if (f.situacao) partes.push(SITUACOES[f.situacao]);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "modelo" : "modelos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

async function carregarEmpresas() {
    const r = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : (Array.isArray(r) ? r : []);
    $("#filtro_filial").append(lista.map((e) => `<option value="${e.codigo}">${escapar(`${e.codigo} - ${e.nome_fantasia || e.nome_reduz || e.razao_social || ""}`)}</option>`).join(""));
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
        tela: TELA,
        catalogo: "/modelo_carta/filtros",
        nomeSingular: "modelo",
        nomePlural: "modelos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/modelo_carta/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO, null)), carregarColunasGrid(TELA), carregarEmpresas()]);
    restaurarFiltros(lerSalvo(CHAVE_FILTROS, {}));

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao, registro } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_filial, #filtro_formato, #filtro_situacao").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        restaurarFiltros({});
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o modelo; caixa de seleção, botões e menus mantêm o próprio comportamento
    $("#datatable-list-collection-letters").on("click", "#datatable-modelos-carta tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dropdown-menu, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = `${window.base_url || ""}/financial/collection_letters/view/${dados[0]}`;
    });
    $("#datatable-list-collection-letters").on("change", "#datatable-modelos-carta input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Mais ações
    $(document).on("click", "[data-acao-modelo]", function (e) {
        e.preventDefault();
        const codigo = String($(this).data("codigo"));
        const acao = $(this).data("acao-modelo");
        if (acao === "novo") {
            location.href = `${window.base_url || ""}/financial/collection_letters/create?copiar=${encodeURIComponent(codigo)}`;
            return;
        }
        if (acao === "envios") {
            const m = registro(codigo) || {};
            abrirTelaFiltrada({
                chave: "xkeychat_envios",
                rota: "param/integracoes/xkeychat/envios",
                condicao: { op: "E", itens: [{ campo: "carta", operador: "igual", valor: Number(codigo), rotulos: { [codigo]: m.descricao || codigo } }] },
            });
        }
    });

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;
        // Tudo ou nada: a API devolve o motivo (403 com o caminho da permissão, 409 com os modelos em uso)
        const resultado = await api_requisicao("DELETE", "/modelo_carta/" + ids);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os modelos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.filial) extras.filial_texto = $("#filtro_filial option:selected").text();
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "descricao", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/financial/collection_letters/exportar/${formato}?${params}`, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
