import { api_get } from "../../helpers/api/get.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Vendas > Relatórios gerenciais > Vendas, custos e lucros (relatório 321 do desktop). A API (/vendas_custos_lucros)
 * agrupa os itens vendidos pelo que o usuário escolhe e devolve as linhas com os indicadores, o total geral (quadros e
 * rodapé da grid) e a curva ABC; esta tela só monta os filtros, a grid com as colunas escolhidas e a exportação.
 */

const TELA = "vendas_custos_lucros";
const CHAVE_FILTROS = "vcl_filtros";
const CHAVE_AVANCADO = "vcl_filtro_avancado";
const PADRAO = { agrupar: "produto", periodo: "mes", custo: "medio", tipo_data: "saida", transacoes: "bi", abc_base: "liquido", abc_a: 80, abc_b: 15 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "percentual"]);
// Colunas que ficam por último no "+" do celular (o agrupamento sempre visível; depois lucro e % de lucro)
const PRIORIDADE = { nome: 1, lucro: 2, margem: 3, liquido: 4 };

let filtroAvancado = null;
let colunasGrid = null;
let tabela = null;
let ordenacao = {};
let ultimoResumo = null;
let avisouErro = false;
// Linhas já carregadas (chave -> valores), para somar as selecionadas de qualquer página
const linhasCarregadas = new Map();

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const p2 = (x) => String(x).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v) => (v === null || v === undefined ? "—" : `${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);
const qtd = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    switch ($("#vcl_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0)) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: iso(hoje) };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: iso(hoje) };
        case "personalizado":
            if ($("#vcl_data_inicial").val() && $("#vcl_data_final").val()) return { ini: $("#vcl_data_inicial").val(), fim: $("#vcl_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: iso(hoje) };
    }
}

/** Filtros da tela sem o avançado (os mesmos da exportação). */
function lerFiltrosRapidos() {
    const { ini, fim } = periodo();
    const f = {
        data_inicial: ini,
        data_final: fim,
        agrupar: $("#vcl_agrupar").val() || PADRAO.agrupar,
        custo: $("#vcl_custo").val() || PADRAO.custo,
        tipo_data: $("#vcl_tipo_data").val() || PADRAO.tipo_data,
        transacoes: $("#vcl_transacoes").val() || PADRAO.transacoes,
        abc_base: $("#vcl_abc_base").val() || PADRAO.abc_base,
        abc_a: Number($("#vcl_abc_a").val()) || PADRAO.abc_a,
        abc_b: $("#vcl_abc_b").val() === "" ? PADRAO.abc_b : Number($("#vcl_abc_b").val()),
    };
    if ($("#vcl_filial").val()) f.filial = $("#vcl_filial").val();
    if ($("#vcl_somar_frete").is(":checked")) f.somar_frete = "S";
    const texto = $("#vcl_texto").val().trim();
    if (texto) f.texto = texto;
    return f;
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({
            agrupar: $("#vcl_agrupar").val(), periodo: $("#vcl_periodo").val(), ini: $("#vcl_data_inicial").val(), fim: $("#vcl_data_final").val(),
            filial: $("#vcl_filial").val(), custo: $("#vcl_custo").val(), texto: $("#vcl_texto").val(), tipo_data: $("#vcl_tipo_data").val(),
            transacoes: $("#vcl_transacoes").val(), somar_frete: $("#vcl_somar_frete").is(":checked"), abc_base: $("#vcl_abc_base").val(),
            abc_a: $("#vcl_abc_a").val(), abc_b: $("#vcl_abc_b").val(),
        }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

/** Grava um select só se a opção existir (filtros salvos de outra sessão podem não valer mais). */
function escolher(seletor, valor) {
    if (valor !== undefined && valor !== null && $(seletor).find(`option[value="${String(valor).replace(/"/g, "")}"]`).length) $(seletor).val(valor);
}

