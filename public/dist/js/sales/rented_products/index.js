import { criarListagem, ID_GRID } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { abrirRastreio } from "../../purchase/lot_series/utils/detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Vendas > Relatórios gerenciais > Produtos locados (no desktop: Relatórios > Relatório de produtos locados).
 * Filtros na tela (padrão: só os locados, sem período), três visões (série a série, somado por produto e por
 * cliente — o "Totalizar por" do desktop), colunas escolhidas por visão, filtro avançado, totais por situação, aviso
 * das transações de retorno que não registram a devolução e exportação (XLSX, CSV e PDF) com todos os registros.
 */

const CHAVE_FILTROS = "produtos_locados_filtros";
const CHAVE_AVANCADO = "produtos_locados_filtro_avancado";
const TELAS_COLUNAS = { itens: "produtos_locados", produto: "produtos_locados_resumo", cliente: "produtos_locados_resumo" };
const ROTULOS_VISAO = { produto: "Produto", cliente: "Cliente" };

let filtroAvancado = null;
let produtos = []; // [{ codigo, texto }]

const padrao = () => ({
    texto: "", situacao: "locados", visao: "itens", data_inicial: "", data_final: "", empresa: "", transacao: "", grupo: "",
    cliente: "", cliente_nome: "", produtos: [],
});
const visaoAtual = () => (["produto", "cliente"].includes($("#filtro_visao").val()) ? $("#filtro_visao").val() : "itens");

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        situacao: $("#filtro_situacao").val() || "locados",
        visao: visaoAtual(),
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        empresa: $("#filtro_empresa").val() || "",
        transacao: $("#filtro_transacao").val() || "",
        grupo: $("#filtro_grupo").val() || "",
        cliente: $("#filtro_cliente").val() || "",
        produto: produtos.map((p) => p.codigo).join(","),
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

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    for (const [id, valor, padraoCampo] of [["#filtro_situacao", f.situacao, "locados"], ["#filtro_visao", f.visao, "itens"], ["#filtro_empresa", f.empresa, ""]]) {
        $(id).val(valor || padraoCampo);
        if ($(id).val() === null) $(id).val(padraoCampo);
        $(id).trigger("change.segmentos");
    }
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    for (const id of ["#filtro_transacao", "#filtro_grupo"]) {
        $(id).val(f[id.replace("#filtro_", "")] || "");
        if ($(id).val() === null) $(id).val("");
        $(id).trigger("change.select2");
    }
    $("#filtro_cliente").val(f.cliente || "");
    $("#filtro_cliente_texto").val(f.cliente_nome || "");
    produtos = Array.isArray(f.produtos) ? f.produtos.filter((p) => p && p.codigo) : [];
    mostrarProdutos();
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), produtos, cliente_nome: $("#filtro_cliente_texto").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

