import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir, ligarCategoria, ROTA, API } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { mesBr } from "../utils/mes.js";

/*
 * Contábil e Escrita > SPED e arquivos > Contador > Documentos: arquivos por empresa, categoria e mês, com validade. Filtros,
 * filtro avançado, colunas, exportação, prévia lateral e Mais ações.
 */

const TELA = "contador_documento";
const CHAVE_FILTROS = "contador_documento_filtros";
const CHAVE_AVANCADO = "contador_documento_filtro_avancado";
const CAMPOS = { filial: "#filtro_filial", categoria: "#filtro_categoria", mes: "#filtro_mes", situacao: "#filtro_situacao", lado: "#filtro_lado" };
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

// O seletor segmentado (Quem pediu) acompanha o select pelo change
const definir = (sel, valor) => $(sel).val(valor).trigger("change");

function restaurarFiltros() {
    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { /* armazenamento indisponível */ }
    if (!salvos) return;
    $("#filtro_texto").val(salvos.texto || "");
    Object.entries(CAMPOS).forEach(([campo, sel]) => {
        const valor = salvos[campo] || "";
        if ($(sel).is("input")) $(sel).val(valor);
        else if ($(sel).find("option").toArray().some((o) => o.value === String(valor))) definir(sel, valor);
    });
}

function descreverFiltros(total, totais) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.categoria) partes.push($("#filtro_categoria option:selected").text().toLowerCase());
    if (f.mes) partes.push(mesBr(f.mes));
    if (f.situacao) partes.push($("#filtro_situacao option:selected").text().toLowerCase());
    if (f.lado) partes.push(`enviados ${f.lado === "CONTADOR" ? "pelo contador" : "pela empresa"}`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = `${total.toLocaleString("pt-BR")} ${total === 1 ? "documento" : "documentos"}`;
    const contar = (n, um, varios) => { if (Number(n) && !f.situacao) partes.unshift(`${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`); };
    contar(totais.a_vencer, "a vencer", "a vencer");
    contar(totais.vencidos, "vencido", "vencidos");
    $("#resumo_filtros").text([qtd, ...partes].join(" · "));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    const opcoes = (await api_get(`${API}/opcoes`).catch(() => null)) || {};
    const preencher = (sel, lista) => $(sel).append((lista || []).map((o) => $("<option>").val(o.valor).text(o.texto)));
    preencher("#filtro_filial", opcoes.empresas);
    preencher("#filtro_categoria", opcoes.categorias);
    preencher("#filtro_situacao", opcoes.situacoes);

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: `${API}/filtros`,
        nomeSingular: "documento",
        nomePlural: "documentos",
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
    ligarCategoria($("#filtro_categoria"), opcoes); // antes do filtro: sem a permissão da folha, volta a escolha anterior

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
    $("#datatable-list-documentos").on("change", "#datatable-documentos-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir documento" abre a página
    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#datatable-list-documentos", grid: "#datatable-documentos-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = `${window.base_url || ""}/${ROTA}/view/${encodeURIComponent(codigo)}`; },
    });
    // Depois de excluir, a prévia do documento que saiu é fechada
    const aposAcao = (excluidos = []) => {
        if (previa.aberto() && excluidos.map(String).includes(String(previa.atual()))) previa.fechar();
        else if (previa.aberto()) previa.abrir(previa.atual());
        if (excluidos.length) tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    };
    // Mais ações da grid e da prévia (o painel fica fora do container da grid)
    ligarAcoes("body", { registro: (codigo) => registros.get(codigo), aoConcluir: aposAcao });

    let limpando = false;
    const recarregar = () => {
        if (limpando) return;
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
        limpando = true; // uma consulta só, no fim
        $("#filtro_texto").val("");
        Object.entries(CAMPOS).forEach(([, sel]) => definir(sel, ""));
        limpando = false;
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    const semPermissao = (el) => el.hasAttribute("data-sem-permissao");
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
        const [coluna, direcao] = tabela.order()[0] || [-1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) extras.filial_texto = $("#filtro_filial option:selected").text();
        if (filtros.categoria) extras.categoria_texto = $("#filtro_categoria option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "envio", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/${ROTA}/exportar/${formato}?${params}`, formato, tabela, titulo: "Documentos com o contador" });
    });

    $("#filtro_texto").trigger("focus");
});
