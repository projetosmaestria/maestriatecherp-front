import {
    NIVEIS_ABERTOS, VERDE, VERMELHO, PETROLEO, escapar, moeda, brl, brlCurto, nivel, dataBr,
    carregarEmpresas, ligarProjeto, guardar, lerSalvos, kpi, estrutura, botaoAlternar, celulaPlano, ligarArvore,
    buscarApi, avisarErro, ligarExportacao,
} from "./utils/comum.js";

/*
 * Financeiro > Dashboards > Dashboard Caixa (GET /dashboard_caixa): o extrato conciliado das contas por plano financeiro no
 * período — as mesmas entradas e saídas do Dashboard Financeiro e de Contas movimento. Árvore dos planos (entradas, saídas
 * e saldo; cada plano soma os de baixo), as maiores saídas e o quadro das contas com o saldo inicial e final.
 */

const CHAVE = "dashboard_caixa_filtros";
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

let grafico = null;
let pedido = 0;
let abertos = new Set();
let planos = [];

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    const a = hoje.getFullYear(), m = hoje.getMonth();
    switch ($("#xc_periodo").val()) {
        case "mes_anterior": return { ini: iso(new Date(a, m - 1, 1)), fim: iso(new Date(a, m, 0)) };
        case "ano": return { ini: `${a}-01-01`, fim: `${a}-12-31` };
        case "personalizado":
            if ($("#xc_data_inicial").val() && $("#xc_data_final").val()) return { ini: $("#xc_data_inicial").val(), fim: $("#xc_data_final").val() };
        // falls through
        default: return { ini: iso(new Date(a, m, 1)), fim: iso(new Date(a, m + 1, 0)) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim, tipo_conta: $("#xc_tipo_conta").val(), todos_planos: $("#xc_planos").val() };
    if ($("#xc_filial").val()) p.filial = $("#xc_filial").val();
    if ($("#xc_projeto").val()) p.projeto = $("#xc_projeto").val();
    return p;
}

function descreverFiltros() {
    const partes = [];
    if ($("#xc_filial").val()) partes.push(`Empresa: ${$("#xc_filial option:selected").text()}`);
    if ($("#xc_projeto").val()) partes.push(`Projeto: ${$("#xc_projeto_texto").val()}`);
    return partes;
}

function salvar() {
    guardar(CHAVE, {
        periodo: $("#xc_periodo").val(), ini: $("#xc_data_inicial").val(), fim: $("#xc_data_final").val(),
        filial: $("#xc_filial").val(), projeto: $("#xc_projeto").val(), projeto_texto: $("#xc_projeto_texto").val(),
        tipo_conta: $("#xc_tipo_conta").val(), planos: $("#xc_planos").val(),
    });
}

function padrao() {
    $("#xc_periodo").val("mes");
    $("#xc_data_inicial, #xc_data_final").val("");
    $("#xc_datas").addClass("d-none");
    $("#xc_filial").val("");
    $("#xc_projeto, #xc_projeto_texto").val("");
    $("#xc_tipo_conta").val("B");
    $("#xc_planos").val("N");
}

// ---------- Desenho ----------

function desenharKpis(d) {
    const t = d.totais;
    const comProjeto = !!d.projeto;
    const lista = [
        kpi("fa-arrow-down", "Entradas", t.entradas, "créditos conciliados", VERDE),
        kpi("fa-arrow-up", "Saídas", -t.saidas, "débitos conciliados", VERMELHO),
        kpi("fa-balance-scale", "Resultado", t.resultado, t.resultado < 0 ? "saiu mais do que entrou" : "entrou mais do que saiu", t.resultado < 0 ? VERMELHO : VERDE),
    ];
    if (!comProjeto) {
        lista.unshift(kpi("fa-flag", "Saldo inicial", d.saldo_inicial, `conciliado antes de ${dataBr(d.data_inicial)}`, PETROLEO));
        lista.push(kpi("fa-flag-checkered", "Saldo final", d.saldo_final, `conciliado em ${dataBr(d.data_final)}`, d.saldo_final < 0 ? VERMELHO : PETROLEO));
    }
    $("#xc_kpis").html(lista.join(""));
}