function restaurarFiltros() {
    let s = null;
    try { s = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { s = null; }
    if (!s) return;
    escolher("#vcl_agrupar", s.agrupar);
    escolher("#vcl_periodo", s.periodo);
    $("#vcl_data_inicial").val(s.ini || "");
    $("#vcl_data_final").val(s.fim || "");
    escolher("#vcl_filial", s.filial);
    escolher("#vcl_custo", s.custo);
    $("#vcl_texto").val(s.texto || "");
    escolher("#vcl_tipo_data", s.tipo_data);
    escolher("#vcl_transacoes", s.transacoes);
    $("#vcl_somar_frete").prop("checked", !!s.somar_frete);
    escolher("#vcl_abc_base", s.abc_base);
    if (s.abc_a) $("#vcl_abc_a").val(s.abc_a);
    if (s.abc_b !== undefined && s.abc_b !== "") $("#vcl_abc_b").val(s.abc_b);
}

function aplicarPadrao() {
    $("#vcl_agrupar").val(PADRAO.agrupar);
    $("#vcl_periodo").val(PADRAO.periodo);
    $("#vcl_data_inicial, #vcl_data_final, #vcl_texto, #vcl_filial").val("");
    $("#vcl_custo").val(PADRAO.custo);
    $("#vcl_tipo_data").val(PADRAO.tipo_data);
    $("#vcl_transacoes").val(PADRAO.transacoes);
    $("#vcl_somar_frete").prop("checked", false);
    $("#vcl_abc_base").val(PADRAO.abc_base);
    $("#vcl_abc_a").val(PADRAO.abc_a);
    $("#vcl_abc_b").val(PADRAO.abc_b);
}

/** Mostra as datas no personalizado, os textos da curva ABC e quantas opções fogem do padrão. */
function atualizarControles() {
    $("#vcl_datas").toggleClass("d-none", $("#vcl_periodo").val() !== "personalizado");
    const a = Number($("#vcl_abc_a").val()) || PADRAO.abc_a;
    const b = Number($("#vcl_abc_b").val()) || 0;
    $("#vcl_abc_a_texto").text(a);
    $("#vcl_abc_ab_texto").text(Math.min(a + b, 100));
    const alteradas = [
        $("#vcl_tipo_data").val() !== PADRAO.tipo_data,
        $("#vcl_transacoes").val() !== PADRAO.transacoes,
        $("#vcl_somar_frete").is(":checked"),
        $("#vcl_abc_base").val() !== PADRAO.abc_base || a !== PADRAO.abc_a || b !== PADRAO.abc_b,
    ].filter(Boolean).length;
    $("#vcl_opcoes_qtd").text(alteradas).toggleClass("d-none", !alteradas);
}

function descreverFiltros(total) {
    const partes = [`${Number(total).toLocaleString("pt-BR")} ${total === 1 ? "linha" : "linhas"} por ${$("#vcl_agrupar option:selected").text().toLowerCase()}`];
    const { ini, fim } = periodo();
    partes.push(`${ini.split("-").reverse().join("/")} a ${fim.split("-").reverse().join("/")}`);
    if ($("#vcl_filial").val()) partes.push($("#vcl_filial option:selected").text());
    if ($("#vcl_transacoes").val() === "todas") partes.push("todas as transações de venda");
    if ($("#vcl_somar_frete").is(":checked")) partes.push("com frete");
    if ($("#vcl_texto").val().trim()) partes.push(`"${$("#vcl_texto").val().trim()}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    $("#vcl_resumo").text(partes.join(" · "));
}

// ---------- Quadros ----------

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}
    </div>`;
}

function desenharQuadros(s) {
    if (!s) return $("#vcl_kpis").empty();
    const custo = $("#vcl_custo").val() === "ultimo" ? "último custo" : "custo médio";
    const notas = s.notas !== null && s.notas !== undefined ? `${Number(s.notas).toLocaleString("pt-BR")} notas · ` : "";
    const vermelho = "#b91c1c";
    $("#vcl_kpis").html([
        kpi("fa-dollar-sign", "Faturamento líquido", brl(s.liquido), `${notas}bruto ${brl(s.bruto)}`),
        kpi("fa-boxes", "Custo", brl(s.custo), `pelo ${custo}`),
        kpi("fa-chart-line", "Lucro bruto", brl(s.lucro), `${pct(s.margem)} de lucro`, s.lucro < 0 ? vermelho : ""),
        s.lucro_esperado === null
            ? kpi("fa-bullseye", "Lucro esperado", "—", "os itens não têm preço de tabela gravado")
            : kpi("fa-bullseye", "Lucro esperado", brl(s.lucro_esperado), `${pct(s.margem_esperada)} pelo preço de tabela`),
        kpi("fa-tags", "Deixou de ganhar no desconto", s.perda_desconto === null ? "—" : brl(s.perda_desconto), `descontos ${brl(s.desconto)}`, s.perda_desconto > 0 ? "#b45309" : ""),
        kpi("fa-undo", "Devoluções", brl(s.devolvido), s.notas_devolucao ? `${Number(s.notas_devolucao).toLocaleString("pt-BR")} notas de devolução` : "já descontadas acima"),
    ].join(""));
    const unidades = (s.unidades || []).filter((u) => Number(u.quantidade));
    $("#vcl_unidades").text(unidades.length ? `Quantidade vendida: ${unidades.map((u) => `${qtd(u.quantidade)} ${u.unidade === "—" ? "sem unidade" : u.unidade}`).join(" · ")}` : "");
}

// ---------- Grid ----------

function numero(valor, casas = 2) {
    const texto = Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
    return `<span class="grid-numero${Number(valor) < 0 ? " vcl-negativo" : ""}">${texto}</span>`;
}

const DESENHOS = {
    agrupamento: (l) => {
        const codigo = l.codigo !== "" && l.codigo !== l.nome && l.codigo !== "0" ? `<span class="grid-numero text-muted mr-1">${escapar(l.codigo)}</span>` : "";
        return `<div class="grid-titulo">${codigo}${escapar(l.nome)}</div>${l.sub ? `<div class="grid-subtitulo">${escapar(l.sub)}</div>` : ""}`;
    },
    percentual: (l, c) => (l[c.dado] === null || l[c.dado] === undefined ? '<span class="grid-subtitulo">—</span>' : `${numero(l[c.dado], 2)}<span class="grid-subtitulo">%</span>`),
    abc: (l) => (l.abc ? `<span class="vcl-abc ${escapar(l.abc)}" title="Classe ${escapar(l.abc)} da curva ABC">${escapar(l.abc)}</span>` : '<span class="grid-subtitulo">—</span>'),
    moeda: (l, c) => (l[c.dado] === null || l[c.dado] === undefined ? '<span class="grid-subtitulo">—</span>' : numero(l[c.dado], 2)),
};

function desenharCelula(c, l) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](l, c);
    return formatarValor(c, l[c.dado]);
}

