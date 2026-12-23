import { criarListagem } from "./utils/listagem.js";
import { criarVisaoGrupos } from "./utils/grupos.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesSolicitacao, excluirSolicitacoes, mudarSituacao, criarCotacao, itensLote, negado } from "./utils/acoes.js";

/*
 * Compras > Solicitações de compra: listagem no padrão das telas (filtros, filtro avançado, colunas, exportação,
 * seleção com ações em lote, prévia e Mais ações). Produtos e serviços na mesma grid: cada linha é identificada pela
 * chave tipada ("P-123" / "S-12" / "N-12" = produto sem cadastro), usada nas caixas de seleção, na prévia e nas ações em lote.
 */

const CHAVE_FILTROS = "solicitacoes_compra_filtros";
const CHAVE_AVANCADO = "solicitacoes_compra_filtro_avancado";
let filtroAvancado = null;
// Ao abrir: "Pendentes" = aguardando + em compra (situação calculada pela API; o "W" guardado antes continua valendo)
const PADRAO = { visao: "lista", texto: "", tipo: "", situacao: "W,C", filial: "", solicitante: "", solicitante_nome: "", em_cotacao: "", urgente: "", data_inicio: "", data_fim: "" };
const NOMES_SITUACAO = { "W,C": "pendentes (aguardando e em compra)", W: "aguardando", C: "em compra", A: "atendidas", R: "rejeitadas", todas: "todas as situações" };
const prefixo = (chave) => ({ S: "servico/", N: "sem_cadastro/" })[String(chave).charAt(0).toUpperCase()] || "";
const codigoDa = (chave) => String(chave).replace(/^[PSN]-/i, "");
/** Endereço da solicitação pela chave tipada (P-123 / S-12 / N-12). */
export const urlSolicitacao = (chave, acao = "view") => `${window.base_url || ""}/purchase/purchase_requests/${/^[SN]-/i.test(String(chave)) ? prefixo(chave) : ""}${acao}/${encodeURIComponent(codigoDa(chave))}`;

