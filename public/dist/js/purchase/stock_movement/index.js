import { api_get } from "../../helpers/api/get.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { definirCasas, escapar, quantidade, data, obter, acessoNegado } from "./utils/formato.js";
import { renderPainel, painelCarregando, marcarSituacao, redimensionarGrafico, graficosDaApi } from "./utils/painel.js";
import { criarGridProdutos, criarGridMovimentos, registro, destinoMovimento } from "./utils/grids.js";
import { carregarPreviaPosicao, desenharPreviaPosicao, carregarPreviaMovimento, desenharPreviaMovimento, movimentoAtual } from "./utils/previa.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { ligarAcoesProduto } from "../../general/products/utils/acoes.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Compras > Movimentação de estoque: filtros na tela (empresa, setor, produto, tipo, entrada/saída e
 * período) que atualizam o painel e a grid; a grid alterna entre a posição por produto e as movimentações.
 * Cada grid tem o seu filtro avançado (com filtros salvos) e as suas colunas escolhidas pelo usuário; o painel tem
 * os indicadores e gráficos escolhidos em "Personalizar painel".
 * Seleção: caixa na 1ª coluna das duas grids (com "marcar todos"); o menu Exportar ganha "Exportar selecionados (n)"
 * (codigos= na API) e, na posição por produto, "Ver movimentações (n)" põe os produtos marcados no filtro Produto
 * (vários produtos = produtos=1,2,3 na API) e troca para as movimentações.
 * Prévia (utils/previa.js): o clique na linha abre o painel lateral; duplo clique ou Enter abre o produto (nas
 * movimentações, o documento quando houver: nota ou acerto). "Mais ações" (▾ na linha e no rodapé da prévia) é o
 * menu do produto (general/products/utils/acoes.js), com "Movimentações deste produto" trocando a visão aqui mesmo.
 */

const CHAVE_FILTROS = "estoque_movimentacao_filtros";
const CHAVE_AVANCADO = "estoque_movimentacao_filtro_avancado"; // { produtos: estado, movimentos: estado }
// Telas de filtro_salvo / grid_preferencia de cada visão
const TELAS = { produtos: "estoque_posicao", movimentos: "estoque_movimentos" };
// Sufixo dos ids do filtro avançado de cada visão na view (#btnFiltroAvancado, #btnFiltroAvancado_movimentos...)
const SUFIXOS = { produtos: "", movimentos: "_movimentos" };
const ENDPOINTS = { produtos: "/movimentacao_estoque/produtos", movimentos: "/movimentacao_estoque/movimentos" };
const COLUNAS_MINIMAS = {
    produtos: [
        { coluna: "produto", rotulo: "Produto", tipo: "produto", dado: "descricao", ordem: "descricao" },
        { coluna: "estoque_atual", rotulo: "Estoque atual", tipo: "quantidade", dado: "estoque_atual", ordem: "estoque_atual" },
    ],
    movimentos: [
        { coluna: "data", rotulo: "Data", tipo: "data_hora", dado: "data", ordem: "data" },
        { coluna: "produto", rotulo: "Produto", tipo: "produto", dado: "descricao", ordem: "produto" },
        { coluna: "quantidade", rotulo: "Quantidade", tipo: "quantidade_movimento", dado: "quantidade", ordem: "quantidade" },
    ],
};
const CHAVE_PAINEL = "estoque_movimentacao_painel"; // "fechado" quando o usuário recolheu indicadores e gráficos
const CAMPOS = ["filial", "setor", "produto", "tipo", "ent_sai", "data_inicial", "data_final", "texto", "situacao", "ativo", "unidade", "lote"];
// Unidade das quantidades (API: base | entrada | saida; vazio = base, a de fator 1 de cada produto)
const TEXTO_UNIDADE = {
    "": "Quantidades na unidade base de cada produto (a de fator 1, ex.: M2). As movimentações mostram também a quantidade e a unidade do documento.",
    entrada: "Quantidades na unidade padrão de entrada de cada produto (a do saldo do setor, ex.: UND = 6,25 M2). Os totais do painel somam as quantidades já convertidas.",
    saida: "Quantidades na unidade padrão de saída de cada produto, como a consulta de estoque do SAX desktop. Os totais do painel somam as quantidades já convertidas.",
};
const ATIVO_PADRAO = "S"; // posição por produto: só produtos ativos, salvo escolha do usuário
// Grid de cada visão no DOM (container da prévia e da seleção)
const SELETORES = { produtos: { container: "#grid_produtos", grid: "#tabela-estoque-produtos" }, movimentos: { container: "#grid_movimentos", grid: "#tabela-estoque-movimentos" } };
const TITULOS_EXPORTACAO = { produtos: "Posição do estoque", movimentos: "Movimentações de estoque" };

