import { api_get } from "../../helpers/api/get.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { escapar, quantidade, data, obter, acessoNegado } from "./utils/formato.js";
import { renderPainel, painelCarregando, marcarSituacao, redimensionarGrafico } from "./utils/painel.js";
import { criarGridProdutos, criarGridMovimentos, ORDENACAO_PRODUTOS, ORDENACAO_MOVIMENTOS } from "./utils/grids.js";

/*
 * Compras > Movimentação de estoque: filtros na tela (empresa, setor, produto, tipo, entrada/saída e
 * período) que atualizam o painel e a grid; a grid alterna entre a posição por produto e as movimentações.
 */

const CHAVE_FILTROS = "estoque_movimentacao_filtros";
const CHAVE_PAINEL = "estoque_movimentacao_painel"; // "fechado" quando o usuário recolheu indicadores e gráficos
const CAMPOS = ["filial", "setor", "produto", "tipo", "ent_sai", "data_inicial", "data_final", "texto", "situacao", "ativo", "unidade", "lote"];
// Unidade das quantidades (API: base | entrada | saida; vazio = base, a de fator 1 de cada produto)
const TEXTO_UNIDADE = {
    "": "Quantidades na unidade base de cada produto (a de fator 1, ex.: M2). As movimentações mostram também a quantidade e a unidade do documento.",
    entrada: "Quantidades na unidade padrão de entrada de cada produto (a do saldo do setor, ex.: UND = 6,25 M2). Os totais do painel somam as quantidades já convertidas.",
    saida: "Quantidades na unidade padrão de saída de cada produto, como a consulta de estoque do SAX desktop. Os totais do painel somam as quantidades já convertidas.",
};
const ATIVO_PADRAO = "S"; // posição por produto: só produtos ativos, salvo escolha do usuário

let visao = "produtos";
let grids = {};
let tiposCarregados = false;

const hoje = () => new Date().toLocaleDateString("sv-SE");
const inicioMes = () => hoje().slice(0, 8) + "01";

function lerFiltros() {
    const f = {};
    CAMPOS.forEach((c) => (f[c] = String($("#filtro_" + c).val() ?? "").trim()));
    return f;
}

/** Filtros do painel (sem a busca e a situação, que são só da grid). */
function filtrosPainel() {
    const { texto, situacao, ativo, lote, ...f } = lerFiltros();
    return f;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltros(), produto_texto: $("#filtro_produto_texto").val(), visao }));
    } catch (e) { /* armazenamento indisponível */ }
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
    if (f.produto) partes.push($("#filtro_produto_texto").val());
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
    painelCarregando();
    const r = await obter("/movimentacao_estoque/resumo", filtrosPainel());
    if (consulta !== ultimaConsulta) return; // filtros mudaram antes da resposta
    if (!r.ok || !r.dados) {
        if (r.status === 403) acessoNegado(r.mensagem);
        else toastr["error"]("Não foi possível calcular o painel de estoque. Tente novamente.");
        $("#indicadores_posicao, #indicadores_periodo").empty();
        return;
    }
    // Linhas de setor com saldo e fator zerado: entram com o fator da unidade do setor (a consulta do desktop as zera)
    const zerado = r.dados.fator_zerado || {};
    $("#aviso_fator_zerado").prop("hidden", !(zerado.linhas > 0)).text(zerado.linhas > 0
        ? `${zerado.linhas.toLocaleString("pt-BR")} ${zerado.linhas === 1 ? "linha de setor tem" : "linhas de setor têm"} saldo com o fator da unidade zerado (${zerado.produtos.toLocaleString("pt-BR")} produto${zerado.produtos === 1 ? "" : "s"}). Aqui esse saldo conta com o fator da unidade ligada ao setor (ou 1), como o SAX desktop usa ao gravar o estoque; a consulta de estoque do desktop mostra essas linhas com saldo zero.`
        : "");
    renderPainel(r.dados, {
        avisoCustos: document.querySelector(".tela")?.getAttribute("data-aviso-custos") || "",
        situacao: $("#filtro_situacao").val(),
    });
}

function mostrarVisao(nova, recarregarGrid = true) {
    visao = nova;
    $("[data-visao].btn").removeClass("active").attr("aria-pressed", "false").filter(`[data-visao="${nova}"]`).addClass("active").attr("aria-pressed", "true");
    $("#grid_produtos").prop("hidden", nova !== "produtos");
    $("#grid_movimentos").prop("hidden", nova !== "movimentos");
    $("#filtro_situacao, #filtro_ativo").prop("hidden", nova !== "produtos");
    // Lote/série: só nas movimentações (mvto_lotes_series)
    $("#filtro_lote_caixa").prop("hidden", nova !== "movimentos");
    // "306*" (código + caractere especial) busca só aquele produto, nas duas visões
    $("#filtro_texto").attr({
        placeholder: nova === "produtos" ? "Produto, código de barras ou identificação (306* = código exato)" : "Produto ou nº do documento (306* = código exato)",
        title: "Digite o código seguido de * (ex.: 306*) para buscar exatamente esse produto",
    });

    if (!grids[nova]) {
        const criar = nova === "produtos" ? criarGridProdutos : criarGridMovimentos;
        grids[nova] = criar({ getFiltros: lerFiltros, aoCarregar: descreverGrid });
    } else {
        if (recarregarGrid) grids[nova].ajax.reload();
        grids[nova].columns.adjust().responsive.recalc();
    }
}

