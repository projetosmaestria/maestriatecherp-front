import { criarListagem, definirCasas } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { escapar, base, qtd, moeda } from "../../helpers/acoes_registro.js";
import { executar } from "./utils/acoes.js";

/*
 * Vendas > Relatórios gerenciais > Produtos pendentes (desktop VENDAS/RelProdVendidos.pas, permissão 025): listagem no
 * padrão das telas (filtros na tela e "Mais filtros", agrupamento, filtro avançado, colunas, seleção, exportação e Mais
 * ações). A lista, o estoque e o atendimento vêm prontos da API (/produtos_pendentes).
 */

const CHAVE_FILTROS = "produtos_pendentes_filtros";
const CHAVE_AVANCADO = "produtos_pendentes_filtro_avancado";
const hoje = () => new Date().toLocaleDateString("sv-SE");
const inicioMes = () => `${hoje().slice(0, 8)}01`;
// Como no desktop: período pela data de finalização do pedido, do dia 1º do mês até hoje
const padrao = () => ({
    texto: "", agrupar: "pedido", atendimento: "", tipo_data: "pedido", data_inicial: inicioMes(), data_final: hoje(), situacoes: [],
    cliente: "", cliente_nome: "", vendedor: "", filial: "", setor: "", transportadora: "", transportadora_nome: "",
    ult_fornecedor: "", ult_fornecedor_nome: "", grupo: [], marca: [], destacados: "mostrar",
});
const MAIS_FILTROS = ["filial", "setor", "transportadora", "ult_fornecedor", "grupo", "marca"];
let filtroAvancado = null;
let opcoes = null;

const lista = (id) => ($(id).val() || []).map(String);
const textoSelecionado = (id) => $(`${id} option:selected`).map(function () { return $(this).text(); }).get().join(", ");

function lerFiltrosTela() {
    return {
        texto: $("#filtro_texto").val().trim(),
        agrupar: $("#filtro_agrupar").val() || "pedido",
        atendimento: $("#filtro_atendimento").val() || "",
        tipo_data: $("#filtro_tipo_data").val() || "pedido",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        situacoes: lista("#filtro_situacoes"),
        cliente: $("#filtro_cliente").val() || "",
        cliente_nome: $("#filtro_cliente").val() ? $("#filtro_cliente_texto").text() : "",
        vendedor: $("#filtro_vendedor").val() || "",
        filial: $("#filtro_filial").val() || "",
        setor: $("#filtro_setor").val() || "",
        transportadora: $("#filtro_transportadora").val() || "",
        transportadora_nome: $("#filtro_transportadora").val() ? $("#filtro_transportadora_texto").text() : "",
        ult_fornecedor: $("#filtro_ult_fornecedor").val() || "",
        ult_fornecedor_nome: $("#filtro_ult_fornecedor").val() ? $("#filtro_ult_fornecedor_texto").text() : "",
        grupo: lista("#filtro_grupo"),
        marca: lista("#filtro_marca"),
        destacados: $("#filtro_destacados").val() || "mostrar",
    };
}

/** Parâmetros da API (listas viram "1,2"). */
function parametros(f = lerFiltrosTela(), comAvancado = true) {
    const p = {
        texto: f.texto, agrupar: f.agrupar, atendimento: f.atendimento, tipo_data: f.tipo_data, data_inicial: f.data_inicial, data_final: f.data_final,
        situacoes: f.situacoes.join(","), cliente: f.cliente, vendedor: f.vendedor, filial: f.filial, setor: f.setor, transportadora: f.transportadora,
        ult_fornecedor: f.ult_fornecedor, grupo: f.grupo.join(","), marca: f.marca.join(","), destacados: f.destacados,
    };
    const avancado = comAvancado && filtroAvancado && filtroAvancado.definicao();
    if (avancado) p.avancado = JSON.stringify(avancado);
    return p;
}

