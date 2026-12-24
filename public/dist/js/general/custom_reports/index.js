import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { API, caminho, ligarAcoes, excluir } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Meus relatórios: os relatórios que o usuário montou e os compartilhados com todos. O clique mostra a montagem ao lado;
 * "Abrir" gera o relatório (view.js) e "Novo relatório" abre a montagem (form/principal.js).
 */

const TELA = "relatorios_personalizados";
const CHAVE_FILTROS = "relatorios_personalizados_filtros";
const CHAVE_AVANCADO = "relatorios_personalizados_filtro_avancado";
const CAMPOS = { fonte: "#filtro_fonte", dono: "#filtro_dono", ativo: "#filtro_ativo" };
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    Object.entries(CAMPOS).forEach(([campo, sel]) => { if ($(sel).val()) f[campo] = $(sel).val(); });
    return f;
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { /* armazenamento indisponível */ }
    if (!salvos) return;
    $("#filtro_texto").val(salvos.texto || "");
    Object.entries(CAMPOS).forEach(([campo, sel]) => {
        const valor = salvos[campo] || "";
        if (!$(sel).is("select") || $(sel).find("option").toArray().some((o) => o.value === String(valor))) $(sel).val(valor);
    });
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.fonte) partes.push($("#filtro_fonte option:selected").text());
    if (f.dono) partes.push($("#filtro_dono option:selected").text().toLowerCase());
    if (f.ativo) partes.push($("#filtro_ativo option:selected").text().toLowerCase());
    if (f.avancado) partes.push("filtro avançado");
    const qtd = `${total.toLocaleString("pt-BR")} ${total === 1 ? "relatório" : "relatórios"}`;
    $("#resumo_filtros").text(partes.length ? `${qtd} · ${partes.join(" · ")}` : qtd);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    const assuntos = await api_get(`${API}/fontes`).catch(() => null);
    $("#filtro_fonte").append(((assuntos && assuntos.data) || []).map((f) => $("<option>").val(f.fonte).text(f.nome)));

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: `${API}/filtros`,
        nomeSingular: "relatório",
        nomePlural: "relatórios",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get(API, { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    let avancadoSalvo = null;
    try { avancadoSalvo = JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { /* armazenamento indisponível */ }
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(avancadoSalvo), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const relatoriosSelecionados = () => selecionados().map((c) => registros.get(String(c))).filter(Boolean);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnExcluir").prop("disabled", !qtd).html(`<i class="fas fa-trash-alt mr-1"></i> Excluir${qtd ? ` (${qtd})` : ""}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-relatorios").on("change", "#datatable-relatorios-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir relatório" abre a página
    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#datatable-list-relatorios", grid: "#datatable-relatorios-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = caminho("view", codigo); },
    });
    const aposAcao = (acao) => {
        const aberto = previa.aberto() ? previa.atual() : null;
        if (acao === "excluir") {
            tabela.column(0).checkboxes.deselectAll();
            atualizarSelecionados();
            if (aberto !== null) previa.fechar();
        }
        tabela.ajax.reload(null, false);
        if (aberto !== null && acao !== "excluir") previa.abrir(aberto);
    };
    // Mais ações da grid e da prévia (o painel fica fora do container da grid)
    ligarAcoes("body", { registro: (codigo) => registros.get(codigo), aoConcluir: aposAcao });

    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };
    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(Object.values(CAMPOS).join(", ")).on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $(["#filtro_texto", ...Object.values(CAMPOS)].join(", ")).val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    const semPermissao = (el) => el.hasAttribute("data-sem-permissao");
    $("#btnExcluir").on("click", async function () {
        if (semPermissao(this)) return;
        const lista = relatoriosSelecionados();
        if (lista.length && await excluir(lista)) aposAcao("excluir");
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (semPermissao(this)) return;
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.fonte) extras.fonte_texto = $("#filtro_fonte option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "nome", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/general/custom_reports/exportar/${formato}?${params}`, formato, tabela, titulo: "Meus relatórios" });
    });

    $("#filtro_texto").trigger("focus");
});
