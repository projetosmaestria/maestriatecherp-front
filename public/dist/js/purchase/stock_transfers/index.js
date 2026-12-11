import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia, carregarTransferencia } from "./utils/detalhe.js";
import { ligarAcoes, imprimir } from "./utils/acoes.js";
import { ligarBipar } from "./utils/bipar.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { base } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Compras e Estoque > Transferências entre setores: listagem com filtros na tela (situação "Em aberto" por padrão,
 * como o desktop), filtro avançado, colunas escolhidas, seleção, exportação (planilha, CSV, lista em PDF e o relatório
 * de cada transferência selecionada), prévia ao lado e o menu "Mais ações" (efetuar, cancelar, estornar, copiar...).
 */

const CHAVE_FILTROS = "transferencias_setores_filtros";
const CHAVE_AVANCADO = "transferencias_setores_filtro_avancado";
const PADRAO = () => ({ texto: "", situacao: "A", origem: "", destino: "", requerente: "", data_inicial: "", data_final: "" });
const CAMPOS = ["situacao", "origem", "destino", "requerente", "data_inicial", "data_final"];
const MAX_IMPRIMIR = 10;
let filtroAvancado = null;
// Setores de Origem e Destino (vindos da página, com o ativo); o filtro "Setores" mostra ativos (padrão), inativos ou todos
let setoresTela = null;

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

/** Remonta Origem e Destino só com os setores da situação escolhida; o setor escolhido que sai da lista volta a "Todos". */
function filtrarSetores() {
    if (!setoresTela) setoresTela = $("#filtro_origem option").toArray().filter((o) => o.value !== "").map((o) => ({ valor: o.value, texto: o.text, ativo: $(o).data("ativo") === "N" ? "N" : "S" }));
    const situacao = $("#filtro_setores_situacao").val() || "";
    const lista = setoresTela.filter((s) => !situacao || s.ativo === situacao);
    let mudou = false;
    ["#filtro_origem", "#filtro_destino"].forEach((id) => {
        const atual = $(id).val() || "";
        $(id).html('<option value="">Todos os setores</option>').append(lista.map((s) => new Option(s.texto, s.valor)));
        if (atual && lista.some((s) => s.valor === atual)) $(id).val(atual);
        else { $(id).val(""); mudou = mudou || !!atual; }
        $(id).trigger("change.select2");
    });
    return mudou;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_setores_situacao").val(f.setores_situacao ?? "S");
    if ($("#filtro_setores_situacao").val() === null) $("#filtro_setores_situacao").val("S");
    filtrarSetores();
    CAMPOS.forEach((c) => {
        const $c = $(`#filtro_${c}`);
        $c.val(f[c] ?? PADRAO()[c]);
        if ($c.val() === null) $c.val(PADRAO()[c]);
        $c.trigger("change.segmentos").trigger("change.select2");
    });
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), setores_situacao: $("#filtro_setores_situacao").val() || "" }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    partes.push(f.situacao ? $("#filtro_situacao option:selected").text().toLowerCase() : "todas as situações");
    if (f.origem) partes.push(`de ${$("#filtro_origem option:selected").text()}`);
    if (f.destino) partes.push(`para ${$("#filtro_destino option:selected").text()}`);
    if (f.requerente) partes.push($("#filtro_requerente option:selected").text());
    if (f.data_inicial || f.data_final) partes.push(`${f.data_inicial ? f.data_inicial.split("-").reverse().join("/") : "início"} a ${f.data_final ? f.data_final.split("-").reverse().join("/") : "hoje"}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const nome = total === 1 ? "transferência" : "transferências";
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome} · ${partes.join(" · ")}`);
}

