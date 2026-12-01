import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Vendas > Relatórios gerenciais > Vendas, custos e lucros (relatório 321 do desktop). A API (/vendas_custos_lucros)
 * agrupa os itens vendidos pelo que o usuário escolhe e devolve as linhas com os indicadores, o total geral (quadros e
 * rodapé da grid), o período de comparação e a curva ABC; esta tela monta os filtros, a grid com as colunas escolhidas,
 * a prévia da linha (com a evolução mês a mês e o "Detalhar por"), a trilha do detalhamento, o gráfico, as análises
 * salvas e a exportação.
 */

const TELA = "vendas_custos_lucros";
const TELA_ANALISES = "vendas_custos_lucros_analises";
const CHAVE_FILTROS = "vcl_filtros";
const CHAVE_AVANCADO = "vcl_filtro_avancado";
const CHAVE_GRAFICO = "vcl_grafico_aberto";
const PADRAO = { itens: "produtos", agrupar: "produto", periodo: "mes", custo: "medio", tipo_data: "saida", transacoes: "bi", comparar: "anterior", abc_base: "liquido", abc_a: 80, abc_b: 15 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "percentual"]);
// Colunas que ficam por último no "+" do celular (o agrupamento sempre visível; depois lucro e % de lucro)
const PRIORIDADE = { nome: 1, lucro: 2, margem: 3, liquido: 4 };
// Valores unitários: casas do parâmetro DECIMAL_PROD_UNIT (as demais colunas de dinheiro ficam com 2)
const UNITARIOS = new Set(["unitario", "preco_tabela_unit", "custo_unit"]);
// Duplo clique detalha pelo agrupamento seguinte mais comum
const PROXIMO = { tipo_item: "produto", produto: "cliente", cliente: "produto", vendedor: "cliente", vendedor_cliente: "cliente", mes: "produto", dia: "nota", ano: "mes", nota: "produto" };

let filtroAvancado = null;
let colunasGrid = null;
let tabela = null;
let ordenacao = {};
let ultimoResumo = null;
let ultimaResposta = null;
let avisouErro = false;
// Número da última consulta da grid: respostas de consultas anteriores (o usuário trocou o filtro antes de chegarem) são
// ignoradas, para não sobrescrever o resumo e os quadros com números de outro filtro
let consultaAtual = 0;
let formato = { casas_qtde: 3, casas_unit: 2, marca: "Marca" };
let agrupamentos = [];
let trilha = []; // [{ agrupar, chave, nome }]
let painel = null;
let grafico = null;
// Linhas já carregadas (chave -> valores), para a prévia e para somar as selecionadas de qualquer página
const linhasCarregadas = new Map();

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const p2 = (x) => String(x).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => String(v || "").slice(0, 10).split("-").reverse().join("/");
const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v) => (v === null || v === undefined ? "—" : `${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);
const qtd = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: formato.casas_qtde });
const itensAtuais = () => $("#vcl_itens").val() || PADRAO.itens;
/** Nome do agrupamento para os itens escolhidos (ex.: "Produto" vira "Serviço" ou "Produto / serviço"). */
const nomeAgrupamento = (valor) => {
    const a = agrupamentos.find((x) => x.valor === valor);
    if (!a) return valor;
    return (a.rotulos && a.rotulos[itensAtuais()]) || a.texto;
};
/** O agrupamento vale para os itens escolhidos (os só de produto não valem em serviços; "Produtos e serviços" só em tudo). */
const agrupamentoVale = (a, itens = itensAtuais()) => !((itens === "servicos" && a.so_produtos) || (a.so && !a.so.includes(itens)));

/** Aviso de permissão da escolha de itens (vazio quando pode): produtos 321, serviços 337, tudo as duas. */
const avisoDosItens = (itens) => (itens === "servicos" ? avisoPermissao("servicos") : itens === "tudo" ? (avisoPermissao("produtos") || avisoPermissao("servicos")) : avisoPermissao("produtos"));

/** Monta a lista "Agrupar por" para os itens escolhidos, mantendo a escolha quando ela ainda vale. */
function desenharAgrupamentos() {
    const atual = $("#vcl_agrupar").val() || PADRAO.agrupar;
    const assuntos = {};
    agrupamentos.filter((a) => agrupamentoVale(a)).forEach((a) => { (assuntos[a.assunto] = assuntos[a.assunto] || []).push(a); });
    $("#vcl_agrupar").html(Object.entries(assuntos).map(([assunto, lista]) =>
        `<optgroup label="${escapar(itensAtuais() === "servicos" && assunto === "Produto" ? "Serviço" : assunto)}">${lista.map((a) => `<option value="${escapar(a.valor)}">${escapar(nomeAgrupamento(a.valor))}</option>`).join("")}</optgroup>`).join(""));
    $("#vcl_agrupar").val($(`#vcl_agrupar option[value="${atual}"]`).length ? atual : PADRAO.agrupar);
}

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