let visao = "produtos";
let grids = {};          // visão -> { tabela, ordenacao }
const avancados = {};    // visão -> filtro avançado (criarFiltroAvancado)
const colunasGrids = {}; // visão -> estado das colunas (carregarColunasGrid)
let painelItens = null;  // estado dos itens do painel (carregarColunasGrid("estoque_painel"))
let tiposCarregados = false;
const paineis = {};       // visão -> prévia (criarPainelDetalhe)
const nomesProdutos = new Map(); // código -> descrição dos produtos já vistos na posição (texto do filtro de vários)

const hoje = () => new Date().toLocaleDateString("sv-SE");
const inicioMes = () => hoje().slice(0, 8) + "01";

function lerFiltros() {
    const f = {};
    CAMPOS.forEach((c) => (f[c] = String($("#filtro_" + c).val() ?? "").trim()));
    // Vários produtos ("Ver movimentações (n)" dos marcados): a API recebe produtos=1,2,3
    f.produtos = "";
    if (f.produto.includes(",")) [f.produtos, f.produto] = [f.produto, ""];
    return f;
}

/** Filtros da grid de uma visão: os da tela + o filtro avançado dela. */
function filtrosGrid(v) {
    const f = lerFiltros();
    const definicao = avancados[v] && avancados[v].definicao();
    if (definicao) f.avancado = JSON.stringify(definicao);
    return f;
}

/** Empresa, setor e unidade da tela (últimas movimentações da prévia). */
function filtrosLocal() {
    const { filial, setor, unidade } = lerFiltros();
    return { filial, setor, unidade };
}

/** Filtros do painel (sem a busca e a situação, que são só da grid). */
function filtrosPainel() {
    const { texto, situacao, ativo, lote, ...f } = lerFiltros();
    return f;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltros(), produto_texto: $("#filtro_produto_texto").val(), visao }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(Object.fromEntries(Object.entries(avancados).map(([v, a]) => [v, a.estado()]))));
    } catch (e) { /* armazenamento indisponível */ }
}

function avancadosSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null") || {}; } catch (e) { return {}; }
}

function filtrosSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; }
}

function textoSelecionado(id) {
    return $(`#${id}`).val() ? $(`#${id} option:selected`).text().trim() : "";
}

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [`Período ${data(f.data_inicial)} a ${data(f.data_final)}`];
    partes.push(textoSelecionado("filtro_filial") || "todas as empresas");
    partes.push(textoSelecionado("filtro_setor") || "todos os setores");
    if (f.produto || f.produtos) partes.push($("#filtro_produto_texto").val());
    if (f.tipo) partes.push(textoSelecionado("filtro_tipo"));
    if (f.ent_sai) partes.push({ E: "entradas", S: "saídas", X: "não movimentou estoque" }[f.ent_sai]);
    if (f.unidade) partes.push(f.unidade === "entrada" ? "unidade de entrada" : "unidade de saída");
    $("#resumo_filtros").text(partes.join(" · "));
    $("#aviso_unidade").text(TEXTO_UNIDADE[f.unidade] || TEXTO_UNIDADE[""]);
}

function descreverGrid(total) {
    const f = lerFiltros();
    const nome = visao === "produtos" ? (total === 1 ? "produto" : "produtos") : (total === 1 ? "movimentação" : "movimentações");
    const partes = [`${total.toLocaleString("pt-BR")} ${nome}`];
    if (visao === "produtos") {
        partes.push($("#filtro_situacao option:selected").text().trim().toLowerCase());
        partes.push({ S: "ativos", N: "inativos" }[$("#filtro_ativo").val()] || "ativos e inativos");
    }
    if (f.texto) partes.push(`"${f.texto}"`);
    if (visao === "movimentos" && f.lote) partes.push(`lote/série "${f.lote}"`);
    if (avancados[visao] && avancados[visao].definicao()) partes.push("filtro avançado");
    $("#resumo_grid").text(partes.join(" · "));
}

async function carregarEmpresas(selecionada) {
    const resposta = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    lista.sort((a, b) => Number(a.codigo) - Number(b.codigo)); // a API devolve do maior para o menor
    $("#filtro_filial").html('<option value="">Todas</option>' + lista
        .map((e) => `<option value="${e.codigo}">${escapar(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)}</option>`).join(""));
    $("#filtro_filial").val(selecionada || "");
}

