import {
    MESES, NIVEIS_ABERTOS, VERDE, VERMELHO, PETROLEO, brl, nivel,
    carregarEmpresas, ligarProjeto, guardar, lerSalvos, kpi, desenharTabelaAnual, desenharGraficoAnual, ligarArvore,
    buscarApi, avisarErro, ligarExportacao,
} from "./utils/comum.js";

/*
 * Financeiro > Dashboards > Dashboard Competência Anual (GET /dashboard_competence/anual: o mesmo cálculo do Dashboard
 * Competência e do DRE Gerencial para os 12 meses do ano numa requisição). A árvore dos planos com uma coluna por mês e o
 * total do ano; no celular, um mês por vez.
 */

const CHAVE = "dashboard_competencia_anual_filtros";
const ROTULOS = { entradas: "Receitas", saidas: "Despesas" };

let grafico = null;
let pedido = 0;
let abertos = new Set();
let planos = [];
let meses = [];

function parametros() {
    const p = { ano: $("#ca_ano").val(), competencia_pagamento: $("#ca_regime").val(), todos_planos: $("#ca_planos").val() };
    if ($("#ca_filial").val()) p.filial = $("#ca_filial").val();
    if ($("#ca_projeto").val()) p.projeto = $("#ca_projeto").val();
    return p;
}

function descreverFiltros() {
    const partes = [];
    if ($("#ca_filial").val()) partes.push(`Empresa: ${$("#ca_filial option:selected").text()}`);
    if ($("#ca_projeto").val()) partes.push(`Projeto: ${$("#ca_projeto_texto").val()}`);
    return partes;
}

function salvar() {
    guardar(CHAVE, {
        ano: $("#ca_ano").val(), filial: $("#ca_filial").val(), projeto: $("#ca_projeto").val(), projeto_texto: $("#ca_projeto_texto").val(),
        regime: $("#ca_regime").val(), planos: $("#ca_planos").val(), mes_celular: $("#ca_mes_celular").val(),
    });
}

function padrao() {
    $("#ca_ano").val(String(new Date().getFullYear()));
    $("#ca_filial").val("");
    $("#ca_projeto, #ca_projeto_texto").val("");
    $("#ca_regime").val("N");
    $("#ca_planos").val("N");
    $("#ca_mes_celular").val(String(new Date().getMonth()));
}

/**
 * Junta os 12 meses da API (cada um com os seus planos) numa linha por plano: { cod_contabil, nome, nivel, valores[12], total }.
 * Os totais do mês vêm da API (receitas positivas, despesas negativas).
 */
function juntar(dadosMeses) {
    const porCodigo = new Map();
    dadosMeses.forEach((m, i) => (m.planos || []).forEach((p) => {
        const codigo = String(p.COD_CONTABIL);
        if (!porCodigo.has(codigo)) porCodigo.set(codigo, { cod_contabil: codigo, nome: p.NOME, tipo: p.RECEITA_DESPESA, nivel: nivel(codigo), valores: Array(12).fill(0) });
        porCodigo.get(codigo).valores[Number(m.mes) - 1] = Number(p.saldo) || 0;
    }));
    const ordenar = (a, b) => {
        const pa = a.split("."), pb = b.split(".");
        for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
            if (pa[i] === undefined) return -1;
            if (pb[i] === undefined) return 1;
            if (pa[i] !== pb[i]) return (Number(pa[i]) - Number(pb[i])) || pa[i].localeCompare(pb[i]);
        }
        return 0;
    };
    const lista = [...porCodigo.values()].sort((a, b) => ordenar(a.cod_contabil, b.cod_contabil));
    lista.forEach((p) => { p.total = Math.round(p.valores.reduce((s, v) => s + v, 0) * 100) / 100; });
    const totais = Array.from({ length: 12 }, (_, i) => {
        const m = dadosMeses.find((x) => Number(x.mes) === i + 1) || {};
        const entradas = Number(m.totalReceitas) || 0;
        const saidas = Math.abs(Number(m.totalDespesas) || 0);
        return { entradas, saidas, resultado: Math.round((entradas - saidas) * 100) / 100 };
    });
    return { lista, totais };
}

