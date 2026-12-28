import { criarListagem, registros } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar, base, rodapePrevia } from "../../helpers/acoes_registro.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "../sales/utils/detalhe_vendas.js";
import { ligarAcoesVenda } from "../sales/utils/mais_acoes_vendas.js";

/*
 * Venda e Faturamento > Vendas > Impressão de pedidos em lote (Tfrm_impressaoPedidoLote do desktop): filtros do desktop
 * (tipo, impressos, empresa, situações, período, lote, tipo de pedido, status, vendedor, canal, pronta-entrega,
 * destacados e itens de contrato), filtro avançado, colunas, exportação e a impressão dos marcados ou de todos os
 * filtrados com a configuração de impressão (HTML do Maestria ERP) ou os relatórios do lote (PDF).
 */

const CHAVE_FILTROS = "impressao_pedido_lote_filtros";
const CHAVE_AVANCADO = "impressao_pedido_lote_filtro_avancado";
const MOEDA = { style: "currency", currency: "BRL" };
// Configuração de impressão do desktop conforme o tipo (PV pedido, OS, C contrato, DV devolução)
const DOCUMENTO_DO_TIPO = { pedidos: "PV", os: "OS", contratos: "C", devolucoes: "DV" };
let filtroAvancado = null;
let tela = { situacoes: {}, situacoes_padrao: ["AI", "AP", "FP"], modelos: {}, limite: 300 };
let totalFiltrados = 0;
let vendedor = { codigo: 0, texto: "" };
let configuracoes = null;

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const situacoesMarcadas = () => $(".filtro-situacao:checked").toArray().map((el) => el.value);
const marcado = (id) => ($(id).is(":checked") ? "S" : "");

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(), tipo: $("#filtro_tipo").val() || "todos", impresso: $("#filtro_impresso").val() || "N", empresa: $("#filtro_empresa").val(),
        situacoes: situacoesMarcadas().join(","), data: $("#filtro_data").val() || "pedido", de: $("#filtro_de").val(), ate: $("#filtro_ate").val(),
        lote: $("#filtro_lote").val(), tipo_pedido: $("#filtro_tipo_pedido").val(), status: $("#filtro_status").val(), canal: $("#filtro_canal").val(),
        vendedor: vendedor.codigo || "", pronta_entrega: marcado("#filtro_pronta_entrega"), destacados: marcado("#filtro_destacados"), com_contrato: marcado("#filtro_com_contrato"),
    };
}
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), vendedor_texto: vendedor.texto }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

/** Texto dos filtros (resumo da tela e cabeçalho da exportação). */
function descreverFiltros() {
    const f = lerFiltrosRapidos();
    const partes = [`Tipo: ${$("#filtro_tipo option:selected").text()}`, $("#filtro_impresso option:selected").text()];
    if (f.empresa) partes.push(`Empresa ${$("#filtro_empresa option:selected").text()}`);
    partes.push(`Situações: ${situacoesMarcadas().map((s) => tela.situacoes[s] || s).join(", ")}`);
    if (f.de || f.ate) partes.push(`${$("#filtro_data option:selected").text()} ${f.de ? `de ${f.de.split("-").reverse().join("/")}` : ""} ${f.ate ? `até ${f.ate.split("-").reverse().join("/")}` : ""}`.trim());
    if (f.lote) partes.push(`Lote ${f.lote}`);
    if (f.tipo_pedido) partes.push(`Tipo de pedido ${$("#filtro_tipo_pedido option:selected").text()}`);
    if (f.status) partes.push(`Status ${$("#filtro_status option:selected").text()}`);
    if (f.canal) partes.push(`Canal ${$("#filtro_canal option:selected").text()}`);
    if (vendedor.codigo) partes.push(`Vendedor ${vendedor.texto}`);
    if (f.pronta_entrega) partes.push("Só pronta-entrega");
    if (f.destacados) partes.push("Só destacados");
    if (f.com_contrato) partes.push("Só com itens de contrato/cortesia/garantia");
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push(`Filtro avançado: ${filtroAvancado.descricao()}`);
    return partes.join(" · ");
}

function contarMaisFiltros() {
    const f = lerFiltrosRapidos();
    const n = [f.de || f.ate, f.lote, f.tipo_pedido, f.status, f.canal, f.vendedor, f.pronta_entrega, f.destacados, f.com_contrato].filter(Boolean).length;
    $("#qtd_mais_filtros").text(n).toggleClass("d-none", !n);
}