function desenharArvore() {
    if (!planos.length) {
        $("#xc_arvore").html('<p class="text-muted m-3">Nenhum lançamento conciliado neste período e filtros.</p>');
        return;
    }
    const { filhos, raizes } = estrutura(planos);
    const linhas = [];
    const valor = (v, classe = "") => {
        const n = Number(v) || 0;
        return `<td class="text-right grid-numero dc-valor${classe}${n < 0 ? " dc-negativo" : ""}">${n === 0 ? "–" : moeda(n)}</td>`;
    };
    const percorrer = (p, visivel) => {
        const codigo = String(p.cod_contabil);
        const aberto = abertos.has(codigo);
        linhas.push(`<tr class="dc-nivel-${p.nivel}"${visivel ? "" : " hidden"}>
            <td>${celulaPlano(p, botaoAlternar(codigo, p.nome, filhos.has(codigo), aberto))}</td>
            ${valor(p.entradas, " d-none d-sm-table-cell")}${valor(-p.saidas, " d-none d-sm-table-cell")}${valor(p.saldo)}</tr>`);
        (filhos.get(codigo) || []).forEach((f) => percorrer(f, visivel && aberto));
    };
    raizes.forEach((p) => percorrer(p, true));
    $("#xc_arvore").html(`<table class="table table-sm mb-0 grid-padrao dc-arvore">
        <thead><tr><th>Plano financeiro</th><th class="text-right d-none d-sm-table-cell">Entradas</th><th class="text-right d-none d-sm-table-cell">Saídas</th><th class="text-right">Saldo</th></tr></thead>
        <tbody>${linhas.join("")}</tbody></table>`);
}

function desenharSaidas() {
    // Planos sem filhos com saída: para onde o dinheiro foi
    const { filhos } = estrutura(planos);
    const folhas = planos
        .filter((p) => !filhos.has(String(p.cod_contabil)) && Number(p.saidas) > 0)
        .map((p) => ({ nome: `${p.cod_contabil === "—" ? "" : p.cod_contabil + " "}${String(p.nome || "").trim()}`, valor: Number(p.saidas) }))
        .sort((a, b) => b.valor - a.valor)
        .slice(0, 10);
    if (grafico) grafico.destroy();
    grafico = new Chart(document.getElementById("xc_grafico_saidas").getContext("2d"), {
        type: "horizontalBar",
        data: { labels: folhas.map((x) => (x.nome.length > 30 ? x.nome.slice(0, 29) + "…" : x.nome)), datasets: [{ data: folhas.map((x) => x.valor), backgroundColor: VERMELHO }] },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { title: (t) => folhas[t[0].index].nome, label: (t) => "R$ " + moeda(t.xLabel) } },
            scales: { xAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 6, callback: (v) => brlCurto(v) } }], yAxes: [{ ticks: { fontSize: 11 } }] },
        },
    });
}

function desenharContas(d) {
    $("#xc_aviso_projeto").toggleClass("d-none", !d.projeto);
    const contas = d.contas || [];
    if (!contas.length) {
        $("#xc_contas").html('<p class="text-muted m-3">Nenhuma conta liberada para você com estes filtros.</p>');
        return;
    }
    const soma = (campo) => contas.reduce((s, c) => s + (Number(c[campo]) || 0), 0);
    const td = (v, extra = "") => `<td class="text-right grid-numero${extra}${Number(v) < 0 ? " dc-negativo" : ""}">${moeda(v)}</td>`;
    const linhas = contas.map((c) => `<tr>
        <td><div class="grid-titulo">${escapar(c.nome)}</div><div class="grid-subtitulo">${c.tipo === "F" ? "Financeira" : "Bancária"} · empresa ${c.filial}${c.ativa ? "" : ' · <span class="badge badge-secondary">Inativa</span>'}</div></td>
        ${td(c.saldo_anterior, " d-none d-md-table-cell")}${td(c.entradas, " d-none d-sm-table-cell")}${td(-c.saidas, " d-none d-sm-table-cell")}${td(c.saldo)}</tr>`);
    $("#xc_contas").html(`<table class="table table-sm mb-0 grid-padrao">
        <thead><tr><th>Conta</th><th class="text-right d-none d-md-table-cell">Saldo inicial</th><th class="text-right d-none d-sm-table-cell">Entradas</th><th class="text-right d-none d-sm-table-cell">Saídas</th><th class="text-right">Saldo final</th></tr></thead>
        <tbody>${linhas.join("")}</tbody>
        <tfoot><tr class="font-weight-bold"><td>Total (${contas.length} ${contas.length === 1 ? "conta" : "contas"})</td>
        ${td(soma("saldo_anterior"), " d-none d-md-table-cell")}${td(soma("entradas"), " d-none d-sm-table-cell")}${td(-soma("saidas"), " d-none d-sm-table-cell")}${td(soma("saldo"))}</tr></tfoot></table>`);
}