/**
 * Linha de total: os mesmos desenhos, com o nome "Total geral" e sem a curva ABC. Preenche célula a célula pelo
 * DataTables (reescrever o <tfoot> devolveria as colunas que o modo responsivo escondeu e alargaria a página).
 */
function desenharTotal(colunas, s) {
    const linha = { ...s, nome: "Total geral", codigo: "", sub: "", abc: "", unidade: "", participacao: 100, pct_abc: null };
    colunas.forEach((c, i) => {
        $(tabela.column(i + 1).footer())
            .toggleClass("text-right text-nowrap", DIREITA.has(c.tipo))
            .html(c.tipo === "agrupamento" ? "Total geral" : desenharCelula(c, linha));
    });
}

async function consultar(params) {
    const busca = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") busca.append(k, v); });
    const resposta = await fetch(`${api_url}/vendas_custos_lucros/?${busca}`, { method: "GET", headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
}

function montarGrid() {
    const colunas = colunasEscolhidas(colunasGrid);
    if (tabela) tabela.destroy();
    $("#vcl_grid").html(`
        <table id="vcl_tabela" class="table grid-padrao w-100">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
            <tfoot><tr><td></td>${colunas.map(() => "<td></td>").join("")}</tr></tfoot>
        </table>`);
    ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    linhasCarregadas.clear();

    tabela = $("#vcl_tabela").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[25, 50, 100, 500], [25, 50, 100, 500]],
        order: [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        // Coluna 0: caixa de seleção com a chave da linha (soma das selecionadas no resumo)
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "agrupamento" ? "vcl-largo" : c.tipo === "abc" ? "text-center" : "",
            })),
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : null;
            const params = {
                ...lerFiltros(),
                colunas: colunas.map((c) => c.coluna).join(","),
                offset: data.start,
                limit: data.length,
            };
            if (ordem && ordenacao[ordem.column]) Object.assign(params, { ordem: ordenacao[ordem.column], direcao: ordem.dir });
            consultar(params)
                .then((r) => {
                    if (!r.ok) {
                        if (!avisouErro || r.status !== 403) avisarErroApi(r, "Não foi possível montar o relatório");
                        avisouErro = true;
                        ultimoResumo = null;
                        desenharQuadros(null);
                        callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                        return;
                    }
                    const d = r.dados;
                    ultimoResumo = d.resumo;
                    desenharQuadros(d.resumo);
                    desenharTotal(colunas, d.resumo);
                    if (d.limitado) toastr["warning"]("O agrupamento passou de 50.000 linhas: só as primeiras entraram. Use um período menor ou outro agrupamento.");
                    callback({
                        draw: data.draw,
                        recordsTotal: d.total,
                        recordsFiltered: d.total,
                        data: d.data.map((l) => {
                            linhasCarregadas.set(String(l.chave), l);
                            return [String(l.chave), ...colunas.map((c) => desenharCelula(c, l))];
                        }),
                    });
                    descreverFiltros(d.total);
                    resumirSelecionadas();
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar o relatório. Tente novamente.");
                });
        },
    });
}