function montarOpcoes(t, salvo) {
    const opcoes = (mapa) => Object.entries(mapa).map(([v, x]) => `<option value="${escapar(v)}">${escapar(x)}</option>`).join("");
    $("#filtro_tipo").html(opcoes(t.tipos)).val(salvo.tipo || "todos");
    $("#filtro_impresso").html(opcoes(t.impressos)).val(salvo.impresso || "N");
    $("#filtro_data").html(opcoes(t.datas)).val(salvo.data || "pedido");
    $("#filtro_empresa").append((t.empresas || []).map((e) => $("<option>").val(e.valor).text(e.texto)), $("<option>").val("nenhuma").text("Sem empresa"));
    if ((t.empresas || []).length <= 1) $("#filtro_empresa").closest(".form-group").addClass("d-none");
    $("#filtro_empresa").val(salvo.empresa || "");
    $("#filtro_canal").append((t.canais || []).map((c) => $("<option>").val(c.valor).text(c.texto))).val(salvo.canal || "");
    if (!(t.canais || []).length) $("#filtro_canal").closest(".form-group").addClass("d-none");
    if (!t.tem_lote) $("#filtro_lote").closest(".form-group").addClass("d-none");
    const marcadas = typeof salvo.situacoes === "string" && salvo.situacoes ? salvo.situacoes.split(",") : t.situacoes_padrao;
    $("#filtro_situacoes").html(`<span class="small text-muted mr-2">Situações:</span>${Object.entries(t.situacoes).map(([v, x]) => `
        <div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input filtro-situacao" id="sit_${v}" value="${v}" ${marcadas.includes(v) ? "checked" : ""}>
            <label class="custom-control-label" for="sit_${v}"><span class="situacao-venda situacao-${v}">${escapar(x)}</span></label>
        </div>`).join("")}`);
    $("#lista_modelos").html(Object.entries(t.modelos).map(([v, x], i) => `
        <div class="custom-control custom-radio">
            <input type="radio" class="custom-control-input" name="modelo" id="modelo_${v}" value="${v}" ${i === 0 ? "checked" : ""}>
            <label class="custom-control-label" for="modelo_${v}">${escapar(x)}</label>
        </div>`).join(""));
    ["de", "ate", "lote", "tipo_pedido", "status"].forEach((c) => { if (salvo[c]) $(`#filtro_${c}`).val(salvo[c]); });
    ["pronta_entrega", "destacados", "com_contrato"].forEach((c) => $(`#filtro_${c}`).prop("checked", salvo[c] === "S"));
    if (salvo.vendedor) vendedor = { codigo: Number(salvo.vendedor), texto: salvo.vendedor_texto || String(salvo.vendedor) };
    $("#vendedor_texto").val(vendedor.texto);
}

async function carregarListas(salvo) {
    const [tipos, status] = await Promise.all([
        api_get("/tipo_pedido/", { limit: 300, offset: 0 }).catch(() => null),
        api_get("/status/", { situacao: "", limit: 300, offset: 0 }).catch(() => null),
    ]);
    $("#filtro_tipo_pedido").append(((tipos && tipos.data) || []).map((x) => $("<option>").val(x.codigo).text(`${x.codigo} - ${x.tipo}`))).val(salvo.tipo_pedido || "");
    $("#filtro_status").append(((status && status.data) || []).map((x) => $("<option>").val(x.codigo).text(x.descricao))).val(salvo.status || "");
}

/* ---------- impressão ---------- */

async function carregarConfiguracoes() {
    if (configuracoes) return configuracoes;
    $("#imp_configuracao").html('<option value="">Carregando os modelos do Maestria ERP…</option>');
    const limite = new Promise((resolver) => setTimeout(() => resolver("tempo"), 20000));
    const resposta = await Promise.race([api_get("/pedido/imprimir/configuracao").catch(() => null), limite]);
    configuracoes = resposta && resposta !== "tempo" && Array.isArray(resposta.configuracoes) ? resposta.configuracoes : [];
    if (!configuracoes.length) configuracoes = null;
    return configuracoes || [];
}

async function mostrarConfiguracoes() {
    const lista = await carregarConfiguracoes();
    const doc = DOCUMENTO_DO_TIPO[$("#filtro_tipo").val()];
    const doTipo = doc ? lista.filter((c) => c.tipo_documento === doc) : lista;
    $("#imp_configuracao").html(doTipo.length
        ? doTipo.map((c) => `<option value="${escapar(c.id)}" ${c.padrao === "X" ? "selected" : ""}>${escapar(c.descricao)}${doc ? "" : ` (${escapar(c.tipo_documento)})`}</option>`).join("")
        : '<option value="">Nenhum modelo de impressão disponível</option>');
    $("#ajuda_configuracao").text(lista.length ? "Os modelos de impressão cadastrados no SAX desktop." : "O Maestria ERP não respondeu ao buscar os modelos de impressão. Tente de novo em instantes ou use um dos relatórios do lote.");
}

