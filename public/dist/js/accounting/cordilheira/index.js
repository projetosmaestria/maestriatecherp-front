import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, baixar, excluir } from "./utils/acoes.js";
import { abrirGerar } from "./utils/gerar.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { moeda, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > Exportação > Cordilheira: uma linha por lote (arquivo). Filtros, filtro avançado, colunas,
 * exportação, prévia lateral e Mais ações; "Gerar arquivo" confere e gera, e os lotes selecionados podem ser baixados
 * juntos (ZIP) ou excluídos.
 */

const TELA = "contabil_cordilheira";
const CHAVE_FILTROS = "contabil_cordilheira_filtros";
const CHAVE_AVANCADO = "contabil_cordilheira_filtro_avancado";
const CAMPOS = { filial: "#filtro_filial", situacao: "#filtro_situacao", data_inicial: "#filtro_data_inicial", data_final: "#filtro_data_final" };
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
    if (f.data_inicial) partes.push(`lançamentos a partir de ${dataBr(f.data_inicial)}`);
    if (f.data_final) partes.push(`lançamentos até ${dataBr(f.data_final)}`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = `${total.toLocaleString("pt-BR")} ${total === 1 ? "lote" : "lotes"}${total ? `, ${moeda(totais.valor)}` : ""}`;
    $("#resumo_filtros").text(partes.length ? `${qtd} · ${partes.join(" · ")}` : qtd);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    const opcoes = await api_get("/contabil_cordilheira/opcoes").catch(() => null);
    const empresas = opcoes && Array.isArray(opcoes.empresas) ? opcoes.empresas : [];
    $("#filtro_filial").append(empresas.map((e) => $("<option>").val(e.valor).text(e.texto)));

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/contabil_cordilheira/filtros",
        nomeSingular: "lote",
        nomePlural: "lotes",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/contabil_cordilheira", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    let avancadoSalvo = null;
    try { avancadoSalvo = JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { /* armazenamento indisponível */ }
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(avancadoSalvo), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const lotesSelecionados = () => selecionados().map((c) => registros.get(String(c))).filter(Boolean);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        const quantos = qtd ? ` (${qtd})` : "";
        $("#btnBaixar").prop("disabled", !qtd).html(`<i class="fas fa-download mr-1"></i> Baixar${quantos}`);
        $("#btnExcluir").prop("disabled", !qtd).html(`<i class="fas fa-trash-alt mr-1"></i> Excluir${quantos}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-cordilheira").on("change", "#datatable-cordilheira-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir lote" abre a página
    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#datatable-list-cordilheira", grid: "#datatable-cordilheira-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = `${window.base_url || ""}/accounting/cordilheira/view/${encodeURIComponent(codigo)}`; },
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
    $("#btnGerar").on("click", function () {
        if (!semPermissao(this)) abrirGerar({ empresas, filial: $("#filtro_filial").val(), aoConcluir: () => tabela.ajax.reload() });
    });
    $("#btnBaixar").on("click", async function () {
        const lista = lotesSelecionados();
        const semArquivo = lista.filter((r) => !r.tem_arquivo);
        if (semArquivo.length) {
            Swal.fire({ icon: "info", title: "Há lote sem arquivo na seleção", text: `Gerados no SAX desktop, que não guarda o arquivo aqui: ${semArquivo.map((r) => r.codigo).join(", ")}. Desmarque ou gere de novo.`, confirmButtonText: "Entendi" });
            return;
        }
        if (!lista.length) return;
        $(this).prop("disabled", true);
        await baixar(lista.map((r) => r.codigo));
        atualizarSelecionados();
    });
    $("#btnExcluir").on("click", async function () {
        if (semPermissao(this)) return;
        const lista = lotesSelecionados();
        if (lista.length && await excluir(lista)) aposAcao("excluir");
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
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "lote", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/accounting/cordilheira/exportar/${formato}?${params}`, formato, tabela, titulo: "Exportação para o Cordilheira" });
    });

    $("#filtro_texto").trigger("focus");
});
