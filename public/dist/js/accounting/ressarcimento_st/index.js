import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, abrirApurar, apurarVarios, mesBr } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { moeda } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > SPED > Ressarcimento de ST: uma linha por empresa e mês. Filtros, filtro avançado, colunas,
 * exportação, prévia lateral e Mais ações; "Apurar mês" calcula e abre a apuração, e "Apurar de novo" refaz os meses
 * selecionados em ordem de mês.
 */

const TELA = "contabil_ressarcimento_st";
const CHAVE_FILTROS = "contabil_ressarcimento_st_filtros";
const CHAVE_AVANCADO = "contabil_ressarcimento_st_filtro_avancado";
const CAMPOS = { filial: "#filtro_filial", situacao: "#filtro_situacao", mes_inicial: "#filtro_mes_inicial", mes_final: "#filtro_mes_final" };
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

function descreverFiltros(total, totais) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.situacao) partes.push($("#filtro_situacao option:selected").text().toLowerCase());
    if (f.mes_inicial) partes.push(`a partir de ${mesBr(f.mes_inicial)}`);
    if (f.mes_final) partes.push(`até ${mesBr(f.mes_final)}`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = `${total.toLocaleString("pt-BR")} ${total === 1 ? "apuração" : "apurações"}${total ? `, ${moeda(totais.valor)} a recuperar${totais.pendentes ? `, ${totais.pendentes.toLocaleString("pt-BR")} pendência${totais.pendentes === 1 ? "" : "s"}` : ""}` : ""}`;
    $("#resumo_filtros").text(partes.length ? `${qtd} · ${partes.join(" · ")}` : qtd);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    const opcoes = await api_get("/contabil_ressarcimento_st/opcoes").catch(() => null);
    const empresas = opcoes && Array.isArray(opcoes.empresas) ? opcoes.empresas : [];
    $("#filtro_filial").append(empresas.map((e) => $("<option>").val(e.valor).text(e.texto)));

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/contabil_ressarcimento_st/filtros",
        nomeSingular: "apuração",
        nomePlural: "apurações",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/contabil_ressarcimento_st/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    let avancadoSalvo = null;
    try { avancadoSalvo = JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { /* armazenamento indisponível */ }
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(avancadoSalvo), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnApurarLote").prop("disabled", !qtd).html(`<i class="fas fa-sync-alt mr-1"></i> Apurar de novo${qtd ? ` (${qtd})` : ""}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-ressarcimento").on("change", "#datatable-ressarcimento-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir apuração" abre a página
    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#datatable-list-ressarcimento", grid: "#datatable-ressarcimento-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = `${window.base_url || ""}/accounting/ressarcimento_st/view/${encodeURIComponent(codigo)}`; },
    });
    const aposAcao = () => {
        const aberto = previa.aberto() ? previa.atual() : null;
        tabela.ajax.reload(null, false);
        if (aberto !== null) previa.abrir(aberto);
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
    $("#btnApurar").on("click", function () {
        if (!semPermissao(this)) abrirApurar({ empresas, filial: $("#filtro_filial").val() });
    });
    $("#btnApurarLote").on("click", async function () {
        if (semPermissao(this)) return;
        const lista = selecionados().map((c) => registros.get(String(c))).filter(Boolean);
        if (!lista.length) return;
        const fechadas = lista.filter((r) => r.situacao === "FECHADA");
        if (fechadas.length) {
            Swal.fire({ icon: "info", title: "Há mês fechado na seleção", text: `Desmarque ou reabra antes: ${fechadas.map((r) => `${mesBr(r.periodo)} (${r.empresa})`).join(", ")}.`, confirmButtonText: "Entendi" });
            return;
        }
        $(this).prop("disabled", true);
        const feitos = await apurarVarios(lista);
        if (feitos) tabela.column(0).checkboxes.deselectAll();
        atualizarSelecionados();
        aposAcao();
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (semPermissao(this)) return;
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) extras.filial_texto = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "periodo", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/accounting/ressarcimento_st/exportar/${formato}?${params}`, formato, tabela, titulo: "Ressarcimento de ST" });
    });

    $("#filtro_texto").trigger("focus");
});