async function carregarSetores(filial, selecionado) {
    const params = { limit: 500, offset: 0 };
    if (filial) params.filial = filial;
    const resposta = await api_get("/setor/", params).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    lista.sort((a, b) => (a.ativo === "N") - (b.ativo === "N") || String(a.nome).localeCompare(String(b.nome), "pt-BR"));
    // A API devolve a empresa do setor como objeto (codigo, nome_fantasia, razao_social)
    const empresa = (s) => {
        const e = s.filial && typeof s.filial === "object" ? s.filial : { codigo: s.filial };
        return String(e.nome_fantasia || e.razao_social || (e.codigo ? `Empresa ${e.codigo}` : "")).trim();
    };
    $("#filtro_setor").html('<option value="">Todos</option>' + lista
        .map((s) => `<option value="${s.codigo}">${escapar([s.nome, filial ? "" : empresa(s), s.ativo === "N" ? "inativo" : ""].filter(Boolean).join(" · "))}</option>`).join(""));
    $("#filtro_setor").val(lista.some((s) => String(s.codigo) === String(selecionado)) ? selecionado : "").trigger("change.select2");
}

/** Setor com busca digitada (select2); a troca dispara o "change" normal do select. */
function iniciarBuscaSetor() {
    if (!$.fn.select2) return;
    $("#filtro_setor").select2({
        theme: "bootstrap4",
        width: "100%",
        language: { noResults: () => "Nenhum setor encontrado", searching: () => "Buscando…" },
    });
    // Abre já com o cursor no campo de busca
    $("#filtro_setor").on("select2:open", () => setTimeout(() => document.querySelector(".select2-container--open .select2-search__field")?.focus(), 0));
}

async function carregarTipos(selecionado) {
    const r = await obter("/movimentacao_estoque/opcoes");
    if (r.status === 403) {
        acessoNegado(r.mensagem);
        return;
    }
    const tipos = r.ok && r.dados ? r.dados.tipos : [];
    $("#filtro_tipo").html('<option value="">Todos</option>' + tipos.map((t) => `<option value="${t.codigo}">${escapar(t.nome)}</option>`).join(""));
    $("#filtro_tipo").val(selecionado || "");
    tiposCarregados = true;
}

let ultimaConsulta = 0;
async function atualizarPainel() {
    const consulta = ++ultimaConsulta;
    const itens = painelItens ? painelItens.atuais : null;
    painelCarregando(itens);
    // Gráficos opcionais escolhidos pelo usuário que pedem dados a mais (valor por setor, saídas por grupo)
    const r = await obter("/movimentacao_estoque/resumo", { ...filtrosPainel(), graficos: graficosDaApi(itens) });
    if (consulta !== ultimaConsulta) return; // filtros mudaram antes da resposta
    if (!r.ok || !r.dados) {
        if (r.status === 403) acessoNegado(r.mensagem);
        else toastr["error"]("Não foi possível calcular o painel de estoque. Tente novamente.");
        $("#indicadores_posicao, #indicadores_periodo").empty();
        return;
    }
    definirCasas(r.dados.casas_quantidade);
    // Linhas de setor com saldo e fator zerado: entram com o fator da unidade do setor (a consulta do desktop as zera)
    const zerado = r.dados.fator_zerado || {};
    $("#aviso_fator_zerado").prop("hidden", !(zerado.linhas > 0)).text(zerado.linhas > 0
        ? `${zerado.linhas.toLocaleString("pt-BR")} ${zerado.linhas === 1 ? "linha de setor tem" : "linhas de setor têm"} saldo com o fator da unidade zerado (${zerado.produtos.toLocaleString("pt-BR")} produto${zerado.produtos === 1 ? "" : "s"}). Aqui esse saldo conta com o fator da unidade ligada ao setor (ou 1), como o SAX desktop usa ao gravar o estoque; a consulta de estoque do desktop mostra essas linhas com saldo zero.`
        : "");
    renderPainel(r.dados, {
        avisoCustos: document.querySelector(".tela")?.getAttribute("data-aviso-custos") || "",
        situacao: $("#filtro_situacao").val(),
        itens,
    });
}