function atualizarModelo() {
    const modelo = $("input[name=modelo]:checked").val();
    const html = modelo === "configuracao";
    $("#grupo_configuracao, #grupo_totais").toggleClass("d-none", !html);
    $("#grupo_valores").toggleClass("d-none", html);
    if (html) mostrarConfiguracoes();
}

function abrirImpressao(selecionados) {
    const n = selecionados().length;
    const limite = tela.limite || 300;
    $("#rotulo_marcados").text(n ? `Os ${n} marcado(s)` : "Os marcados (nenhum marcado)");
    $("#rotulo_filtrados").text(`Todos os filtrados (${totalFiltrados.toLocaleString("pt-BR")})${totalFiltrados > limite ? ` — até ${limite} por vez` : ""}`);
    $("#escopo_marcados").prop("disabled", !n).prop("checked", n > 0);
    $("#escopo_filtrados").prop("disabled", !totalFiltrados).prop("checked", !n && totalFiltrados > 0);
    if (!n && !totalFiltrados) { toastr["info"]("Nenhum pedido na lista para imprimir."); return; }
    atualizarModelo();
    $("#modal_imprimir").modal("show");
}

async function confirmarImpressao(selecionados, aposImprimir) {
    const modelo = $("input[name=modelo]:checked").val();
    let pedidos = [];
    if ($("#escopo_marcados").is(":checked")) {
        pedidos = selecionados().map(Number);
    } else {
        const r = await api_get("/impressao_pedido_lote/", { ...lerFiltros(), somente_codigos: 1 }).catch(() => null);
        if (!r || !Array.isArray(r.codigos)) { toastr["error"]("Não foi possível buscar os pedidos filtrados. Tente novamente."); return; }
        pedidos = r.codigos.slice(0, tela.limite || 300);
        if (r.total > pedidos.length) {
            const ok = await Swal.fire({ icon: "question", title: "Imprimir em partes", text: `A lista tem ${r.total.toLocaleString("pt-BR")} pedidos; esta impressão leva os ${pedidos.length} primeiros. Marcando-os como impressos, os próximos aparecem na lista para a próxima impressão.`, showCancelButton: true, confirmButtonText: "Imprimir", cancelButtonText: "Voltar" });
            if (!ok.isConfirmed) return;
        }
    }
    if (!pedidos.length) { toastr["info"]("Nenhum pedido para imprimir."); return; }
    if (pedidos.length > (tela.limite || 300)) { toastr["warning"](`Marque no máximo ${tela.limite || 300} pedidos por impressão.`); return; }
    const configuracao = $("#imp_configuracao").val();
    if (modelo === "configuracao" && !configuracao) { toastr["warning"]("Escolha a configuração de impressão."); return; }
    const campos = { pedidos: pedidos.join(","), modelo, configuracao: configuracao || "", totais: $("#imp_totais").is(":checked") ? "S" : "N", valores: $("#imp_valores").is(":checked") ? "S" : "N", marcar: $("#imp_marcar").is(":checked") ? "S" : "N" };
    // A impressão abre numa aba nova (POST: a lista de pedidos pode ser longa)
    const $form = $("<form>", { method: "post", action: `${base()}/general/order_batch_print/imprimir`, target: "_blank" }).appendTo("body");
    Object.entries(campos).forEach(([nome, valor]) => $form.append($("<input>", { type: "hidden", name: nome, value: valor })));
    $form.trigger("submit").remove();
    $("#modal_imprimir").modal("hide");
    toastr["info"](`Impressão de ${pedidos.length} pedido(s) aberta numa aba nova.${campos.marcar === "S" ? " A lista será atualizada." : ""}`);
    if (campos.marcar === "S") setTimeout(aposImprimir, 4000);
}

/* ---------- tela ---------- */

