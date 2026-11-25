import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { configurarAcoes, ligarAcoes, lembrar, registro, imprimirLote, enviarVarios } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { moeda } from "../../helpers/acoes_registro.js";

/*
 * Imobiliária > Recibos > Consulta recibos do proprietário (desktop: u_consultaRecibosProprietario.pas): títulos a pagar
 * gerados no faturamento das ordens de repasse, com filtros na tela (situação do recibo, e-mail enviado, proprietário,
 * empresa e mês da ordem), filtro avançado, colunas escolhidas, prévia lateral, menu "Mais ações", exportação e as ações
 * em lote dos selecionados (imprimir recibos e enviar por e-mail). Ações: utils/acoes.js.
 */

const TELA = "recibos_proprietario";
const CHAVE_FILTROS = "recibos_proprietario_filtros";
const CHAVE_AVANCADO = "recibos_proprietario_filtro_avancado";
// Como a consulta do desktop abre: os não emitidos
const SITUACAO_PADRAO = "nao_emitidos";
const SELETORES = {
    situacao: "#filtro_situacao", email: "#filtro_email", proprietario: "#filtro_proprietario", filial: "#filtro_filial",
    referencia_inicio: "#filtro_referencia_inicio", referencia_fim: "#filtro_referencia_fim",
};
let filtroAvancado = null;
let filialInicial = "";

/** "2026-11" -> primeiro ("2026-11-01") ou último dia do mês ("2026-11-30"). */
function diaDoMes(mes, ultimo) {
    if (!/^\d{4}-\d{2}$/.test(mes || "")) return "";
    if (!ultimo) return `${mes}-01`;
    const [ano, m] = mes.split("-").map(Number);
    return `${mes}-${String(new Date(ano, m, 0).getDate()).padStart(2, "0")}`;
}

// Filtros rápidos da barra (sem o avançado), já no formato da API
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.entries(SELETORES).forEach(([campo, seletor]) => { if ($(seletor).val()) filtros[campo] = $(seletor).val(); });
    if (filtros.referencia_inicio) filtros.referencia_inicio = diaDoMes(filtros.referencia_inicio, false);
    if (filtros.referencia_fim) filtros.referencia_fim = diaDoMes(filtros.referencia_fim, true);
    return filtros;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function mostrarProprietario(codigo, texto) {
    $("#filtro_proprietario").val(codigo || "");
    $("#filtro_proprietario_texto").val(codigo ? texto : "");
    $("#btnLimparProprietario").toggleClass("d-none", !codigo);
}

