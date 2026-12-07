import { api_get } from "../../helpers/api/get.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaProjeto, textoProjeto } from "../../helpers/buscas/financeiro.js";

/*
 * Financeiro > Dashboards > Dashboard Competência (GET /dashboard_competence, o mesmo cálculo do DRE Gerencial e das
 * Dashboard Competência Anual). Receitas, despesas e resultado do mês e a árvore dos planos financeiros (cada plano soma os
 * de baixo; abre nos dois primeiros níveis).
 */

const CHAVE = "dashboard_competencia_filtros";
const NIVEIS_ABERTOS = 2;
const base = () => (window.base_url || "").replace(/\/$/, "");
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl = (v) => (Number(v) < 0 ? "−R$ " : "R$ ") + moeda(Math.abs(Number(v || 0)));
const brlCurto = (v) => {
    const n = Number(v || 0);
    if (Math.abs(n) >= 1e6) return "R$ " + (n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
    if (Math.abs(n) >= 1e3) return "R$ " + (n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil";
    return "R$ " + moeda(n);
};
const nivel = (codigo) => String(codigo).split(".").length;
const VERDE = "#15803d", VERMELHO = "#b91c1c";

let grafico = null;
let pedido = 0;
let abertos = new Set(); // planos com os filhos à mostra

// ---------- Filtros ----------

function parametros() {
    const p = {
        mes: $("#dc_mes").val(), ano: $("#dc_ano").val(),
        competencia_pagamento: $("#dc_regime").val(), todos_planos: $("#dc_planos").val(),
    };
    if ($("#dc_filial").val()) p.filial = $("#dc_filial").val();
    if ($("#dc_projeto").val()) p.projeto = $("#dc_projeto").val();
    return p;
}

function descreverFiltros() {
    const partes = [];
    if ($("#dc_filial").val()) partes.push(`Empresa: ${$("#dc_filial option:selected").text()}`);
    if ($("#dc_projeto").val()) partes.push(`Projeto: ${$("#dc_projeto_texto").val()}`);
    return partes;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            mes: $("#dc_mes").val(), ano: $("#dc_ano").val(), filial: $("#dc_filial").val(),
            projeto: $("#dc_projeto").val(), projeto_texto: $("#dc_projeto_texto").val(),
            regime: $("#dc_regime").val(), planos: $("#dc_planos").val(),
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}

function padrao() {
    const hoje = new Date();
    $("#dc_mes").val(String(hoje.getMonth() + 1).padStart(2, "0"));
    $("#dc_ano").val(String(hoje.getFullYear()));
    $("#dc_filial").val("");
    $("#dc_projeto, #dc_projeto_texto").val("");
    $("#dc_regime").val("N"); // o seletor segmentado acompanha o .val()
    $("#dc_planos").val("N");
}

// ---------- Desenho ----------

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor${valor < 0 ? " dc-negativo" : ""}">${brl(valor)}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}
    </div>`;
}

function desenharKpis(d) {
    const receitas = Number(d.totalReceitas) || 0;
    const despesas = Number(d.totalDespesas) || 0; // vem negativa
    const resultado = receitas + despesas;
    const margem = receitas ? `${((resultado / receitas) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% das receitas` : "sem receitas no mês";
    const regime = $("#dc_regime").val() === "S" ? "pagas no mês" : `competência ${d.competencia}`;
    $("#dc_kpis").html([
        kpi("fa-arrow-down", "Receitas", receitas, regime, VERDE),
        kpi("fa-arrow-up", "Despesas", despesas, regime, VERMELHO),
        kpi("fa-balance-scale", "Resultado", resultado, margem, resultado < 0 ? VERMELHO : VERDE),
    ].join(""));
}

/** Filhos diretos de cada plano (pelo código contábil: 1.02 é filho de 1). */
function estrutura(planos) {
    const codigos = new Set(planos.map((p) => String(p.COD_CONTABIL)));
    const filhos = new Map();
    const raizes = [];
    for (const p of planos) {
        const codigo = String(p.COD_CONTABIL);
        const pai = codigo.includes(".") ? codigo.slice(0, codigo.lastIndexOf(".")) : "";
        if (pai && codigos.has(pai)) {
            if (!filhos.has(pai)) filhos.set(pai, []);
            filhos.get(pai).push(p);
        } else {
            raizes.push(p);
        }
    }
    return { filhos, raizes };
}

let ultimo = null;

function desenharArvore(planos) {
    if (!planos.length) {
        $("#dc_arvore").html('<p class="text-muted m-3">Nenhum plano financeiro com valor neste mês e filtros.</p>');
        return;
    }
    const { filhos, raizes } = estrutura(planos);
    const linhas = [];
    const percorrer = (p, visivel) => {
        const codigo = String(p.COD_CONTABIL);
        const n = nivel(codigo);
        const temFilhos = filhos.has(codigo);
        const aberto = abertos.has(codigo);
        const saldo = Number(p.saldo) || 0;
        const tipo = p.RECEITA_DESPESA === "R" ? "Receita" : "Despesa";
        const botao = temFilhos
            ? `<button type="button" class="dc-alternar" data-codigo="${escapar(codigo)}" aria-expanded="${aberto}" aria-label="${aberto ? "Recolher" : "Mostrar"} os planos de ${escapar(p.NOME)}"><i class="fas fa-${aberto ? "minus" : "plus"}-square"></i></button>`
            : '<span class="dc-espaco"></span>';
        linhas.push(`<tr class="dc-nivel-${n}"${visivel ? "" : ' hidden'}>
            <td><div class="dc-plano" style="padding-left:${(n - 1) * 1.1}rem">${botao}<div><div class="grid-titulo"><span class="dc-codigo">${escapar(codigo)}</span>${escapar(String(p.NOME || "").trim())}</div></div></div></td>
            <td class="d-none d-sm-table-cell"><span class="badge badge-${tipo === "Receita" ? "success" : "danger"}">${tipo}</span></td>
            <td class="text-right grid-numero dc-valor${saldo < 0 ? " dc-negativo" : ""}">${brl(saldo)}</td></tr>`);
        (filhos.get(codigo) || []).forEach((f) => percorrer(f, visivel && aberto));
    };
    raizes.forEach((p) => percorrer(p, true));
    $("#dc_arvore").html(`<table class="table table-sm mb-0 grid-padrao dc-arvore">
        <thead><tr><th>Plano financeiro</th><th class="d-none d-sm-table-cell">Tipo</th><th class="text-right">Valor</th></tr></thead>
        <tbody>${linhas.join("")}</tbody></table>`);
}

function desenharDespesas(planos) {
    // Planos de despesa sem filhos com valor: onde o dinheiro foi
    const { filhos } = estrutura(planos);
    const folhas = planos
        .filter((p) => !filhos.has(String(p.COD_CONTABIL)) && Number(p.saldo) < 0)
        .map((p) => ({ nome: `${p.COD_CONTABIL} ${String(p.NOME || "").trim()}`, valor: Math.abs(Number(p.saldo)) }))
        .sort((a, b) => b.valor - a.valor)
        .slice(0, 10);
    if (grafico) grafico.destroy();
    grafico = new Chart(document.getElementById("dc_grafico_despesas").getContext("2d"), {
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

// ---------- Carregar ----------

async function carregar() {
    guardar();
    const meu = ++pedido;
    $("#dc_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/dashboard_competence?${new URLSearchParams(parametros())}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok || !r.dados || !r.dados.data) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#dc_resumo").text("");
        if (r.status === 403) {
            $("#dc_painel").addClass("d-none");
            $("#dc_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 400) {
            Swal.fire({ icon: "warning", title: "Revise os filtros", html: mensagem });
        } else if (r.status === 503) {
            toastr["warning"](mensagem || "O banco está ocupado. Tente de novo em instantes.");
        } else {
            toastr["error"]("Não foi possível montar o Dashboard Competência. Tente novamente.");
        }
        return;
    }
    const d = r.dados.data;
    ultimo = d.planos || [];
    // Abre os dois primeiros níveis; o que o usuário abriu continua aberto ao trocar o filtro
    ultimo.filter((p) => nivel(p.COD_CONTABIL) < NIVEIS_ABERTOS).forEach((p) => abertos.add(String(p.COD_CONTABIL)));
    $("#dc_sem_acesso").addClass("d-none");
    $("#dc_painel").removeClass("d-none");
    desenharKpis(d);
    desenharArvore(ultimo);
    desenharDespesas(ultimo);
    const regime = $("#dc_regime").val() === "S" ? "pela data do pagamento" : "pela competência";
    $("#dc_resumo").text([`${$("#dc_mes option:selected").text()}/${$("#dc_ano").val()}`, regime, `${ultimo.length} planos`, ...descreverFiltros()].join(" · "));
}

$(async function () {
    const salvos = lerSalvos();
    if (salvos.mes) $("#dc_mes").val(salvos.mes);
    if (salvos.ano && $(`#dc_ano option[value="${salvos.ano}"]`).length) $("#dc_ano").val(salvos.ano);
    if (salvos.regime) $("#dc_regime").val(salvos.regime);
    if (salvos.planos) $("#dc_planos").val(salvos.planos);
    if (salvos.projeto) {
        $("#dc_projeto").val(salvos.projeto);
        $("#dc_projeto_texto").val(salvos.projeto_texto || salvos.projeto);
    }

    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#dc_filial").append(lista.sort((a, b) => a.codigo - b.codigo)
            .map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial) $("#dc_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }

    $("#dc_mes, #dc_ano, #dc_filial, #dc_regime, #dc_planos").on("change", carregar);
    $("#dc_buscar_projeto").on("click", () => abrirBusca({
        ...configBuscaProjeto({ titulo: "Projeto" }),
        aoSelecionar: (p) => { $("#dc_projeto").val(p.id_projeto); $("#dc_projeto_texto").val(textoProjeto(p)); carregar(); },
        aoLimpar: () => { $("#dc_projeto, #dc_projeto_texto").val(""); carregar(); },
        temValor: () => !!$("#dc_projeto").val(),
    }));
    $("#dc_limpar_projeto").on("click", () => {
        if (!$("#dc_projeto").val()) return;
        $("#dc_projeto, #dc_projeto_texto").val("");
        carregar();
    });
    $("#dc_limpar").on("click", () => { padrao(); carregar(); });

    $("#dc_arvore").on("click", ".dc-alternar", function () {
        const codigo = String($(this).data("codigo"));
        if (abertos.has(codigo)) abertos.delete(codigo); else abertos.add(codigo);
        desenharArvore(ultimo || []);
        $(`#dc_arvore .dc-alternar[data-codigo="${codigo.replace(/"/g, '\\"')}"]`).trigger("focus");
    });
    $("#dc_expandir").on("click", () => {
        (ultimo || []).forEach((p) => abertos.add(String(p.COD_CONTABIL)));
        desenharArvore(ultimo || []);
    });
    $("#dc_recolher").on("click", () => {
        abertos = new Set((ultimo || []).filter((p) => nivel(p.COD_CONTABIL) < NIVEIS_ABERTOS).map((p) => String(p.COD_CONTABIL)));
        desenharArvore(ultimo || []);
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/financial/dashboard_competence/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});
