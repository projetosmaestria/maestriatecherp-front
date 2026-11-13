import { criarListagem, nomeMes, colunaComprar } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { escapar, base } from "../../helpers/acoes_registro.js";
import { carregarResumo, desenharResumo, definirFiltrosPrevia } from "./utils/detalhe.js";
import { itensLote, negado, itensDe, registro, definirOpcoes, gerarSolicitacoes, criarCotacao, gerarOrcamentos, transferir, abrirMovimentacao } from "./utils/acoes.js";
import * as editados from "./utils/editados.js";

/*
 * Compras > Necessidade de compra: listagem no padrão das telas (filtros, "Como calcular", filtro avançado, colunas,
 * exportação, seleção com ações em lote, prévia "por que comprar" e Mais ações). A conta é feita na API
 * (/necessidade_compra); a quantidade "Comprar" é editável na grid e fica no sessionStorage (utils/editados.js).
 */

const CHAVE_FILTROS = "necessidade_compra_filtros";
const CHAVE_AVANCADO = "necessidade_compra_filtro_avancado";
const PADRAO = {
    texto: "", setores: [], situacao: "falta", fornecedor: "", fornecedor_nome: "", modo_fornecedor: "ultimo", grupo: [], marca: [], tipo: "",
    unidade: "compra", meses: "3", dias: "30", seguranca: "0", acertos: false,
};
const NOMES_SITUACAO = { falta: "com falta", abaixo_minimo: "abaixo do mínimo", todos: "todos os produtos" };
let filtroAvancado = null;
let opcoes = null;

const lista = (id) => ($(id).val() || []).map(String);

function lerFiltrosTela() {
    return {
        texto: $("#filtro_texto").val().trim(),
        setores: lista("#filtro_setores"),
        situacao: $("#filtro_situacao").val() || "falta",
        fornecedor: $("#filtro_fornecedor").val() || "",
        fornecedor_nome: $("#filtro_fornecedor").val() ? $("#filtro_fornecedor_texto").text() : "",
        modo_fornecedor: $("#filtro_modo_fornecedor").val() || "ultimo",
        grupo: lista("#filtro_grupo"),
        marca: lista("#filtro_marca"),
        tipo: $("#filtro_tipo").val() || "",
        unidade: $("#filtro_unidade").val() || "compra",
        meses: $("#conta_meses").val() || "3",
        dias: String($("#conta_dias").val() || "0"),
        seguranca: String($("#conta_seguranca").val() || "0"),
        acertos: $("#conta_acertos").is(":checked"),
    };
}

/** Parâmetros da API (listas viram "1,2"; acertos vira S). */
function parametros(f = lerFiltrosTela(), comAvancado = true) {
    const p = {
        texto: f.texto, setores: f.setores.join(","), situacao: f.situacao, fornecedor: f.fornecedor, modo_fornecedor: f.modo_fornecedor,
        grupo: f.grupo.join(","), marca: f.marca.join(","), tipo: f.tipo, unidade: f.unidade, meses: f.meses, dias: f.dias, seguranca: f.seguranca,
        acertos: f.acertos ? "S" : "",
    };
    const avancado = comAvancado && filtroAvancado && filtroAvancado.definicao();
    if (avancado) p.avancado = JSON.stringify(avancado);
    return p;
}

/** Só os parâmetros da conta (a prévia e a proposta de transferência usam a mesma conta da grid). */
const parametrosConta = () => {
    const p = parametros(lerFiltrosTela(), false);
    return { setores: p.setores, fornecedor: p.fornecedor, modo_fornecedor: p.modo_fornecedor, unidade: p.unidade, meses: p.meses, dias: p.dias, seguranca: p.seguranca, acertos: p.acertos };
};

