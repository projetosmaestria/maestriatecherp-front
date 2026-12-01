import { criarListagem } from "./utils/listagem.js";
import { ligarAcoesEndereco } from "./utils/acoes.js";
import { abrirEtiquetasEnderecos } from "./utils/etiquetas.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Compras > Estoque > Endereços (listagem). Filtros na tela (busca, empresa, setor de estoque, área, setor de
 * endereçamento, situação), filtro avançado (inclusive produto vinculado e reposição pendente) e colunas escolhidas
 * (tela "enderecos" na API), prévia com os produtos e as reposições, Mais ações, remoção dos selecionados (tudo ou
 * nada, 409 com os endereços em uso), etiquetas dos marcados ou dos filtrados (1039.05) e exportação no servidor.
 */

const TELA = "enderecos";
const CHAVE_FILTROS = "enderecos_filtros";
const CHAVE_AVANCADO = "enderecos_filtro_avancado";
const PADRAO = { texto: "", id_filial: "", setor_estoque_id: "", id_area: "", id_setor: "", ativo: "S" };
const SELECTS = { id_filial: "#filtro_empresa", setor_estoque_id: "#filtro_setor_estoque", id_area: "#filtro_area", id_setor: "#filtro_setor" };
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim(), ativo: $("#filtro_ativo").val() };
    for (const [campo, seletor] of Object.entries(SELECTS)) f[campo] = $(seletor).val() || "";
    return f;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltrosRapidos(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_ativo").val(f.ativo ?? "S");
    for (const [campo, seletor] of Object.entries(SELECTS)) {
        $(seletor).val(f[campo] || "");
        if ($(seletor).val() === null) $(seletor).val("");
    }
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

const textoSelecionado = (seletor) => $(`${seletor} option:selected`).text();

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    for (const [campo, seletor] of Object.entries(SELECTS)) if (f[campo]) partes.push(textoSelecionado(seletor));
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "endereço" : "endereços";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

// Empresas, setores de estoque, áreas e setores liberados ao usuário (as mesmas listas do filtro avançado)
async function carregarOpcoes() {
    const r = await api_get("/enderecamento/filtros", {}).catch(() => null);
    const campos = r && Array.isArray(r.campos) ? r.campos : [];
    const opcoes = (campo) => (campos.find((c) => c.campo === campo) || {}).opcoes || [];
    const mapa = { empresa: "#filtro_empresa", setor_estoque: "#filtro_setor_estoque", area: "#filtro_area", setor: "#filtro_setor" };
    for (const [campo, seletor] of Object.entries(mapa)) opcoes(campo).forEach((o) => $(seletor).append(new Option(o.texto, o.valor)));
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
        catalogo: "/enderecamento/filtros",
        nomeSingular: "endereço",
        nomePlural: "endereços",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/enderecamento", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
        $("#btnEtiquetas span").text(qtd ? `Imprimir etiquetas (${qtd})` : "Imprimir etiquetas");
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
    $(`${Object.values(SELECTS).join(", ")}, #filtro_ativo`).on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltrosRapidos(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do endereço: o clique na linha abre o painel lateral; duplo clique ou Enter abre o cadastro
    const painel = criarPainelDetalhe({ chave: "enderecos", carregar: carregarResumo, desenhar: desenharResumo });
    // Pedir ou finalizar reposição (Mais ações): recarrega a grid e a prévia aberta
    ligarAcoesEndereco({
        aoAlterar: () => {
            tabela.ajax.reload(null, false);
            if (painel.aberto()) painel.abrir(painel.atual());
        },
    });
    ligarPreviaGrid({
        painel, container: "#datatable-list-enderecos", grid: "#datatable-enderecos-lista", tabela: () => tabela,
        abrir: (id) => { location.href = (window.base_url || "") + "/purchase/addressing/view/" + id; },
    });

    $("#datatable-list-enderecos").on("change", "#datatable-enderecos-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;
        // Tudo ou nada: 403 com o caminho da permissão; 409 com os endereços que têm produtos ou reposições
        const resultado = await api_requisicao("DELETE", "/enderecamento/" + ids);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Nenhum endereço foi removido");
            return;
        }
        toastr["success"](resultado.dados && resultado.dados.message ? resultado.dados.message : "Endereço(s) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        if (painel.aberto() && ids.split(",").includes(String(painel.atual()))) painel.fechar();
        tabela.ajax.reload(null, false);
    });

    // Etiquetas: os marcados ou, sem marcados, os filtrados (na ordem da grid). Sem 1039.05 o botão mostra o aviso.
    $("#btnEtiquetas").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const marcados = tabela.column(0).checkboxes.selected().toArray();
        if (marcados.length) {
            abrirEtiquetasEnderecos({ codigos: marcados, descricao: `${marcados.length} endereço${marcados.length === 1 ? " marcado" : "s marcados"}` });
            return;
        }
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = { ...lerFiltros(), ordem: JSON.stringify([{ campo: ordenacao[coluna] || "nome", ordem: direcao }]) };
        const total = tabela.page.info().recordsDisplay;
        abrirEtiquetasEnderecos({ filtros, descricao: `Endereços dos filtros aplicados (${Number(total || 0).toLocaleString("pt-BR")} na grid; inativos não recebem etiqueta)` });
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = {
            colunas: colunasGrid.atuais.join(","),
            filial_nome: filtros.id_filial ? textoSelecionado("#filtro_empresa") : "",
            setor_estoque_nome: filtros.setor_estoque_id ? textoSelecionado("#filtro_setor_estoque") : "",
            area_nome: filtros.id_area ? textoSelecionado("#filtro_area") : "",
            setor_nome: filtros.id_setor ? textoSelecionado("#filtro_setor") : "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "nome", direcao });
        const url = `${window.base_url || ""}/purchase/addressing/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