function definirEscolha(campo, codigo, texto, vazio) {
    $(`#filtro_${campo}`).val(codigo || "");
    $(`#filtro_${campo}_texto`).text(codigo ? texto : vazio);
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_agrupar").val(f.agrupar || "pedido");
    $("#filtro_atendimento").val(f.atendimento || "");
    $("#filtro_tipo_data").val(f.tipo_data || "pedido");
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    $("#filtro_situacoes").val(f.situacoes || []).trigger("change.select2");
    definirEscolha("cliente", f.cliente, f.cliente_nome, "Todos");
    $("#filtro_vendedor").val(f.vendedor || "");
    $("#filtro_filial").val(f.filial || "");
    $("#filtro_setor").val(f.setor || "");
    definirEscolha("transportadora", f.transportadora, f.transportadora_nome, "Todas");
    definirEscolha("ult_fornecedor", f.ult_fornecedor, f.ult_fornecedor_nome, "Todos");
    $("#filtro_grupo").val(f.grupo || []).trigger("change.select2");
    $("#filtro_marca").val(f.marca || []).trigger("change.select2");
    $("#filtro_destacados").val(f.destacados || "mostrar");
    contarMaisFiltros();
}

/** Quantos filtros do painel "Mais filtros" estão em uso (no botão, para não ficarem esquecidos com o painel fechado). */
function contarMaisFiltros() {
    const f = lerFiltrosTela();
    const n = MAIS_FILTROS.filter((k) => (Array.isArray(f[k]) ? f[k].length : f[k])).length + (f.destacados !== "mostrar" ? 1 : 0);
    $(".mf-qtd").text(n || "").toggleClass("d-none", !n);
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function descreverFiltros(total, resposta) {
    const f = lerFiltrosTela();
    const casas = (opcoes && opcoes.casas) || { quantidade: 3 };
    const partes = [];
    if (opcoes && opcoes.agrupamentos) partes.push(`por ${String(opcoes.agrupamentos[f.agrupar] || "").toLowerCase()}`);
    if (f.data_inicial || f.data_final) partes.push(`${String((opcoes && opcoes.tipos_data[f.tipo_data]) || "").toLowerCase()} ${f.data_inicial ? `de ${dataBr(f.data_inicial)}` : ""} ${f.data_final ? `até ${dataBr(f.data_final)}` : ""}`.trim());
    if (f.situacoes.length) partes.push(textoSelecionado("#filtro_situacoes"));
    if (f.atendimento) partes.push(textoSelecionado("#filtro_atendimento").toLowerCase());
    if (f.cliente) partes.push(`cliente ${f.cliente_nome}`);
    if (f.vendedor) partes.push(`vendedor ${textoSelecionado("#filtro_vendedor")}`);
    if (f.filial) partes.push(textoSelecionado("#filtro_filial"));
    if (f.setor) partes.push(`setor ${textoSelecionado("#filtro_setor")}`);
    if (f.transportadora) partes.push(`transportadora ${f.transportadora_nome}`);
    if (f.ult_fornecedor) partes.push(`últ. fornecedor ${f.ult_fornecedor_nome}`);
    if (f.grupo.length) partes.push(`${f.grupo.length} ${f.grupo.length === 1 ? "grupo" : "grupos"}`);
    if (f.marca.length) partes.push(`${f.marca.length} ${f.marca.length === 1 ? "marca" : "marcas"}`);
    if (f.destacados !== "mostrar") partes.push(textoSelecionado("#filtro_destacados").toLowerCase());
    if (f.texto) partes.push(`"${f.texto}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    const nome = f.agrupar === "produto" ? ["produto", "produtos"] : ["item", "itens"];
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? nome[0] : nome[1]} · ${partes.join(" · ")}`);

    // Totais de tudo o que está filtrado (não só da página)
    const t = resposta && resposta.totais;
    if (!t || !t.linhas) { $("#totais_pendentes").html(""); return; }
    const verCustos = resposta.contexto && resposta.contexto.ver_custos;
    const setores = resposta.contexto && resposta.contexto.setores ? resposta.contexto.setores.map((s) => s.nome).join(", ") : "";
    $("#totais_pendentes").html([
        `<span>Pendente: <b>${qtd(t.pendente, casas.quantidade)}</b></span>`,
        `<span>Estoque atende: <b>${qtd(t.atendivel, casas.quantidade)}</b></span>`,
        `<span title="Estoque dos produtos listados, cada produto contado uma vez">Estoque: <b>${qtd(t.estoque, casas.quantidade)}</b> <span class="grid-subtitulo">(${t.produtos.toLocaleString("pt-BR")} ${t.produtos === 1 ? "produto" : "produtos"})</span></span>`,
        verCustos && t.custo_total !== null ? `<span title="Pendente × último custo">Custo do pendente: <b>${moeda(t.custo_total)}</b></span>` : "",
        setores ? `<span class="grid-subtitulo" title="Setores somados no estoque">Setores: ${escapar(setores)}</span>` : "",
    ].filter(Boolean).join(""));
}

async function carregarOpcoes() {
    const [o, catalogo] = await Promise.all([api_get("/produtos_pendentes/opcoes", {}).catch(() => null), api_get("/produtos_pendentes/filtros", {}).catch(() => null)]);
    opcoes = o || { setores: [], empresas: [], vendedores: [], situacoes: {}, tipos_data: {}, atendimentos: {}, agrupamentos: {}, destacados: {}, casas: { quantidade: 3, unitario: 2 }, rotulos: {} };
    definirCasas(opcoes.casas);
    const opcoesDe = (mapa) => Object.entries(mapa || {}).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join("");
    $("#filtro_agrupar").html(opcoesDe(opcoes.agrupamentos));
    $("#filtro_atendimento").append(opcoesDe(opcoes.atendimentos));
    $("#filtro_tipo_data").html(opcoesDe(opcoes.tipos_data));
    $("#filtro_situacoes").html(opcoesDe(opcoes.situacoes));
    $("#filtro_destacados").html(opcoesDe(opcoes.destacados));
    $("#filtro_vendedor").append(opcoes.vendedores.map((v) => `<option value="${v.codigo}">${escapar(v.nome)}</option>`).join(""));
    $("#filtro_filial").append(opcoes.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.nome)}</option>`).join(""));
    const variasEmpresas = opcoes.setores.some((s) => s.filial !== (opcoes.setores[0] || {}).filial);
    $("#filtro_setor").append(opcoes.setores.map((s) => `<option value="${s.codigo}">${escapar(s.nome)}${variasEmpresas ? ` (${escapar(s.empresa)})` : ""}${s.estoque_atual ? "" : " · fora do estoque atual"}</option>`).join(""));
    if (opcoes.rotulos && opcoes.rotulos.marca) $("#rotulo_marca").text(opcoes.rotulos.marca);
    const campo = (nome) => ((catalogo && catalogo.campos) || []).find((c) => c.campo === nome);
    for (const [id, nome] of [["#filtro_grupo", "grupo"], ["#filtro_marca", "marca"]]) {
        const c = campo(nome);
        $(id).html(((c && c.opcoes) || []).map((x) => `<option value="${escapar(x.valor)}">${escapar(x.texto)}</option>`).join(""));
    }
    $("#filtro_situacoes, #filtro_grupo, #filtro_marca").each(function () {
        $(this).select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: $(this).data("placeholder"), closeOnSelect: false });
    });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        contarMaisFiltros();
        if (tabela) tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "produtos_pendentes",
        catalogo: "/produtos_pendentes/filtros",
        nomeSingular: "item",
        nomePlural: "itens",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/produtos_pendentes/", { ...parametros(lerFiltrosTela(), false), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([carregarOpcoes(), filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("produtos_pendentes")]);
    aplicarFiltros({ ...padrao(), ...(lerSalvo(CHAVE_FILTROS) || {}) });

    // Seleção: o menu Exportar mostra quantos estão marcados (a exportação usa só eles)
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);
    const atualizarSelecao = () => {
        const n = selecionados().length;
        $(".qtd-selecionados").text(n ? `(${n})` : "");
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: () => parametros(), aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecao);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "produtos_pendentes", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-pendentes").on("change", "#datatable-pendentes-lista input[type=checkbox]", () => setTimeout(atualizarSelecao));

    let temporizador = null;
    const comPausa = () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); };
    $("#filtro_texto").on("input", comPausa);
    $("#filtro_data_inicial, #filtro_data_final").on("change", comPausa);
    // Trocar o agrupamento muda o que é cada linha: a seleção anterior deixa de valer
    $("#filtro_agrupar").on("change", () => { if (tabela) tabela.column(0).checkboxes.deselectAll(); recarregar(); });
    $("#filtro_atendimento, #filtro_tipo_data, #filtro_situacoes, #filtro_vendedor, #filtro_filial, #filtro_setor, #filtro_grupo, #filtro_marca, #filtro_destacados").on("change", recarregar);

    const ligarBusca = (campo, vazio, abrir) => {
        $(`#filtro_${campo}_buscar, #filtro_${campo}_texto`).on("click", abrir);
        $(`#filtro_${campo}_texto`).on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); } });
    };
    ligarBusca("cliente", "Todos", () => buscarCliente({
        titulo: "Filtrar pelo cliente",
        params: {},
        aoSelecionar: (r) => { definirEscolha("cliente", r.codigo, textoCliente(r), "Todos"); recarregar(); },
        aoLimpar: () => { definirEscolha("cliente", "", "", "Todos"); recarregar(); },
        temValor: () => !!$("#filtro_cliente").val(),
    }));
    ligarBusca("transportadora", "Todas", () => buscarFornecedor({
        titulo: "Filtrar pela transportadora",
        params: {},
        aoSelecionar: (r) => { definirEscolha("transportadora", r.codigo, textoFornecedor(r), "Todas"); recarregar(); },
        aoLimpar: () => { definirEscolha("transportadora", "", "", "Todas"); recarregar(); },
        temValor: () => !!$("#filtro_transportadora").val(),
    }));
    ligarBusca("ult_fornecedor", "Todos", () => buscarFornecedor({
        titulo: "Filtrar pelo último fornecedor do produto",
        params: {},
        aoSelecionar: (r) => { definirEscolha("ult_fornecedor", r.codigo, textoFornecedor(r), "Todos"); recarregar(); },
        aoLimpar: () => { definirEscolha("ult_fornecedor", "", "", "Todos"); recarregar(); },
        temValor: () => !!$("#filtro_ult_fornecedor").val(),
    }));

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });
    // Com algum filtro do painel em uso (voltando à tela), o painel já abre
    if (MAIS_FILTROS.some((k) => { const v = lerFiltrosTela()[k]; return Array.isArray(v) ? v.length : v; })) $("#btnMaisFiltros").trigger("click");

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        if (tabela) tabela.column(0).checkboxes.deselectAll();
        aplicarFiltros(padrao());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Mais ações de uma linha
    $(document).on("click", "[data-acao-pendente]", (e) => {
        e.preventDefault();
        executar(String($(e.currentTarget).data("acao-pendente")), String($(e.currentTarget).data("codigo")), (opcoes && opcoes.casas && opcoes.casas.quantidade) || 3);
    });
    // O link do pedido na grid não marca a linha
    $("#datatable-list-pendentes").on("click", ".pp-abrir-pedido", (e) => e.stopPropagation());

    // Exporta todos os itens dos filtros (ou só os marcados) na ordem da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const f = lerFiltrosTela();
        const filtros = parametros(f);
        const marcados = selecionados();
        const extras = {
            colunas: colunasGrid.atuais.join(","),
            selecionados: marcados.join(","),
            cliente_nome: f.cliente_nome, transportadora_nome: f.transportadora_nome, ult_fornecedor_nome: f.ult_fornecedor_nome,
            vendedor_nome: f.vendedor ? textoSelecionado("#filtro_vendedor") : "", filial_nome: f.filial ? textoSelecionado("#filtro_filial") : "",
            grupo_nome: f.grupo.length ? textoSelecionado("#filtro_grupo") : "", marca_nome: f.marca.length ? textoSelecionado("#filtro_marca") : "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams(Object.fromEntries(Object.entries({ ...filtros, ...extras, ordem: ordenacao[coluna] || "descricao", direcao }).filter(([, v]) => v !== "" && v !== undefined)));
        abrirExportacao({
            url: `${base()}/sales/pending_products/exportar/${formato}?${params}`, formato,
            ...(marcados.length ? { total: marcados.length } : { tabela }), titulo: "Produtos pendentes",
        });
    });

    $("#filtro_texto").trigger("focus");
});