/** Filtros da tela sem o avançado e sem a busca (a base da prévia, do gráfico e da contagem). */
function lerFiltrosBase() {
    const { ini, fim } = periodo();
    const f = {
        data_inicial: ini,
        data_final: fim,
        itens: itensAtuais(),
        agrupar: $("#vcl_agrupar").val() || PADRAO.agrupar,
        custo: $("#vcl_custo").val() || PADRAO.custo,
        tipo_data: $("#vcl_tipo_data").val() || PADRAO.tipo_data,
        transacoes: $("#vcl_transacoes").val() || PADRAO.transacoes,
        comparar: $("#vcl_comparar").val() || PADRAO.comparar,
        abc_base: $("#vcl_abc_base").val() || PADRAO.abc_base,
        abc_a: Number($("#vcl_abc_a").val()) || PADRAO.abc_a,
        abc_b: $("#vcl_abc_b").val() === "" ? PADRAO.abc_b : Number($("#vcl_abc_b").val()),
    };
    if ($("#vcl_filial").val()) f.filial = $("#vcl_filial").val();
    if ($("#vcl_somar_frete").is(":checked")) f.somar_frete = "S";
    if (trilha.length) f.detalhe = JSON.stringify(trilha.map((n) => ({ agrupar: n.agrupar, chave: n.chave })));
    return f;
}

