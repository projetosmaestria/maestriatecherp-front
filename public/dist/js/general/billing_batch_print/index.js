import { criarListagem, registros } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarOrdemFaturamento } from "../../helpers/buscas/ordem_faturamento.js";
import { buscarExpedicao } from "../../helpers/buscas/expedicao.js";
import { escapar, base } from "../../helpers/acoes_registro.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "../../financial/billings/utils/detalhe.js";
import { ligarAcoesFaturamento } from "../../financial/billings/utils/acoes.js";

/*
 * Venda e Faturamento > Vendas > Impressão em lote (TForm_ImpressaoFatur do desktop): lista os faturamentos por filtros
 * (empresa, emissão, tipo de transação, transação, séries e vendedor), por ordem de faturamento ou por expedição, com
 * localidade, 1º vencimento, "apenas não impressos" e "apenas não transmitidos", e imprime os marcados em um PDF
 * (DANFE de cada NF-e autorizada e, se pedido, os boletos), marcando-os como impressos.
 */

const CHAVE_FILTROS = "impressao_faturamento_filtros";
const CHAVE_AVANCADO = "impressao_faturamento_filtro_avancado";
const MOEDA = { style: "currency", currency: "BRL" };
const hoje = () => new Date().toLocaleDateString("sv-SE");
let filtroAvancado = null;
let tela = { transacoes: [], series: [], limite: 100 };
let vendedor = { codigo: 0, texto: "" };

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const modo = () => $("input[name=modo]:checked").val() || "filtros";
const marcado = (id) => ($(id).is(":checked") ? "S" : "N");

function lerFiltrosRapidos() {
    const f = {
        modo: modo(), texto: $("#filtro_texto").val().trim(), cidade: $("#filtro_cidade").val().trim(), uf: $("#filtro_uf").val().trim(),
        localidade: $("#filtro_localidade").val() || "igual", venc_de: $("#filtro_venc_de").val(), venc_ate: $("#filtro_venc_ate").val(),
        nao_impressos: marcado("#filtro_nao_impressos"), nao_transmitidos: marcado("#filtro_nao_transmitidos"),
        ordenar: $("#filtro_ordenar_cliente").is(":checked") ? "cliente" : "numero",
    };
    if (f.modo === "ordem") f.ordem_fatur = $("#filtro_ordem_fatur").val();
    if (f.modo === "expedicao") f.expedicao = $("#filtro_expedicao").val();
    if (f.modo === "filtros") {
        Object.assign(f, {
            empresa: $("#filtro_empresa").val(), de: $("#filtro_de").val(), ate: $("#filtro_ate").val(), tipo_transacao: $("#filtro_tipo_transacao").val(),
            transacao: $("#filtro_transacao").val(), series: ($("#filtro_series").val() || []).join(","), vendedor: vendedor.codigo || "",
        });
    }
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
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), vendedor_texto: vendedor.texto, ordem_fatur: $("#filtro_ordem_fatur").val(), expedicao: $("#filtro_expedicao").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

/** Texto dos filtros (cabeçalho da exportação). */
function descreverFiltros() {
    const f = lerFiltrosRapidos();
    const data = (v) => (v ? v.split("-").reverse().join("/") : "");
    const partes = [];
    if (f.modo === "ordem") partes.push(`Ordem de faturamento ${f.ordem_fatur}`);
    if (f.modo === "expedicao") partes.push(`Expedição ${f.expedicao}`);
    if (f.modo === "filtros") {
        if (f.empresa) partes.push(`Empresa ${$("#filtro_empresa option:selected").text()}`);
        if (f.de || f.ate) partes.push(`Emissão ${f.de ? `de ${data(f.de)}` : ""} ${f.ate ? `até ${data(f.ate)}` : ""}`.trim());
        if (f.tipo_transacao) partes.push(`Tipo de transação ${$("#filtro_tipo_transacao option:selected").text()}`);
        if (f.transacao) partes.push(`Transação ${$("#filtro_transacao option:selected").text()}`);
        if (f.series) partes.push(`Séries ${$("#filtro_series option:selected").toArray().map((o) => o.text).join(", ")}`);
        if (vendedor.codigo) partes.push(`Vendedor ${vendedor.texto}`);
    }
    if (f.cidade) partes.push(`Localidade ${f.localidade === "diferente" ? "diferente de" : ""} ${f.cidade}-${f.uf}`.replace(/\s+/g, " "));
    if (f.venc_de || f.venc_ate) partes.push(`1º vencimento ${f.venc_de ? `de ${data(f.venc_de)}` : ""} ${f.venc_ate ? `até ${data(f.venc_ate)}` : ""}`.trim());
    if (f.nao_impressos === "S") partes.push("Só não impressos");
    if (f.nao_transmitidos === "S") partes.push("Só não transmitidos");
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push(`Filtro avançado: ${filtroAvancado.descricao()}`);
    return partes.join(" · ");
}

