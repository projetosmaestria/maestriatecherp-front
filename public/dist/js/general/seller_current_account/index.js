import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/previa.js";
import { criarLancamento } from "./utils/lancamento.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarFiltroAvancado } from "../../helpers/filtro_lista.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { itemColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Venda e Faturamento > Vendas > Conta Corrente do Vendedor (TFrmConsultaContaCorrenteVendedor do desktop): extrato
 * do vendedor com o saldo anterior e o saldo corrido, o saldo atual e o limite negativo, os filtros do desktop, a
 * prévia com as abas do lançamento, o lançamento direto (incluir, alterar, excluir) e o aceite e a verificação
 * financeira em lote. O que o usuário pode fazer vem da API (permissões 464).
 */

const CHAVE_FILTROS = "conta_corrente_vendedor_filtros";
let tela = { empresas: [], tipos_documento: {}, movimentos: {}, aceites: {}, datas: {}, usuario: {}, pode: {} };

const p2 = (n) => String(n).padStart(2, "0");
const isoLocal = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
const periodoPadrao = () => { const h = new Date(); return { de: isoLocal(new Date(h.getFullYear(), h.getMonth(), 1)), ate: isoLocal(h) }; };
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; } };
const marcados = (sel) => $(`${sel} input:checked`).map((i, el) => el.value).get();

function lerFiltros() {
    return {
        vendedor: $("#filtro_vendedor").val(), empresa: $("#filtro_empresa").val(), data: $("#filtro_data").val(),
        de: $("#filtro_de").val(), ate: $("#filtro_ate").val(), aceite: $("#filtro_aceite").val(), texto: $("#filtro_texto").val().trim(),
        tipos: marcados("#filtro_tipos").join(",") || "-", movimentos: marcados("#filtro_movimentos").join(",") || "-",
        cliente: $("#filtro_cliente").val(), fornecedor: $("#filtro_fornecedor").val(), numero_faturamento: $("#filtro_numero_faturamento").val().trim(),
        entrada_de: $("#filtro_entrada_de").val().trim(), entrada_ate: $("#filtro_entrada_ate").val().trim(),
        saida_de: $("#filtro_saida_de").val().trim(), saida_ate: $("#filtro_saida_ate").val().trim(),
    };
}
const textosBusca = () => ({ vendedor_texto: $("#filtro_vendedor_texto").val(), cliente_texto: $("#filtro_cliente_texto").val(), fornecedor_texto: $("#filtro_fornecedor_texto").val() });
function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltros(), ...textosBusca() })); } catch (e) { /* armazenamento indisponível */ }
}

/** Quantos "mais filtros" fogem do padrão (badge do botão). */
function contarMaisFiltros() {
    const f = lerFiltros();
    const n = [f.cliente, f.fornecedor, f.numero_faturamento, f.entrada_de, f.entrada_ate, f.saida_de, f.saida_ate].filter(Boolean).length
        + (marcados("#filtro_tipos").length < Object.keys(tela.tipos_documento).length ? 1 : 0)
        + (marcados("#filtro_movimentos").length < Object.keys(tela.movimentos).length ? 1 : 0);
    $("#qtd_mais_filtros").text(n).toggleClass("d-none", !n);
}

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [`Vendedor: ${$("#filtro_vendedor_texto").val() || "todos"}`, `Empresa: ${$("#filtro_empresa option:selected").text()}`,
        `${tela.datas[f.data] || "Data"} de ${dataBr(f.de)} até ${dataBr(f.ate)}`, tela.aceites[f.aceite] || ""];
    if (marcados("#filtro_tipos").length < Object.keys(tela.tipos_documento).length) partes.push(`Tipos: ${marcados("#filtro_tipos").map((t) => tela.tipos_documento[t]).join(", ") || "nenhum"}`);
    if (marcados("#filtro_movimentos").length === 1) partes.push(`Só ${tela.movimentos[marcados("#filtro_movimentos")[0]].toLowerCase()}s`);
    if (f.cliente) partes.push(`Cliente: ${$("#filtro_cliente_texto").val()}`);
    if (f.fornecedor) partes.push(`Fornecedor: ${$("#filtro_fornecedor_texto").val()}`);
    if (f.numero_faturamento) partes.push(`Faturamento ${f.numero_faturamento}`);
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    return partes.filter(Boolean).join(" · ");
}