function guardarFiltros() {
    try {
        const salvos = { texto: $("#filtro_texto").val().trim(), proprietario_texto: $("#filtro_proprietario_texto").val() };
        Object.entries(SELETORES).forEach(([campo, seletor]) => { salvos[campo] = $(seletor).val() || ""; });
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(salvos));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function filtrosPadrao() {
    $("#filtro_texto").val("");
    Object.values(SELETORES).forEach((s) => $(s).val(""));
    mostrarProprietario("", "");
    $("#filtro_situacao").val(SITUACAO_PADRAO);
    // Parâmetro "Exigir empresa" em Sim: abre na empresa do login, como o recibo do desktop
    if (filialInicial) $("#filtro_filial").val(filialInicial);
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        Object.entries(SELETORES).forEach(([campo, seletor]) => {
            if (salvos[campo] === undefined) return;
            const valor = String(salvos[campo] || "");
            if ($(seletor).is("select")) {
                // Valor que deixou de existir (ex.: empresa não liberada) volta para o padrão
                $(seletor).val($(seletor).find("option").filter((_, o) => o.value === valor).length ? valor : (campo === "situacao" ? SITUACAO_PADRAO : ""));
            } else if ($(seletor).attr("type") === "month") {
                $(seletor).val(/^\d{4}-\d{2}$/.test(valor) ? valor : "");
            }
        });
        mostrarProprietario(/^\d+$/.test(String(salvos.proprietario || "")) ? salvos.proprietario : "", salvos.proprietario_texto || "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros({ total, totalValor }) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    partes.push($("#filtro_situacao option:selected").text());
    if (f.email) partes.push(f.email === "S" ? "e-mail enviado" : "e-mail não enviado");
    if (f.proprietario) partes.push($("#filtro_proprietario_texto").val());
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    const ri = $("#filtro_referencia_inicio").val();
    const rf = $("#filtro_referencia_fim").val();
    const mes = (m) => m.split("-").reverse().join("/");
    if (ri || rf) partes.push(`mês da ordem ${ri ? `de ${mes(ri)}` : ""}${rf ? ` até ${mes(rf)}` : ""}`.trim());
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "recibo" : "recibos"} · ${partes.join(" · ")}`);
    $("#totais_recibos").html(total ? `<span title="Soma do valor dos títulos filtrados">Total dos títulos: <b class="grid-numero">${moeda(totalValor)}</b></span>` : "");
}

/** Empresas liberadas (filtro "Empresa") e a empresa inicial (parâmetro "Exigir empresa"). */
async function carregarOpcoes() {
    const resposta = await api_get("/recibo_proprietario/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    filialInicial = resposta && Number(resposta.filial_inicial) ? String(resposta.filial_inicial) : "";
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/recibo_proprietario/filtros",
        nomeSingular: "recibo",
        nomePlural: "recibos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/recibo_proprietario/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();

    /** URL da exportação com os filtros e a ordem atuais da grid. */
    const urlExportacao = (formato) => {
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const complemento = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) complemento.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) complemento.filial_nome = $("#filtro_filial option:selected").text();
        if (filtros.proprietario) complemento.proprietario_nome = $("#filtro_proprietario_texto").val();
        const params = new URLSearchParams({ ...filtros, ...complemento, ordem: ordenacao[coluna] || "proprietario", direcao });
        return `${window.base_url || ""}/realty/owner_receipts/exportar/${formato}?${params}`;
    };

    const painel = criarPainelDetalhe({ chave: "recibos_proprietario", carregar: carregarResumo, desenhar: desenharResumo });
    configurarAcoes({
        depoisDeMudar: () => {
            if (painel.aberto()) painel.abrir(painel.atual());
            recarregar();
        },
    });
    ligarAcoes();

    const atualizarBotoesLote = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnImprimirLote").prop("disabled", qtd === 0).html(`<i class="fas fa-print mr-1"></i> Imprimir recibos${qtd ? ` (${qtd})` : ""}`);
        $("#btnEnviarLote").prop("disabled", qtd === 0).html(`<i class="fas fa-envelope mr-1"></i> Enviar por e-mail${qtd ? ` (${qtd})` : ""}`);
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid), aoLinha: lembrar }));
        tabela.on("select deselect draw", atualizarBotoesLote);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 350);
    });
    $(Object.values(SELETORES).join(", ")).on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    // Proprietário: busca de fornecedor compartilhada (inclui inativos: o proprietário pode ter sido inativado depois)
    $("#btnBuscarProprietario, #filtro_proprietario_texto").on("click", () => buscarFornecedor({
        titulo: "Selecionar proprietário",
        params: {},
        temValor: !!$("#filtro_proprietario").val(),
        aoSelecionar: (r) => { mostrarProprietario(r.codigo, textoFornecedor(r)); guardarFiltros(); tabela.ajax.reload(); },
        aoLimpar: () => { mostrarProprietario("", ""); guardarFiltros(); tabela.ajax.reload(); },
    }));
    $("#btnLimparProprietario").on("click", () => { mostrarProprietario("", ""); guardarFiltros(); tabela.ajax.reload(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: o clique na linha (ou em "Ver") abre o painel lateral; duplo clique ou Enter abre a ordem de repasse
    ligarPreviaGrid({
        painel, container: "#datatable-list-recibos", grid: "#datatable-recibos-lista", tabela: () => tabela,
        abrir: (id) => {
            const r = registro(id);
            if (r) location.href = `${window.base_url || ""}/realty/transfer_orders/view/${encodeURIComponent(r.ordem_codigo || r.ordem)}`;
        },
    });
    $("#datatable-list-recibos").on("click", ".btn-ver-recibo", function (e) {
        e.preventDefault();
        e.stopPropagation();
        painel.abrir(String($(this).data("id")));
    });
    $("#datatable-list-recibos").on("change", "#datatable-recibos-lista input[type=checkbox]", () => setTimeout(atualizarBotoesLote));

    // Ações em lote dos selecionados
    const escolhidos = () => selecionados().map(registro).filter(Boolean);
    $("#btnImprimirLote").on("click", () => {
        const lista = escolhidos();
        if (lista.length > 100) return Swal.fire({ icon: "info", title: "Muitos recibos", text: "Selecione até 100 recibos por vez." });
        imprimirLote(lista);
    });
    $("#btnEnviarLote").on("click", () => {
        const lista = escolhidos();
        if (lista.length > 50) return Swal.fire({ icon: "info", title: "Muitos recibos", text: "Envie até 50 recibos por vez." });
        enviarVarios(lista);
    });

    // Exporta todos os recibos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        abrirExportacao({ url: urlExportacao(formato), formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