/* ---------- opções ---------- */

function montarTransacoes() {
    const tipo = $("#filtro_tipo_transacao").val();
    const empresa = $("#filtro_empresa").val();
    const atual = $("#filtro_transacao").val();
    const lista = tela.transacoes.filter((x) => (!empresa || String(x.filial) === empresa) && (!tipo || String(x.tipo) === tipo));
    $("#filtro_transacao").html('<option value="">Todas</option>').append(lista.map((x) => $("<option>").val(x.valor).text(x.texto)));
    $("#filtro_transacao").val(lista.some((x) => x.valor === atual) ? atual : "");
}
/** Séries da empresa e, com uma transação escolhida, só as séries dela (como o desktop). */
function montarSeries(marcadas = null) {
    const empresa = $("#filtro_empresa").val();
    const transacao = tela.transacoes.find((x) => x.valor === $("#filtro_transacao").val());
    const atuais = marcadas || ($("#filtro_series").val() || []);
    const lista = tela.series.filter((s) => (!empresa || String(s.filial) === empresa) && (!transacao || transacao.series.includes(s.valor)));
    $("#filtro_series").html(lista.map((s) => `<option value="${s.valor}" ${atuais.includes(String(s.valor)) ? "selected" : ""}>${escapar(s.texto)}</option>`).join("")).trigger("change.select2");
}

function aplicarModo() {
    const m = modo();
    $("#grupo_filtros").toggleClass("d-none", m !== "filtros");
    $("#grupo_ordem").toggleClass("d-none", m !== "ordem");
    $("#grupo_expedicao").toggleClass("d-none", m !== "expedicao");
}

function montarOpcoes(t, salvo) {
    const opcoes = (mapa) => Object.entries(mapa).map(([v, x]) => `<option value="${escapar(v)}">${escapar(x)}</option>`).join("");
    $("#filtro_empresa").append((t.empresas || []).map((e) => $("<option>").val(e.valor).text(e.texto)));
    if ((t.empresas || []).length <= 1) $("#filtro_empresa").closest(".form-group").parent().addClass("d-none");
    $("#filtro_tipo_transacao").append(opcoes(t.tipos_transacao));
    $("#filtro_localidade").html(opcoes(t.localidade)).val(salvo.localidade || "igual");
    // Ordem de faturamento ou expedição sem o número: volta aos filtros (não há o que listar)
    const modoSalvo = (salvo.modo === "ordem" && !salvo.ordem_fatur) || (salvo.modo === "expedicao" && !salvo.expedicao) ? "filtros" : salvo.modo || "filtros";
    $(`input[name=modo][value=${modoSalvo}]`).prop("checked", true);
    $("#filtro_ordem_fatur").val(salvo.ordem_fatur || "");
    $("#filtro_expedicao").val(salvo.expedicao || "");
    $("#filtro_empresa").val(salvo.empresa || "");
    $("#filtro_tipo_transacao").val(salvo.tipo_transacao || "");
    montarTransacoes();
    $("#filtro_transacao").val(salvo.transacao || "");
    $("#filtro_series").select2({ theme: "bootstrap4", width: "100%", placeholder: "Todas", allowClear: true, language: "pt-BR" });
    montarSeries(typeof salvo.series === "string" && salvo.series ? salvo.series.split(",") : []);
    $("#filtro_de").val(salvo.de !== undefined ? salvo.de : hoje());
    $("#filtro_ate").val(salvo.ate !== undefined ? salvo.ate : hoje());
    ["texto", "cidade", "uf", "venc_de", "venc_ate"].forEach((c) => { if (salvo[c]) $(`#filtro_${c}`).val(salvo[c]); });
    $("#filtro_nao_impressos").prop("checked", salvo.nao_impressos !== "N");
    $("#filtro_nao_transmitidos").prop("checked", salvo.nao_transmitidos === "S");
    $("#filtro_ordenar_cliente").prop("checked", salvo.ordenar === "cliente");
    if (salvo.vendedor) vendedor = { codigo: Number(salvo.vendedor), texto: salvo.vendedor_texto || String(salvo.vendedor) };
    $("#vendedor_texto").val(vendedor.texto);
    aplicarModo();
}

/* ---------- impressão ---------- */

/** Abre o PDF (base64) numa aba já aberta pelo clique (sem bloqueio de pop-up). */
function mostrarPdf(janela, base64) {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    if (janela && !janela.closed) janela.location.href = url;
    else window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 120000);
}