function definirFornecedor(codigo, texto) {
    $("#filtro_fornecedor").val(codigo || "");
    $("#filtro_fornecedor_texto").text(codigo ? texto : "Todos");
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_setores").val(f.setores && f.setores.length ? f.setores : (opcoes ? opcoes.padrao_setores.map(String) : [])).trigger("change.select2");
    $("#filtro_situacao").val(f.situacao || "falta");
    definirFornecedor(f.fornecedor, f.fornecedor_nome);
    $("#filtro_modo_fornecedor").val(f.modo_fornecedor || "ultimo");
    $("#filtro_grupo").val(f.grupo || []).trigger("change.select2");
    $("#filtro_marca").val(f.marca || []).trigger("change.select2");
    $("#filtro_tipo").val(f.tipo || "");
    $("#filtro_unidade").val(f.unidade || "compra");
    $("#conta_meses").val(String(f.meses || 3));
    $("#conta_dias").val(f.dias ?? 30);
    $("#conta_seguranca").val(f.seguranca ?? 0);
    $("#conta_acertos").prop("checked", !!f.acertos);
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

/** Etiquetas com o resumo da conta (abaixo do botão "Como calcular"). */
function desenharEtiquetasConta(contexto) {
    const f = lerFiltrosTela();
    const periodo = contexto && contexto.periodo ? `${nomeMes(contexto.periodo.meses[0])} a ${nomeMes(contexto.periodo.meses[contexto.periodo.meses.length - 1])}` : "";
    const partes = [
        `Consumo: média de ${f.meses} ${f.meses === "1" ? "mês completo" : "meses completos"}${periodo ? ` (${periodo})` : ""}`,
        `Cobrir ${f.dias} dias + prazo do fornecedor`,
        Number(f.seguranca) > 0 ? `Segurança ${f.seguranca}%` : "",
        f.acertos ? "Com acertos de saída" : "",
        contexto && contexto.considerar_compras ? "Pedidos de compra a receber contam" : "",
    ].filter(Boolean);
    $("#etiquetas_conta").html(partes.map((p) => `<span class="badge badge-light border mr-1 mb-1">${escapar(p)}</span>`).join(""));
}

function descreverFiltros(total, contexto) {
    const f = lerFiltrosTela();
    const partes = [NOMES_SITUACAO[f.situacao]];
    if (contexto && contexto.setores) partes.push(contexto.setores.length ? contexto.setores.map((s) => s.nome).join(", ") : "nenhum setor");
    if (f.fornecedor) partes.push(`${f.modo_fornecedor === "produto" ? "fornecedor do produto" : "último fornecedor"}: ${f.fornecedor_nome}`);
    if (f.grupo.length) partes.push(`${f.grupo.length} ${f.grupo.length === 1 ? "grupo" : "grupos"}`);
    if (f.marca.length) partes.push(`${f.marca.length} ${f.marca.length === 1 ? "marca" : "marcas"}`);
    if (f.tipo) partes.push($("#filtro_tipo option:selected").text());
    if (f.texto) partes.push(`"${f.texto}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    if (f.unidade === "base") partes.push("unidade base");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "produto" : "produtos"} · ${partes.join(" · ")}`);
    desenharEtiquetasConta(contexto);
    if (contexto && contexto.setores && !contexto.setores.length) {
        $("#aviso_editados").removeClass("d-none alert-info").addClass("alert-warning")
            .html('<i class="fas fa-exclamation-triangle mr-1"></i>Nenhum setor entra na conta: escolha os setores ou marque "Considerar na necessidade de compra" no cadastro de Setores.');
        return;
    }
    const n = editados.quantos();
    $("#aviso_editados").removeClass("alert-warning").addClass("alert-info").toggleClass("d-none", !n)
        .html(n ? `<i class="fas fa-pen mr-1"></i>${n} ${n === 1 ? "quantidade alterada" : "quantidades alteradas"} na coluna Comprar (valem nas ações e na exportação). <a href="#" id="desfazer_editados">Voltar todas ao sugerido</a>` : "");
}

async function carregarOpcoes() {
    const [o, catalogo] = await Promise.all([api_get("/necessidade_compra/opcoes", {}).catch(() => null), api_get("/necessidade_compra/filtros", {}).catch(() => null)]);
    opcoes = o || { setores: [], setores_transferencia: [], padrao_setores: [], padroes: { meses: 3, dias: 30, seguranca: 0 }, tipos_produto: {}, formula: [] };
    definirOpcoes(opcoes, { setoresFiltro: () => lista("#filtro_setores") });
    $("#filtro_setores").html(opcoes.setores.map((s) => `<option value="${s.codigo}">${escapar(s.nome)}${opcoes.setores.some((x) => x.filial !== s.filial) ? ` (${escapar(s.empresa || `empresa ${s.filial}`)})` : ""}</option>`).join(""));
    $("#filtro_tipo").append(Object.entries(opcoes.tipos_produto || {}).map(([v, t]) => `<option value="${v}">${escapar(t)}</option>`).join(""));
    $("#conta_meses").html(Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}"${i + 1 === 3 ? " selected" : ""}>${i + 1} ${i ? "meses" : "mês"}</option>`).join(""));
    if (opcoes.formula && opcoes.formula.length) $("#texto_formula").text(opcoes.formula.map((c) => `${c.sinal < 0 ? "−" : "+"} ${c.nome.toLowerCase()}`).join(" ").replace(/^\+ /, ""));
    const opcoesDe = (campo) => ((catalogo && catalogo.campos) || []).find((c) => c.campo === campo);
    for (const [id, campo] of [["#filtro_grupo", "grupo"], ["#filtro_marca", "marca"]]) {
        const c = opcoesDe(campo);
        $(id).html(((c && c.opcoes) || []).map((x) => `<option value="${escapar(x.valor)}">${escapar(x.texto)}</option>`).join(""));
    }
    $("#filtro_setores, #filtro_grupo, #filtro_marca").each(function () {
        $(this).select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: $(this).data("placeholder"), closeOnSelect: false });
    });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let contexto = () => null;
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "necessidade_compra",
        catalogo: "/necessidade_compra/filtros",
        nomeSingular: "produto",
        nomePlural: "produtos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/necessidade_compra/", { ...parametros(lerFiltrosTela(), false), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([carregarOpcoes(), filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("necessidade_compra")]);
    aplicarFiltros({ ...PADRAO, ...(lerSalvo(CHAVE_FILTROS) || {}) });
    definirFiltrosPrevia(parametrosConta);

    // Seleção múltipla: o botão "Comprar marcados" mostra a quantidade
    $("#menu_lote").html(itensLote());
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);
    const atualizarSelecao = () => {
        const qtd = selecionados().length;
        $("#qtd_lote").text(qtd ? `(${qtd})` : "");
        $("#btnLote").prop("disabled", !qtd);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao, contexto } = criarListagem({ getFiltros: () => parametros(), aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecao);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "necessidade_compra", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    const comPausa = () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); };
    $("#filtro_texto, #conta_dias, #conta_seguranca").on("input", comPausa);
    $("#filtro_setores, #filtro_situacao, #filtro_modo_fornecedor, #filtro_grupo, #filtro_marca, #filtro_tipo, #filtro_unidade, #conta_meses, #conta_acertos").on("change", recarregar);
    const escolherFornecedor = () => buscarFornecedor({
        titulo: "Filtrar pelo fornecedor",
        aoSelecionar: (r) => { definirFornecedor(r.codigo, textoFornecedor(r)); recarregar(); },
        aoLimpar: () => { definirFornecedor("", ""); recarregar(); },
        temValor: () => !!$("#filtro_fornecedor").val(),
    });
    $("#filtro_fornecedor_buscar, #filtro_fornecedor_texto").on("click", escolherFornecedor);
    $("#filtro_fornecedor_texto").on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolherFornecedor(); } });

    $("#btnComoCalcular").on("click", function () {
        const aberto = $("#painel_como_calcular").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        editados.limpar();
        aplicarFiltros({ ...PADRAO, setores: opcoes ? opcoes.padrao_setores.map(String) : [] });
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // "Comprar" editável: grava ao sair do campo (ou Enter) e redesenha a célula
    const redesenharComprar = (produto) => {
        const o = registro(produto);
        if (o) $(`.nc-comprar-campo[data-produto="${produto}"]`).closest(".nc-comprar").replaceWith(colunaComprar(o));
        descreverFiltros(tabela.page.info().recordsDisplay, contexto());
    };
    $("#datatable-list-necessidade").on("change", ".nc-comprar-campo", function () {
        const produto = String($(this).data("produto"));
        const o = registro(produto);
        if (!o) return;
        let valor = Math.max(Number(String($(this).val()).replace(",", ".")) || 0, 0);
        if ((o.fator_compra > 1 || o.fracionavel === "N") && valor % 1) {
            valor = Math.ceil(valor);
            toastr["info"](`A unidade ${o.unidade_compra} aceita só quantidade inteira: ajustado para ${valor}.`);
        }
        editados.definir(produto, valor, o.comprar);
        redesenharComprar(produto);
    });
    $("#datatable-list-necessidade").on("keydown", ".nc-comprar-campo", function (e) { if (e.key === "Enter") { e.preventDefault(); $(this).trigger("change").trigger("blur"); } });
    // Clicar no campo não abre a prévia nem marca a linha
    $("#datatable-list-necessidade").on("click", ".nc-comprar, .nc-comprar *", (e) => e.stopPropagation());
    $("#datatable-list-necessidade").on("click", ".nc-voltar-sugerido", function (e) {
        e.preventDefault();
        editados.voltar($(this).data("produto"));
        redesenharComprar(String($(this).data("produto")));
    });
    $(document).on("click", "#desfazer_editados", (e) => {
        e.preventDefault();
        editados.limpar();
        tabela.ajax.reload(null, false);
    });

    // Prévia: clique na linha (ou "Ver") abre o painel; duplo clique ou Enter abre o produto
    const painel = criarPainelDetalhe({ chave: "necessidade_compra", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-necessidade", grid: "#datatable-necessidade-lista", tabela: () => tabela,
        abrir: (produto) => { location.href = `${base()}/general/products/view/${encodeURIComponent(produto)}`; },
    });
    $("#datatable-list-necessidade").on("click", ".nc-ver-previa", function (e) {
        e.stopPropagation();
        painel.abrir(String($(this).data("produto")));
    });
    $("#datatable-list-necessidade").on("change", "#datatable-necessidade-lista input[type=checkbox]", () => setTimeout(atualizarSelecao));

    const executar = async (acao, produtos) => {
        if (negado(acao)) return;
        const itens = itensDe(produtos);
        if (!itens.length) return;
        const fn = { solicitacoes: gerarSolicitacoes, cotacao: criarCotacao, orcamentos: gerarOrcamentos }[acao];
        const feito = fn ? await fn(itens) : acao === "transferir" ? await transferir(itens, parametrosConta()) : false;
        if (feito) {
            produtos.forEach((p) => editados.voltar(p));
            if (produtos.length > 1) tabela.column(0).checkboxes.deselectAll();
            tabela.ajax.reload(null, false);
            if (painel.aberto() && produtos.includes(String(painel.atual()))) painel.abrir(painel.atual());
            atualizarSelecao();
        }
    };

    // Ações em lote (os marcados) e "Mais ações" de uma linha ou da prévia
    $("#menu_lote").on("click", "[data-acao-lote]", (e) => {
        e.preventDefault();
        executar(String($(e.currentTarget).data("acao-lote")), selecionados());
    });
    $(document).on("click", "[data-acao-necessidade]", (e) => {
        e.preventDefault();
        const acao = String($(e.currentTarget).data("acao-necessidade"));
        const produto = String($(e.currentTarget).data("codigo"));
        const o = registro(produto);
        if (negado(acao)) return;
        if (acao === "previa") painel.abrir(produto);
        else if (acao === "ver-produto") location.href = `${base()}/general/products/view/${encodeURIComponent(produto)}`;
        else if (acao === "movimentacao" && o) abrirMovimentacao(o);
        else executar(acao, [produto]);
    });

    // Exporta todos os produtos com os filtros, a ordem e as quantidades editadas
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = parametros();
        const extras = { colunas: colunasGrid.atuais.join(","), editados: JSON.stringify(editados.editados()), agrupar: $(this).data("agrupar") || "" };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.fornecedor) extras.fornecedor_nome = $("#filtro_fornecedor_texto").text();
        const params = new URLSearchParams(Object.fromEntries(Object.entries({ ...filtros, ...extras, ordem: ordenacao[coluna] || "descricao", direcao }).filter(([, v]) => v !== "" && v !== undefined)));
        abrirExportacao({ url: `${base()}/purchase/purchase_needs/exportar/${formato}?${params}`, formato, tabela, titulo: "Necessidade de compra" });
    });

    $("#filtro_texto").trigger("focus");
});