function mostrarVisao(nova, recarregarGrid = true) {
    // A prévia é de uma visão: fecha a da outra
    Object.entries(paineis).forEach(([v, p]) => { if (v !== nova && p.aberto()) p.fechar(); });
    visao = nova;
    $("[data-visao].btn").removeClass("active").attr("aria-pressed", "false").filter(`[data-visao="${nova}"]`).addClass("active").attr("aria-pressed", "true");
    $("#grid_produtos").prop("hidden", nova !== "produtos");
    $("#grid_movimentos").prop("hidden", nova !== "movimentos");
    $("#filtro_situacao, #filtro_ativo, #btnVerMovimentacoes").prop("hidden", nova !== "produtos");
    // Lote/série: só nas movimentações (mvto_lotes_series)
    $("#filtro_lote_caixa").prop("hidden", nova !== "movimentos");
    // "306*" (código + caractere especial) busca só aquele produto, nas duas visões
    $("#filtro_texto").attr({
        placeholder: nova === "produtos" ? "Produto, código de barras ou identificação (306* = código exato)" : "Produto ou nº do documento (306* = código exato)",
        title: "Digite o código seguido de * (ex.: 306*) para buscar exatamente esse produto",
    });

    // Filtro avançado da visão (cada uma tem o seu, com os filtros salvos dela)
    $("[data-visao-filtro]").each(function () { $(this).prop("hidden", $(this).data("visao-filtro") !== nova); });
    Object.keys(TELAS).forEach((v) => $(`#painel_filtro_avancado${SUFIXOS[v]}, #etiquetas_filtro_avancado${SUFIXOS[v]}`).prop("hidden", v !== nova));

    if (!grids[nova]) {
        montarGrid(nova);
    } else {
        if (recarregarGrid) grids[nova].tabela.ajax.reload();
        grids[nova].tabela.columns.adjust().responsive.recalc();
    }
    atualizarSelecao();
}

/** Códigos marcados na grid da visão (coluna 0, plugin datatables-checkboxes). */
function selecionados(v) {
    const t = grids[v] && grids[v].tabela;
    return t && t.column(0).checkboxes ? t.column(0).checkboxes.selected().toArray().map(String) : [];
}

/** Botão "Ver movimentações (n)" e itens "Exportar selecionados (n)" do menu Exportar. */
function atualizarSelecao() {
    const n = selecionados("produtos").length;
    $("#btnVerMovimentacoes").prop("disabled", n === 0)
        .html(`<i class="fas fa-exchange-alt mr-1"></i> Ver movimentações${n ? ` (${n})` : ""}`)
        .attr("title", n ? `Mostra as movimentações dos ${n === 1 ? "produto marcado" : `${n} produtos marcados`}` : "Marque produtos na grid para ver as movimentações deles");
    Object.keys(TELAS).forEach((v) => {
        const qtd = selecionados(v).length;
        $(`.exportar-selecionados[data-visao="${v}"]`).prop("hidden", qtd === 0).find(".qtd-selecionados").text(qtd);
    });
}

/** Guarda as descrições dos produtos da página (texto do filtro quando vários são marcados). */
function lembrarProdutosDaPagina() {
    const t = grids.produtos && grids.produtos.tabela;
    if (!t) return;
    t.rows({ page: "current" }).data().toArray().forEach((d) => {
        const r = registro("produtos", d[0]);
        if (r) nomesProdutos.set(String(r.produto), r.descricao);
    });
}