function montarOpcoes(salvo) {
    const padrao = periodoPadrao();
    $("#filtro_empresa").html(`<option value="">Todas</option>${tela.empresas.map((e) => `<option value="${escapar(e.codigo)}">${escapar(e.texto)}</option>`).join("")}`).val(salvo.empresa || "");
    $("#filtro_data").html(Object.entries(tela.datas).map(([v, t]) => `<option value="${v}">${escapar(t.replace(/^Data d[oa] /, "").replace(/^./, (c) => c.toUpperCase()))}</option>`).join("")).val(salvo.data || "faturamento");
    $("#filtro_aceite").html(Object.entries(tela.aceites).map(([v, t]) => `<option value="${v}">${escapar(t)}</option>`).join("")).val(salvo.aceite || "S");
    const caixas = (id, opcoes, salvos) => $(id).html(Object.entries(opcoes).map(([v, t]) => `
        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input filtro-mais" id="${id.slice(1)}_${v}" value="${v}" ${!salvos || salvos === "-" || salvos.split(",").includes(v) ? "checked" : ""}>
        <label class="custom-control-label" for="${id.slice(1)}_${v}">${escapar(t)}</label></div>`).join(""));
    caixas("#filtro_tipos", tela.tipos_documento, salvo.tipos && salvo.tipos !== "-" ? salvo.tipos : "");
    caixas("#filtro_movimentos", tela.movimentos, salvo.movimentos && salvo.movimentos !== "-" ? salvo.movimentos : "");
    $("#filtro_de").val(salvo.de || padrao.de);
    $("#filtro_ate").val(salvo.ate || padrao.ate);
    $("#filtro_texto").val(salvo.texto || "");
    ["cliente", "fornecedor"].forEach((c) => { $(`#filtro_${c}`).val(salvo[c] || ""); $(`#filtro_${c}_texto`).val(salvo[c] ? salvo[`${c}_texto`] || salvo[c] : ""); });
    ["numero_faturamento", "entrada_de", "entrada_ate", "saida_de", "saida_ate"].forEach((c) => $(`#filtro_${c}`).val(salvo[c] || ""));
    if (tela.pode.outros_vendedores) {
        $("#filtro_vendedor").val(salvo.vendedor || "");
        $("#filtro_vendedor_texto").val(salvo.vendedor ? salvo.vendedor_texto || salvo.vendedor : "");
    } else {
        // Sem a 464.10 o vendedor é sempre o próprio usuário, como o desktop
        $("#filtro_vendedor").val(tela.usuario.codigo);
        $("#filtro_vendedor_texto").val(`${tela.usuario.codigo} - ${tela.usuario.apelido || ""}`);
        $("#btnBuscarVendedor, #btnTodosVendedores").addClass("d-none");
    }
    contarMaisFiltros();
}

/** Cartão do vendedor: saldo atual (cad_vend) e o uso do limite negativo, como a barra do desktop. */
function mostrarVendedor(v) {
    $("#card_vendedor").toggleClass("d-none", !v);
    if (!v) return;
    $("#vendedor_nome").text(`${v.codigo} - ${v.apelido}`);
    $("#vendedor_saldo").html(`<span class="${v.saldo < 0 ? "saldo-negativo" : ""}">${moeda(v.saldo)}</span>`);
    if (!v.limite) { $("#vendedor_limite").html('<div class="small text-muted">Sem limite negativo definido no cadastro do vendedor.</div>'); return; }
    const usado = v.saldo < 0 ? Math.abs(v.saldo) : 0;
    const pct = Math.min(100, Math.round((usado / v.limite) * 100));
    $("#vendedor_limite").html(`
        <div class="d-flex justify-content-between small"><span class="text-muted">Limite negativo utilizado</span><span>${moeda(usado)} de ${moeda(v.limite)} (${pct}%)</span></div>
        <div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Limite negativo utilizado">
            <div class="progress-bar ${pct <= 50 ? "bg-warning" : "bg-danger"}" style="width:${pct}%"></div></div>`);
}