function desenharKpis() {
    const receitas = meses.reduce((s, m) => s + m.entradas, 0);
    const despesas = meses.reduce((s, m) => s + m.saidas, 0);
    const resultado = receitas - despesas;
    const negativos = meses.filter((m) => m.resultado < 0).length;
    const margem = receitas ? `${((resultado / receitas) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% das receitas` : "sem receitas no ano";
    const comValor = meses.filter((m) => m.entradas || m.saidas);
    const melhor = comValor.length ? comValor.reduce((a, b) => (b.resultado > a.resultado ? b : a)) : null;
    $("#ca_kpis").html([
        kpi("fa-arrow-down", "Receitas do ano", receitas, `média de ${brl(receitas / 12)} por mês`, VERDE),
        kpi("fa-arrow-up", "Despesas do ano", -despesas, `média de ${brl(despesas / 12)} por mês`, VERMELHO),
        kpi("fa-balance-scale", "Resultado do ano", resultado, margem, resultado < 0 ? VERMELHO : VERDE),
        kpi("fa-calendar-check", "Melhor mês", 0, melhor ? brl(melhor.resultado) : "", PETROLEO,
            melhor ? MESES[meses.indexOf(melhor)] : "—"),
        kpi("fa-calendar-times", "Meses com prejuízo", 0, negativos ? "resultado negativo" : "nenhum mês negativo", negativos ? VERMELHO : VERDE, String(negativos)),
    ].join(""));
}

function desenharTabela() {
    desenharTabelaAnual("#ca_arvore", {
        planos, meses, abertos, rotulos: ROTULOS,
        mesCelular: Number($("#ca_mes_celular").val()),
        vazio: "Nenhum plano financeiro com valor neste ano e filtros.",
    });
}

async function carregar() {
    salvar();
    const meu = ++pedido;
    $("#ca_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando os 12 meses…');
    const r = await buscarApi("/dashboard_competence/anual", parametros());
    if (meu !== pedido) return;
    if (!r.ok || !r.dados || !r.dados.data) {
        avisarErro(r, { painel: "#ca_painel", semAcesso: "#ca_sem_acesso", resumo: "#ca_resumo", nome: "Dashboard Competência Anual" });
        return;
    }
    const { lista, totais } = juntar(r.dados.data.meses || []);
    planos = lista;
    meses = totais;
    planos.filter((p) => nivel(p.cod_contabil) < NIVEIS_ABERTOS).forEach((p) => abertos.add(p.cod_contabil));
    $("#ca_sem_acesso").addClass("d-none");
    $("#ca_painel").removeClass("d-none");
    desenharKpis();
    grafico = desenharGraficoAnual("ca_grafico", grafico, meses, ROTULOS);
    desenharTabela();
    const regime = $("#ca_regime").val() === "S" ? "pela data do pagamento" : "pela competência";
    $("#ca_resumo").text([`Ano ${$("#ca_ano").val()}`, regime, `${planos.length} planos`, ...descreverFiltros()].join(" · "));
}

$(async function () {
    $("#ca_mes_celular").html(MESES.map((m, i) => `<option value="${i}">${m}</option>`).join(""));
    const salvos = lerSalvos(CHAVE);
    padrao();
    if (salvos.ano && $(`#ca_ano option[value="${salvos.ano}"]`).length) $("#ca_ano").val(salvos.ano);
    if (salvos.regime) $("#ca_regime").val(salvos.regime);
    if (salvos.planos) $("#ca_planos").val(salvos.planos);
    if (salvos.mes_celular !== undefined && salvos.mes_celular !== null) $("#ca_mes_celular").val(salvos.mes_celular);
    if (salvos.projeto) {
        $("#ca_projeto").val(salvos.projeto);
        $("#ca_projeto_texto").val(salvos.projeto_texto || salvos.projeto);
    }
    await carregarEmpresas("#ca_filial", salvos.filial);

    $("#ca_ano, #ca_filial, #ca_regime, #ca_planos").on("change", carregar);
    $("#ca_mes_celular").on("change", () => { salvar(); desenharTabela(); });
    ligarProjeto("ca", carregar);
    $("#ca_limpar").on("click", () => { padrao(); carregar(); });
    ligarArvore({ container: "#ca_arvore", expandir: "#ca_expandir", recolher: "#ca_recolher", abertos: () => abertos, planos: () => planos, desenhar: desenharTabela });
    ligarExportacao("financial/annual_competent/exportar", () => ({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") }));

    carregar();
});
