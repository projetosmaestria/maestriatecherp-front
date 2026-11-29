import { criarListagem, ID_GRID, qtdTexto, moedaTexto } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Vendas > Relatórios gerenciais > Pedidos por produto (no desktop: Relatório Gerencial > Pedidos por produto).
 * Filtros na tela (período padrão: do dia 1º do mês até hoje, como no desktop), duas visões (item a item e somado por
 * produto, com o "somar por" empresa/vendedor/transportadora/cliente), colunas escolhidas por visão, filtro avançado,
 * totais dos filtros e exportação (XLSX, CSV e PDF) com todos os registros.
 */

const CHAVE_FILTROS = "pedidos_produto_filtros";
const CHAVE_AVANCADO = "pedidos_produto_filtro_avancado";
const TELAS_COLUNAS = { itens: "pedidos_produto", produto: "pedidos_produto_resumo" };
const SITUACOES_PADRAO = { pedidos: ["P:AI", "P:AP", "P:FP", "P:FI"], orcamentos: ["O:EA"], ambos: ["P:AI", "P:AP", "P:FP", "P:FI", "O:EA"] };
const ROTULOS_AGRUPAR = { empresa: "Empresa", vendedor: "Vendedor/técnico", transportadora: "Transportadora", cliente: "Cliente" };

let filtroAvancado = null;
let produtos = []; // [{ codigo, texto }]

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function padrao() {
    const hoje = new Date();
    return {
        texto: "", visao: "itens", agrupar: "", data_inicial: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), data_final: iso(hoje),
        data_base: "auto", fase: "pedidos", situacao: SITUACOES_PADRAO.pedidos, tipo: "vendas", empresa: "", vendedor: "", grupo: "", marca: "",
        produtos: [], fornecedor: "", fornecedor_nome: "",
    };
}

const valores = (id) => ($(id).val() || []).filter(Boolean);

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        visao: $("#filtro_visao").val() || "itens",
        agrupar: $("#filtro_visao").val() === "produto" ? $("#filtro_agrupar").val() || "" : "",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        data_base: $("#filtro_data_base").val() || "auto",
        fase: $("#filtro_fase").val() || "pedidos",
        situacao: valores("#filtro_situacao").join(","),
        tipo: $("#filtro_tipo").val() || "vendas",
        empresa: $("#filtro_empresa").val() || "",
        vendedor: $("#filtro_vendedor").val() || "",
        grupo: $("#filtro_grupo").val() || "",
        marca: $("#filtro_marca").val() || "",
        produto: produtos.map((p) => p.codigo).join(","),
        fornecedor: $("#filtro_fornecedor").val() || "",
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function mostrarProdutos() {
    $("#filtro_produto").val(produtos.map((p) => p.codigo).join(","));
    const texto = produtos.length === 1 ? produtos[0].texto : produtos.length ? `${produtos.length} produtos: ${produtos.map((p) => p.texto.replace(/^\d+ - /, "")).join(", ")}` : "";
    $("#filtro_produto_texto").val(texto).attr("title", produtos.length ? produtos.map((p) => p.texto).join("\n") + "\n\nClique para acrescentar ou remover" : "Clique para escolher um ou mais produtos");
}

