import { criarListagem, registros, qtd } from "./utils/listagem.js";
import { criarPrevia } from "./utils/previa.js";
import { criarLancamento } from "./utils/lancamento.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { itemColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Venda e Faturamento > Vendas > Controle de Sucata (TFrmConsultaControleSucata do desktop): extrato da sucata por
 * cliente com o saldo anterior e o saldo corrido em quantidade, os filtros do desktop, a prévia com os itens, as notas e
 * o financeiro, o lançamento direto, a alteração de vencimento e o aceite em lote, o filtro avançado e os filtros
 * salvos. Permissões 718 (e 464.10): sem elas os botões continuam visíveis e o clique mostra o aviso (data-aviso-* da
 * .tela e bloqueio_permissao na view); a API confere de novo.
 */

const CHAVE_FILTROS = "controle_sucata_filtros";
const CHAVE_AVANCADO = "controle_sucata_filtro_avancado";
const FAIXAS = ["valor_entrada", "valor_saida", "qtd_entrada", "qtd_saida"];
let filtroAvancado = null;
let tela = { empresas: [], tipos_documento: {}, movimentos: {}, aceites: {}, datas: {}, usuario: {}, pode: {}, cotacao: null };

const p2 = (n) => String(n).padStart(2, "0");
const isoLocal = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
const periodoPadrao = () => { const h = new Date(); return { de: isoLocal(new Date(h.getFullYear(), h.getMonth(), 1)), ate: isoLocal(h) }; };
const lerSalvo = (chave = CHAVE_FILTROS) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null") || {}; } catch (e) { return {}; } };
const marcados = (sel) => $(`${sel} input:checked`).map((i, el) => el.value).get();