function lerFiltrosRapidos() {
    const f = lerFiltrosBase();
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

/** Configuração da tela (filtros, opções e trilha), a mesma guardada na sessão e nas análises salvas. */
function configuracao() {
    return {
        itens: itensAtuais(), agrupar: $("#vcl_agrupar").val(), periodo: $("#vcl_periodo").val(), ini: $("#vcl_data_inicial").val(), fim: $("#vcl_data_final").val(),
        filial: $("#vcl_filial").val(), custo: $("#vcl_custo").val(), texto: $("#vcl_texto").val(), tipo_data: $("#vcl_tipo_data").val(),
        transacoes: $("#vcl_transacoes").val(), comparar: $("#vcl_comparar").val(), somar_frete: $("#vcl_somar_frete").is(":checked"),
        abc_base: $("#vcl_abc_base").val(), abc_a: $("#vcl_abc_a").val(), abc_b: $("#vcl_abc_b").val(), detalhe: trilha,
    };
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(configuracao()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

/** Grava um select só se a opção existir (configuração de outra sessão ou análise antiga pode não valer mais). */
function escolher(seletor, valor) {
    if (valor !== undefined && valor !== null && $(seletor).find(`option[value="${String(valor).replace(/"/g, "")}"]`).length) $(seletor).val(valor);
}

function aplicarConfiguracao(s) {
    if (!s) return;
    escolher("#vcl_itens", s.itens || PADRAO.itens);
    desenharAgrupamentos();
    escolher("#vcl_agrupar", s.agrupar);
    escolher("#vcl_periodo", s.periodo);
    $("#vcl_data_inicial").val(s.ini || "");
    $("#vcl_data_final").val(s.fim || "");
    $("#vcl_filial").val("");
    escolher("#vcl_filial", s.filial);
    escolher("#vcl_custo", s.custo);
    $("#vcl_texto").val(s.texto || "");
    escolher("#vcl_tipo_data", s.tipo_data);
    escolher("#vcl_transacoes", s.transacoes);
    escolher("#vcl_comparar", s.comparar);
    $("#vcl_somar_frete").prop("checked", !!s.somar_frete);
    escolher("#vcl_abc_base", s.abc_base);
    if (s.abc_a) $("#vcl_abc_a").val(s.abc_a);
    if (s.abc_b !== undefined && s.abc_b !== "") $("#vcl_abc_b").val(s.abc_b);
    trilha = Array.isArray(s.detalhe) ? s.detalhe.filter((n) => n && agrupamentos.some((a) => a.valor === n.agrupar)).slice(0, 6) : [];
}

function restaurarFiltros() {
    try { aplicarConfiguracao(JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null")); } catch (e) { /* armazenamento indisponível */ }
}

function aplicarPadrao() {
    $("#vcl_itens").val(PADRAO.itens);
    desenharAgrupamentos();
    $("#vcl_agrupar").val(PADRAO.agrupar);
    $("#vcl_periodo").val(PADRAO.periodo);
    $("#vcl_data_inicial, #vcl_data_final, #vcl_texto, #vcl_filial").val("");
    $("#vcl_custo").val(PADRAO.custo);
    $("#vcl_tipo_data").val(PADRAO.tipo_data);
    $("#vcl_transacoes").val(PADRAO.transacoes);
    $("#vcl_comparar").val(PADRAO.comparar);
    $("#vcl_somar_frete").prop("checked", false);
    $("#vcl_abc_base").val(PADRAO.abc_base);
    $("#vcl_abc_a").val(PADRAO.abc_a);
    $("#vcl_abc_b").val(PADRAO.abc_b);
    trilha = [];
}

/** Mostra as datas no personalizado, os textos da curva ABC, quantas opções fogem do padrão e a trilha. */
function atualizarControles() {
    $("#vcl_datas").toggleClass("d-none", $("#vcl_periodo").val() !== "personalizado");
    const a = Number($("#vcl_abc_a").val()) || PADRAO.abc_a;
    const b = Number($("#vcl_abc_b").val()) || 0;
    $("#vcl_abc_a_texto").text(a);
    $("#vcl_abc_ab_texto").text(Math.min(a + b, 100));
    const alteradas = [
        $("#vcl_tipo_data").val() !== PADRAO.tipo_data,
        $("#vcl_transacoes").val() !== PADRAO.transacoes,
        $("#vcl_comparar").val() !== PADRAO.comparar,
        $("#vcl_somar_frete").is(":checked"),
        $("#vcl_abc_base").val() !== PADRAO.abc_base || a !== PADRAO.abc_a || b !== PADRAO.abc_b,
    ].filter(Boolean).length;
    $("#vcl_opcoes_qtd").text(alteradas).toggleClass("d-none", !alteradas);
    desenharTrilha();
}

function descreverFiltros(total) {
    const partes = [`${Number(total).toLocaleString("pt-BR")} ${total === 1 ? "linha" : "linhas"} por ${nomeAgrupamento($("#vcl_agrupar").val()).toLowerCase()}`];
    if (itensAtuais() !== "produtos") partes.push(itensAtuais() === "servicos" ? "só serviços" : "produtos e serviços");
    const { ini, fim } = periodo();
    partes.push(`${dataBr(ini)} a ${dataBr(fim)}`);
    if ($("#vcl_filial").val()) partes.push($("#vcl_filial option:selected").text());
    if ($("#vcl_transacoes").val() === "todas") partes.push("todas as transações de venda");
    if ($("#vcl_somar_frete").is(":checked")) partes.push("com frete");
    if ($("#vcl_texto").val().trim()) partes.push(`"${$("#vcl_texto").val().trim()}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    $("#vcl_resumo").text(partes.join(" · "));
}

// ---------- Trilha do detalhamento ----------

function textoTrilha() {
    return trilha.map((n) => `${nomeAgrupamento(n.agrupar)}: ${n.nome}`).join(" › ");
}

function desenharTrilha() {
    const $t = $("#vcl_trilha");
    if (!trilha.length) return $t.addClass("d-none").empty();
    const itens = [`<li class="breadcrumb-item"><a href="#" data-nivel="0">Todas as vendas</a></li>`];
    trilha.forEach((n, i) => {
        const rotulo = `${escapar(nomeAgrupamento(n.agrupar))}: <b>${escapar(n.nome)}</b>`;
        itens.push(`<li class="breadcrumb-item"><a href="#" data-nivel="${i + 1}" title="Voltar a este nível">${rotulo}</a></li>`);
    });
    itens.push(`<li class="breadcrumb-item active" aria-current="page">por ${escapar(nomeAgrupamento($("#vcl_agrupar").val()).toLowerCase())}</li>`);
    $t.removeClass("d-none").html(`<ol class="breadcrumb mb-0">${itens.join("")}</ol>`);
}

/** Detalha a linha (chave) do agrupamento atual pelo agrupamento escolhido. */
function detalhar(chave, novoAgrupamento) {
    const linha = linhasCarregadas.get(String(chave));
    const atual = $("#vcl_agrupar").val();
    if (!linha || !novoAgrupamento || novoAgrupamento === atual || trilha.length >= 6) return;
    trilha.push({ agrupar: atual, chave: String(chave), nome: linha.nome });
    $("#vcl_agrupar").val(novoAgrupamento);
    $("#vcl_texto").val("");
    if (painel) painel.fechar();
    recarregar({ voltarOrdem: true });
}

/** Volta ao nível escolhido da trilha (0 = todas as vendas), com o agrupamento daquele nível. */
function voltarNivel(nivel) {
    if (nivel >= trilha.length + 1) return;
    const agrupar = nivel < trilha.length ? trilha[nivel].agrupar : $("#vcl_agrupar").val();
    trilha = trilha.slice(0, nivel);
    $("#vcl_agrupar").val(agrupar);
    if (painel) painel.fechar();
    recarregar({ voltarOrdem: true });
}

// ---------- Quadros ----------

function variacao(atual, anterior, { pontos = false, inverter = false } = {}) {
    if (anterior === null || anterior === undefined || atual === null || atual === undefined) return "";
    let valor;
    let texto;
    if (pontos) {
        valor = Number(atual) - Number(anterior);
        texto = `${valor >= 0 ? "+" : ""}${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} p.p.`;
    } else {
        if (!Number(anterior)) return "";
        valor = ((Number(atual) - Number(anterior)) / Math.abs(Number(anterior))) * 100;
        texto = `${valor >= 0 ? "+" : ""}${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
    }
    const bom = inverter ? valor < 0 : valor > 0;
    const classe = Math.abs(valor) < 0.05 ? "kpi-neutro" : bom ? "kpi-sobe" : "kpi-desce";
    return `<span class="${classe}" title="Comparado com o período de comparação">${valor >= 0 ? "▲" : "▼"} ${texto}</span>`;
}

function kpi(icone, nome, valor, extra = "", cor = "", comparacao = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}${comparacao ? `<div class="kpi-var">${comparacao}</div>` : ""}
    </div>`;
}

function desenharQuadros(s, anterior) {
    if (!s) { $("#vcl_comparacao").text(""); return $("#vcl_kpis").empty(); }
    const a = anterior ? anterior.resumo : null;
    const custo = $("#vcl_custo").val() === "ultimo" ? "último custo" : "custo médio";
    const notas = s.notas !== null && s.notas !== undefined ? `${Number(s.notas).toLocaleString("pt-BR")} notas · ` : "";
    const vermelho = "#b91c1c";
    $("#vcl_kpis").html([
        kpi("fa-dollar-sign", "Faturamento líquido", brl(s.liquido), `${notas}bruto ${brl(s.bruto)}`, "", a && variacao(s.liquido, a.liquido)),
        kpi("fa-boxes", "Custo", brl(s.custo), `pelo ${custo}`, "", a && variacao(s.custo, a.custo, { inverter: true })),
        kpi("fa-chart-line", "Lucro bruto", brl(s.lucro), `${pct(s.margem)} de lucro`, s.lucro < 0 ? vermelho : "",
            a && `${variacao(s.lucro, a.lucro)} · margem ${variacao(s.margem, a.margem, { pontos: true })}`),
        s.lucro_esperado === null
            ? kpi("fa-bullseye", "Lucro esperado", "—", "os itens não têm preço de tabela gravado")
            : kpi("fa-bullseye", "Lucro esperado", brl(s.lucro_esperado), `${pct(s.margem_esperada)} pelo preço de tabela`),
        kpi("fa-tags", "Deixou de ganhar no desconto", s.perda_desconto === null ? "—" : brl(s.perda_desconto), `descontos ${brl(s.desconto)}`,
            s.perda_desconto > 0 ? "#b45309" : "", a && a.perda_desconto !== null && s.perda_desconto !== null ? variacao(s.perda_desconto, a.perda_desconto, { inverter: true }) : ""),
        kpi("fa-undo", "Devoluções", brl(s.devolvido), s.notas_devolucao ? `${Number(s.notas_devolucao).toLocaleString("pt-BR")} ${Number(s.notas_devolucao) === 1 ? "nota" : "notas"} de devolução` : "já descontadas acima",
            "", a && variacao(s.devolvido, a.devolvido, { inverter: true })),
    ].join(""));
    const unidades = (s.unidades || []).filter((u) => Number(u.quantidade));
    $("#vcl_unidades").text(unidades.length ? `Quantidade vendida: ${unidades.map((u) => `${qtd(u.quantidade)} ${u.unidade === "—" ? "sem unidade" : u.unidade === "serviços" ? "em serviços" : u.unidade}`).join(" · ")}` : "");
    // Faturamento sem custo lançado (comum em serviços): o lucro desses itens aparece igual ao faturamento
    const semCusto = Number(s.sem_custo || 0);
    const parte = s.liquido > 0 ? (semCusto / s.liquido) * 100 : 0;
    $("#vcl_sem_custo").toggleClass("d-none", !(semCusto > 0 && parte >= 0.5)).html(semCusto > 0 && parte >= 0.5
        ? `<i class="fas fa-exclamation-triangle mr-1"></i><b>${brl(semCusto)}</b> (${pct(parte)} do faturamento) vêm de itens sem custo lançado: o lucro deles aparece igual ao faturamento. `
          + '<a href="#" id="vcl_ver_sem_custo">Ver esses itens</a>'
        : "");
    $("#vcl_comparacao").text(anterior
        ? `Comparação com ${$("#vcl_comparar").val() === "ano" ? "o mesmo período do ano anterior" : "o período anterior"} (${dataBr(anterior.ini)} a ${dataBr(anterior.fim)}): faturamento ${brl(a.liquido)}, lucro ${brl(a.lucro)} (${pct(a.margem)}).`
        : "");
}

// ---------- Grid ----------

function numero(valor, casas = 2) {
    const texto = Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
    return `<span class="grid-numero${Number(valor) < 0 ? " vcl-negativo" : ""}">${texto}</span>`;
}

const vazio = '<span class="grid-subtitulo">—</span>';
const DESENHOS = {
    agrupamento: (l) => {
        const codigo = l.codigo !== "" && l.codigo !== l.nome && l.codigo !== "0" ? `<span class="grid-numero text-muted mr-1">${escapar(l.codigo)}</span>` : "";
        return `<div class="grid-titulo">${codigo}${escapar(l.nome)}</div>${l.sub ? `<div class="grid-subtitulo">${escapar(l.sub)}</div>` : ""}`;
    },
    percentual: (l, c) => (l[c.dado] === null || l[c.dado] === undefined ? vazio : `${numero(l[c.dado], 2)}<span class="grid-subtitulo">%</span>`),
    abc: (l) => (l.abc ? `<span class="vcl-abc ${escapar(l.abc)}" title="Classe ${escapar(l.abc)} da curva ABC">${escapar(l.abc)}</span>` : vazio),
    moeda: (l, c) => (l[c.dado] === null || l[c.dado] === undefined ? vazio : numero(l[c.dado], UNITARIOS.has(c.coluna) ? formato.casas_unit : 2)),
    quantidade: (l, c) => (l[c.dado] === null || l[c.dado] === undefined ? vazio
        : `<span class="grid-numero${Number(l[c.dado]) < 0 ? " vcl-negativo" : ""}">${qtd(l[c.dado])}</span>`),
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
            const minha = ++consultaAtual;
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
                    if (minha !== consultaAtual) return callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    if (!r.ok) {
                        if (!avisouErro || r.status !== 403) avisarErroApi(r, "Não foi possível montar o relatório");
                        avisouErro = true;
                        ultimoResumo = null;
                        desenharQuadros(null);
                        callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                        return;
                    }
                    const d = r.dados;
                    ultimaResposta = d;
                    ultimoResumo = d.resumo;
                    if (d.formato) formato = d.formato;
                    desenharQuadros(d.resumo, d.anterior);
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
                    if (minha !== consultaAtual) return;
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

// ---------- Prévia da linha ----------

const linhaPd = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const indicador = (rotulo, valor, extra = "") => `<div class="pd-indicador"><small>${rotulo}</small><strong>${valor}</strong>${extra ? `<small>${extra}</small>` : ""}</div>`;

async function carregarPrevia(chave) {
    const linha = linhasCarregadas.get(String(chave));
    if (!linha) throw { status: 404, mensagem: "Esta linha não está mais na grid. Atualize a tela." };
    const atual = $("#vcl_agrupar").val();
    // Evolução mês a mês da linha: o mesmo relatório agrupado por mês, com a linha no caminho do detalhamento
    const detalhe = [...trilha.map((n) => ({ agrupar: n.agrupar, chave: n.chave })), { agrupar: atual, chave: String(chave) }];
    let meses = [];
    if (atual !== "mes" && atual !== "dia" && atual !== "ano") {
        const base = lerFiltrosBase();
        const avancado = filtroAvancado && filtroAvancado.definicao();
        const r = await consultar({ ...base, ...(avancado ? { avancado: JSON.stringify(avancado) } : {}), agrupar: "mes", detalhe: JSON.stringify(detalhe), colunas: "liquido,lucro,margem", comparar: "nao", ordem: "chave", direcao: "asc", limit: 24 });
    // (o mesmo "itens" da tela vai em base)
        if (r.ok) meses = r.dados.data;
    }
    return { linha, meses, atual };
}

function desenharPrevia({ linha: l, meses, atual }) {
    const maximo = Math.max(...meses.map((m) => Math.abs(Number(m.liquido) || 0)), 1);
    const barras = meses.map((m) => `
        <div class="vcl-mes">
            <span class="vcl-mes-nome">${escapar(m.nome)}</span>
            <span class="vcl-mes-barra"><span style="width:${Math.max(2, Math.round((Math.abs(Number(m.liquido)) / maximo) * 100))}%"></span></span>
            <span class="vcl-mes-valor">${brl(m.liquido)}<small>${pct(m.margem)}</small></span>
        </div>`).join("");
    const usados = new Set([atual, ...trilha.map((n) => n.agrupar)]);
    const assuntos = {};
    agrupamentos.filter((a) => !usados.has(a.valor) && agrupamentoVale(a)).forEach((a) => { (assuntos[a.assunto] = assuntos[a.assunto] || []).push(a); });
    const botoes = trilha.length >= 5 ? '<p class="text-muted small mb-0">A trilha chegou ao limite de níveis. Volte um nível para detalhar de outro jeito.</p>'
        : Object.entries(assuntos).map(([assunto, lista]) => `<div class="mb-1"><small class="text-muted d-block">${escapar(assunto)}</small>`
            + lista.map((a) => `<button type="button" class="btn btn-sm btn-outline-secondary mr-1 mb-1 vcl-detalhar" data-agrupar="${escapar(a.valor)}">${escapar(nomeAgrupamento(a.valor))}</button>`).join("")
            + "</div>").join("");
    const abc = l.abc ? `<span class="vcl-abc ${escapar(l.abc)}">${escapar(l.abc)}</span> ` : "";
    return {
        titulo: `${abc}${escapar(l.nome)}`,
        subtitulo: escapar([nomeAgrupamento(atual), l.codigo && l.codigo !== l.nome && l.codigo !== "0" ? `código ${l.codigo}` : "", l.sub].filter(Boolean).join(" · ")),
        corpo: `
            <div class="pd-secao">
                <div class="pd-indicadores">
                    ${indicador("Faturamento líquido", brl(l.liquido), l.participacao !== null ? `${pct(l.participacao)} do total` : "")}
                    ${indicador("Lucro bruto", brl(l.lucro), `${pct(l.margem)} de lucro`)}
                    ${indicador("Custo", brl(l.custo), l.markup !== null ? `markup ${pct(l.markup)}` : "")}
                    ${indicador("Deixou de ganhar no desconto", l.perda_desconto === null ? "—" : brl(l.perda_desconto), l.margem_esperada !== null ? `esperado ${pct(l.margem_esperada)}` : "sem preço de tabela")}
                </div>
            </div>
            <div class="pd-secao">
                <h3>Volume</h3>
                ${linhaPd("Quantidade", qtd(l.quantidade))}
                ${linhaPd("Preço médio", l.unitario === null ? "—" : brl(l.unitario))}
                ${linhaPd("Notas", Number(l.notas || 0).toLocaleString("pt-BR"))}
                ${linhaPd("Clientes", Number(l.clientes || 0).toLocaleString("pt-BR"))}
                ${Number(l.devolvido) ? linhaPd("Devoluções", brl(l.devolvido)) : ""}
            </div>
            ${meses.length ? `<div class="pd-secao"><h3>Mês a mês</h3>${barras}</div>` : ""}
            <div class="pd-secao"><h3>Detalhar por</h3>${botoes}</div>`,
        rodape: `<small class="text-muted">Duplo clique na linha detalha por ${escapar(nomeAgrupamento(PROXIMO[atual] || "produto").toLowerCase())}.</small>`,
    };
}

// ---------- Gráfico ----------

let graficoAtual = 0;
async function desenharGrafico() {
    if (!$("#vcl_grafico_corpo").hasClass("show")) return;
    const meu = ++graficoAtual;
    const base = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    const r = await consultar({ ...base, ...(avancado ? { avancado: JSON.stringify(avancado) } : {}), colunas: "liquido,lucro,margem", comparar: "nao", ordem: "lucro", direcao: "desc", limit: 10 });
    if (meu !== graficoAtual || !r.ok || !window.Chart) return;
    const linhas = r.dados.data;
    const rotulos = linhas.map((l) => (l.nome.length > 32 ? `${l.nome.slice(0, 31)}…` : l.nome));
    const dados = {
        labels: rotulos,
        datasets: [
            { label: "Faturamento líquido", data: linhas.map((l) => l.liquido), backgroundColor: "rgba(55, 82, 101, 0.35)", borderColor: "#375265", borderWidth: 1 },
            { label: "Lucro bruto", data: linhas.map((l) => l.lucro), backgroundColor: "rgba(21, 128, 61, 0.75)", borderColor: "#15803d", borderWidth: 1 },
        ],
    };
    const opcoes = {
        responsive: true,
        maintainAspectRatio: false,
        legend: { position: "bottom" },
        scales: { xAxes: [{ ticks: { callback: (v) => Number(v).toLocaleString("pt-BR", { notation: "compact" }) } }] },
        tooltips: {
            callbacks: {
                label: (item, d) => `${d.datasets[item.datasetIndex].label}: ${brl(item.xLabel)}${item.datasetIndex === 1 ? ` (${pct(linhas[item.index].margem)})` : ""}`,
            },
        },
    };
    $("#vcl_grafico_titulo").text(`10 maiores por lucro (${nomeAgrupamento($("#vcl_agrupar").val()).toLowerCase()})`);
    if (grafico) grafico.destroy();
    grafico = new Chart(document.getElementById("vcl_grafico").getContext("2d"), { type: "horizontalBar", data: dados, options: opcoes });
}

// ---------- Análises salvas ----------

async function carregarAnalises() {
    const $m = $("#menu_analises");
    $m.html('<span class="dropdown-item-text text-muted small">Carregando…</span>');
    const r = await api_get("/filtro_salvo/", { tela: TELA_ANALISES }).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : [];
    const item = (a) => `
        <div class="d-flex align-items-center">
            <a class="dropdown-item vcl-analise flex-grow-1" href="#" data-id="${a.id}" title="Aplicar esta análise">
                <i class="fas ${a.compartilhado === "S" ? "fa-users" : "fa-user"} text-muted mr-2"></i>${escapar(a.nome)}
                ${a.meu ? "" : `<small class="text-muted ml-1">(${escapar(a.usuario_nome || "")})</small>`}
            </a>
            ${a.pode_alterar ? `<button type="button" class="btn btn-sm btn-link text-danger vcl-analise-excluir" data-id="${a.id}" title="Excluir a análise"><i class="fas fa-trash-alt"></i></button>` : ""}
        </div>`;
    $m.html(`
        <h6 class="dropdown-header">Agrupamento, colunas, opções e filtros</h6>
        <a class="dropdown-item" href="#" id="btnSalvarAnalise"><i class="fas fa-save mr-2"></i>Salvar a análise atual…</a>
        <div class="dropdown-divider"></div>
        ${lista.length ? lista.map(item).join("") : '<span class="dropdown-item-text text-muted small">Nenhuma análise salva.</span>'}`);
    $m.data("analises", lista);
}

async function salvarAnalise() {
    const resposta = await Swal.fire({
        title: "Salvar análise",
        html: `<p class="text-muted small mb-2">Guarda o agrupamento, o período, a empresa, o custo, as opções, as colunas, o detalhamento e o filtro avançado atuais.</p>
            <input id="vcl_analise_nome" class="swal2-input" maxlength="80" placeholder="Nome da análise (ex.: Margem por marca no ano)">
            <div class="custom-control custom-checkbox text-left mt-2"><input type="checkbox" class="custom-control-input" id="vcl_analise_todos">
            <label class="custom-control-label" for="vcl_analise_todos">Compartilhar com todos os usuários</label></div>`,
        showCancelButton: true,
        confirmButtonText: "Salvar",
        cancelButtonText: "Cancelar",
        focusConfirm: false,
        didOpen: () => document.getElementById("vcl_analise_nome").focus(),
        preConfirm: () => {
            const nome = document.getElementById("vcl_analise_nome").value.trim();
            if (!nome) { Swal.showValidationMessage("Informe o nome da análise."); return false; }
            return { nome, compartilhado: document.getElementById("vcl_analise_todos").checked ? "S" : "N" };
        },
    });
    if (!resposta.isConfirmed) return;
    const avancado = filtroAvancado.definicao() || { op: "E", itens: [] };
    const { texto, ...config } = configuracao();
    const definicao = { ...avancado, analise: { ...config, texto: texto || "", colunas: colunasGrid.atuais } };
    const r = await api_requisicao("POST", "/filtro_salvo/", { tela: TELA_ANALISES, nome: resposta.value.nome, compartilhado: resposta.value.compartilhado, definicao });
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a análise");
    toastr["success"](`Análise "${resposta.value.nome}" salva.`);
}

async function aplicarAnalise(a) {
    const def = a.definicao || {};
    const config = def.analise || {};
    aplicarConfiguracao(config);
    if (Array.isArray(config.colunas) && config.colunas.length) {
        const existentes = new Set(colunasGrid.colunas.map((c) => c.coluna));
        const validas = config.colunas.filter((c) => existentes.has(c));
        if (validas.length) colunasGrid.atuais = validas;
    }
    const itens = Array.isArray(def.itens) ? def.itens : [];
    if (itens.length) await filtroAvancado.restaurar({ aplicado: { op: def.op || "E", itens }, carregado: null });
    else filtroAvancado.limpar();
    if (painel) painel.fechar();
    atualizarControles();
    guardarFiltros();
    $("#vcl_selecao").remove();
    montarGrid();
    desenharGrafico();
    toastr["info"](`Análise "${a.nome}" aplicada.`);
}

async function excluirAnalise(a) {
    const ok = await Swal.fire({ title: "Excluir análise?", text: `A análise "${a.nome}" deixa de aparecer${a.compartilhado === "S" ? " para todos" : ""}.`, icon: "warning",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar" });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/filtro_salvo/${a.id}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível excluir a análise");
    toastr["success"]("Análise excluída.");
}

// ---------- Recarregar ----------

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
    desenharGrafico();
}

// ---------- Início ----------

$(async function () {
    // Agrupamentos, empresas liberadas e o formato (casas decimais, "Editora/Marca") da empresa do login
    const opcoes = await api_get("/vendas_custos_lucros/opcoes").catch(() => null);
    if (!opcoes || typeof opcoes === "string") {
        avisarErroApi({ status: Number(String(opcoes || "").replace(/\D/g, "")) || 0, dados: null, mensagem: "" }, "Não foi possível abrir o relatório");
    }
    if (opcoes && opcoes.formato) formato = opcoes.formato;
    agrupamentos = (opcoes && opcoes.agrupamentos) || [{ valor: "produto", texto: "Produto", assunto: "Produto" }];
    desenharAgrupamentos();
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
        contar: (definicao) => api_get("/vendas_custos_lucros/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), comparar: "nao", somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });
    [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA)]);
    aplicarPadrao();
    restaurarFiltros();
    // Quem só tem o relatório de serviços (337) começa em "Serviços"
    if (avisoDosItens(itensAtuais()) && !avisoDosItens("servicos")) { $("#vcl_itens").val("servicos"); desenharAgrupamentos(); }
    atualizarControles();
    montarGrid();

    // Prévia: clique na linha mostra os números, o mês a mês e o "Detalhar por"; duplo clique detalha direto
    painel = criarPainelDetalhe({ chave: TELA, carregar: carregarPrevia, desenhar: desenharPrevia });
    ligarPreviaGrid({ painel, container: "#vcl_grid", grid: "#vcl_tabela", tabela: () => tabela, abrir: (chave) => detalhar(chave, PROXIMO[$("#vcl_agrupar").val()] || "produto") });
    painel.elemento.on("click", ".vcl-detalhar", function () { detalhar(painel.atual(), $(this).data("agrupar")); });
    $("#vcl_trilha").on("click", "a[data-nivel]", function (e) { e.preventDefault(); voltarNivel(Number($(this).data("nivel"))); });

    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: () => { $("#vcl_selecao").remove(); montarGrid(); desenharGrafico(); } }));

    // Seleção: soma das linhas marcadas
    $("#vcl_grid").on("change", "input[type=checkbox]", () => setTimeout(resumirSelecionadas));
    $("#vcl_grid").on("select.dt deselect.dt", "table", () => setTimeout(resumirSelecionadas));
    $(document).on("click", "#btnLimparSelecao", () => { tabela.column(0).checkboxes.deselectAll(); resumirSelecionadas(); });

    // Gráfico recolhível (lembrado na sessão)
    let graficoAberto = false;
    try { graficoAberto = sessionStorage.getItem(CHAVE_GRAFICO) === "1"; } catch (e) { graficoAberto = false; }
    if (graficoAberto) $("#vcl_grafico_corpo").addClass("show");
    $("#vcl_grafico_corpo").on("shown.bs.collapse", () => { try { sessionStorage.setItem(CHAVE_GRAFICO, "1"); } catch (e) { /* */ } desenharGrafico(); });
    $("#vcl_grafico_corpo").on("hidden.bs.collapse", () => { try { sessionStorage.setItem(CHAVE_GRAFICO, "0"); } catch (e) { /* */ } });
    desenharGrafico();

    // Análises salvas
    $("#btnAnalises").parent().on("show.bs.dropdown", carregarAnalises);
    $("#menu_analises").on("click", "#btnSalvarAnalise", (e) => { e.preventDefault(); salvarAnalise(); });
    $("#menu_analises").on("click", ".vcl-analise", function (e) {
        e.preventDefault();
        const a = ($("#menu_analises").data("analises") || []).find((x) => String(x.id) === String($(this).data("id")));
        if (a) aplicarAnalise(a);
    });
    $("#menu_analises").on("click", ".vcl-analise-excluir", function (e) {
        e.preventDefault();
        e.stopPropagation();
        const a = ($("#menu_analises").data("analises") || []).find((x) => String(x.id) === String($(this).data("id")));
        if (a) excluirAnalise(a);
    });

    // O painel de opções não fecha ao clicar dentro dele
    $("#vcl_opcoes").on("click", (e) => e.stopPropagation());

    $("#vcl_agrupar").on("change", () => { if (painel) painel.fechar(); recarregar({ voltarOrdem: true }); });
    // Trocar os itens muda o código das linhas (produto e serviço): a trilha do detalhamento começa de novo.
    // Produtos exige a 321, serviços a 337 e tudo as duas: sem a permissão, o aviso e a escolha volta
    let itensAnteriores = itensAtuais();
    $("#vcl_itens").on("change", () => {
        const aviso = avisoDosItens(itensAtuais());
        if (aviso) {
            $("#vcl_itens").val(itensAnteriores);
            Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
            return;
        }
        itensAnteriores = itensAtuais();
        trilha = [];
        desenharAgrupamentos();
        if (painel) painel.fechar();
        recarregar({ voltarOrdem: true });
    });
    // "Ver esses itens": aplica o filtro pronto de itens sem custo
    $(document).on("click", "#vcl_ver_sem_custo", async (e) => {
        e.preventDefault();
        const atual = filtroAvancado.definicao();
        const itens = [...((atual && atual.itens) || []).filter((c) => c.campo !== "sem_custo"), { campo: "sem_custo", operador: "sim" }];
        await filtroAvancado.restaurar({ aplicado: { op: (atual && atual.op) || "E", itens }, carregado: null });
        recarregar();
    });
    $("#vcl_periodo").on("change", () => {
        atualizarControles();
        if ($("#vcl_periodo").val() === "personalizado") {
            const { ini, fim } = periodo();
            if (!$("#vcl_data_inicial").val()) $("#vcl_data_inicial").val(ini);
            if (!$("#vcl_data_final").val()) $("#vcl_data_final").val(fim);
        }
        recarregar();
    });
    $("#vcl_data_inicial, #vcl_data_final, #vcl_filial, #vcl_custo, #vcl_tipo_data, #vcl_transacoes, #vcl_comparar, #vcl_somar_frete, #vcl_abc_base").on("change", () => recarregar());

    let temporizador = null;
    const comPausa = () => { clearTimeout(temporizador); temporizador = setTimeout(() => recarregar(), 400); };
    $("#vcl_texto, #vcl_abc_a, #vcl_abc_b").on("input", comPausa);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarPadrao();
        if (painel) painel.fechar();
        recarregar({ voltarOrdem: true });
    });

    // Exporta todas as linhas com os filtros, o agrupamento, o detalhamento e a ordem atuais
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formatoArquivo = $(this).data("formato");
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), comparar: "nao" };
        const ordem = tabela.order()[0];
        if (ordem && ordenacao[ordem[0]]) Object.assign(extras, { ordem: ordenacao[ordem[0]], direcao: ordem[1] });
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) extras.filial_nome = $("#vcl_filial option:selected").text();
        if (trilha.length) extras.detalhe_texto = textoTrilha();
        const params = new URLSearchParams({ ...filtros, ...extras });
        const url = `${window.base_url || ""}/sales/sales_cost_profit/exportar/${formatoArquivo}?${params}`;
        abrirExportacao({ url, formato: formatoArquivo, tabela, titulo: "Vendas, custos e lucros" });
    });
});