function abrirImpressao(selecionados) {
    const sel = selecionados();
    if (!sel.length) { toastr["info"]("Marque os faturamentos que quer imprimir."); return; }
    const limite = tela.limite || 100;
    if (sel.length > limite) { toastr["warning"](`Marque no máximo ${limite} faturamentos por impressão.`); return; }
    const conhecidos = sel.map((c) => registros.get(String(c))).filter(Boolean);
    const noWeb = conhecidos.filter((r) => r.imprime).length;
    const fora = conhecidos.length - noWeb;
    $("#resumo_impressao").html(`<b>${sel.length}</b> faturamento(s) marcado(s): <b>${noWeb}</b> com DANFE aqui${fora ? `; <b>${fora}</b> ficam para o SAX desktop (impressão personalizada, DANFSe, não transmitida ou sem XML) e serão pulados` : ""}.`);
    $("#btn_confirmar_impressao").prop("disabled", !noWeb);
    $("#modal_imprimir").modal("show");
}

async function confirmarImpressao(selecionados, aposImprimir) {
    const notas = selecionados().map(Number);
    const marcar = $("#imp_marcar").is(":checked");
    const janela = window.open("", "_blank");
    if (janela) janela.document.write('<p style="font:15px Arial;padding:24px">Gerando o PDF dos faturamentos…</p>');
    $("#modal_imprimir").modal("hide");
    const r = await api_requisicao("POST", "/impressao_faturamento/pdf", { notas, boletos: $("#imp_boletos").is(":checked"), marcar });
    if (!r.ok || !r.dados || !r.dados.pdf) {
        if (janela) janela.close();
        return avisarErroApi(r, "Não foi possível imprimir");
    }
    mostrarPdf(janela, r.dados.pdf);
    const d = r.dados;
    const partes = [`${d.impressas.length} DANFE(s)${d.boletos ? ` e ${d.boletos} boleto(s)` : ""} no PDF.`];
    if (d.falhas.length) {
        await Swal.fire({
            icon: "info", title: "Impressão gerada", confirmButtonText: "Ok",
            html: `<p>${escapar(partes[0])}</p><p class="mb-1"><b>${d.falhas.length} ficaram de fora</b> (imprima pelo SAX desktop):</p>
                <ul class="text-left small mb-0">${d.falhas.slice(0, 15).map((f) => `<li>${escapar(f.nota)}: ${escapar(f.motivo)}</li>`).join("")}${d.falhas.length > 15 ? "<li>…</li>" : ""}</ul>`,
        });
    } else {
        toastr["success"](partes[0], "Impressão gerada");
    }
    if (marcar) aposImprimir();
}

/* ---------- tela ---------- */