function lerFiltros({ comAvancado = true } = {}) {
    const f = {
        cliente: $("#filtro_cliente").val(), vendedor: $("#filtro_vendedor").val(), empresa: $("#filtro_empresa").val(), data: $("#filtro_data").val(),
        de: $("#filtro_de").val(), ate: $("#filtro_ate").val(), aceite: $("#filtro_aceite").val(), texto: $("#filtro_texto").val().trim(),
        tipos: marcados("#filtro_tipos").join(",") || "-", movimentos: marcados("#filtro_movimentos").join(",") || "-",
        numero_faturamento: $("#filtro_numero_faturamento").val().trim(),
    };
    FAIXAS.forEach((c) => { f[`${c}_de`] = $(`#filtro_${c}_de`).val().trim(); f[`${c}_ate`] = $(`#filtro_${c}_ate`).val().trim(); });
    const avancado = comAvancado && filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltros({ comAvancado: false }), cliente_texto: $("#filtro_cliente_texto").val(), vendedor_texto: $("#filtro_vendedor_texto").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
function contarMaisFiltros() {
    const f = lerFiltros();
    const n = [f.numero_faturamento, ...FAIXAS.flatMap((c) => [f[`${c}_de`], f[`${c}_ate`]])].filter(Boolean).length
        + (marcados("#filtro_tipos").length < Object.keys(tela.tipos_documento).length ? 1 : 0)
        + (marcados("#filtro_movimentos").length < Object.keys(tela.movimentos).length ? 1 : 0);
    $("#qtd_mais_filtros").text(n).toggleClass("d-none", !n);
}
function descreverFiltros() {
    const f = lerFiltros();
    const partes = [`Cliente: ${$("#filtro_cliente_texto").val() || "todos"}`, `Vendedor: ${$("#filtro_vendedor_texto").val() || "todos"}`,
        `Empresa: ${$("#filtro_empresa option:selected").text()}`, `${tela.datas[f.data]} de ${dataBr(f.de)} até ${dataBr(f.ate)}`, `Aceite: ${tela.aceites[f.aceite]}`];
    if (marcados("#filtro_tipos").length === 1) partes.push(tela.tipos_documento[marcados("#filtro_tipos")[0]]);
    if (marcados("#filtro_movimentos").length === 1) partes.push(`Só ${tela.movimentos[marcados("#filtro_movimentos")[0]].toLowerCase()}s`);
    if (f.numero_faturamento) partes.push(`Faturamento ${f.numero_faturamento}`);
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    return partes.join(" · ");
}

function montarOpcoes(salvo) {
    const padrao = periodoPadrao();
    $("#filtro_empresa").html(`<option value="">Todas</option>${tela.empresas.map((e) => `<option value="${escapar(e.codigo)}">${escapar(e.texto)}</option>`).join("")}`).val(salvo.empresa || "");
    $("#filtro_data").html(Object.entries(tela.datas).map(([v, t]) => `<option value="${v}">${escapar(t)}</option>`).join("")).val(salvo.data || "vencimento");
    $("#filtro_aceite").html(Object.entries(tela.aceites).map(([v, t]) => `<option value="${v}">${escapar(t)}</option>`).join("")).val(salvo.aceite || "todos");
    const caixas = (id, opcoes, salvos) => $(id).html(Object.entries(opcoes).map(([v, t]) => `
        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input filtro-mais" id="${id.slice(1)}_${v}" value="${v}" ${!salvos || salvos.split(",").includes(v) ? "checked" : ""}>
        <label class="custom-control-label" for="${id.slice(1)}_${v}">${escapar(t)}</label></div>`).join(""));
    caixas("#filtro_tipos", tela.tipos_documento, salvo.tipos && salvo.tipos !== "-" ? salvo.tipos : "");
    caixas("#filtro_movimentos", tela.movimentos, salvo.movimentos && salvo.movimentos !== "-" ? salvo.movimentos : "");
    $("#filtro_de").val(salvo.de || padrao.de);
    $("#filtro_ate").val(salvo.ate || padrao.ate);
    $("#filtro_texto").val(salvo.texto || "");
    $("#filtro_numero_faturamento").val(salvo.numero_faturamento || "");
    FAIXAS.forEach((c) => { $(`#filtro_${c}_de`).val(salvo[`${c}_de`] || ""); $(`#filtro_${c}_ate`).val(salvo[`${c}_ate`] || ""); });
    $("#filtro_cliente").val(salvo.cliente || "");
    $("#filtro_cliente_texto").val(salvo.cliente ? salvo.cliente_texto || salvo.cliente : "");
    if (tela.pode.outros_vendedores) {
        $("#filtro_vendedor").val(salvo.vendedor || "");
        $("#filtro_vendedor_texto").val(salvo.vendedor ? salvo.vendedor_texto || salvo.vendedor : "");
    } else {
        // Sem a 464.10 o vendedor é o próprio usuário, como o filtro do desktop (os botões mostram o aviso da permissão)
        $("#filtro_vendedor").val(tela.usuario.codigo);
        $("#filtro_vendedor_texto").val(`${tela.usuario.codigo} - ${tela.usuario.apelido || ""}`);
    }
    $("#cotacao_atual").text(tela.cotacao ? `Cotação de ${dataBr(tela.cotacao.data)}: ${moeda(tela.cotacao.valor)}` : "Sem cotação de sucata cadastrada");
    contarMaisFiltros();
}

function mostrarResumo(r) {
    $("#resumo_filtros").text(`${r.total.toLocaleString("pt-BR")} lançamento${r.total === 1 ? "" : "s"}`);
    const anterior = new Date(`${r.filtros.de}T12:00:00`); anterior.setDate(anterior.getDate() - 1);
    $("#saldo_anterior_data").text(`até ${anterior.toLocaleDateString("pt-BR")}`);
    $("#saldo_anterior").html(`<span class="${r.saldo_anterior < 0 ? "saldo-negativo" : ""}">${qtd(r.saldo_anterior)}</span>`);
    $("#total_creditos").text(`${qtd(r.totais.qtd_creditos)} (${moeda(r.totais.valor_creditos)})`);
    $("#total_debitos").text(`${qtd(r.totais.qtd_debitos)} (${moeda(r.totais.valor_debitos)})`);
    $("#saldo_final").html(`<span class="${r.totais.saldo_final < 0 ? "saldo-negativo" : ""}">${qtd(r.totais.saldo_final)}</span>`);
    if (r.filtros.de !== $("#filtro_de").val()) {
        $("#filtro_de").val(r.filtros.de);
        toastr["info"](`Você pode consultar até ${dataBr(r.filtros.data_minima)} (prazo no seu cadastro).`);
    }
}

function escolherVendedor(aoEscolher, { para = "" } = {}) {
    abrirBusca({
        titulo: "Selecionar vendedor", endpoint: "/controle_sucata/vendedores", params: { ativo: "S", para }, placeholder: "Nome, apelido ou código",
        item: itemColaborador, aoSelecionar: (r) => aoEscolher({ codigo: r.codigo, texto: textoColaborador(r) }),
    });
}
const escolherCliente = (aoEscolher) => buscarCliente({ aoSelecionar: (r) => aoEscolher({ codigo: r.codigo, texto: textoCliente(r) }) });

$(async function () {
    let tabela = null;
    const recarregar = () => { guardarFiltros(); contarMaisFiltros(); if (tabela) tabela.ajax.reload(null, false); };
    filtroAvancado = criarFiltroAvancado({
        tela: "controle_sucata",
        catalogo: "/controle_sucata/filtros",
        nomeSingular: "lançamento",
        nomePlural: "lançamentos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => consultarApi("/controle_sucata/", { ...lerFiltros({ comAvancado: false }), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r.ok && r.dados && r.dados.total !== undefined ? Number(r.dados.total) : null)),
        aoAplicar: recarregar,
    });
    const [opcoes, colunasGrid] = await Promise.all([
        consultarApi("/controle_sucata/filtros"), carregarColunasGrid("controle_sucata"), filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)),
    ]);
    if (!opcoes.ok) { avisarErroApi(opcoes, "Controle de Sucata"); return; }
    tela = { ...tela, ...opcoes.dados.tela };
    montarOpcoes(lerSalvo());
    // Caixa de seleção sempre na 1ª coluna (o aceite em lote sem a 718.08 mostra o aviso da permissão)
    const selecionavel = true;

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(Number) : []);
    const atualizarSelecao = () => {
        const sel = selecionados();
        $("#barra_selecao").toggleClass("d-none", !sel.length).toggleClass("d-flex", !!sel.length);
        $("#resumo_selecao").text(`${sel.length} lançamento${sel.length === 1 ? "" : "s"} marcado${sel.length === 1 ? "" : "s"}`);
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela } = criarListagem({
            getFiltros: lerFiltros, modoData: () => $("#filtro_data").val(), selecionavel, colunas: colunasEscolhidas(colunasGrid), consultar: consultarApi,
            aoCarregar: (r) => { mostrarResumo(r); atualizarSelecao(); }, aoFalhar: (r) => { $("#resumo_filtros").text(""); avisarErroApi(r, "Controle de Sucata"); },
        }));
        tabela.on("select deselect draw", atualizarSelecao);
    };
    montarGrid();
    $("#grid-lista").on("change", "#datatable-sucata input[type=checkbox]", () => setTimeout(atualizarSelecao));
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "controle_sucata", estado: colunasGrid, aoAplicar: montarGrid }));

    const previa = criarPrevia({ consultar: consultarApi });
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-sucata", tabela: () => tabela, abrir: (id) => previa.abrir(id) });
    const aposGravar = () => {
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
        if (previa.aberto() && previa.atual()) previa.abrir(previa.atual());
    };
    const lancamento = criarLancamento({ opcoes: () => tela, escolherCliente, escolherVendedor, aoGravar: aposGravar });
    $("#btnNovo").on("click", () => lancamento.abrirFormulario());
    $(".btn-acao-lote").on("click", function () { lancamento.aplicarAcao($(this).data("acao"), selecionados()); });
    $("#btnDesmarcar").on("click", () => { tabela.column(0).checkboxes.deselectAll(); atualizarSelecao(); });
    $(document).on("click", "[data-acao-lancamento]", async function () {
        const acao = $(this).data("acao-lancamento");
        const id = Number($(this).data("codigo"));
        if (acao === "aceitar" || acao === "estornar_aceite") { lancamento.aplicarAcao(acao, [id]); return; }
        const r = await consultarApi(`/controle_sucata/${id}`);
        if (!r.ok) { avisarErroApi(r, "Lançamento"); return; }
        const registro = { ...registros.get(String(id)), ...r.dados.lancamento };
        if (acao === "alterar") lancamento.abrirFormulario(registro);
        else if (acao === "excluir") lancamento.excluir(registro);
        else if (acao === "alterar_vencimento") lancamento.alterarVencimento(registro);
    });

    $(".filtro-recarrega").on("change", () => {
        if (!$("#filtro_de").val() || !$("#filtro_ate").val()) return;
        if ($("#filtro_de").val() > $("#filtro_ate").val()) { toastr["warning"]("A data inicial é maior que a final."); return; }
        recarregar();
    });
    $("#mais_filtros").on("change", ".filtro-mais", recarregar);
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $("#btnBuscarCliente").on("click", () => escolherCliente((c) => { $("#filtro_cliente").val(c.codigo); $("#filtro_cliente_texto").val(c.texto); recarregar(); }));
    $("#btnBuscarVendedor").on("click", () => escolherVendedor((v) => { $("#filtro_vendedor").val(v.codigo); $("#filtro_vendedor_texto").val(v.texto); recarregar(); }));
    $(".btn-limpar-busca").on("click", function () { const c = $(this).data("campo"); $(`#filtro_${c}`).val(""); $(`#filtro_${c}_texto`).val(""); recarregar(); });
    $("#btnLimparFiltros").on("click", () => {
        try { sessionStorage.removeItem(CHAVE_FILTROS); sessionStorage.removeItem(CHAVE_AVANCADO); } catch (e) { /* armazenamento indisponível */ }
        filtroAvancado.limpar();
        montarOpcoes({});
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [, direcao] = tabela.order()[0] || [0, "asc"];
        const filtros = lerFiltros();
        const params = new URLSearchParams({ ...filtros, direcao, descricao_filtros: descreverFiltros() });
        if (filtros.avancado) params.set("avancado_texto", filtroAvancado.descricao());
        // Relatório por cliente: clientes em ordem alfabética, cada um com o seu saldo
        if ($(this).data("agrupar")) params.set("agrupar", $(this).data("agrupar"));
        abrirExportacao({ url: `${window.base_url || ""}/general/scrap_control/exportar/${formato}?${params}`, formato, tabela, titulo: "Controle de Sucata" });
    });
});