const textoOpcao = (id) => ($(id).val() ? $(id).find("option:selected").text().trim() : "");
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");
const plural = (n, um, varios) => `${(Number(n) || 0).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;

function descreverFiltros(total, totais, avisos) {
    const f = lerFiltros();
    const partes = [textoOpcao("#filtro_situacao").toLowerCase()];
    if (f.data_inicial || f.data_final) partes.push(`locados de ${dataBr(f.data_inicial) || "início"} a ${dataBr(f.data_final) || "hoje"}`);
    if (f.empresa) partes.push(textoOpcao("#filtro_empresa"));
    if (f.transacao) partes.push(`transação ${textoOpcao("#filtro_transacao")}`);
    if (f.cliente) partes.push($("#filtro_cliente_texto").val());
    if (produtos.length) partes.push(produtos.length === 1 ? produtos[0].texto : `${produtos.length} produtos`);
    if (f.grupo) partes.push(textoOpcao("#filtro_grupo"));
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const nome = f.visao === "produto" ? ["produto", "produtos"] : f.visao === "cliente" ? ["cliente", "clientes"] : ["série", "séries"];
    $("#resumo_filtros").text(`${plural(total, nome[0], nome[1])} · ${partes.join(" · ")}`);

    const $t = $("#totais_relatorio");
    if (!totais) { $t.empty(); } else {
        const extras = [];
        if (f.situacao !== "locados") {
            extras.push(`${plural(totais.locados, "locada", "locadas")}`, `${plural(totais.devolvidos, "devolvida", "devolvidas")}`);
            if (totais.nao_registrados) extras.push(`${plural(totais.nao_registrados, "com devolução não registrada", "com devolução não registrada")}`);
            if (totais.vendidos) extras.push(`${plural(totais.vendidos, "vendida", "vendidas")}`);
        }
        $t.html(`<strong>${plural(totais.series, "série", "séries")}</strong> de ${plural(totais.produtos, "produto", "produtos")} com ${plural(totais.clientes, "cliente", "clientes")}${extras.length ? ` · ${extras.join(" · ")}` : ""}`);
    }

    // Aviso: séries que voltaram por transação de entrada que não registra a devolução
    const lista = (avisos && avisos.transacoes_sem_controle) || [];
    const $a = $("#aviso_transacoes");
    if (!lista.length) { $a.addClass("d-none").empty(); return; }
    const itens = lista.map((t) => `<li>Empresa ${escapar(t.filial)}, transação <strong>${escapar(t.codigo)} - ${escapar(t.nome || "")}</strong>: ${plural(t.quantidade, "série", "séries")}</li>`).join("");
    $a.removeClass("d-none").html(`<i class="fas fa-exclamation-triangle mr-1"></i><strong>${plural(totais ? totais.retornos_sem_registro : 0, "série voltou", "séries voltaram")} sem a devolução registrada.</strong>
        Elas aparecem como <em>Retorno sem registro</em> e contam como devolvidas. A nota de entrada usou uma transação que não está marcada para
        controlar a locação por número de série (Cadastros &gt; Transações, campo "Controla locação por número de série"); se a transação for de retorno
        de locação, marque o campo para as próximas devoluções serem registradas.<ul class="mb-0 mt-1">${itens}</ul>`);
}

/** Preenche um <select> com as opções do catálogo (empresa, transação, grupo). */
function preencher(id, opcoes) {
    const $s = $(id);
    const primeira = $s.find("option").first().prop("outerHTML");
    $s.html(primeira + (opcoes || []).map((o) => `<option value="${String(o.valor).replace(/"/g, "&quot;")}">${$("<span>").text(o.texto).html()}</option>`).join(""));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const registros = new Map();

    filtroAvancado = criarFiltroAvancado({
        tela: "produtos_locados",
        catalogo: "/produtos_locados/filtros",
        nomeSingular: "série",
        nomePlural: "séries",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        // A contagem é sempre de séries (o filtro avançado filtra as séries antes de somar)
        contar: (definicao) => api_get("/produtos_locados/", { ...lerFiltrosRapidos(), visao: "itens", avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });

    const [, colunasItens, colunasResumo, catalogo] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)),
        carregarColunasGrid(TELAS_COLUNAS.itens),
        carregarColunasGrid(TELAS_COLUNAS.produto),
        api_get("/produtos_locados/filtros", {}).catch(() => null),
    ]);
    const estados = { itens: colunasItens, produto: colunasResumo, cliente: colunasResumo };
    if (catalogo && catalogo.opcoes) {
        preencher("#filtro_empresa", catalogo.opcoes.empresa);
        preencher("#filtro_transacao", catalogo.opcoes.transacao);
        preencher("#filtro_grupo", catalogo.opcoes.grupo);
    }
    if ($.fn.select2) {
        const base = { theme: "bootstrap4", width: "100%", language: "pt-BR", allowClear: true };
        $("#filtro_transacao").select2({ ...base, placeholder: "Todas" });
        $("#filtro_grupo").select2({ ...base, placeholder: "Todos" });
    }
    aplicarFiltros({ ...padrao(), ...(lerSalvo(CHAVE_FILTROS) || {}) });

    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        const visao = visaoAtual();
        ({ tabela, ordenacao } = criarListagem({
            visao, agruparRotulo: ROTULOS_VISAO[visao] || "", getFiltros: lerFiltros, aoCarregar: descreverFiltros,
            colunas: colunasEscolhidas(estados[visao]), registros,
        }));
    };
    montarGrid();

    $("#btnColunasGrid").on("click", () => {
        const visao = visaoAtual();
        abrirSeletorColunas({ tela: TELAS_COLUNAS[visao], estado: estados[visao], aoAplicar: montarGrid });
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 400);
    });
    $("#filtro_situacao, #filtro_data_inicial, #filtro_data_final, #filtro_empresa, #filtro_transacao, #filtro_grupo").on("change", recarregar);
    // Trocar de visão monta outra grid, com as colunas daquela visão
    $("#filtro_visao").on("change", () => { guardarFiltros(); montarGrid(); });

    const escolherCliente = () => buscarCliente({
        titulo: "Cliente das locações",
        params: {},
        aoSelecionar: (r) => { $("#filtro_cliente").val(r.codigo); $("#filtro_cliente_texto").val(textoCliente(r)); recarregar(); },
        temValor: () => !!$("#filtro_cliente").val(),
        aoLimpar: () => { $("#filtro_cliente, #filtro_cliente_texto").val(""); recarregar(); },
    });
    $("#btnBuscarCliente, #filtro_cliente_texto").on("click", escolherCliente);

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

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        const visaoAntes = visaoAtual();
        aplicarFiltros(padrao());
        guardarFiltros();
        if (visaoAntes !== visaoAtual()) montarGrid();
        else tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Filtra o relatório (das ações da linha) e volta para a visão série a série
    const filtrarSeries = (alterar) => {
        alterar();
        const trocar = visaoAtual() !== "itens";
        $("#filtro_visao").val("itens").trigger("change.segmentos");
        guardarFiltros();
        if (trocar) montarGrid(); else tabela.ajax.reload();
    };

    const base = () => window.base_url || "";
    const executar = (acao, r) => {
        if (!r) return;
        const visao = visaoAtual();
        const produto = visao === "produto" ? r.agrupamento : r.produto;
        const cliente = visao === "cliente" ? r.agrupamento : r.cliente;
        if (acao === "rastreio") abrirRastreio(r.serie_id);
        else if (acao === "abrir-nota") location.href = `${base()}/financial/billings/view/${encodeURIComponent(r.nota_id)}`;
        else if (acao === "abrir-retorno" && r.retorno) location.href = `${base()}/financial/billings/view/${encodeURIComponent(r.retorno.nota_id)}`;
        else if (acao === "abrir-cliente" && cliente) location.href = `${base()}/general/clients/view/${encodeURIComponent(cliente)}`;
        else if (acao === "abrir-produto" && produto) location.href = `${base()}/general/products/view/${encodeURIComponent(produto)}`;
        else if (acao === "serie-historico") {
            filtrarSeries(() => { $("#filtro_texto").val(r.serie); $("#filtro_situacao").val("todos").trigger("change.segmentos"); });
        } else if (acao === "filtrar-cliente" && cliente) {
            const nome = visao === "cliente" ? r.agrupamento_nome : r.cliente_nome;
            filtrarSeries(() => { $("#filtro_cliente").val(cliente); $("#filtro_cliente_texto").val(`${cliente} - ${nome}`); });
        } else if (acao === "filtrar-produto" && produto) {
            const nome = visao === "produto" ? r.agrupamento_nome : r.produto_descricao;
            filtrarSeries(() => { produtos = [{ codigo: String(produto), texto: `${produto} - ${nome}` }]; mostrarProdutos(); });
        }
    };

    $("#grid-lista").on("click", "[data-acao-pl]", function (e) {
        e.preventDefault();
        executar($(this).data("acao-pl"), registros.get(String($(this).data("codigo"))));
    });
    // Clique na linha (fora da caixa de seleção e dos botões): série a série abre o rastreio; somado, mostra as séries
    $("#grid-lista").on("click", `#${ID_GRID} tbody tr`, function (e) {
        if ($(e.target).closest("td:first-child, a, button, .dropdown-menu, .dtr-control").length) return;
        if ($(this).hasClass("child")) return;
        const linha = tabela.row(this).data();
        if (!linha) return;
        const r = registros.get(String(linha[0]));
        const visao = visaoAtual();
        executar(visao === "itens" ? "rastreio" : visao === "produto" ? "filtrar-produto" : "filtrar-cliente", r);
    });

    // Exporta todos os registros da visão com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const visao = visaoAtual();
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = {
            colunas: estados[visao].atuais.join(","),
            empresa_nome: textoOpcao("#filtro_empresa"),
            transacao_nome: textoOpcao("#filtro_transacao"),
            grupo_nome: textoOpcao("#filtro_grupo"),
            cliente_nome: $("#filtro_cliente_texto").val(),
            produto_nome: produtos.map((p) => p.texto).join(", ").slice(0, 200),
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || (visao === "itens" ? "data_locacao" : "agrupamento_nome"), direcao });
        for (const [k, v] of [...params.entries()]) if (v === "") params.delete(k);
        abrirExportacao({ url: `${base()}/sales/rented_products/exportar/${formato}?${params}`, formato, tabela, titulo: "Produtos locados" });
    });

    $("#filtro_texto").trigger("focus");
});