$(async function () {
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (!tabela) return;
        // Ordem de faturamento e expedição só listam com o número informado
        if (modo() === "ordem" && !$("#filtro_ordem_fatur").val()) return;
        if (modo() === "expedicao" && !$("#filtro_expedicao").val()) return;
        tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "faturamentos_impressao_lote", catalogo: "/impressao_faturamento/filtros", nomeSingular: "faturamento", nomePlural: "faturamentos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/impressao_faturamento/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, filtros] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("faturamentos_impressao_lote"), api_get("/impressao_faturamento/filtros").catch(() => null),
    ]);
    if (!filtros || !filtros.tela) { toastr["error"]("Não foi possível carregar a tela. Confira a permissão 073.01 (Impressão de faturamentos) e tente novamente."); return; }
    tela = filtros.tela;
    montarOpcoes(tela, salvo);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecao = () => {
        const sel = selecionados();
        const soma = sel.reduce((s, c) => s + (Number((registros.get(String(c)) || {}).total) || 0), 0);
        $("#resumo_selecao").text(sel.length ? `${sel.length} faturamento(s) marcado(s) · ${soma.toLocaleString("pt-BR", MOEDA)}` : "Nenhum faturamento marcado.");
    };
    const aoCarregar = (r) => {
        const total = Number(r.total) || 0;
        $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} faturamento${total === 1 ? "" : "s"}`);
        $("#total_filtrados").text((Number(r.total_geral) || 0).toLocaleString("pt-BR", MOEDA));
        atualizarSelecao();
    };
    const aoErro = (status, mensagem) => {
        $("#resumo_filtros").text("");
        $("#total_filtrados").text((0).toLocaleString("pt-BR", MOEDA));
        toastr[status === "422" ? "warning" : "error"](status === "403" ? "Você não tem permissão para imprimir faturamentos em lote (073.01)."
            : mensagem || (status === "422" ? "Algum filtro está inválido." : "Não foi possível carregar os faturamentos. Tente novamente."));
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar, aoErro, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecao);
    };
    montarGrid();
    $("#grid-lista").on("change", "#datatable-impressao-fatur input[type=checkbox]", () => setTimeout(atualizarSelecao));
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "faturamentos_impressao_lote", estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia do faturamento, a mesma do Gerenciador de faturamentos (com o "Mais ações" dele)
    const previa = criarPainelDetalhe({ chave: "impressao_faturamento_lote", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel: previa, container: "#grid-lista", grid: "#datatable-impressao-fatur", tabela: () => tabela,
        abrir: (codigo) => { location.href = `${base()}/financial/billings/view/${encodeURIComponent(codigo)}`; },
    });
    ligarAcoesFaturamento();
    document.addEventListener("faturamento-alterado", () => { tabela.ajax.reload(null, false); if (previa.aberto()) previa.abrir(previa.atual()); });

    // Localizar a ordem de faturamento (faturadas) ou a expedição (abertas), como o "Localizar..." do desktop
    const localizar = (tipo, campo, buscar, titulo, params) => $(".tela").on("click", `[data-busca=${tipo}]:not([data-sem-permissao])`, () => {
        buscar({ titulo, params, aoSelecionar: (r) => { $(campo).val(r.codigo_real ?? r.codigo); recarregar(); } });
    });
    localizar("ordem", "#filtro_ordem_fatur", buscarOrdemFaturamento, "Ordem de faturamento", { situacoes: "F" });
    localizar("expedicao", "#filtro_expedicao", buscarExpedicao, "Expedição", { situacoes: "A" });

    // Filtros
    let temporizador = null;
    const recarregarDepois = () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 450); };
    $("#filtro_texto, .filtro-texto").on("input", recarregarDepois);
    $(".filtro-campo").on("change", recarregar);
    $("#filtro_empresa").on("change", () => { montarTransacoes(); montarSeries(); });
    $("#filtro_tipo_transacao").on("change", montarTransacoes);
    $("#filtro_transacao").on("change", () => montarSeries());
    $("#filtro_series").on("change", recarregar);
    $("input[name=modo]").on("change", () => { aplicarModo(); recarregar(); });
    $("[data-aplicar-modo]").on("click", recarregar);
    $("#filtro_ordem_fatur, #filtro_expedicao").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); recarregar(); } });
    const definirVendedor = (codigo, texto) => { vendedor = { codigo: Number(codigo) || 0, texto: Number(codigo) ? texto : "" }; $("#vendedor_texto").val(vendedor.texto); recarregar(); };
    $(".tela").on("click", "[data-busca=vendedor]", () => buscarColaborador({ titulo: "Vendedor do faturamento", aoSelecionar: (r) => definirVendedor(r.codigo, textoColaborador(r)), aoLimpar: () => definirVendedor(0), temValor: () => !!vendedor.codigo }));
    $(".tela").on("click", "[data-limpar=vendedor]", () => definirVendedor(0));
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#modo_filtros").prop("checked", true);
        $("#filtro_texto, #filtro_cidade, #filtro_uf, #filtro_venc_de, #filtro_venc_ate, #filtro_ordem_fatur, #filtro_expedicao").val("");
        $("#filtro_empresa, #filtro_tipo_transacao").val("");
        montarTransacoes();
        montarSeries([]);
        $("#filtro_de, #filtro_ate").val(hoje());
        $("#filtro_localidade").val("igual");
        $("#filtro_nao_impressos").prop("checked", true);
        $("#filtro_nao_transmitidos, #filtro_ordenar_cliente").prop("checked", false);
        vendedor = { codigo: 0, texto: "" };
        $("#vendedor_texto").val("");
        aplicarModo();
        tabela.column(0).checkboxes.deselectAll();
        recarregar();
    });

    // Impressão
    const aposImprimir = () => { tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    $("#btnImprimir").on("click", () => abrirImpressao(selecionados));
    $("#btn_confirmar_impressao").on("click", () => confirmarImpressao(selecionados, aposImprimir));

    // Exportação
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const ordem = tabela.order()[0];
        const params = new URLSearchParams({ ...lerFiltros(), descricao_filtros: descreverFiltros() });
        if (ordem && ordenacao[ordem[0]]) { params.set("ordenacao", ordenacao[ordem[0]]); params.set("direcao", ordem[1]); }
        abrirExportacao({ url: `${base()}/general/billing_batch_print/exportar/${formato}?${params}`, formato, tabela, titulo: "Impressão de faturamentos em lote" });
    });
});
