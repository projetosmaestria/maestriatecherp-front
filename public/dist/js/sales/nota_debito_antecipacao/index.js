import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, dataBr, moeda } from "../../helpers/acoes_registro.js";

/*
 * Venda e Faturamento > Faturamento > Notas de débito de antecipações (Reforma Tributária, chamado 52508): os
 * recebimentos antecipados de clientes que precisam da NF-e de nota de débito. Filtros na tela (situação, empresa,
 * prazo, período do recebimento, busca), filtro avançado, colunas, prévia com os itens da nota, emissão (com a
 * transmissão), dispensa, cancelamento e exportação. O aviso do sino abre com ?empresa=X&prazo=vencido|vencendo e o
 * Log de usuário com ?id=X (abre a prévia).
 */

const CHAVE_FILTROS = "nota_debito_antecipacao_filtros";
const CHAVE_AVANCADO = "nota_debito_antecipacao_filtro_avancado";
const PADRAO = { texto: "", situacao: "PENDENTE", filial: "", prazo: "", de: "", ate: "" };
let filtroAvancado = null;

const lerFiltrosRapidos = () => ({
    texto: $("#filtro_texto").val().trim(), situacao: $("#filtro_situacao").val() || "", filial: $("#filtro_empresa").val() || "",
    prazo: $("#filtro_prazo").val() || "", de: $("#filtro_de").val() || "", ate: $("#filtro_ate").val() || "",
});
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_situacao").val(f.situacao ?? "PENDENTE");
    $("#filtro_empresa").val(f.filial || "");
    $("#filtro_prazo").val(f.prazo || "");
    $("#filtro_de").val(f.de || "");
    $("#filtro_ate").val(f.ate || "");
}

/** Descrição dos filtros rápidos (resumo e exportação). */
function descricaoFiltros() {
    const f = lerFiltrosRapidos();
    const partes = [];
    partes.push(f.situacao ? `Situação: ${$("#filtro_situacao option:selected").text()}` : "Todas as situações");
    if (f.filial) partes.push(`Empresa: ${$("#filtro_empresa option:selected").text()}`);
    if (f.prazo) partes.push(`Prazo: ${$("#filtro_prazo option:selected").text()}`);
    if (f.de || f.ate) partes.push(`Recebimento ${f.de ? `de ${dataBr(f.de)}` : ""}${f.ate ? ` até ${dataBr(f.ate)}` : ""}`.trim());
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    return partes.join(" · ");
}
function mostrarResumo(total, totais, instalado) {
    const desc = descricaoFiltros();
    $("#resumo_filtros").html(`${total.toLocaleString("pt-BR")} antecipaç${total === 1 ? "ão" : "ões"}${totais ? ` · ${moeda(totais.valor)}` : ""}${desc ? `<span class="text-muted"> · ${escapar(desc)}</span>` : ""}`);
    $("#totais_grid").html(totais && totais.pendentes
        ? `<i class="fas fa-hourglass-half mr-1"></i>${totais.pendentes} pendente${totais.pendentes === 1 ? "" : "s"} de nota de débito${totais.vencidas ? ` · <span class="text-danger font-weight-bold">${totais.vencidas} com o prazo vencido</span>` : ""}. A nota de débito vence em 5 dias do recebimento (no máximo no dia 3 do mês seguinte) e é dispensada quando a venda é faturada em até 5 dias.`
        : "");
    if (!instalado) {
        $("#aviso_instalacao").removeClass("d-none").html('<i class="fas fa-info-circle mr-1"></i>A nota de débito de antecipações ainda não foi instalada nesta base. Peça ao suporte da MaestriaTech para aplicar a atualização do banco.');
    }
}

async function carregarEmpresas() {
    const r = await api_get("/nota_debito_antecipacao/filtros", {}).catch(() => null);
    const empresas = r && r.tela && Array.isArray(r.tela.empresas) ? r.tela.empresas : [];
    const $sel = $("#filtro_empresa");
    empresas.forEach((e) => $sel.append(`<option value="${e.codigo}">${escapar(`${String(e.codigo).padStart(2, "0")} - ${e.nome}`)}</option>`));
}

$(async function () {
    const daUrl = Object.fromEntries(new URLSearchParams(location.search));
    // Aviso do sino: empresa e prazo das pendentes; os outros filtros voltam ao padrão
    const pelaUrl = daUrl.empresa || daUrl.prazo ? { ...PADRAO, filial: daUrl.empresa || "", prazo: daUrl.prazo || "" } : null;
    const salvo = pelaUrl || { ...PADRAO, ...(lerSalvo(CHAVE_FILTROS) || {}) };

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "nota_debito_antecipacao", catalogo: "/nota_debito_antecipacao/filtros", nomeSingular: "antecipação", nomePlural: "antecipações",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/nota_debito_antecipacao", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(pelaUrl ? null : lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("nota_debito_antecipacao"), carregarEmpresas()]);
    aplicarFiltros(salvo);
    if (pelaUrl) guardarFiltros();

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "nota_debito_antecipacao", estado: colunasGrid, aoAplicar: montarGrid }));

    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-nota-debito", tabela: () => tabela, abrir: (id) => previa.abrir(id) });
    $("#grid-lista").on("click", ".btn-ver-previa", function (e) { e.stopPropagation(); previa.abrir(String($(this).data("codigo"))); });
    if (Number(daUrl.id) > 0) previa.abrir(String(Number(daUrl.id)));
    const aposAcao = () => {
        const aberto = previa.atual();
        tabela.ajax.reload(() => { if (aberto) previa.abrir(aberto); }, false);
    };
    ligarAcoes({ registro: (id) => registros.get(String(id)), abrirPrevia: (id) => previa.abrir(id), aoConcluir: aposAcao });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_situacao, #filtro_empresa, #filtro_prazo, #filtro_de, #filtro_ate").on("change", recarregar);
    // Prazo vale só para as pendentes: escolher um prazo com outra situação volta para "Pendentes"
    $("#filtro_prazo").on("change", () => {
        if ($("#filtro_prazo").val() && $("#filtro_situacao").val() !== "PENDENTE") $("#filtro_situacao").val("PENDENTE").trigger("change");
    });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [];
        const f = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), descricao_filtros: descricaoFiltros() };
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (coluna !== undefined && ordenacao[coluna]) Object.assign(extras, { ordem: ordenacao[coluna], direcao });
        const params = new URLSearchParams({ ...f, ...extras });
        abrirExportacao({ url: `${window.base_url || ""}/sales/nota_debito_antecipacao/exportar/${formato}?${params}`, formato, tabela, titulo: "Notas de débito de antecipações" });
    });
    $("#filtro_texto").trigger("focus");
});