/** Filtra as movimentações pelos produtos (um ou vários) e troca para essa visão. */
function verMovimentacoes(codigos) {
    if (!codigos.length) return;
    const nome = (c) => (nomesProdutos.get(String(c)) ? `${c} - ${nomesProdutos.get(String(c))}` : String(c));
    const texto = codigos.length === 1 ? nome(codigos[0])
        : codigos.length === 2 ? codigos.map(nome).join("; ")
            : `${codigos.length} produtos: ${codigos.slice(0, 5).join(", ")}${codigos.length > 5 ? "…" : ""}`;
    definirProduto(codigos.join(","), texto);
    $("#filtro_produto_texto").attr("title", codigos.map(nome).join("\n"));
    $("#filtro_texto").val("");
    if (paineis.produtos && paineis.produtos.aberto()) paineis.produtos.fechar();
    mostrarVisao("movimentos", false);
    recarregar();
    document.getElementById("grid_movimentos").scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Cria (ou recria, ao mudar as colunas) a grid da visão com as colunas escolhidas pelo usuário. */
function montarGrid(v) {
    if (grids[v]) {
        grids[v].tabela.destroy();
        $(v === "produtos" ? "#grid_produtos" : "#grid_movimentos").empty();
    }
    const criar = v === "produtos" ? criarGridProdutos : criarGridMovimentos;
    let colunas = colunasEscolhidas(colunasGrids[v]);
    // Catálogo de colunas indisponível (falha na API): grid mínima, para a tela continuar funcionando
    if (!colunas.length) colunas = COLUNAS_MINIMAS[v];
    grids[v] = criar({ getFiltros: () => filtrosGrid(v), aoCarregar: descreverGrid, colunas });
    grids[v].tabela.on("select deselect draw", () => {
        if (v === "produtos") lembrarProdutosDaPagina();
        atualizarSelecao();
    });
    atualizarSelecao();
}

/** Filtro avançado de uma visão: campos da API (GET /movimentacao_estoque/filtros/:visao) e contagem antes de aplicar. */
function iniciarFiltroAvancado(v) {
    avancados[v] = criarFiltroAvancado({
        tela: TELAS[v],
        catalogo: `/movimentacao_estoque/filtros/${v}`,
        nomeSingular: v === "produtos" ? "produto" : "movimentação",
        nomePlural: v === "produtos" ? "produtos" : "movimentações",
        painel: `#painel_filtro_avancado${SUFIXOS[v]}`,
        botao: `#btnFiltroAvancado${SUFIXOS[v]}`,
        menuSalvos: `#menu_filtros_salvos${SUFIXOS[v]}`,
        etiquetas: `#etiquetas_filtro_avancado${SUFIXOS[v]}`,
        contar: (definicao) => obter(ENDPOINTS[v], { ...lerFiltros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r.ok && r.dados && r.dados.total !== undefined ? Number(r.dados.total) : null)),
        aoAplicar: () => {
            guardarFiltros();
            if (grids[v]) grids[v].tabela.ajax.reload();
        },
    });
    return avancados[v];
}

/** "Personalizar painel": o mesmo seletor das colunas, com os indicadores e gráficos (tela estoque_painel). */
function personalizarPainel() {
    if (!painelItens || !painelItens.colunas.length) {
        toastr["error"]("Não foi possível carregar os itens do painel. Tente novamente.");
        return;
    }
    abrirSeletorColunas({
        tela: "estoque_painel",
        estado: painelItens,
        aoAplicar: () => {
            // Painel recolhido: abre para mostrar o resultado
            if (!$("#painel_estoque").hasClass("show")) $("#painel_estoque").collapse("show");
            atualizarPainel();
        },
        textos: {
            titulo: "Personalizar painel",
            busca: "Buscar indicador ou gráfico",
            ajuda: "Marque os indicadores e gráficos que quer ver e use as setas para mudar a ordem (os indicadores ficam no bloco deles: posição do estoque ou período). Valores em reais aparecem só com a permissão de ver custos. A escolha vale só para você.",
            vazio: "Nenhum indicador ou gráfico encontrado.",
            minimo: "Marque ao menos um indicador ou gráfico.",
            restaurado: "Painel padrão restaurado.",
            padrao: "Volta aos indicadores e gráficos originais da tela",
        },
    });
}

function recarregar({ painel = true } = {}) {
    guardarFiltros();
    descreverFiltros();
    if (painel) atualizarPainel();
    // A outra visão é recarregada ao voltar para ela (mostrarVisao)
    if (grids[visao]) grids[visao].tabela.ajax.reload();
}

function definirProduto(codigo, texto) {
    $("#filtro_produto").val(codigo || "");
    $("#filtro_produto_texto").val(codigo ? texto : "").attr("title", codigo ? texto : "");
}

function buscarProduto() {
    abrirBusca({
        titulo: "Selecionar produto",
        endpoint: "/produto/cadastro",
        placeholder: "Nome, referência, código de barras ou código (177* = código exato)",
        ordem: { campo: "descricao", ordem: "asc" },
        filtros: [{
            nome: "ativo", rotulo: "Situação", padrao: "S",
            opcoes: [{ valor: "", texto: "Todos" }, { valor: "S", texto: "Ativos" }, { valor: "N", texto: "Inativos" }],
        }],
        // Código em destaque no título, no mesmo formato gravado no campo ("177 - Descrição")
        item: (p) => ({
            titulo: `${p.codigo} - ${String(p.descricao || "").trim()}`,
            subtitulo: [p.grupo_nome, p.marca_nome].filter(Boolean).join(" · "),
            detalhes: [
                { icone: "fa-barcode", texto: p.num_fabricante },
                { icone: "fa-tag", texto: p.num_original ? `Ref. ${p.num_original}` : "" },
                { icone: "fa-boxes", texto: p.estoque !== null && p.estoque !== undefined ? `Estoque atual ${quantidade(p.estoque)}${p.unidade ? " " + p.unidade : ""}` : "" },
            ],
            selo: p.ativo === "N" ? { texto: "Inativo", cor: "secondary" } : null,
        }),
        aoSelecionar: (p) => {
            definirProduto(p.codigo, `${p.codigo} - ${String(p.descricao || "").trim()}`);
            recarregar();
        },
        aoLimpar: () => {
            definirProduto("", "");
            recarregar();
        },
        temValor: () => !!$("#filtro_produto").val(),
    });
}

/** Total de registros que a exportação vai trazer: o da grid em uso ou, para a outra visão, a contagem da API. */
async function totalExportacao(v) {
    if (v === visao && grids[v]) return grids[v].tabela.page.info().recordsDisplay;
    const r = await obter(ENDPOINTS[v], { ...filtrosGrid(v), somente_total: 1 });
    return r.ok && r.dados ? Number(r.dados.total) || 0 : 0;
}

/**
 * Exporta a visão com os filtros, o filtro avançado, a ordem e as colunas atuais. Até 1.000 registros o arquivo sai
 * na hora; acima, é gerado em segundo plano pelo mesmo exportar() da tela e o sino avisa (helpers/exportacao.js).
 */
async function exportar(visaoExportada, formato, soSelecionados = false) {
    const grid = grids[visaoExportada] && grids[visaoExportada].tabela;
    // Exportar selecionados: só os registros marcados na grid (codigos=, dentro dos filtros atuais)
    const marcados = soSelecionados ? selecionados(visaoExportada) : [];
    if (soSelecionados && !marcados.length) {
        toastr["info"]("Marque na grid os registros que quer exportar.");
        return;
    }
    const total = soSelecionados ? marcados.length : await totalExportacao(visaoExportada);
    // PDF de movimentações tem limite de linhas (conferido também no servidor)
    const limite = parseInt(document.querySelector(".tela")?.dataset.limitePdf, 10) || 0;
    if (formato === "pdf" && visaoExportada === "movimentos" && limite) {
        if (total > limite) {
            Swal.fire({
                icon: "info",
                title: "Relatório grande para PDF",
                html: `O relatório em PDF comporta até <b>${limite.toLocaleString("pt-BR")}</b> movimentações e ${soSelecionados ? "há" : "os filtros trazem"} <b>${total.toLocaleString("pt-BR")}</b>${soSelecionados ? " marcadas" : ""}.<br><br>${soSelecionados ? "Marque menos movimentações" : "Reduza o período"} ou exporte em Excel (XLSX) ou CSV, que trazem todas.`,
                confirmButtonText: "Entendi",
            });
            return;
        }
    }
    const mapa = grids[visaoExportada] ? grids[visaoExportada].ordenacao : {};
    const [coluna, direcao] = grid && grid.order()[0] ? grid.order()[0] : [-1, visaoExportada === "produtos" ? "asc" : "desc"];
    const f = filtrosGrid(visaoExportada);
    // Filtro avançado (descrito nos filtros do relatório) e colunas da grid do usuário (XLSX/CSV; o PDF mantém o layout)
    const extras = {};
    if (f.avancado) extras.avancado_texto = avancados[visaoExportada].descricao();
    if (colunasGrids[visaoExportada]) extras.colunas = colunasGrids[visaoExportada].atuais.join(",");
    if (marcados.length) extras.codigos = marcados.join(",");
    if (visaoExportada !== visao && visaoExportada === "movimentos") f.situacao = "";
    if (visaoExportada !== "movimentos") f.lote = "";
    const params = new URLSearchParams({
        ...f,
        ordem: mapa[coluna] || (visaoExportada === "produtos" ? "descricao" : "data"),
        direcao,
        filial_nome: textoSelecionado("filtro_filial"),
        setor_nome: textoSelecionado("filtro_setor"),
        produto_nome: f.produto || f.produtos ? $("#filtro_produto_texto").val() : "",
        tipo_nome: textoSelecionado("filtro_tipo"),
        ...extras,
    });
    const url = `${window.base_url || ""}/purchase/stock_movement/exportar/${visaoExportada}/${formato}?${params}`;
    abrirExportacao({ url, formato, total, titulo: `${TITULOS_EXPORTACAO[visaoExportada]}${marcados.length ? " (selecionados)" : ""}` });
}

/** Período da tela para o título do bloco "No período" da prévia. */
const periodoTexto = () => `${data($("#filtro_data_inicial").val())} a ${data($("#filtro_data_final").val())}`;

/** Destino do duplo clique/Enter: o produto; nas movimentações, o documento (nota ou acerto) quando houver. */
function abrirRegistro(v, chave) {
    if (v === "produtos") {
        location.href = `${window.base_url || ""}/general/products/view/${encodeURIComponent(chave)}`;
        return;
    }
    const atual = movimentoAtual();
    const m = registro("movimentos", chave) || (atual && String(atual.codigo) === String(chave) ? atual : null);
    if (!m) return;
    const destino = destinoMovimento(m);
    const aviso = destino.acao ? avisoPermissao(destino.acao) : "";
    if (aviso) acessoNegado(aviso);
    else location.href = destino.url;
}

/** Prévia de cada visão, ligada à grid (clique, duplo clique, Enter, ↑/↓ e Esc). */
function iniciarPrevias() {
    paineis.produtos = criarPainelDetalhe({
        chave: "estoque_posicao",
        carregar: carregarPreviaPosicao({ filtros: () => filtrosGrid("produtos"), filtrosUltimas: filtrosLocal, periodo: periodoTexto }),
        desenhar: desenharPreviaPosicao,
    });
    paineis.movimentos = criarPainelDetalhe({
        chave: "estoque_movimentos",
        carregar: carregarPreviaMovimento({ filtros: () => filtrosGrid("movimentos") }),
        desenhar: desenharPreviaMovimento,
    });
    // Só a prévia da visão aberta volta a abrir ao retornar à tela
    Object.keys(paineis).forEach((v) => {
        if (v === visao) return;
        try { sessionStorage.removeItem(`painel_detalhe_${v === "produtos" ? "estoque_posicao" : "estoque_movimentos"}`); } catch (e) { /* sem sessionStorage */ }
    });
    Object.entries(paineis).forEach(([v, painel]) => {
        ligarPreviaGrid({
            painel, container: SELETORES[v].container, grid: SELETORES[v].grid,
            tabela: () => (grids[v] ? grids[v].tabela : null),
            abrir: (chave) => abrirRegistro(v, chave),
        });
    });
    // "Ver as movimentações do produto" (últimas movimentações da prévia da posição)
    paineis.produtos.elemento.on("click", ".pd-ver-movimentacoes", () => {
        const codigo = paineis.produtos.atual();
        if (codigo) verMovimentacoes([codigo]);
    });
}

/** Indicadores e gráficos recolhíveis: abertos por padrão, com a escolha do usuário guardada na aba. */
function iniciarAlternarPainel() {
    const $painel = $("#painel_estoque");
    const $botao = $("#btnAlternarPainel");
    const mostrarBotao = (aberto) => {
        $botao.attr("aria-expanded", aberto ? "true" : "false");
        $botao.find("i").toggleClass("fa-chevron-up", aberto).toggleClass("fa-chevron-down", !aberto);
        $botao.find("span").text(aberto ? "Ocultar indicadores e gráficos" : "Mostrar indicadores e gráficos");
    };
    let fechado = false;
    try { fechado = sessionStorage.getItem(CHAVE_PAINEL) === "fechado"; } catch (e) { /* sem sessionStorage: abre */ }
    if (fechado) $painel.removeClass("show");
    mostrarBotao(!fechado);

    $painel.on("show.bs.collapse", () => mostrarBotao(true));
    $painel.on("hide.bs.collapse", () => mostrarBotao(false));
    $painel.on("shown.bs.collapse hidden.bs.collapse", (e) => {
        if (e.target !== $painel[0]) return;
        const aberto = e.type === "shown";
        try { sessionStorage.setItem(CHAVE_PAINEL, aberto ? "aberto" : "fechado"); } catch (x) { /* só não lembra */ }
        if (aberto) redimensionarGrafico();
    });
}

$(async function () {
    iniciarAlternarPainel();
    const salvos = filtrosSalvos();
    $("#filtro_data_inicial").val(salvos.data_inicial || inicioMes());
    $("#filtro_data_final").val(salvos.data_final || hoje());
    ["ent_sai", "texto", "situacao", "unidade", "lote"].forEach((c) => $("#filtro_" + c).val(salvos[c] || ""));
    $("#filtro_ativo").val(salvos.ativo !== undefined ? salvos.ativo : ATIVO_PADRAO);
    definirProduto(salvos.produtos || salvos.produto, salvos.produto_texto);
    // Filtros avançados (restaurados da aba), colunas das grids e itens do painel escolhidos pelo usuário
    const avancadoSalvo = avancadosSalvos();
    const restaurar = Object.keys(TELAS).map((v) => iniciarFiltroAvancado(v).restaurar(avancadoSalvo[v]));
    const [, , colunasProdutos, colunasMovimentos, itensPainel] = await Promise.all([
        carregarEmpresas(salvos.filial), carregarTipos(salvos.tipo),
        carregarColunasGrid(TELAS.produtos), carregarColunasGrid(TELAS.movimentos), carregarColunasGrid("estoque_painel"),
        ...restaurar,
    ]);
    Object.assign(colunasGrids, { produtos: colunasProdutos, movimentos: colunasMovimentos });
    painelItens = itensPainel.colunas.length ? itensPainel : null;
    iniciarBuscaSetor();
    await carregarSetores(salvos.filial, salvos.setor);

    descreverFiltros();
    atualizarPainel();
    // "Mais ações" do produto (linha e prévia): "Movimentações deste produto" troca a visão aqui mesmo
    ligarAcoesProduto({
        rotulos: { movimentacao: "Movimentações deste produto" },
        acoes: { movimentacao: (p) => verMovimentacoes([String(p.codigo)]) },
    });
    mostrarVisao(salvos.visao === "movimentos" ? "movimentos" : "produtos");
    iniciarPrevias();

    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELAS[visao], estado: colunasGrids[visao], aoAplicar: () => montarGrid(visao) }));
    $("#btnPersonalizarPainel").on("click", personalizarPainel);

    $("#filtro_tipo, #filtro_setor, #filtro_unidade").on("change", () => recarregar());
    // "Não movimentou estoque" (ENT_SAI = X) só tem o que mostrar na lista de movimentações
    $("#filtro_ent_sai").on("change", () => {
        if ($("#filtro_ent_sai").val() === "X" && visao !== "movimentos") mostrarVisao("movimentos", false);
        recarregar();
    });
    // Período digitado: o input date dispara change a cada parte (dia, mês, cada dígito do ano) e fica vazio
    // enquanto a data está incompleta. Só aplica a data completa com ano plausível, com espera, e nunca mexe
    // no campo durante a digitação; ao sair com a data incompleta/apagada, volta ao último período aplicado.
    const dataCompleta = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= "1900-01-01" && v <= "2100-12-31";
    const periodoAplicado = { filtro_data_inicial: $("#filtro_data_inicial").val(), filtro_data_final: $("#filtro_data_final").val() };
    let esperaPeriodo = null;
    $("#filtro_data_inicial, #filtro_data_final")
        .on("input change", function () {
            clearTimeout(esperaPeriodo);
            if (!dataCompleta($(this).val())) return;
            esperaPeriodo = setTimeout(() => {
                const atual = { filtro_data_inicial: $("#filtro_data_inicial").val(), filtro_data_final: $("#filtro_data_final").val() };
                if (!dataCompleta(atual.filtro_data_inicial) || !dataCompleta(atual.filtro_data_final)) return;
                if (atual.filtro_data_inicial === periodoAplicado.filtro_data_inicial && atual.filtro_data_final === periodoAplicado.filtro_data_final) return;
                Object.assign(periodoAplicado, atual);
                recarregar();
            }, 700);
        })
        .on("blur", function () {
            if (dataCompleta($(this).val())) return;
            $(this).val(periodoAplicado[this.id] || (this.id === "filtro_data_inicial" ? inicioMes() : hoje()));
        });
    $("#filtro_filial").on("change", async () => {
        await carregarSetores($("#filtro_filial").val(), $("#filtro_setor").val());
        recarregar();
    });
    $("#filtro_ativo").on("change", () => recarregar({ painel: false }));
    $("#filtro_situacao").on("change", () => {
        marcarSituacao($("#filtro_situacao").val());
        recarregar({ painel: false });
    });

    let temporizador = null;
    $("#filtro_texto, #filtro_lote").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => recarregar({ painel: false }), 350);
    });

    $("#btnBuscarProduto, #filtro_produto_texto").on("click", buscarProduto);

    $("#btnLimparFiltros").on("click", async () => {
        Object.values(avancados).forEach((a) => a.limpar());
        CAMPOS.forEach((c) => $("#filtro_" + c).val(""));
        $("#filtro_ativo").val(ATIVO_PADRAO);
        definirProduto("", "");
        clearTimeout(esperaPeriodo);
        $("#filtro_data_inicial").val(inicioMes());
        $("#filtro_data_final").val(hoje());
        Object.assign(periodoAplicado, { filtro_data_inicial: inicioMes(), filtro_data_final: hoje() });
        await carregarSetores("", "");
        marcarSituacao("");
        recarregar();
    });

    $("[data-visao].btn").on("click", function () {
        const nova = $(this).data("visao");
        if (nova === visao) return;
        mostrarVisao(nova);
        guardarFiltros();
    });

    // Cartões do painel: filtram a posição por produto pela situação; clicar de novo no cartão marcado desmarca
    $("#indicadores_posicao, #indicadores_periodo").on("click", ".indicador[data-situacao]", function () {
        const desmarcar = $(this).hasClass("ativo");
        const situacao = desmarcar ? "" : $(this).data("situacao");
        $("#filtro_situacao").val(situacao);
        marcarSituacao(situacao);
        if (visao !== "produtos") mostrarVisao("produtos", false);
        recarregar({ painel: false });
        if (!desmarcar) document.getElementById("grid_produtos").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // Seleção: o clique direto na caixa (e no "marcar todos") também atualiza os contadores
    $("#grid_produtos, #grid_movimentos").on("change", "input[type=checkbox]", () => setTimeout(atualizarSelecao));
    $("#btnVerMovimentacoes").on("click", () => verMovimentacoes(selecionados("produtos")));
    $("#menu_exportar").closest(".btn-group").on("show.bs.dropdown", atualizarSelecao);

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("visao"), $(this).data("formato"), $(this).data("selecionados") === 1);
    });

    if (!tiposCarregados) $("#filtro_tipo").prop("disabled", true);
    $(window).on("resize", () => Object.values(grids).forEach((g) => g.tabela.columns.adjust()));
});
