import {
    MESES, NIVEIS_ABERTOS, VERDE, VERMELHO, PETROLEO, brl, nivel,
    carregarEmpresas, ligarProjeto, guardar, lerSalvos, kpi, desenharTabelaAnual, desenharGraficoAnual, ligarArvore,
    buscarApi, avisarErro, ligarExportacao,
} from "./utils/comum.js";

/*
 * Financeiro > Dashboards > Dashboard Caixa Anual (GET /dashboard_caixa/anual): o extrato conciliado das contas por plano
 * financeiro, com uma coluna por mês e o total do ano (os mesmos números do Dashboard Caixa, do Dashboard Financeiro e de
 * Contas movimento). No celular, um mês por vez.
 */

const CHAVE = "dashboard_caixa_anual_filtros";
const ROTULOS = { entradas: "Entradas", saidas: "Saídas" };

let grafico = null;
let pedido = 0;
let abertos = new Set();
let planos = [];
let meses = [];

function parametros() {
    const p = { ano: $("#xa_ano").val(), tipo_conta: $("#xa_tipo_conta").val(), todos_planos: $("#xa_planos").val() };
    if ($("#xa_filial").val()) p.filial = $("#xa_filial").val();
    if ($("#xa_projeto").val()) p.projeto = $("#xa_projeto").val();
    return p;
}

function descreverFiltros() {
    const partes = [];
    if ($("#xa_filial").val()) partes.push(`Empresa: ${$("#xa_filial option:selected").text()}`);
    if ($("#xa_projeto").val()) partes.push(`Projeto: ${$("#xa_projeto_texto").val()}`);
    return partes;
}

function salvar() {
    guardar(CHAVE, {
        ano: $("#xa_ano").val(), filial: $("#xa_filial").val(), projeto: $("#xa_projeto").val(), projeto_texto: $("#xa_projeto_texto").val(),
        tipo_conta: $("#xa_tipo_conta").val(), planos: $("#xa_planos").val(), mes_celular: $("#xa_mes_celular").val(),
    });
}

function padrao() {
    $("#xa_ano").val(String(new Date().getFullYear()));
    $("#xa_filial").val("");
    $("#xa_projeto, #xa_projeto_texto").val("");
    $("#xa_tipo_conta").val("B");
    $("#xa_planos").val("N");
    $("#xa_mes_celular").val(String(new Date().getMonth()));
}

function desenharKpis() {
    const entradas = meses.reduce((s, m) => s + m.entradas, 0);
    const saidas = meses.reduce((s, m) => s + m.saidas, 0);
    const resultado = entradas - saidas;
    const comValor = meses.filter((m) => m.entradas || m.saidas);
    const melhor = comValor.length ? comValor.reduce((a, b) => (b.resultado > a.resultado ? b : a)) : null;
    const pior = comValor.length ? comValor.reduce((a, b) => (b.resultado < a.resultado ? b : a)) : null;
    $("#xa_kpis").html([
        kpi("fa-arrow-down", "Entradas do ano", entradas, `média de ${brl(entradas / 12)} por mês`, VERDE),
        kpi("fa-arrow-up", "Saídas do ano", -saidas, `média de ${brl(saidas / 12)} por mês`, VERMELHO),
        kpi("fa-balance-scale", "Resultado do ano", resultado, resultado < 0 ? "saiu mais do que entrou" : "entrou mais do que saiu", resultado < 0 ? VERMELHO : VERDE),
        kpi("fa-calendar-check", "Melhor mês", 0, melhor ? brl(melhor.resultado) : "", PETROLEO, melhor ? MESES[meses.indexOf(melhor)] : "—"),
        kpi("fa-calendar-times", "Pior mês", 0, pior ? brl(pior.resultado) : "", VERMELHO, pior ? MESES[meses.indexOf(pior)] : "—"),
    ].join(""));
}

function desenharTabela() {
    desenharTabelaAnual("#xa_arvore", {
        planos, meses, abertos, rotulos: ROTULOS,
        mesCelular: Number($("#xa_mes_celular").val()),
        vazio: "Nenhum lançamento conciliado neste ano e filtros.",
    });
}

async function carregar() {
    salvar();
    const meu = ++pedido;
    $("#xa_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando os 12 meses…');
    const r = await buscarApi("/dashboard_caixa/anual", parametros());
    if (meu !== pedido) return;
    if (!r.ok || !r.dados || !r.dados.data) {
        avisarErro(r, { painel: "#xa_painel", semAcesso: "#xa_sem_acesso", resumo: "#xa_resumo", nome: "Dashboard Caixa Anual" });
        return;
    }
    const d = r.dados.data;
    planos = (d.planos || []).map((p) => ({ ...p, valores: p.saldo }));
    meses = d.meses || [];
    planos.filter((p) => nivel(p.cod_contabil) < NIVEIS_ABERTOS).forEach((p) => abertos.add(String(p.cod_contabil)));
    $("#xa_sem_acesso").addClass("d-none");
    $("#xa_painel").removeClass("d-none");
    desenharKpis();
    grafico = desenharGraficoAnual("xa_grafico", grafico, meses, ROTULOS);
    desenharTabela();
    const contas = $("#xa_tipo_conta").val() === "B" ? "contas bancárias" : "contas bancárias e financeiras";
    $("#xa_resumo").text([`Ano ${$("#xa_ano").val()}`, contas, `${planos.length} planos`, ...descreverFiltros()].join(" · "));
}

$(async function () {
    $("#xa_mes_celular").html(MESES.map((m, i) => `<option value="${i}">${m}</option>`).join(""));
    const salvos = lerSalvos(CHAVE);
    padrao();
    if (salvos.ano && $(`#xa_ano option[value="${salvos.ano}"]`).length) $("#xa_ano").val(salvos.ano);
    if (salvos.tipo_conta !== undefined) $("#xa_tipo_conta").val(salvos.tipo_conta);
    if (salvos.planos) $("#xa_planos").val(salvos.planos);
    if (salvos.mes_celular !== undefined && salvos.mes_celular !== null) $("#xa_mes_celular").val(salvos.mes_celular);
    if (salvos.projeto) {
        $("#xa_projeto").val(salvos.projeto);
        $("#xa_projeto_texto").val(salvos.projeto_texto || salvos.projeto);
    }
    await carregarEmpresas("#xa_filial", salvos.filial);

    $("#xa_ano, #xa_filial, #xa_tipo_conta, #xa_planos").on("change", carregar);
    $("#xa_mes_celular").on("change", () => { salvar(); desenharTabela(); });
    ligarProjeto("xa", carregar);
    $("#xa_limpar").on("click", () => { padrao(); carregar(); });
    ligarArvore({ container: "#xa_arvore", expandir: "#xa_expandir", recolher: "#xa_recolher", abertos: () => abertos, planos: () => planos, desenhar: desenharTabela });
    ligarExportacao("financial/annual_cashier/exportar", () => ({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") }));

    carregar();
});
