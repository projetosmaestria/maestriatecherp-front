import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, abrirInclusao, excluir, mesBr } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { moeda } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > SPED > Importação e antecipação (RS): uma linha por nota. Filtros, filtro avançado, colunas,
 * exportação, prévia lateral e Mais ações; "Incluir notas" busca as notas do mês que podem ser lançadas.
 */

const TELA = "contabil_icms_rs";
const CHAVE_FILTROS = "contabil_icms_rs_filtros";
const CHAVE_AVANCADO = "contabil_icms_rs_filtro_avancado";
const CAMPOS = { filial: "#filtro_filial", tipo: "#filtro_tipo", situacao: "#filtro_situacao", mes_inicial: "#filtro_mes_inicial", mes_final: "#filtro_mes_final" };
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
    if (f.tipo) partes.push($("#filtro_tipo option:selected").text().toLowerCase());
    if (f.situacao) partes.push($("#filtro_situacao option:selected").text().toLowerCase());
    if (f.mes_inicial) partes.push(`a partir de ${mesBr(f.mes_inicial)}`);
    if (f.mes_final) partes.push(`até ${mesBr(f.mes_final)}`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = `${total.toLocaleString("pt-BR")} ${total === 1 ? "lançamento" : "lançamentos"}`;
    const valores = total ? [`débito ${moeda(totais.debito)}`, `crédito ${moeda(totais.credito)}`] : [];
    if (totais.pendentes) valores.push(`${totais.pendentes.toLocaleString("pt-BR")} com dado a informar`);
    const texto = [qtd, ...valores, ...partes].join(" · ");
    $("#resumo_filtros").text(texto);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    const opcoes = await api_get("/contabil_icms_rs/opcoes").catch(() => null);
    const empresas = opcoes && Array.isArray(opcoes.empresas) ? opcoes.empresas : [];
    $("#filtro_filial").append(empresas.map((e) => $("<option>").val(e.valor).text(e.texto)));

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/contabil_icms_rs/filtros",
        nomeSingular: "lançamento",
        nomePlural: "lançamentos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/contabil_icms_rs/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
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
        $("#btnRemover").prop("disabled", !qtd).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-icms-rs").on("change", "#datatable-icms-rs-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir lançamento" abre a página
    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#datatable-list-icms-rs", grid: "#datatable-icms-rs-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = `${window.base_url || ""}/accounting/icms_rs/view/${encodeURIComponent(codigo)}`; },
    });
    // Depois de excluir, a prévia do lançamento que saiu é fechada
    const aposAcao = (excluidos = []) => {
        if (previa.aberto() && excluidos.map(String).includes(String(previa.atual()))) previa.fechar();
        if (excluidos.length) tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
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
    $("#btnIncluir").on("click", function () {
        if (!semPermissao(this)) abrirInclusao({ opcoes: opcoes || {}, filial: $("#filtro_filial").val(), aoConcluir: () => aposAcao() });
    });
    // Remoção tudo ou nada: a API devolve o motivo
    $("#btnRemover").on("click", async function () {
        const codigos = selecionados();
        if (semPermissao(this) || !codigos.length) return;
        if (await excluir(codigos)) aposAcao(codigos);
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
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "mes_debito", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/accounting/icms_rs/exportar/${formato}?${params}`, formato, tabela, titulo: "Importação e antecipação (RS)" });
    });

    $("#filtro_texto").trigger("focus");
});