/** Situações oferecidas conforme a fase (pedidos, orçamentos ou as duas). */
function ajustarSituacoes(fase, escolhidas) {
    const fases = fase === "ambos" ? ["P", "O"] : [fase === "orcamentos" ? "O" : "P"];
    const $s = $("#filtro_situacao");
    $s.find("optgroup").each(function () {
        const ativa = fases.includes($(this).data("fase"));
        $(this).prop("disabled", !ativa).find("option").prop("disabled", !ativa);
    });
    const validas = (escolhidas || []).filter((v) => fases.includes(String(v).slice(0, 1)));
    $s.val(validas.length ? validas : SITUACOES_PADRAO[fase] || SITUACOES_PADRAO.pedidos).trigger("change.select2");
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_visao").val(f.visao === "produto" ? "produto" : "itens");
    $("#filtro_agrupar").val(f.agrupar || "");
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    for (const [id, valor, padraoCampo] of [["#filtro_data_base", f.data_base, "auto"], ["#filtro_fase", f.fase, "pedidos"], ["#filtro_tipo", f.tipo, "vendas"], ["#filtro_empresa", f.empresa, ""]]) {
        $(id).val(valor || padraoCampo);
        if ($(id).val() === null) $(id).val(padraoCampo);
    }
    for (const id of ["#filtro_vendedor", "#filtro_grupo", "#filtro_marca"]) {
        const chave = id.replace("#filtro_", "");
        $(id).val(f[chave] || "");
        if ($(id).val() === null) $(id).val("");
        $(id).trigger("change.select2");
    }
    ajustarSituacoes($("#filtro_fase").val(), Array.isArray(f.situacao) ? f.situacao : String(f.situacao || "").split(",").filter(Boolean));
    produtos = Array.isArray(f.produtos) ? f.produtos.filter((p) => p && p.codigo) : [];
    mostrarProdutos();
    $("#filtro_fornecedor").val(f.fornecedor || "");
    $("#filtro_fornecedor_texto").val(f.fornecedor_nome || "");
    $("#grupo_agrupar").toggleClass("d-none", $("#filtro_visao").val() !== "produto");
}