function mostrarResumo(r) {
    $("#resumo_filtros").text(`${r.total.toLocaleString("pt-BR")} lançamento${r.total === 1 ? "" : "s"}`);
    const anterior = new Date(`${r.filtros.de}T12:00:00`); anterior.setDate(anterior.getDate() - 1);
    $("#saldo_anterior_data").text(`até ${anterior.toLocaleDateString("pt-BR")}`);
    $("#saldo_anterior").html(`<span class="${r.saldo_anterior < 0 ? "saldo-negativo" : ""}">${moeda(r.saldo_anterior)}</span>`);
    $("#total_creditos").text(moeda(r.totais.creditos));
    $("#total_debitos").text(moeda(r.totais.debitos));
    $("#saldo_final").html(`<span class="${r.totais.saldo_final < 0 ? "saldo-negativo" : ""}">${moeda(r.totais.saldo_final)}</span>`);
    if (r.filtros.de !== $("#filtro_de").val()) {
        $("#filtro_de").val(r.filtros.de);
        toastr["info"](`Você pode consultar até ${dataBr(r.filtros.data_minima)} (prazo da conta corrente no seu cadastro).`);
    }
    mostrarVendedor(r.vendedor);
}

function mostrarFalha(r) {
    $("#resumo_filtros").text("");
    mostrarVendedor(null);
    avisarErroApi(r, "Conta Corrente do Vendedor");
}

/** Modal de busca dos vendedores que o usuário pode ver (endpoint da tela, já restrito ao departamento). */
function escolherVendedor(aoEscolher, { aoLimpar = null } = {}) {
    abrirBusca({
        titulo: "Selecionar vendedor", endpoint: "/conta_corrente_vendedor/vendedores", params: { ativo: "S" }, placeholder: "Nome, apelido ou código",
        item: itemColaborador, aoSelecionar: (r) => aoEscolher({ codigo: r.codigo, texto: textoColaborador(r) }), aoLimpar,
    });
}

