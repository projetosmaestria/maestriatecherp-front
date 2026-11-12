import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia, carregarRequisicao } from "./utils/detalhe.js";
import { ligarAcoes, imprimir } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { base } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Compras e Estoque > Requisições: listagem com filtros na tela (situação "Pendentes" — em aberto e aguardando entrada
 * de saldo — por padrão, como o desktop abre), filtro avançado, colunas escolhidas, seleção, exportação (planilha, CSV,
 * lista em PDF e o relatório de cada requisição selecionada), prévia ao lado e o menu "Mais ações" (efetuar, aguardar,
 * cancelar, estornar, copiar...).
 */

const CHAVE_FILTROS = "requisicoes_filtros";
const CHAVE_AVANCADO = "requisicoes_filtro_avancado";
const PADRAO = () => ({ texto: "", situacao: "A,R", destino: "", origem: "", requerente: "", data_inicial: "", data_final: "" });
const CAMPOS = ["situacao", "destino", "origem", "requerente", "data_inicial", "data_final"];
const MAX_IMPRIMIR = 10;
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
        $c.val(f[c] ?? PADRAO()[c]);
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
    partes.push(f.situacao ? $("#filtro_situacao option:selected").text().toLowerCase() : "todas as situações");
    if (f.destino) partes.push(`pedidas por ${$("#filtro_destino option:selected").text()}`);
    if (f.origem) partes.push(`baixadas de ${$("#filtro_origem option:selected").text()}`);
    if (f.requerente) partes.push($("#filtro_requerente option:selected").text());
    if (f.data_inicial || f.data_final) partes.push(`${f.data_inicial ? f.data_inicial.split("-").reverse().join("/") : "início"} a ${f.data_final ? f.data_final.split("-").reverse().join("/") : "hoje"}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const nome = total === 1 ? "requisição" : "requisições";
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome} · ${partes.join(" · ")}`);
}

/** Requerentes que já fizeram requisições (opções do catálogo do filtro avançado). */
async function carregarRequerentes() {
    const r = await api_get("/requisicoes/filtros").catch(() => null);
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

    await carregarRequerentes();
    aplicarFiltros({ ...PADRAO(), ...(lerSalvo(CHAVE_FILTROS) || {}) });

    filtroAvancado = criarFiltroAvancado({
        tela: "requisicoes",
        catalogo: "/requisicoes/filtros",
        nomeSingular: "requisição",
        nomePlural: "requisições",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/requisicoes/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("requisicoes")]);

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "requisicoes", estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir requisição" abre a visualização
    const abrirRequisicao = (codigo) => { location.href = `${base()}/purchase/stock_requisitions/view/${codigo}`; };
    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-requisicoes-lista", tabela: () => tabela, abrir: abrirRequisicao });
    $("#grid-lista").on("click", ".btn-ver-requisicao", function () { previa.abrir(String($(this).data("codigo"))); });

    ligarAcoes({
        // O menu precisa dos itens (produtos, efetuar): a linha da grid não os tem, então lê a requisição completa
        registro: async (codigo) => {
            const r = registros.get(String(codigo));
            return r && r.itens && Array.isArray(r.itens) ? r : carregarRequisicao(codigo).catch(() => r);
        },
        aoMudar: (codigo) => {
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

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Exporta todas as requisições com os filtros e a ordem atuais (selecionadas, se houver)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = {
            colunas: colunasGrid.atuais.join(","),
            destino_texto: filtros.destino ? $("#filtro_destino option:selected").text() : "",
            origem_texto: filtros.origem ? $("#filtro_origem option:selected").text() : "",
            requerente_texto: filtros.requerente ? $("#filtro_requerente option:selected").text() : "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const selecionados = tabela.column(0).checkboxes.selected().toArray();
        if (selecionados.length) extras.codigos = selecionados.join(",");
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        const url = `${base()}/purchase/stock_requisitions/exportar/${formato}?${params}`;
        const titulo = $(".tela-cabecalho h1").first().text().trim();
        abrirExportacao(selecionados.length ? { url, formato, total: selecionados.length, titulo } : { url, formato, tabela, titulo });
    });

    // Relatório de cada requisição selecionada (até 10 por vez)
    $(".btn-imprimir-selecionadas").on("click", (e) => {
        e.preventDefault();
        const aviso = avisoPermissao("imprimir");
        if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6" }); return; }
        const selecionados = tabela.column(0).checkboxes.selected().toArray();
        if (!selecionados.length) { Swal.fire({ icon: "info", title: "Selecione as requisições", text: "Marque na primeira coluna da grid as requisições que vão ser impressas (até 10 por vez)." }); return; }
        if (selecionados.length > MAX_IMPRIMIR) { Swal.fire({ icon: "info", title: "Muitas requisições", text: `Imprima até ${MAX_IMPRIMIR} requisições por vez (${selecionados.length} selecionadas).` }); return; }
        imprimir(selecionados);
    });

    // Link de outras telas: ?abrir=<nº da requisição>
    const abrir = new URLSearchParams(location.search).get("abrir");
    if (abrir) previa.abrir(String(abrir));

    $("#filtro_texto").trigger("focus");
});