function guardarFiltros() {
    try {
        const f = lerFiltrosRapidos();
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...f, situacao: valores("#filtro_situacao"), produtos, fornecedor_nome: $("#filtro_fornecedor_texto").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

const textoOpcao = (id) => ($(id).val() ? $(id).find("option:selected").text().trim() : "");
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function descreverFiltros(total, totais) {
    const f = lerFiltros();
    const partes = [];
    if (f.data_inicial || f.data_final) partes.push(`${dataBr(f.data_inicial) || "início"} a ${dataBr(f.data_final) || "hoje"}`);
    partes.push(textoOpcao("#filtro_fase").toLowerCase());
    if (f.tipo !== "vendas") partes.push(textoOpcao("#filtro_tipo").toLowerCase());
    if (f.empresa) partes.push(textoOpcao("#filtro_empresa"));
    if (f.vendedor) partes.push(textoOpcao("#filtro_vendedor"));
    if (f.grupo) partes.push(textoOpcao("#filtro_grupo"));
    if (f.marca) partes.push(textoOpcao("#filtro_marca"));
    if (produtos.length) partes.push(produtos.length === 1 ? produtos[0].texto : `${produtos.length} produtos`);
    if (f.fornecedor) partes.push(`últ. fornecedor ${$("#filtro_fornecedor_texto").val()}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = f.visao === "produto" ? (total === 1 ? "linha" : "linhas") : (total === 1 ? "item" : "itens");
    $("#resumo_filtros").text(`${qtd} ${nome} · ${partes.join(" · ")}`);

    const $t = $("#totais_relatorio");
    if (!totais) { $t.empty(); return; }
    const plural = (n, um, varios) => `${(Number(n) || 0).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
    const peso = Number(totais.peso) > 0 ? ` · peso líquido <strong>${qtdTexto(totais.peso, 3)} kg</strong>` : "";
    const docs = { pedidos: ["pedido", "pedidos"], orcamentos: ["orçamento", "orçamentos"], ambos: ["pedido/orçamento", "pedidos/orçamentos"] }[f.fase] || ["pedido", "pedidos"];
    $t.html(`<strong>${plural(totais.itens, "item", "itens")}</strong> em <strong>${plural(totais.pedidos, docs[0], docs[1])}</strong> · ${plural(totais.produtos, "produto", "produtos")} · total <strong>R$ ${moedaTexto(totais.total)}</strong>${peso}`);
}

/** Preenche um <select> com as opções do catálogo (empresa, vendedor, grupo, marca). */
function preencher(id, opcoes) {
    const $s = $(id);
    const primeira = $s.find("option").first().prop("outerHTML");
    $s.html(primeira + (opcoes || []).map((o) => `<option value="${String(o.valor).replace(/"/g, "&quot;")}">${$("<span>").text(o.texto).html()}</option>`).join(""));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let casas = 3;
    const registros = new Map();

    filtroAvancado = criarFiltroAvancado({
        tela: "pedidos_produto",
        catalogo: "/pedidos_produto/filtros",
        nomeSingular: "item",
        nomePlural: "itens",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        // A contagem é sempre de itens (o filtro avançado filtra os itens antes de somar)
        contar: (definicao) => api_get("/pedidos_produto/", { ...lerFiltrosRapidos(), visao: "itens", avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });

    const [, colunasItens, colunasResumo, catalogo] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)),
        carregarColunasGrid(TELAS_COLUNAS.itens),
        carregarColunasGrid(TELAS_COLUNAS.produto),
        api_get("/pedidos_produto/filtros", {}).catch(() => null),
    ]);
    const estados = { itens: colunasItens, produto: colunasResumo };
    if (catalogo && catalogo.opcoes) {
        preencher("#filtro_empresa", catalogo.opcoes.empresa);
        preencher("#filtro_vendedor", catalogo.opcoes.vendedor);
        preencher("#filtro_grupo", catalogo.opcoes.grupo);
        preencher("#filtro_marca", catalogo.opcoes.marca);
    }
    // Parâmetros da empresa: casas decimais da quantidade nas vendas e "Livraria" (Editora/Marca)
    if (catalogo && catalogo.regras) {
        casas = Number.isInteger(catalogo.regras.casas_quantidade) ? catalogo.regras.casas_quantidade : 3;
        if (catalogo.regras.livraria) $("#rotulo_marca").text("Editora/Marca");
    }

    if ($.fn.select2) {
        const base = { theme: "bootstrap4", width: "100%", language: "pt-BR" };
        $("#filtro_situacao").select2({ ...base, placeholder: "Padrão da fase", closeOnSelect: false });
        for (const [id, texto] of [["#filtro_vendedor", "Todos"], ["#filtro_grupo", "Todos"], ["#filtro_marca", "Todas"]]) {
            $(id).select2({ ...base, placeholder: texto, allowClear: true });
        }
    }
    aplicarFiltros({ ...padrao(), ...(lerSalvo(CHAVE_FILTROS) || {}) });

    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        const visao = $("#filtro_visao").val() === "produto" ? "produto" : "itens";
        const agrupar = visao === "produto" ? $("#filtro_agrupar").val() : "";
        ({ tabela, ordenacao } = criarListagem({
            visao, agruparRotulo: ROTULOS_AGRUPAR[agrupar] || "", getFiltros: lerFiltros, aoCarregar: descreverFiltros,
            colunas: colunasEscolhidas(estados[visao]), registros, casas,
        }));
    };
    montarGrid();

    $("#btnColunasGrid").on("click", () => {
        const visao = $("#filtro_visao").val() === "produto" ? "produto" : "itens";
        abrirSeletorColunas({ tela: TELAS_COLUNAS[visao], estado: estados[visao], aoAplicar: montarGrid });
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 400);
    });
    $("#filtro_data_inicial, #filtro_data_final, #filtro_data_base, #filtro_tipo, #filtro_empresa, #filtro_situacao, #filtro_vendedor, #filtro_grupo, #filtro_marca").on("change", recarregar);
    $("#filtro_fase").on("change", () => { ajustarSituacoes($("#filtro_fase").val(), []); recarregar(); });
    // Trocar de visão (ou o "somar por") monta outra grid, com as colunas daquela visão
    $("#filtro_visao, #filtro_agrupar").on("change", () => {
        $("#grupo_agrupar").toggleClass("d-none", $("#filtro_visao").val() !== "produto");
        guardarFiltros();
        montarGrid();
    });

    // Produtos: cada escolha acrescenta um; "Remover seleção" tira todos
    const escolherProduto = () => buscarProduto({
        titulo: "Acrescentar produto ao filtro",
        params: {},
        detalhe: (p) => (produtos.some((x) => String(x.codigo) === String(p.codigo)) ? "Já está no filtro" : ""),
        aoSelecionar: (p) => {
            if (!produtos.some((x) => String(x.codigo) === String(p.codigo))) produtos.push({ codigo: String(p.codigo), texto: textoProduto(p) });
            mostrarProdutos();
            recarregar();
        },
        temValor: () => produtos.length > 0,
        aoLimpar: () => { produtos = []; mostrarProdutos(); recarregar(); },
    });
    $("#btnBuscarProduto, #filtro_produto_texto").on("click", escolherProduto);

    const escolherFornecedor = () => buscarFornecedor({
        titulo: "Último fornecedor do produto",
        params: {},
        aoSelecionar: (r) => { $("#filtro_fornecedor").val(r.codigo); $("#filtro_fornecedor_texto").val(textoFornecedor(r)); recarregar(); },
        temValor: () => !!$("#filtro_fornecedor").val(),
        aoLimpar: () => { $("#filtro_fornecedor, #filtro_fornecedor_texto").val(""); recarregar(); },
    });
    $("#btnBuscarFornecedor, #filtro_fornecedor_texto").on("click", escolherFornecedor);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        const visaoAntes = $("#filtro_visao").val();
        const agruparAntes = $("#filtro_agrupar").val();
        aplicarFiltros(padrao());
        guardarFiltros();
        if (visaoAntes !== $("#filtro_visao").val() || agruparAntes !== $("#filtro_agrupar").val()) montarGrid();
        else tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Filtra o relatório por um produto (das ações da linha) e mostra a visão pedida
    const filtrarProduto = (r, visao) => {
        produtos = [{ codigo: String(r.produto), texto: `${r.produto} - ${r.produto_descricao}` }];
        mostrarProdutos();
        const trocar = $("#filtro_visao").val() !== visao || (visao === "produto" && $("#filtro_agrupar").val());
        $("#filtro_visao").val(visao);
        if (visao === "produto") $("#filtro_agrupar").val("");
        $("#grupo_agrupar").toggleClass("d-none", visao !== "produto");
        guardarFiltros();
        if (trocar) montarGrid(); else tabela.ajax.reload();
    };

    const base = () => window.base_url || "";
    const executar = (acao, r) => {
        const visao = $("#filtro_visao").val() === "produto" ? "produto" : "itens";
        if (!r) return;
        if (acao === "abrir-pedido") location.href = `${base()}/sales/details_view/${encodeURIComponent(r.pedido)}`;
        else if (acao === "abrir-cliente") location.href = `${base()}/general/clients/view/${encodeURIComponent(r.cliente)}`;
        else if (acao === "abrir-produto") location.href = `${base()}/general/products/view/${encodeURIComponent(r.produto)}`;
        else if (acao === "itens-produto") filtrarProduto(r, "itens");
        else if (acao === "resumo-produto") filtrarProduto(r, "produto");
        else if (acao === "abrir") {
            if (visao === "itens") executar("abrir-pedido", r);
            else filtrarProduto(r, "itens");
        }
    };

    $("#grid-lista").on("click", "[data-acao-pp]", function (e) {
        e.preventDefault();
        executar($(this).data("acao-pp"), registros.get(String($(this).data("codigo"))));
    });
    // Clique na linha (fora da caixa de seleção e dos botões): visão itens abre o pedido; por produto, mostra os itens
    $("#grid-lista").on("click", `#${ID_GRID} tbody tr`, function (e) {
        if ($(e.target).closest("td:first-child, a, button, .dropdown-menu, .dtr-control").length) return;
        if ($(this).hasClass("child")) return;
        const linha = tabela.row(this).data();
        if (linha) executar("abrir", registros.get(String(linha[0])));
    });

    // Exporta todos os registros da visão com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const visao = $("#filtro_visao").val() === "produto" ? "produto" : "itens";
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = {
            colunas: estados[visao].atuais.join(","),
            empresa_nome: textoOpcao("#filtro_empresa"),
            vendedor_nome: textoOpcao("#filtro_vendedor"),
            grupo_nome: textoOpcao("#filtro_grupo"),
            marca_nome: textoOpcao("#filtro_marca"),
            produto_nome: produtos.map((p) => p.texto).join(", ").slice(0, 200),
            fornecedor_nome: $("#filtro_fornecedor_texto").val(),
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "produto_descricao", direcao });
        for (const [k, v] of [...params.entries()]) if (v === "") params.delete(k);
        const destino = `${base()}/sales/orders_by_product/exportar/${formato}?${params}`;
        abrirExportacao({ url: destino, formato, tabela, titulo: "Pedidos por produto" });
    });

    $("#filtro_texto").trigger("focus");
});