$(async function () {
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    $("#filtro_texto").val(salvo.texto || "");
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); contarMaisFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "pedidos_impressao_lote", catalogo: "/impressao_pedido_lote/filtros", nomeSingular: "pedido", nomePlural: "pedidos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/impressao_pedido_lote/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, filtros] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("pedidos_impressao_lote"), api_get("/impressao_pedido_lote/filtros").catch(() => null),
    ]);
    if (!filtros || !filtros.tela) { toastr["error"]("Não foi possível carregar a tela. Confira a permissão de imprimir (017.09 ou 019.08) e tente novamente."); return; }
    tela = filtros.tela;
    montarOpcoes(tela, salvo);
    await carregarListas(salvo);
    contarMaisFiltros();
    if (Object.keys(salvo).some((k) => ["de", "ate", "lote", "tipo_pedido", "status", "canal", "vendedor", "pronta_entrega", "destacados", "com_contrato"].includes(k) && salvo[k])) {
        $("#mais_filtros").removeClass("d-none");
        $("#btnMaisFiltros").attr("aria-expanded", "true");
    }

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecao = () => {
        const sel = selecionados();
        const soma = sel.reduce((s, c) => s + (Number((registros.get(String(c)) || {}).total) || 0), 0);
        $("#resumo_selecao").text(sel.length ? `${sel.length} pedido(s) marcado(s) · ${soma.toLocaleString("pt-BR", MOEDA)}` : "Nenhum pedido marcado.");
    };
    const aoCarregar = (r) => {
        totalFiltrados = Number(r.total) || 0;
        $("#resumo_filtros").text(`${totalFiltrados.toLocaleString("pt-BR")} pedido${totalFiltrados === 1 ? "" : "s"}`);
        $("#total_filtrados").text((Number(r.total_geral) || 0).toLocaleString("pt-BR", MOEDA));
        atualizarSelecao();
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecao);
    };
    montarGrid();
    $("#grid-lista").on("change", "#datatable-impressao-lote input[type=checkbox]", () => setTimeout(atualizarSelecao));
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "pedidos_impressao_lote", estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia do pedido, a mesma de Vendas; o rodapé só abre o pedido (as ações ficam na tela dele)
    const urlPedido = (codigo) => `${base()}/sales/details_view/${encodeURIComponent(codigo)}`;
    const previa = criarPainelDetalhe({
        chave: "impressao_pedido_lote", carregar: carregarResumo,
        desenhar: (d) => ({ ...desenharResumo(d), rodape: rodapePrevia({ abrir: urlPedido(d.codigo), rotuloAbrir: "Abrir" }) }),
    });
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-impressao-lote", tabela: () => tabela, abrir: (codigo) => { location.href = urlPedido(codigo); } });
    // Links da prévia (todos os produtos e serviços, laudo, observações e anexos)
    ligarAcoesVenda({ tela: "pedidos", regras: () => ({}), registro: (c) => registros.get(String(c)) || {}, aoConcluir: () => { if (previa.aberto()) previa.abrir(previa.atual()); } });

    // Filtros
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $(".filtro-campo").on("change", recarregar);
    $("#filtro_situacoes").on("change", ".filtro-situacao", function () {
        if (!situacoesMarcadas().length) { $(this).prop("checked", true); toastr["info"]("Marque ao menos uma situação."); return; }
        recarregar();
    });
    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", String(aberto));
    });
    const definirVendedor = (codigo, texto) => { vendedor = { codigo: Number(codigo) || 0, texto: Number(codigo) ? texto : "" }; $("#vendedor_texto").val(vendedor.texto); recarregar(); };
    $(".tela").on("click", "[data-busca=vendedor]", () => buscarColaborador({ titulo: "Vendedor", aoSelecionar: (r) => definirVendedor(r.codigo, textoColaborador(r)), aoLimpar: () => definirVendedor(0), temValor: () => !!vendedor.codigo }));
    $(".tela").on("click", "[data-limpar=vendedor]", () => definirVendedor(0));
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_de, #filtro_ate, #filtro_lote").val("");
        $("#filtro_tipo").val("todos");
        $("#filtro_impresso").val("N");
        $("#filtro_empresa, #filtro_tipo_pedido, #filtro_status, #filtro_canal").val("");
        $("#filtro_data").val("pedido");
        $("#filtro_pronta_entrega, #filtro_destacados, #filtro_com_contrato").prop("checked", false);
        $(".filtro-situacao").each(function () { $(this).prop("checked", (tela.situacoes_padrao || []).includes(this.value)); });
        vendedor = { codigo: 0, texto: "" };
        $("#vendedor_texto").val("");
        tabela.column(0).checkboxes.deselectAll();
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Impressão
    const aposImprimir = () => { tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    $("#btnImprimir").on("click", () => abrirImpressao(selecionados));
    $("#lista_modelos").on("change", "input[name=modelo]", atualizarModelo);
    $("#btn_confirmar_impressao").on("click", () => confirmarImpressao(selecionados, aposImprimir));

    // Exportação
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const ordem = tabela.order()[0];
        const params = new URLSearchParams({ ...lerFiltros(), descricao_filtros: descreverFiltros() });
        if (ordem && ordenacao[ordem[0]]) { params.set("ordem", ordenacao[ordem[0]]); params.set("direcao", ordem[1]); }
        abrirExportacao({ url: `${base()}/general/order_batch_print/exportar/${formato}?${params}`, formato, tabela, titulo: "Impressão de pedidos em lote" });
    });
    $("#filtro_texto").trigger("focus");
});
