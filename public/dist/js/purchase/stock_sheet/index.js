import { criarListagem, definirCasas, colunasResumo } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, base, qtd, moeda } from "../../helpers/acoes_registro.js";
import { lembrar, abrirProduto, carregarPrevia, desenharPrevia } from "./utils/previa.js";

/*
 * Compras > Estoque > Planilha do estoque geral (desktop RelEstoqueGeral.pas, permissão 061): estoques (atual, geral,
 * real e inventariado), pedidos, movimentos e vendas do período e o valor do estoque de cada produto, no padrão das
 * telas (filtros na tela e "Mais filtros", filtro avançado, colunas, seleção, prévia do produto e exportação). Com
 * "Agrupar por", a grid mostra o resumo por grupo e o clique num grupo abre os produtos dele. A API (/planilha_estoque)
 * guarda o cálculo por 60 s: trocar ordem, página ou filtros que não mudam o cálculo é rápido.
 */

const CHAVE_FILTROS = "planilha_estoque_filtros";
const CHAVE_AVANCADO = "planilha_estoque_filtro_avancado";
const hoje = () => new Date().toLocaleDateString("sv-SE");
const inicioDoMes = () => `${hoje().slice(0, 8)}01`;
const padrao = () => ({
    texto: "", setores: [], estoque: "todas", tipo_estoque: "atual", agrupar: "nenhum", abrir: "", abrir_nome: "",
    filial: "", unidade: "saida", tabela: "", cadastro: "todos", tipos: [], grupo: [], subgrupo: [], marca: [], categoria: [],
    data_inicial: inicioDoMes(), data_final: hoje(), tipo_mvto: "", somente_movimentados: "", transacoes: [], series: [],
});
// Filtros do painel "Mais filtros" contados no botão (diferentes do padrão)
const MAIS_FILTROS = ["filial", "tipos", "grupo", "subgrupo", "marca", "categoria", "tipo_mvto", "somente_movimentados", "transacoes", "series"];
const LISTAS = ["setores", "tipos", "grupo", "subgrupo", "marca", "categoria", "transacoes", "series"];
let filtroAvancado = null;
let opcoes = null;
let grupoAberto = { chave: "", nome: "" };
// Todos os subgrupos do catálogo (valor "grupo:subgrupo"); a lista da tela mostra só os dos grupos escolhidos.
let subgruposTodos = [];

const lista = (id) => ($(id).val() || []).map(String);
const textoSelecionado = (id) => $(`${id} option:selected`).map(function () { return $(this).text(); }).get().join(", ");
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function lerFiltrosTela() {
    return {
        texto: $("#filtro_texto").val().trim(),
        setores: lista("#filtro_setores"),
        estoque: $("#filtro_estoque").val() || "todas",
        tipo_estoque: $("#filtro_tipo_estoque").val() || "atual",
        agrupar: $("#filtro_agrupar").val() || "nenhum",
        abrir: grupoAberto.chave,
        abrir_nome: grupoAberto.nome,
        filial: $("#filtro_filial").val() || "",
        unidade: $("#filtro_unidade").val() || "saida",
        tabela: $("#filtro_tabela").val() || "",
        cadastro: $("#filtro_cadastro").val() || "todos",
        tipos: lista("#filtro_tipos"),
        grupo: lista("#filtro_grupo"),
        subgrupo: lista("#filtro_subgrupo"),
        marca: lista("#filtro_marca"),
        categoria: lista("#filtro_categoria"),
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        tipo_mvto: $("#filtro_tipo_mvto").val() || "",
        somente_movimentados: $("#filtro_somente_movimentados").val() || "",
        transacoes: lista("#filtro_transacoes"),
        series: lista("#filtro_series"),
    };
}

/** Parâmetros da API (listas viram "1,2"). */
function parametros(f = lerFiltrosTela(), comAvancado = true) {
    const p = {};
    for (const [k, v] of Object.entries(f)) if (k !== "abrir_nome") p[k] = Array.isArray(v) ? v.join(",") : v;
    if (f.agrupar === "nenhum") p.abrir = "";
    const avancado = comAvancado && filtroAvancado && filtroAvancado.definicao();
    if (avancado) p.avancado = JSON.stringify(avancado);
    return p;
}

