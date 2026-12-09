import { api_get } from "../../../helpers/api/get.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaProjeto, textoProjeto } from "../../../helpers/buscas/financeiro.js";

/*
 * Peças comuns dos dashboards do Financeiro em árvore de planos (Competência anual, Caixa e Caixa anual): formatação,
 * filtro de empresa e projeto, KPIs, chamada à API com os avisos de erro e a tabela de 12 meses com a árvore dos planos.
 * CSS em public/dist/css/dashboards_financeiro.css.
 */

export const VERDE = "#15803d";
export const VERMELHO = "#b91c1c";
export const PETROLEO = "#1e1d3f";
export const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
export const NIVEIS_ABERTOS = 2;

export const base = () => (window.base_url || "").replace(/\/$/, "");
export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const brl = (v) => (Number(v) < 0 ? "−R$ " : "R$ ") + moeda(Math.abs(Number(v || 0)));
export const brlCurto = (v) => {
    const n = Number(v || 0);
    if (Math.abs(n) >= 1e6) return "R$ " + (n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
    if (Math.abs(n) >= 1e3) return "R$ " + (n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil";
    return "R$ " + moeda(n);
};
export const nivel = (codigo) => String(codigo).split(".").length;
export const dataBr = (d) => (d ? String(d).split("-").reverse().join("/") : "");

// ---------- Filtros ----------

/** Empresas ativas no select (o "Todas as minhas" já vem na view). */
export async function carregarEmpresas(select, salva) {
    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $(select).append(lista.sort((a, b) => a.codigo - b.codigo)
            .map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salva && $(select).find(`option[value="${salva}"]`).length) $(select).val(salva);
    } catch (e) { /* segue com "Todas as minhas" */ }
}

/** Busca de projeto (campo oculto + texto + botões buscar/limpar), com o componente compartilhado de projetos. */
export function ligarProjeto(prefixo, aoMudar) {
    const id = `#${prefixo}_projeto`;
    const texto = `#${prefixo}_projeto_texto`;
    $(`#${prefixo}_buscar_projeto`).on("click", () => abrirBusca({
        ...configBuscaProjeto({ titulo: "Projeto" }),
        aoSelecionar: (p) => { $(id).val(p.id_projeto); $(texto).val(textoProjeto(p)); aoMudar(); },
        aoLimpar: () => { $(`${id}, ${texto}`).val(""); aoMudar(); },
        temValor: () => !!$(id).val(),
    }));
    $(`#${prefixo}_limpar_projeto`).on("click", () => {
        if (!$(id).val()) return;
        $(`${id}, ${texto}`).val("");
        aoMudar();
    });
}

export function guardar(chave, valores) {
    try { sessionStorage.setItem(chave, JSON.stringify(valores)); } catch (e) { /* armazenamento indisponível */ }
}

export function lerSalvos(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null") || {}; } catch (e) { return {}; }
}

// ---------- Desenho ----------

export function kpi(icone, nome, valor, extra = "", cor = "", texto = null) {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor${texto === null && valor < 0 ? " dc-negativo" : ""}">${texto === null ? brl(valor) : texto}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}
    </div>`;
}

/** Filhos diretos de cada plano (pelo código contábil: 1.02 é filho de 1); plano sem pai na lista é raiz. */
export function estrutura(planos, codigo = (p) => String(p.cod_contabil)) {
    const codigos = new Set(planos.map(codigo));
    const filhos = new Map();
    const raizes = [];
    for (const p of planos) {
        const c = codigo(p);
        const pai = c.includes(".") ? c.slice(0, c.lastIndexOf(".")) : "";
        if (pai && codigos.has(pai)) {
            if (!filhos.has(pai)) filhos.set(pai, []);
            filhos.get(pai).push(p);
        } else {
            raizes.push(p);
        }
    }
    return { filhos, raizes };
}

/** Botão de abrir/recolher um plano da árvore (ou o espaço dele). */
export function botaoAlternar(codigo, nome, temFilhos, aberto) {
    return temFilhos
        ? `<button type="button" class="dc-alternar" data-codigo="${escapar(codigo)}" aria-expanded="${aberto}" aria-label="${aberto ? "Recolher" : "Mostrar"} os planos de ${escapar(nome)}"><i class="fas fa-${aberto ? "minus" : "plus"}-square"></i></button>`
        : '<span class="dc-espaco"></span>';
}

export function celulaPlano(p, botao) {
    const codigo = String(p.cod_contabil);
    const recuo = (Math.max(p.nivel || nivel(codigo), 1) - 1) * 1.1;
    return `<div class="dc-plano" style="padding-left:${recuo}rem">${botao}<div><div class="grid-titulo">${codigo === "—" ? "" : `<span class="dc-codigo">${escapar(codigo)}</span>`}${escapar(String(p.nome || "").trim())}</div></div></div>`;
}

/**
 * Árvore × 12 meses. `planos`: [{ cod_contabil, nome, nivel, valores[12], total }]; `meses`: [{ entradas, saidas,
 * resultado }] para o rodapé; `rotulos`: { entradas, saidas } ("Receitas"/"Despesas" ou "Entradas"/"Saídas").
 * No celular só aparece a coluna de `mesCelular` (0 a 11) e o total.
 */
export function desenharTabelaAnual(container, { planos, meses, abertos, mesCelular, rotulos, vazio }) {
    if (!planos.length) {
        $(container).html(`<p class="text-muted m-3">${vazio}</p>`);
        return;
    }
    const { filhos, raizes } = estrutura(planos);
    const classeMes = (i) => `da-mes${i === mesCelular ? "" : " d-none d-md-table-cell"}`;
    const valor = (v, i) => {
        const n = Number(v) || 0;
        return `<td class="${classeMes(i)} grid-numero${n < 0 ? " dc-negativo" : n === 0 ? " da-zero" : ""}">${n === 0 ? "–" : moeda(n)}</td>`;
    };
    const linhas = [];
    const percorrer = (p, visivel) => {
        const codigo = String(p.cod_contabil);
        const temFilhos = filhos.has(codigo);
        const aberto = abertos.has(codigo);
        const total = Number(p.total) || 0;
        linhas.push(`<tr class="dc-nivel-${p.nivel || nivel(codigo)}"${visivel ? "" : " hidden"}>
            <td>${celulaPlano(p, botaoAlternar(codigo, p.nome, temFilhos, aberto))}</td>
            ${p.valores.map(valor).join("")}
            <td class="da-total grid-numero${total < 0 ? " dc-negativo" : ""}">${total === 0 ? "–" : moeda(total)}</td></tr>`);
        (filhos.get(codigo) || []).forEach((f) => percorrer(f, visivel && aberto));
    };
    raizes.forEach((p) => percorrer(p, true));

    const soma = (campo) => meses.reduce((s, m) => s + (Number(m[campo]) || 0), 0);
    const rodape = (rotulo, campo, sinal = 1) => `<tr><td>${rotulo}</td>${meses.map((m, i) => {
        const n = (Number(m[campo]) || 0) * sinal;
        return `<td class="${classeMes(i)} grid-numero${n < 0 ? " dc-negativo" : n === 0 ? " da-zero" : ""}">${n === 0 ? "–" : moeda(n)}</td>`;
    }).join("")}<td class="da-total grid-numero${soma(campo) * sinal < 0 ? " dc-negativo" : ""}">${moeda(soma(campo) * sinal)}</td></tr>`;

    $(container).html(`<table class="table table-sm mb-0 grid-padrao dc-arvore da-tabela">
        <thead><tr><th>Plano financeiro</th>${MESES_CURTOS.map((m, i) => `<th class="${classeMes(i)}" scope="col">${m}</th>`).join("")}<th class="da-total" scope="col">Total</th></tr></thead>
        <tbody>${linhas.join("")}</tbody>
        <tfoot>${rodape(rotulos.entradas, "entradas")}${rodape(rotulos.saidas, "saidas", -1)}${rodape("Resultado", "resultado")}</tfoot></table>`);
}

/** Barras de entradas e saídas por mês e a linha do resultado. */
export function desenharGraficoAnual(canvas, grafico, meses, rotulos) {
    if (grafico) grafico.destroy();
    return new Chart(document.getElementById(canvas).getContext("2d"), {
        type: "bar",
        data: {
            labels: MESES_CURTOS,
            datasets: [
                { type: "line", label: "Resultado", data: meses.map((m) => m.resultado), borderColor: PETROLEO, backgroundColor: PETROLEO, fill: false, lineTension: 0, pointRadius: 3 },
                { label: rotulos.entradas, data: meses.map((m) => m.entradas), backgroundColor: VERDE },
                { label: rotulos.saidas, data: meses.map((m) => m.saidas), backgroundColor: VERMELHO },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "bottom" },
            tooltips: { mode: "index", intersect: false, callbacks: { label: (t, d) => `${d.datasets[t.datasetIndex].label}: ${brl(t.yLabel)}` } },
            scales: { yAxes: [{ ticks: { maxTicksLimit: 6, callback: (v) => brlCurto(v) } }] },
        },
    });
}

/** Abre ou recolhe um plano ao clicar no botão; "Expandir todos" e "Recolher" voltam aos dois primeiros níveis. */
export function ligarArvore({ container, expandir, recolher, abertos, planos, desenhar }) {
    $(container).on("click", ".dc-alternar", function () {
        const codigo = String($(this).data("codigo"));
        if (abertos().has(codigo)) abertos().delete(codigo); else abertos().add(codigo);
        desenhar();
        $(`${container} .dc-alternar[data-codigo="${codigo.replace(/"/g, '\\"')}"]`).trigger("focus");
    });
    $(expandir).on("click", () => { planos().forEach((p) => abertos().add(String(p.cod_contabil))); desenhar(); });
    $(recolher).on("click", () => {
        abertos().clear();
        planos().filter((p) => nivel(p.cod_contabil) < NIVEIS_ABERTOS).forEach((p) => abertos().add(String(p.cod_contabil)));
        desenhar();
    });
}

// ---------- API ----------

export async function buscarApi(rota, params) {
    try {
        const resposta = await fetch(`${window.api_url}${rota}?${new URLSearchParams(params)}`, { headers: window.headers });
        return { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        return { ok: false, status: 0, dados: null };
    }
}

/** Avisos de erro da API: 403 troca o painel pelo aviso (com o caminho da permissão), 400 pede revisar os filtros. */
export function avisarErro(r, { painel, semAcesso, resumo, nome }) {
    const mensagem = (r.dados && r.dados.message) || "";
    $(resumo).text("");
    if (r.status === 403) {
        $(painel).addClass("d-none");
        $(semAcesso).removeClass("d-none").html(mensagem);
    } else if (r.status === 400) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", html: mensagem });
    } else if (r.status === 503) {
        toastr["warning"](mensagem || "O banco está ocupado. Tente de novo em instantes.");
    } else {
        toastr["error"](`Não foi possível montar o ${nome}. Tente novamente.`);
    }
}

/** Menu Exportar: XLSX/CSV baixam, PDF abre em outra aba. */
export function ligarExportacao(rota, parametros) {
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const url = `${base()}/${rota}/${$(this).data("formato")}?${new URLSearchParams(parametros())}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });
}