function lerFiltrosRapidos() {
    return {
        visao: $("#filtro_visao").val() === "grupo" ? "grupo" : "lista",
        texto: $("#filtro_texto").val().trim(),
        tipo: $("#filtro_tipo").val() || "",
        situacao: $("#filtro_situacao").val() || "W,C",
        filial: $("#filtro_filial").val() || "",
        solicitante: $("#filtro_solicitante").val() || "",
        solicitante_nome: $("#filtro_solicitante").val() ? $("#filtro_solicitante_texto").text() : "",
        em_cotacao: $("#filtro_em_cotacao").val() || "",
        urgente: $("#filtro_urgente").val() || "",
        data_inicio: $("#filtro_data_inicio").val(),
        data_fim: $("#filtro_data_fim").val(),
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function definirSolicitante(codigo, texto) {
    $("#filtro_solicitante").val(codigo || "");
    $("#filtro_solicitante_texto").text(codigo ? texto : "Todos");
}

function aplicarFiltros(f) {
    $("#filtro_visao").val(f.visao === "grupo" ? "grupo" : "lista");
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_tipo").val(f.tipo || "");
    const situacao = f.situacao || "W,C";
    $("#filtro_situacao").val($(`#filtro_situacao option[value="${situacao}"]`).length ? situacao : "W,C");
    $("#filtro_filial").val(f.filial || "");
    definirSolicitante(f.solicitante, f.solicitante_nome);
    $("#filtro_em_cotacao").val(f.em_cotacao || "");
    $("#filtro_urgente").val(f.urgente || "");
    $("#filtro_data_inicio").val(f.data_inicio || "");
    $("#filtro_data_fim").val(f.data_fim || "");
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function descreverFiltros(total, grupos = null) {
    const f = lerFiltrosRapidos();
    const partes = [NOMES_SITUACAO[f.situacao] || f.situacao];
    if (f.tipo) partes.push({ S: "só serviços", N: "só produtos sem cadastro" }[f.tipo] || "só produtos");
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.solicitante) partes.push(`de ${f.solicitante_nome}`);
    if (f.em_cotacao) partes.push(f.em_cotacao === "S" ? "em cotação" : "fora de cotação");
    if (f.urgente) partes.push("só urgentes");
    if (f.data_inicio || f.data_fim) {
        partes.push(`solicitadas ${f.data_inicio ? "de " + dataBr(f.data_inicio) : ""}${f.data_inicio && f.data_fim ? " " : ""}${f.data_fim ? "até " + dataBr(f.data_fim) : ""}`);
    }
    if (f.texto) partes.push(`"${f.texto}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    const emGrupos = grupos === null ? "" : ` em ${grupos.toLocaleString("pt-BR")} ${grupos === 1 ? "grupo" : "grupos"}`;
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "solicitação" : "solicitações"}${emGrupos} · ${partes.join(" · ")}`);
}

/** Empresas liberadas para o usuário (o filtro só oferece essas). */
async function carregarEmpresas() {
    const r = await api_get("/solicitacoes_compra/padroes", {}).catch(() => null);
    const lista = r && Array.isArray(r.empresas) ? r.empresas : [];
    $("#filtro_filial").append(lista.map((e) => $("<option>").val(e.codigo).text(`${e.codigo} - ${e.nome}`)));
    if (lista.length <= 1) $("#filtro_filial").closest(".form-group").addClass("d-none");
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let linhasPagina = () => [];
    // Visão "Por grupo": grupos do produto (ou do serviço) recolhíveis, com as solicitações de cada um
    const grupos = criarVisaoGrupos({ container: "#visao_grupos", getFiltros: lerFiltros, aoCarregar: (total, qtd) => descreverFiltros(total, qtd) });
    const porGrupo = () => $("#filtro_visao").val() === "grupo";
    const mostrarVisao = () => {
        $("#secao_lista").toggleClass("d-none", porGrupo());
        $("#secao_grupos").toggleClass("d-none", !porGrupo());
        // Ações sobre a seleção e as colunas valem para a lista
        $("#btnColunasGrid, #btnRemoverSelecionados").toggleClass("d-none", porGrupo());
        $("#btnLote").closest(".btn-group").toggleClass("d-none", porGrupo());
    };
    const recarregar = () => {
        guardarFiltros();
        mostrarVisao();
        if (porGrupo()) grupos.recarregar();
        else if (tabela) tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "solicitacoes_compra",
        catalogo: "/solicitacoes_compra/filtros",
        nomeSingular: "solicitação",
        nomePlural: "solicitações",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => {
            const f = lerFiltros();
            const params = { situacao: f.situacao || "todas", avancado: JSON.stringify(definicao), somente_total: 1 };
            ["texto", "tipo", "filial", "solicitante", "em_cotacao", "urgente", "data_inicio", "data_fim"].forEach((k) => { if (f[k]) params[k] = f[k]; });
            return api_get("/solicitacoes_compra/", params).then((r) => (r && r.total !== undefined ? Number(r.total) : null));
        },
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([carregarEmpresas(), filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("solicitacoes_compra")]);
    const salvos = lerSalvo(CHAVE_FILTROS);
    if (salvos) aplicarFiltros({ ...PADRAO, ...salvos });

    // Seleção múltipla: botões com a quantidade marcada
    $("#menu_lote").html(itensLote());
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);
    const atualizarSelecao = () => {
        const qtd = selecionados().length;
        $("#qtd_remover, #qtd_lote").text(qtd ? `(${qtd})` : "");
        $("#menu_lote").html(itensLote(qtd));
        $("#btnLote").prop("disabled", !qtd);
        if (!$("#btnRemoverSelecionados").is("[data-sem-permissao]")) $("#btnRemoverSelecionados").prop("disabled", !qtd);
    };
    const depoisDoLote = () => {
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
        atualizarSelecao();
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao, linhas: linhasPagina } = criarListagem({ getFiltros: lerFiltros, aoCarregar: (total) => { if (!porGrupo()) descreverFiltros(total); }, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecao);
    };
    montarGrid();
    mostrarVisao();
    if (porGrupo()) grupos.recarregar();
    $("#filtro_visao").on("change", recarregar);
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "solicitacoes_compra", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_tipo, #filtro_situacao, #filtro_filial, #filtro_em_cotacao, #filtro_urgente, #filtro_data_inicio, #filtro_data_fim").on("change", recarregar);
    const escolherSolicitante = () => buscarColaborador({
        titulo: "Filtrar pelo solicitante",
        params: {},
        aoSelecionar: (r) => { definirSolicitante(r.codigo, textoColaborador(r)); recarregar(); },
        aoLimpar: () => { definirSolicitante("", ""); recarregar(); },
        temValor: () => !!$("#filtro_solicitante").val(),
    });
    $("#filtro_solicitante_buscar, #filtro_solicitante_texto").on("click", escolherSolicitante);
    $("#filtro_solicitante_texto").on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolherSolicitante(); } });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: clique na linha abre o painel; duplo clique ou Enter abre a solicitação
    const painel = criarPainelDetalhe({ chave: "solicitacoes_compra", carregar: carregarResumo, desenhar: desenharResumo });
    const alterou = (codigo) => {
        if (tabela) tabela.ajax.reload(null, false);
        if (painel.aberto() && String(painel.atual()) === String(codigo)) painel.abrir(codigo);
    };
    ligarAcoesSolicitacao({
        alterou,
        excluiu: (codigo) => {
            if (painel.aberto() && String(painel.atual()) === String(codigo)) painel.fechar();
            if (tabela) tabela.ajax.reload(null, false);
        },
    });
    ligarPreviaGrid({
        painel, container: "#datatable-list-solicitacoes", grid: "#datatable-solicitacoes-lista", tabela: () => tabela,
        abrir: (chave) => { location.href = urlSolicitacao(chave); },
    });
    $("#datatable-list-solicitacoes").on("change", "#datatable-solicitacoes-lista input[type=checkbox]", () => setTimeout(atualizarSelecao));

    // Ações em lote (tudo ou nada: a API lista as que impedem)
    $("#menu_lote").on("click", "[data-acao-lote]", async function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-lote"));
        if (negado(acao)) return;
        const codigos = selecionados();
        if (!codigos.length) return;
        const situacao = { atender: "A", rejeitar: "R", aguardar: "W" }[acao];
        if (situacao) {
            if (await mudarSituacao(codigos, situacao)) {
                depoisDoLote();
                if (painel.aberto() && codigos.includes(String(painel.atual()))) painel.abrir(painel.atual());
            }
        } else if (acao === "cotacao") {
            criarCotacao(codigos);
        }
    });
    $("#btnRemoverSelecionados").on("click", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const codigos = selecionados();
        if (!codigos.length) return;
        if (await excluirSolicitacoes(codigos)) {
            if (painel.aberto() && codigos.includes(String(painel.atual()))) painel.fechar();
            depoisDoLote();
        }
    });

    // Exporta todas as solicitações com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/purchase/purchase_requests/exportar/${formato}?${params}`, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