// ---------- Carregar ----------

async function carregar() {
    salvar();
    const meu = ++pedido;
    $("#xc_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    const r = await buscarApi("/dashboard_caixa", parametros());
    if (meu !== pedido) return;
    if (!r.ok || !r.dados || !r.dados.data) {
        avisarErro(r, { painel: "#xc_painel", semAcesso: "#xc_sem_acesso", resumo: "#xc_resumo", nome: "Dashboard Caixa" });
        return;
    }
    const d = r.dados.data;
    planos = d.planos || [];
    planos.filter((p) => nivel(p.cod_contabil) < NIVEIS_ABERTOS).forEach((p) => abertos.add(String(p.cod_contabil)));
    $("#xc_sem_acesso").addClass("d-none");
    $("#xc_painel").removeClass("d-none");
    desenharKpis(d);
    desenharArvore();
    desenharSaidas();
    desenharContas(d);
    const contas = $("#xc_tipo_conta").val() === "B" ? "contas bancárias" : "contas bancárias e financeiras";
    $("#xc_resumo").text([`${dataBr(d.data_inicial)} a ${dataBr(d.data_final)}`, contas, `${planos.length} planos`, ...descreverFiltros()].join(" · "));
}

$(async function () {
    const salvos = lerSalvos(CHAVE);
    padrao();
    if (salvos.periodo) $("#xc_periodo").val(salvos.periodo);
    if (salvos.ini) $("#xc_data_inicial").val(salvos.ini);
    if (salvos.fim) $("#xc_data_final").val(salvos.fim);
    $("#xc_datas").toggleClass("d-none", $("#xc_periodo").val() !== "personalizado");
    if (salvos.tipo_conta !== undefined) $("#xc_tipo_conta").val(salvos.tipo_conta);
    if (salvos.planos) $("#xc_planos").val(salvos.planos);
    if (salvos.projeto) {
        $("#xc_projeto").val(salvos.projeto);
        $("#xc_projeto_texto").val(salvos.projeto_texto || salvos.projeto);
    }
    await carregarEmpresas("#xc_filial", salvos.filial);

    $("#xc_periodo").on("change", () => {
        const personalizado = $("#xc_periodo").val() === "personalizado";
        $("#xc_datas").toggleClass("d-none", !personalizado);
        if (personalizado && !$("#xc_data_inicial").val()) {
            const { ini, fim } = periodo();
            $("#xc_data_inicial").val(ini);
            $("#xc_data_final").val(fim);
        }
        carregar();
    });
    $("#xc_data_inicial, #xc_data_final").on("change", () => {
        if ($("#xc_data_inicial").val() && $("#xc_data_final").val()) carregar();
    });
    $("#xc_filial, #xc_tipo_conta, #xc_planos").on("change", carregar);
    ligarProjeto("xc", carregar);
    $("#xc_limpar").on("click", () => { padrao(); carregar(); });
    ligarArvore({ container: "#xc_arvore", expandir: "#xc_expandir", recolher: "#xc_recolher", abertos: () => abertos, planos: () => planos, desenhar: desenharArvore });
    ligarExportacao("financial/dashboard_cashier/exportar", () => ({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") }));

    carregar();
});