const modoAtual = (f = lerFiltrosTela()) => (f.agrupar !== "nenhum" && !f.abrir ? "resumo" : "produtos");

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_estoque").val(f.estoque || "todas");
    $("#filtro_tipo_estoque").val(f.tipo_estoque || "atual");
    $("#filtro_agrupar").val(f.agrupar || "nenhum");
    grupoAberto = { chave: f.agrupar !== "nenhum" ? f.abrir || "" : "", nome: f.abrir_nome || "" };
    $("#filtro_filial").val(f.filial || "");
    filtrarPorEmpresa();
    $("#filtro_unidade").val(f.unidade || "saida");
    if (f.tabela && $(`#filtro_tabela option[value="${f.tabela}"]`).length) $("#filtro_tabela").val(f.tabela);
    else if (opcoes) $("#filtro_tabela").val(String(opcoes.tabela_padrao || ""));
    $("#filtro_cadastro").val(f.cadastro || "todos");
    $("#filtro_data_inicial").val(f.data_inicial || inicioDoMes());
    $("#filtro_data_final").val(f.data_final || hoje());
    $("#filtro_tipo_mvto").val(f.tipo_mvto || "");
    $("#filtro_somente_movimentados").val(f.somente_movimentados || "");
    for (const k of LISTAS) {
        // O grupo vem antes na lista: os subgrupos são filtrados por ele antes de marcar os escolhidos
        if (k === "subgrupo") filtrarSubgrupos();
        $(`#filtro_${k}`).val(f[k] || []).trigger("change.select2");
    }
    contarMaisFiltros();
    mostrarGrupoAberto();
}

/** Subgrupos só dos grupos escolhidos (nenhum grupo: todos); desmarca os subgrupos de grupos que saíram. */
function filtrarSubgrupos() {
    const grupos = lista("#filtro_grupo");
    const itens = grupos.length ? subgruposTodos.filter((x) => grupos.includes(String(x.valor).split(":")[0])) : subgruposTodos;
    const atual = lista("#filtro_subgrupo");
    $("#filtro_subgrupo").html(itens.map((x) => `<option value="${escapar(x.valor)}">${escapar(x.texto)}</option>`).join(""));
    $("#filtro_subgrupo").val(atual.filter((v) => itens.some((x) => String(x.valor) === v))).trigger("change.select2");
}

/** Setores, transações e séries da empresa escolhida (todas as liberadas: todos, com o nome da empresa). */
function filtrarPorEmpresa() {
    if (!opcoes) return;
    const filial = $("#filtro_filial").val();
    const daEmpresa = (x) => !filial || String(x.filial) === String(filial);
    const variasEmpresas = !filial && (opcoes.empresas || []).length > 1;
    const nomeEmpresa = (x) => {
        if (!variasEmpresas) return "";
        const e = (opcoes.empresas || []).find((y) => String(y.codigo) === String(x.filial));
        return ` (${escapar(x.empresa || (e ? `${e.codigo} - ${e.nome}` : x.filial))})`;
    };
    const preencher = (id, itens, valor, texto) => {
        const atual = lista(id);
        $(id).html(itens.map((x) => `<option value="${escapar(valor(x))}">${texto(x)}</option>`).join(""));
        $(id).val(atual.filter((v) => itens.some((x) => String(valor(x)) === v))).trigger("change.select2");
    };
    preencher("#filtro_setores", opcoes.setores.filter(daEmpresa), (s) => s.codigo,
        (s) => `${escapar(s.nome)}${nomeEmpresa(s)}${s.compoe_atual ? "" : " · fora do estoque atual"}`);
    preencher("#filtro_transacoes", opcoes.transacoes.filter(daEmpresa), (t) => t.valor,
        (t) => `${t.codigo} - ${escapar(t.nome)} (${t.ent_sai === "E" ? "entrada" : "saída"})${nomeEmpresa(t)}`);
    preencher("#filtro_series", opcoes.series.filter(daEmpresa), (s) => s.codigo, (s) => `${escapar(s.nome)}${nomeEmpresa(s)}`);
}

