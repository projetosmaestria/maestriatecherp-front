import { criarListagem } from "./utils/listagem.js";
import { ligarAcoesArea } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Compras > Estoque > Áreas de endereçamento (listagem). Filtros na tela (busca, empresa, setor de estoque, exige
 * mínimo e máximo, situação), filtro avançado e colunas escolhidas (tela "areas_enderecamento" na API), remoção dos
 * selecionados (tudo ou nada, 409 com as áreas em uso) e exportação no servidor.
 */

const TELA = "areas_enderecamento";
const CHAVE_FILTROS = "areas_enderecamento_filtros";
const CHAVE_AVANCADO = "areas_enderecamento_filtro_avancado";
const PADRAO = { texto: "", filial_id: "", setor_id: "", exige_qtd_min_max: "", ativo: "S" };
let filtroAvancado = null;

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        filial_id: $("#filtro_empresa").val() || "",
        setor_id: $("#filtro_setor_estoque").val() || "",
        exige_qtd_min_max: $("#filtro_exige").val(),
        ativo: $("#filtro_ativo").val(),
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltrosRapidos(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_empresa").val(f.filial_id || "");
    $("#filtro_setor_estoque").val(f.setor_id || "");
    $("#filtro_exige").val(f.exige_qtd_min_max || "");
    $("#filtro_ativo").val(f.ativo ?? "S");
    // Opção que não existe mais na lista: volta para "Todas"
    ["#filtro_empresa", "#filtro_setor_estoque"].forEach((s) => { if ($(s).val() === null) $(s).val(""); });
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
        if (salvos) aplicarFiltrosRapidos({ ...PADRAO, ...salvos });
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativas");
    if (f.ativo === "N") partes.push("inativas");
    if (f.filial_id) partes.push($("#filtro_empresa option:selected").text());
    if (f.setor_id) partes.push($("#filtro_setor_estoque option:selected").text());
    if (f.exige_qtd_min_max === "S") partes.push("exigem mínimo e máximo");
    if (f.exige_qtd_min_max === "N") partes.push("não exigem mínimo e máximo");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "área" : "áreas";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

// Empresas e setores de estoque liberados ao usuário (as mesmas listas do filtro avançado)
async function carregarOpcoes() {
    const r = await api_get("/enderecamento_area/filtros", {}).catch(() => null);
    const campos = r && Array.isArray(r.campos) ? r.campos : [];
    const opcoes = (campo) => (campos.find((c) => c.campo === campo) || {}).opcoes || [];
    opcoes("empresa").forEach((o) => $("#filtro_empresa").append(new Option(o.texto, o.valor)));
    opcoes("setor_estoque").forEach((o) => $("#filtro_setor_estoque").append(new Option(o.texto, o.valor)));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/enderecamento_area/filtros",
        nomeSingular: "área",
        nomePlural: "áreas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/enderecamento_area", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();
    ligarAcoesArea();

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_empresa, #filtro_setor_estoque, #filtro_exige, #filtro_ativo").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltrosRapidos(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre a área (sem prévia: cadastro auxiliar pequeno); caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-list-areas").on("click", "#datatable-areas-lista tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control, .dropdown-menu").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/purchase/addressing_area/view/" + dados[0];
    });
    $("#datatable-list-areas").on("change", "#datatable-areas-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;
        // Tudo ou nada: 403 com o caminho da permissão; 409 com as áreas que têm setores ou endereços
        const resultado = await api_requisicao("DELETE", "/enderecamento_area/" + ids);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Nenhuma área foi removida");
            return;
        }
        toastr["success"](resultado.dados && resultado.dados.message ? resultado.dados.message : "Área(s) removida(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = {
            colunas: colunasGrid.atuais.join(","),
            filial_nome: filtros.filial_id ? $("#filtro_empresa option:selected").text() : "",
            setor_nome: filtros.setor_id ? $("#filtro_setor_estoque option:selected").text() : "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "descricao", direcao });
        const url = `${window.base_url || ""}/purchase/addressing_area/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