function recarregar({ painel = true } = {}) {
    guardarFiltros();
    descreverFiltros();
    if (painel) atualizarPainel();
    // A outra visão é recarregada ao voltar para ela (mostrarVisao)
    if (grids[visao]) grids[visao].ajax.reload();
}

function definirProduto(codigo, texto) {
    $("#filtro_produto").val(codigo || "");
    $("#filtro_produto_texto").val(codigo ? texto : "");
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
                { icone: "fa-boxes", texto: p.estoque !== null && p.estoque !== undefined ? `Estoque ${quantidade(p.estoque)}${p.unidade ? " " + p.unidade : ""}` : "" },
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

function exportar(visaoExportada, formato) {
    const grid = grids[visaoExportada];
    // PDF de movimentações tem limite de linhas (conferido também no servidor)
    const limite = parseInt(document.querySelector(".tela")?.dataset.limitePdf, 10) || 0;
    if (formato === "pdf" && visaoExportada === "movimentos" && limite && visao === "movimentos" && grid) {
        const total = grid.page.info().recordsDisplay;
        if (total > limite) {
            Swal.fire({
                icon: "info",
                title: "Relatório grande para PDF",
                html: `O relatório em PDF comporta até <b>${limite.toLocaleString("pt-BR")}</b> movimentações e os filtros trazem <b>${total.toLocaleString("pt-BR")}</b>.<br><br>Reduza o período ou exporte em Excel (XLSX) ou CSV, que trazem todas.`,
                confirmButtonText: "Entendi",
            });
            return;
        }
    }
    const mapa = visaoExportada === "produtos" ? ORDENACAO_PRODUTOS : ORDENACAO_MOVIMENTOS;
    const [coluna, direcao] = grid && grid.order()[0] ? grid.order()[0] : [0, visaoExportada === "produtos" ? "asc" : "desc"];
    const f = lerFiltros();
    if (visaoExportada !== visao && visaoExportada === "movimentos") f.situacao = "";
    if (visaoExportada !== "movimentos") f.lote = "";
    const params = new URLSearchParams({
        ...f,
        ordem: mapa[coluna] || (visaoExportada === "produtos" ? "descricao" : "data"),
        direcao,
        filial_nome: textoSelecionado("filtro_filial"),
        setor_nome: textoSelecionado("filtro_setor"),
        produto_nome: f.produto ? $("#filtro_produto_texto").val() : "",
        tipo_nome: textoSelecionado("filtro_tipo"),
    });
    const url = `${window.base_url || ""}/purchase/stock_movement/exportar/${visaoExportada}/${formato}?${params}`;
    if (formato === "pdf") {
        window.open(url, "_blank");
    } else {
        toastr["info"]("Gerando o arquivo. O download começa em instantes.");
        location.href = url;
    }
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
    definirProduto(salvos.produto, salvos.produto_texto);
    await Promise.all([carregarEmpresas(salvos.filial), carregarTipos(salvos.tipo)]);
    iniciarBuscaSetor();
    await carregarSetores(salvos.filial, salvos.setor);

    descreverFiltros();
    atualizarPainel();
    mostrarVisao(salvos.visao === "movimentos" ? "movimentos" : "produtos");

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

    // Clique no produto da posição: mostra as movimentações dele
    // (no celular, com colunas recolhidas, a 1ª célula abre os detalhes da linha)
    $("#grid_produtos").on("click", "tbody tr", function (e) {
        if ($(e.target).closest("a, button, tr.child").length) return;
        if ($(e.target).closest("td.dtr-control").length && $(this).closest("table").hasClass("collapsed")) return;
        const codigo = $(this).data("produto");
        if (!codigo) return;
        definirProduto(codigo, `${codigo} - ${$(this).data("descricao")}`);
        $("#filtro_texto").val("");
        mostrarVisao("movimentos", false);
        recarregar();
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("visao"), $(this).data("formato"));
    });

    if (!tiposCarregados) $("#filtro_tipo").prop("disabled", true);
    $(window).on("resize", () => Object.values(grids).forEach((g) => g.columns.adjust()));
});