function contarMaisFiltros() {
    const f = lerFiltrosTela();
    const n = MAIS_FILTROS.filter((k) => (Array.isArray(f[k]) ? f[k].length : f[k])).length
        + (f.cadastro !== "todos" ? 1 : 0) + (f.unidade !== "saida" ? 1 : 0)
        + (f.data_inicial !== inicioDoMes() || f.data_final !== hoje() ? 1 : 0)
        + (opcoes && f.tabela && String(f.tabela) !== String(opcoes.tabela_padrao) ? 1 : 0);
    $(".mf-qtd").text(n || "").toggleClass("d-none", !n);
    return n;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const periodoTexto = () => {
    const f = lerFiltrosTela();
    return f.data_inicial && f.data_final ? `${dataBr(f.data_inicial)} a ${dataBr(f.data_final)}` : "";
};
const casasQtd = () => Math.min((opcoes && opcoes.casas && opcoes.casas.quantidade) || 3, 4);

/** Etiqueta do grupo aberto (com "voltar ao resumo"). */
function mostrarGrupoAberto() {
    const f = lerFiltrosTela();
    if (f.agrupar === "nenhum" || !grupoAberto.chave) { $("#grupo_aberto").addClass("d-none").html(""); return; }
    $("#grupo_aberto").removeClass("d-none").html(`
        <button type="button" class="btn btn-sm btn-outline-primary" id="btnVoltarResumo"><i class="fas fa-arrow-left mr-1"></i>Voltar ao resumo</button>
        <span class="badge badge-light border px-2 py-1">${escapar(textoSelecionado("#filtro_agrupar"))}: <b>${escapar(grupoAberto.nome || grupoAberto.chave)}</b></span>`);
}

function descreverFiltros(total, resposta) {
    const f = lerFiltrosTela();
    const c = (resposta && resposta.contexto) || {};
    const modo = resposta ? resposta.modo : modoAtual(f);
    // A API devolve o nome do grupo aberto (útil ao voltar à tela)
    if (c.abrir && c.abrir_nome && !grupoAberto.nome) { grupoAberto.nome = c.abrir_nome; mostrarGrupoAberto(); guardarFiltros(); }
    const partes = [];
    if (c.data_inicial) partes.push(`período ${dataBr(c.data_inicial)} a ${dataBr(c.data_final)}`);
    partes.push(`unidade ${textoSelecionado("#filtro_unidade").toLowerCase()}`);
    if (f.estoque !== "todas") partes.push(`estoque ${textoSelecionado("#filtro_tipo_estoque").toLowerCase()} ${textoSelecionado("#filtro_estoque").toLowerCase()}`);
    if (f.agrupar !== "nenhum") partes.push(`por ${textoSelecionado("#filtro_agrupar").toLowerCase()}`);
    if (f.filial) partes.push(textoSelecionado("#filtro_filial"));
    if (f.setores.length) partes.push(`${f.setores.length} ${f.setores.length === 1 ? "setor" : "setores"}`);
    if (f.cadastro !== "todos") partes.push(`cadastro: ${textoSelecionado("#filtro_cadastro").toLowerCase()}`);
    for (const [k, um, varios] of [["tipos", "tipo", "tipos"], ["grupo", "grupo", "grupos"], ["subgrupo", "subgrupo", "subgrupos"], ["marca", "marca", "marcas"], ["categoria", "categoria", "categorias"]]) {
        if (f[k].length) partes.push(`${f[k].length} ${f[k].length === 1 ? um : varios}`);
    }
    if (f.somente_movimentados) partes.push("só os que movimentaram");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    const nome = modo === "resumo" ? (total === 1 ? "grupo" : "grupos") : (total === 1 ? "produto" : "produtos");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome} · ${partes.join(" · ")}`);

    // Totais de tudo o que está filtrado
    const t = resposta && resposta.totais;
    if (!t || !t.produtos) { $("#totais_planilha").html(""); return; }
    const q = (v) => qtd(v, casasQtd());
    const setores = (c.setores || []).map((s) => s.nome).join(", ");
    $("#totais_planilha").html([
        `<span>Produtos: <b>${t.produtos.toLocaleString("pt-BR")}</b></span>`,
        `<span title="Pelo estoque atual">Positivos <b>${(t.positivos || 0).toLocaleString("pt-BR")}</b> · negativos <b class="${t.negativos ? "text-danger" : ""}">${(t.negativos || 0).toLocaleString("pt-BR")}</b> · zerados <b>${(t.zerados || 0).toLocaleString("pt-BR")}</b></span>`,
        `<span title="Soma do estoque atual (cada produto na sua unidade)">Estoque atual: <b>${q(t.estoque_atual)}</b></span>`,
        `<span title="Estoque atual × preço da tabela">Total pelo preço: <b>${moeda(t.valor_preco)}</b></span>`,
        c.ver_custos && t.valor_custo_medio !== null ? `<span title="Estoque atual × custo médio">Total pelo custo médio: <b>${moeda(t.valor_custo_medio)}</b></span>` : "",
        `<span title="Vendas do período (notas de saída menos devoluções)">Venda líquida: <b>${moeda(t.venda_liquida)}</b></span>`,
        setores ? `<span class="grid-subtitulo" title="Setores somados nos estoques e nos movimentos">Setores: ${escapar(setores.length > 160 ? `${setores.slice(0, 160)}…` : setores)}</span>` : "",
    ].filter(Boolean).join(""));
}

async function carregarOpcoes() {
    const [o, catalogo] = await Promise.all([api_get("/planilha_estoque/opcoes", {}).catch(() => null), api_get("/planilha_estoque/filtros", {}).catch(() => null)]);
    opcoes = o || { setores: [], empresas: [], tabelas: [], transacoes: [], series: [], agrupamentos: { nenhum: "Sem agrupamento" }, tipos_movimento: {}, tipos_produto: [], casas: { quantidade: 3 }, rotulos: {} };
    definirCasas(opcoes.casas);
    $("#filtro_agrupar").html(Object.entries(opcoes.agrupamentos || {}).map(([v, t]) => `<option value="${escapar(v)}">${escapar(v === "nenhum" ? "Nenhum (um produto por linha)" : t)}</option>`).join(""));
    $("#filtro_filial").append((opcoes.empresas || []).map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join(""));
    $("#filtro_tabela").html((opcoes.tabelas || []).map((t) => `<option value="${t.codigo}">${escapar(t.descricao)}</option>`).join(""));
    $("#filtro_tipo_mvto").append(Object.entries(opcoes.tipos_movimento || {}).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join(""));
    $("#filtro_tipos").html((opcoes.tipos_produto || []).map((t) => `<option value="${t.valor}">${escapar(t.nome)}</option>`).join(""));
    if (opcoes.rotulos && opcoes.rotulos.marca) $("#rotulo_marca").text(opcoes.rotulos.marca);
    const campo = (nome) => ((catalogo && catalogo.campos) || []).find((c) => c.campo === nome);
    for (const nome of ["grupo", "subgrupo", "marca", "categoria"]) {
        const c = campo(nome);
        $(`#filtro_${nome}`).html(((c && c.opcoes) || []).map((x) => `<option value="${escapar(x.valor)}">${escapar(x.texto)}</option>`).join(""));
    }
    subgruposTodos = (campo("subgrupo") && campo("subgrupo").opcoes) || [];
    filtrarPorEmpresa();
    $(LISTAS.map((k) => `#filtro_${k}`).join(", ")).each(function () {
        $(this).select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: $(this).data("placeholder"), closeOnSelect: false });
    });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let modoGrid = null;
    const recarregar = () => {
        guardarFiltros();
        contarMaisFiltros();
        mostrarGrupoAberto();
        if (modoAtual() !== modoGrid) montarGrid();
        else if (tabela) tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "planilha_estoque",
        catalogo: "/planilha_estoque/filtros",
        nomeSingular: "produto",
        nomePlural: "produtos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/planilha_estoque/", { ...parametros({ ...lerFiltrosTela(), agrupar: "nenhum" }, false), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([carregarOpcoes(), filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("planilha_estoque")]);
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    // Voltando à tela em outro dia: o período padrão (do dia 1º até hoje) acompanha a data
    if (salvo.data_final && salvo.data_final < hoje() && salvo.data_inicial === `${salvo.data_final.slice(0, 8)}01`) {
        salvo.data_inicial = inicioDoMes();
        salvo.data_final = hoje();
    }
    aplicarFiltros({ ...padrao(), ...salvo });

    // Seleção (só na lista de produtos): o menu Exportar mostra quantos estão marcados (a exportação usa só eles)
    const selecionados = () => (tabela && modoGrid === "produtos" ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);
    const atualizarSelecao = () => {
        const n = selecionados().length;
        $(".qtd-selecionados").text(n ? `(${n})` : "");
    };

    let painel = null;
    function montarGrid() {
        if (painel && painel.aberto()) painel.fechar();
        if (tabela) tabela.destroy();
        modoGrid = modoAtual();
        const colunas = modoGrid === "resumo"
            ? colunasResumo(textoSelecionado("#filtro_agrupar"), !!(opcoes.permissoes && opcoes.permissoes.custos), lerFiltrosTela().agrupar !== "setor")
            : colunasEscolhidas(colunasGrid);
        ({ tabela, ordenacao } = criarListagem({
            modo: modoGrid, getFiltros: () => parametros(), aoCarregar: descreverFiltros, colunas,
            aoLinha: modoGrid === "produtos" ? lembrar : null,
        }));
        tabela.on("select deselect draw", atualizarSelecao);
        atualizarSelecao();
        $("#btnColunasGrid").prop("disabled", modoGrid === "resumo")
            .attr("title", modoGrid === "resumo" ? "No resumo por grupo as colunas são fixas; abra um grupo ou tire o agrupamento para escolher" : "Escolher as colunas da grid (vale só para você)");
    }
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "planilha_estoque", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-planilha").on("change", "#datatable-planilha-lista input[type=checkbox]", () => setTimeout(atualizarSelecao));

    // Prévia do produto (lista de produtos): clique na linha abre; duplo clique, Enter ou "Abrir cadastro" abre o produto
    painel = criarPainelDetalhe({
        chave: "planilha_estoque",
        carregar: carregarPrevia(),
        desenhar: desenharPrevia({ periodo: periodoTexto, casas: casasQtd }),
    });
    ligarPreviaGrid({
        painel, container: "#datatable-list-planilha", grid: "#datatable-planilha-lista",
        tabela: () => tabela,
        chaveLinha: (d) => (modoGrid === "produtos" ? d[0] : null),
        abrir: (codigo) => abrirProduto(codigo),
    });
    $("#datatable-list-planilha").on("click", ".pe-ver", function (e) {
        e.preventDefault();
        e.stopPropagation();
        painel.abrir(String($(this).data("codigo")));
    });

    // Resumo: o clique no grupo (ou em "Produtos") abre os produtos dele
    const abrirGrupo = (chave, nome) => {
        grupoAberto = { chave: String(chave), nome: nome || "" };
        recarregar();
    };
    $("#datatable-list-planilha").on("click", ".pe-abrir", function (e) {
        e.preventDefault();
        e.stopPropagation();
        abrirGrupo($(this).data("chave"), $(this).data("nome"));
    });
    $("#datatable-list-planilha").on("click", "#datatable-planilha-lista tbody tr", function (e) {
        if (modoGrid !== "resumo" || $(e.target).closest("a, button").length) return;
        const botao = $(this).find(".pe-abrir");
        if (botao.length) abrirGrupo(botao.data("chave"), botao.data("nome"));
    });
    $("#grupo_aberto").on("click", "#btnVoltarResumo", () => {
        grupoAberto = { chave: "", nome: "" };
        if (tabela) tabela.column(0).checkboxes.deselectAll();
        recarregar();
    });

    let temporizador = null;
    const comPausa = () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 450); };
    $("#filtro_texto").on("input", comPausa);
    $("#filtro_data_inicial, #filtro_data_final").on("change", comPausa);
    // Trocar o agrupamento volta ao resumo
    $("#filtro_agrupar").on("change", () => { grupoAberto = { chave: "", nome: "" }; recarregar(); });
    $("#filtro_setores, #filtro_estoque, #filtro_tipo_estoque, #filtro_unidade, #filtro_tabela, #filtro_cadastro, #filtro_tipos, #filtro_subgrupo, #filtro_marca, #filtro_categoria, #filtro_tipo_mvto, #filtro_somente_movimentados, #filtro_transacoes, #filtro_series").on("change", recarregar);
    $("#filtro_filial").on("change", () => { filtrarPorEmpresa(); recarregar(); });
    $("#filtro_grupo").on("change", () => { filtrarSubgrupos(); recarregar(); });

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });
    if (contarMaisFiltros()) $("#btnMaisFiltros").trigger("click");

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        if (tabela && modoGrid === "produtos") tabela.column(0).checkboxes.deselectAll();
        aplicarFiltros(padrao());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Exporta tudo o que está filtrado (ou só os produtos marcados) na ordem da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [modoGrid === "produtos" ? 1 : 0, "asc"];
        const f = lerFiltrosTela();
        const filtros = parametros(f);
        const marcados = selecionados();
        const nomes = (k) => (f[k].length ? textoSelecionado(`#filtro_${k}`) : "");
        const extras = {
            colunas: modoGrid === "produtos" ? colunasGrid.atuais.join(",") : "",
            selecionados: marcados.join(","),
            filial_nome: f.filial ? textoSelecionado("#filtro_filial") : "",
            tabela_nome: textoSelecionado("#filtro_tabela"),
            tipos_nome: nomes("tipos"), grupo_nome: nomes("grupo"), subgrupo_nome: nomes("subgrupo"), marca_nome: nomes("marca"),
            categoria_nome: nomes("categoria"), transacoes_nome: nomes("transacoes"), series_nome: nomes("series"),
            tipo_mvto_nome: f.tipo_mvto ? textoSelecionado("#filtro_tipo_mvto") : "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const ordem = ordenacao[coluna] || (modoGrid === "produtos" ? "descricao" : "nome");
        const params = new URLSearchParams(Object.fromEntries(Object.entries({ ...filtros, ...extras, ordem, direcao }).filter(([, v]) => v !== "" && v !== undefined)));
        abrirExportacao({
            url: `${base()}/purchase/stock_sheet/exportar/${formato}?${params}`, formato,
            ...(marcados.length ? { total: marcados.length } : { tabela }), titulo: "Planilha do estoque geral",
        });
    });

    $("#filtro_texto").trigger("focus");
});