/** Soma das linhas marcadas (faturamento, lucro e % de lucro) junto do resumo dos filtros. */
function resumirSelecionadas() {
    if (!tabela) return;
    const chaves = tabela.column(0).checkboxes.selected().toArray().map(String);
    const linhas = chaves.map((k) => linhasCarregadas.get(k)).filter(Boolean);
    if (!linhas.length) return $("#vcl_selecao").remove();
    const liquido = linhas.reduce((t, l) => t + Number(l.liquido || 0), 0);
    const lucro = linhas.reduce((t, l) => t + Number(l.lucro || 0), 0);
    const margem = liquido > 0 ? (lucro / liquido) * 100 : null;
    const participacao = ultimoResumo && ultimoResumo.liquido ? (liquido / ultimoResumo.liquido) * 100 : null;
    if (!$("#vcl_selecao").length) $("#vcl_filtros").after('<div class="text-muted" id="vcl_selecao" aria-live="polite"></div>');
    $("#vcl_selecao").html(`<b>${linhas.length} ${linhas.length === 1 ? "selecionada" : "selecionadas"}:</b> faturamento ${brl(liquido)}`
        + `${participacao !== null ? ` (${pct(participacao)} do total)` : ""} · lucro ${brl(lucro)} · ${pct(margem)} de lucro`
        + ' <button type="button" class="btn btn-link btn-sm p-0 ml-1" id="btnLimparSelecao">limpar seleção</button>');
}