/** Requerentes que já pediram transferências (opções do catálogo do filtro avançado). */
async function carregarRequerentes() {
    const r = await api_get("/transferencia_setores/filtros").catch(() => null);
    const campo = r && Array.isArray(r.campos) ? r.campos.find((c) => c.campo === "requerente") : null;
    const salvo = (lerSalvo(CHAVE_FILTROS) || {}).requerente || "";
    (campo && campo.opcoes ? campo.opcoes : []).forEach((o) => $("#filtro_requerente").append(new Option(o.texto, o.valor, false, String(o.valor) === String(salvo))));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    // Origem e Destino com digitação para achar o setor
    $("#filtro_origem, #filtro_destino").select2({ theme: "bootstrap4", language: "pt-BR", width: "100%" });
    await carregarRequerentes();
    aplicarFiltros({ ...PADRAO(), ...(lerSalvo(CHAVE_FILTROS) || {}) });

    filtroAvancado = criarFiltroAvancado({
        tela: "transferencias_setores",
        catalogo: "/transferencia_setores/filtros",
        nomeSingular: "transferência",
        nomePlural: "transferências",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/transferencia_setores/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("transferencias_setores")]);

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "transferencias_setores", estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir transferência" abre a visualização
    const abrirTransferencia = (codigo) => { location.href = `${base()}/purchase/stock_transfers/view/${codigo}`; };
    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-transferencias-lista", tabela: () => tabela, abrir: abrirTransferencia });
    $("#grid-lista").on("click", ".btn-ver-transferencia", function () { previa.abrir(String($(this).data("codigo"))); });

    ligarAcoes({
        // O menu precisa dos itens (produtos, efetuar): a linha da grid não os tem, então lê a transferência completa
        registro: async (codigo) => {
            const r = registros.get(String(codigo));
            return r && r.itens && Array.isArray(r.itens) ? r : carregarTransferencia(codigo).catch(() => r);
        },
        aoMudar: (codigo) => {
            recarregar();
            previa.abrir(String(codigo));
        },
    });

    // Receber pelo código de barras da requisição impressa (efetua e registra quem recebeu)
    ligarBipar({
        aoEfetuar: (codigo) => {
            recarregar();
            previa.abrir(String(codigo));
        },
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(CAMPOS.map((c) => `#filtro_${c}`).join(", ")).on("change", recarregar);
    // Só a lista de setores muda; a grid recarrega se o setor escolhido saiu da lista
    $("#filtro_setores_situacao").on("change", () => { if (filtrarSetores()) recarregar(); else guardarFiltros(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Exporta todas as transferências com os filtros e a ordem atuais (selecionadas, se houver)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = {
            colunas: colunasGrid.atuais.join(","),
            origem_texto: filtros.origem ? $("#filtro_origem option:selected").text() : "",
            destino_texto: filtros.destino ? $("#filtro_destino option:selected").text() : "",
            requerente_texto: filtros.requerente ? $("#filtro_requerente option:selected").text() : "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const selecionados = tabela.column(0).checkboxes.selected().toArray();
        if (selecionados.length) extras.codigos = selecionados.join(",");
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        const url = `${base()}/purchase/stock_transfers/exportar/${formato}?${params}`;
        const titulo = $(".tela-cabecalho h1").first().text().trim();
        abrirExportacao(selecionados.length ? { url, formato, total: selecionados.length, titulo } : { url, formato, tabela, titulo });
    });

    // Relatório de cada transferência selecionada (até 10 por vez)
    $(".btn-imprimir-selecionadas").on("click", (e) => {
        e.preventDefault();
        const aviso = avisoPermissao("imprimir");
        if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6" }); return; }
        const selecionados = tabela.column(0).checkboxes.selected().toArray();
        if (!selecionados.length) { Swal.fire({ icon: "info", title: "Selecione as transferências", text: "Marque na primeira coluna da grid as transferências que vão ser impressas (até 10 por vez)." }); return; }
        if (selecionados.length > MAX_IMPRIMIR) { Swal.fire({ icon: "info", title: "Muitas transferências", text: `Imprima até ${MAX_IMPRIMIR} transferências por vez (${selecionados.length} selecionadas).` }); return; }
        imprimir(selecionados);
    });

    // Link do Log de usuário e de outras telas: ?abrir=<nº da transferência>
    const abrir = new URLSearchParams(location.search).get("abrir");
    if (abrir) previa.abrir(String(abrir));

    // Como no SAX desktop, o foco começa no campo do bip (o leitor de código de barras já pode ser usado)
    $("#campo_bipar").trigger("focus");
});