$(async function () {
    const [opcoes, colunasGrid] = await Promise.all([consultarApi("/conta_corrente_vendedor/filtros"), carregarColunasGrid("conta_corrente_vendedor")]);
    if (!opcoes.ok) { avisarErroApi(opcoes, "Conta Corrente do Vendedor"); return; }
    tela = { ...tela, ...opcoes.dados.tela };
    const pode = tela.pode;
    montarOpcoes(lerSalvo());
    $("#btnNovo").toggleClass("d-none", !pode.lancamento_direto);
    const selecionavel = pode.aceitar || pode.verificacao_financeira;
    $('.btn-acao-lote[data-acao="aceitar"], .btn-acao-lote[data-acao="estornar_aceite"]').toggleClass("d-none", !pode.aceitar);
    $('.btn-acao-lote[data-acao="verificar"], .btn-acao-lote[data-acao="estornar_verificacao"]').toggleClass("d-none", !pode.verificacao_financeira);

    let tabela = null;
    const avancado = await ligarFiltroAvancado({ tela: "conta_corrente_vendedor", recurso: "/conta_corrente_vendedor", singular: "lançamento", plural: "lançamentos", filtros: lerFiltros, aoAplicar: () => recarregar() });
    const filtrosDaGrid = () => ({ ...lerFiltros(), ...avancado.parametros() });
    const selecionados = () => (tabela && selecionavel ? tabela.column(0).checkboxes.selected().toArray().map(Number) : []);
    const atualizarSelecao = () => {
        const sel = selecionados();
        $("#barra_selecao").toggleClass("d-none", !sel.length).toggleClass("d-flex", !!sel.length);
        $("#resumo_selecao").text(`${sel.length} lançamento${sel.length === 1 ? "" : "s"} marcado${sel.length === 1 ? "" : "s"}`);
    };
    const recarregar = () => { guardarFiltros(); avancado.guardar(); contarMaisFiltros(); if (tabela) tabela.ajax.reload(null, false); };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela } = criarListagem({
            getFiltros: filtrosDaGrid, modoData: () => $("#filtro_data").val(), selecionavel, colunas: colunasEscolhidas(colunasGrid),
            aoCarregar: (r) => { mostrarResumo(r); atualizarSelecao(); }, aoFalhar: mostrarFalha, consultar: consultarApi,
        }));
        if (selecionavel) tabela.on("select deselect draw", atualizarSelecao);
    };
    montarGrid();
    $("#grid-lista").on("change", "#datatable-conta-corrente input[type=checkbox]", () => setTimeout(atualizarSelecao));
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "conta_corrente_vendedor", estado: colunasGrid, aoAplicar: montarGrid }));

    const previa = criarPrevia({ pode: () => pode, consultar: consultarApi });
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-conta-corrente", tabela: () => tabela, abrir: (id) => previa.abrir(id) });

    const aposGravar = () => {
        if (selecionavel) tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
        if (previa.aberto() && previa.atual()) previa.abrir(previa.atual());
    };
    const lancamento = criarLancamento({ opcoes: () => tela, escolherVendedor, aoGravar: aposGravar });
    $("#btnNovo").on("click", () => lancamento.abrirFormulario());
    $(".btn-acao-lote").on("click", function () { lancamento.aplicarAcao($(this).data("acao"), selecionados()); });
    $("#btnDesmarcar").on("click", () => { tabela.column(0).checkboxes.deselectAll(); atualizarSelecao(); });
    $(document).on("click", "[data-acao-lancamento]", async function () {
        const acao = $(this).data("acao-lancamento");
        const id = Number($(this).data("codigo"));
        if (acao !== "alterar" && acao !== "excluir") { lancamento.aplicarAcao(acao, [id]); return; }
        const r = await consultarApi(`/conta_corrente_vendedor/${id}`);
        if (!r.ok) { avisarErroApi(r, "Lançamento"); return; }
        const registro = { ...registros.get(String(id)), ...r.dados.lancamento };
        if (acao === "alterar") lancamento.abrirFormulario(registro); else lancamento.excluir(registro);
    });

    // Filtros
    $(".filtro-recarrega").on("change", () => {
        if ($("#filtro_de").val() && $("#filtro_ate").val() && $("#filtro_de").val() > $("#filtro_ate").val()) { toastr["warning"]("A data inicial é maior que a final."); return; }
        if (!$("#filtro_de").val() || !$("#filtro_ate").val()) return;
        recarregar();
    });
    $("#mais_filtros").on("change", ".filtro-mais", recarregar);
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $("#btnBuscarVendedor").on("click", () => escolherVendedor((v) => { $("#filtro_vendedor").val(v.codigo); $("#filtro_vendedor_texto").val(v.texto); recarregar(); }));
    $("#btnTodosVendedores").on("click", () => { $("#filtro_vendedor").val(""); $("#filtro_vendedor_texto").val(""); recarregar(); });
    $("#btnBuscarCliente").on("click", () => buscarCliente({ aoSelecionar: (r) => { $("#filtro_cliente").val(r.codigo); $("#filtro_cliente_texto").val(textoCliente(r)); recarregar(); } }));
    $("#btnBuscarFornecedor").on("click", () => buscarFornecedor({ aoSelecionar: (r) => { $("#filtro_fornecedor").val(r.codigo); $("#filtro_fornecedor_texto").val(textoFornecedor(r)); recarregar(); } }));
    $(".btn-limpar-busca").on("click", function () { const c = $(this).data("campo"); $(`#filtro_${c}`).val(""); $(`#filtro_${c}_texto`).val(""); recarregar(); });
    $("#btnLimparFiltros").on("click", () => {
        try { sessionStorage.removeItem(CHAVE_FILTROS); } catch (e) { /* armazenamento indisponível */ }
        avancado.limpar();
        montarOpcoes({});
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [, direcao] = tabela.order()[0] || [0, "asc"];
        const params = new URLSearchParams({ ...lerFiltros(), ...avancado.parametros({ comTexto: true }), direcao, descricao_filtros: descreverFiltros() });
        abrirExportacao({ url: `${window.base_url || ""}/general/seller_current_account/exportar/${formato}?${params}`, formato, tabela, titulo: "Conta Corrente do Vendedor" });
    });
});