function recarregar({ voltarOrdem = false } = {}) {
    atualizarControles();
    guardarFiltros();
    if (!tabela) return;
    // Filtros novos: as linhas mudam, então a seleção começa de novo
    tabela.column(0).checkboxes.deselectAll();
    linhasCarregadas.clear();
    $("#vcl_selecao").remove();
    if (voltarOrdem) tabela.order([]);
    tabela.ajax.reload();
}

// ---------- Início ----------

$(async function () {
    // Agrupamentos e empresas liberadas
    const opcoes = await api_get("/vendas_custos_lucros/opcoes").catch(() => null);
    if (!opcoes || typeof opcoes === "string") {
        avisarErroApi({ status: Number(String(opcoes || "").replace(/\D/g, "")) || 0, dados: null, mensagem: "" }, "Não foi possível abrir o relatório");
    }
    const assuntos = {};
    ((opcoes && opcoes.agrupamentos) || [{ valor: "produto", texto: "Produto", assunto: "Produto" }]).forEach((a) => {
        (assuntos[a.assunto] = assuntos[a.assunto] || []).push(a);
    });
    $("#vcl_agrupar").html(Object.entries(assuntos).map(([assunto, lista]) =>
        `<optgroup label="${escapar(assunto)}">${lista.map((a) => `<option value="${escapar(a.valor)}">${escapar(a.texto)}</option>`).join("")}</optgroup>`).join(""));
    ((opcoes && opcoes.empresas) || []).forEach((e) => $("#vcl_filial").append(new Option(e.texto, e.valor)));

    // Filtro avançado: condições sobre os itens vendidos (produto, cliente, venda...), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/vendas_custos_lucros/filtros",
        nomeSingular: "linha",
        nomePlural: "linhas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/vendas_custos_lucros/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });
    [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA)]);
    aplicarPadrao();
    restaurarFiltros();
    atualizarControles();
    montarGrid();

    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: () => { $("#vcl_selecao").remove(); montarGrid(); } }));

    // Seleção: soma das linhas marcadas
    $("#vcl_grid").on("change", "input[type=checkbox]", () => setTimeout(resumirSelecionadas));
    $("#vcl_grid").on("select.dt deselect.dt", "table", () => setTimeout(resumirSelecionadas));
    $(document).on("click", "#btnLimparSelecao", () => { tabela.column(0).checkboxes.deselectAll(); resumirSelecionadas(); });

    // O painel de opções não fecha ao clicar dentro dele
    $("#vcl_opcoes").on("click", (e) => e.stopPropagation());

    $("#vcl_agrupar").on("change", () => recarregar({ voltarOrdem: true }));
    $("#vcl_periodo").on("change", () => {
        atualizarControles();
        if ($("#vcl_periodo").val() === "personalizado") {
            const { ini, fim } = periodo();
            if (!$("#vcl_data_inicial").val()) $("#vcl_data_inicial").val(ini);
            if (!$("#vcl_data_final").val()) $("#vcl_data_final").val(fim);
        }
        recarregar();
    });
    $("#vcl_data_inicial, #vcl_data_final, #vcl_filial, #vcl_custo, #vcl_tipo_data, #vcl_transacoes, #vcl_somar_frete, #vcl_abc_base").on("change", () => recarregar());

    let temporizador = null;
    const comPausa = () => { clearTimeout(temporizador); temporizador = setTimeout(() => recarregar(), 400); };
    $("#vcl_texto, #vcl_abc_a, #vcl_abc_b").on("input", comPausa);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarPadrao();
        recarregar({ voltarOrdem: true });
    });

    // Exporta todas as linhas com os filtros, o agrupamento e a ordem atuais
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        const ordem = tabela.order()[0];
        if (ordem && ordenacao[ordem[0]]) Object.assign(extras, { ordem: ordenacao[ordem[0]], direcao: ordem[1] });
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) extras.filial_nome = $("#vcl_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras });
        const url = `${window.base_url || ""}/sales/sales_cost_profit/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: "Vendas, custos e lucros" });
    });
});
