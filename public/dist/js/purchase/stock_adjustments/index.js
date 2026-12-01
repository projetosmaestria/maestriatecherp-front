import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia, carregarAcerto } from "./utils/detalhe.js";
import { ligarAcoes } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { base } from "../../helpers/acoes_registro.js";

/*
 * Compras > Estoque > Acertos de estoque: listagem com filtros na tela, filtro avançado, colunas escolhidas, seleção,
 * exportação (planilha, CSV e o relatório analítico/sintético em PDF), prévia ao lado e o menu "Mais ações"
 * (lotes do acerto, estorno, produto, movimentação e lotes do produto). Sem período padrão: traz todos os acertos,
 * paginados no servidor.
 */

const CHAVE_FILTROS = "acertos_estoque_filtros";
const CHAVE_AVANCADO = "acertos_estoque_filtro_avancado";
const PADRAO = () => ({ texto: "", setor: "", ent_sai: "", usuario: "", situacao: "", data_inicial: "", data_final: "" });
const CAMPOS = ["setor", "ent_sai", "usuario", "situacao", "data_inicial", "data_final"];
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    CAMPOS.forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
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
    CAMPOS.forEach((c) => {
        const $c = $(`#filtro_${c}`);
        $c.val(f[c] || PADRAO()[c]);
        if ($c.val() === null) $c.val(PADRAO()[c]);
        $c.trigger("change.segmentos");
    });
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.setor) partes.push($("#filtro_setor option:selected").text());
    if (f.ent_sai) partes.push($("#filtro_ent_sai option:selected").text().toLowerCase());
    if (f.usuario) partes.push($("#filtro_usuario option:selected").text());
    if (f.situacao) partes.push($("#filtro_situacao option:selected").text().toLowerCase());
    if (f.data_inicial || f.data_final) partes.push(`${f.data_inicial ? f.data_inicial.split("-").reverse().join("/") : "início"} a ${f.data_final ? f.data_final.split("-").reverse().join("/") : "hoje"}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const nome = total === 1 ? "acerto" : "acertos";
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome}${partes.length ? " · " + partes.join(" · ") : ""}`);
}

/** Usuários que já lançaram acertos (opções do catálogo do filtro avançado). */
async function carregarUsuarios() {
    const r = await api_get("/acerto_estoque/filtros").catch(() => null);
    const campo = r && Array.isArray(r.campos) ? r.campos.find((c) => c.campo === "usuario") : null;
    const salvo = (lerSalvo(CHAVE_FILTROS) || {}).usuario || "";
    (campo && campo.opcoes ? campo.opcoes : []).forEach((o) => $("#filtro_usuario").append(new Option(o.texto, o.valor, false, String(o.valor) === String(salvo))));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    await carregarUsuarios();
    aplicarFiltros({ ...PADRAO(), ...(lerSalvo(CHAVE_FILTROS) || {}) });

    filtroAvancado = criarFiltroAvancado({
        tela: "acertos_estoque",
        catalogo: "/acerto_estoque/filtros",
        nomeSingular: "acerto",
        nomePlural: "acertos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/acerto_estoque/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("acertos_estoque")]);

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "acertos_estoque", estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir acerto" abre a visualização
    const abrirAcerto = (item) => { location.href = `${base()}/purchase/stock_adjustments/view/${item}`; };
    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-acertos-lista", tabela: () => tabela, abrir: abrirAcerto });
    $("#grid-lista").on("click", ".btn-ver-acerto", function () { previa.abrir(String($(this).data("item"))); });

    ligarAcoes({
        registro: async (item) => {
            const r = registros.get(String(item));
            return r && r.saldo_atual ? r : carregarAcerto(item).catch(() => r);
        },
        aoEstornar: (novo) => {
            recarregar();
            if (novo) previa.abrir(String(novo));
        },
    });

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

    // Exporta todos os acertos com os filtros e a ordem atuais da grid; o relatório em PDF usa os selecionados, se houver
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const relatorio = $(this).data("relatorio") || "";
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = {
            colunas: colunasGrid.atuais.join(","),
            setor_texto: filtros.setor ? $("#filtro_setor option:selected").text() : "",
            usuario_texto: filtros.usuario ? $("#filtro_usuario option:selected").text() : "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        let total = null;
        if (formato === "pdf") {
            extras.relatorio = relatorio;
            const selecionados = tabela.column(0).checkboxes.selected().toArray();
            if (selecionados.length) {
                extras.itens = selecionados.join(",");
                total = selecionados.length;
            }
        }
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "item", direcao });
        const url = `${base()}/purchase/stock_adjustments/exportar/${formato}?${params}`;
        const titulo = `${$(".tela-cabecalho h1").first().text().trim()}${relatorio ? ` (${relatorio === "sintetico" ? "sintético" : "analítico"})` : ""}`;
        abrirExportacao(total === null ? { url, formato, tabela, titulo } : { url, formato, total, titulo });
    });

    // Link do Log de usuário e da Movimentação de estoque: ?abrir=<nº do acerto>
    const abrir = new URLSearchParams(location.search).get("abrir");
    if (abrir) previa.abrir(String(abrir));

    $("#filtro_texto").trigger("focus");
});
