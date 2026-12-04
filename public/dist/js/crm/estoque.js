import { api_get } from "../helpers/api/get.js";

/*
 * CRM e BI > Compras e Estoque > Evolução do estoque (GET /evolucao_estoque).
 * Indicadores com a comparação com o mês anterior, gráfico dos 12 meses (valor em barras e quantidade em linha),
 * distribuição por setor, marca, fornecedor e grupo (clique filtra) e os produtos de maior valor.
 */

const CHAVE = "evolucao_estoque_filtros";
const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl = (v) => "R$ " + moeda(v);
const brlCurto = (v) => {
    const n = Number(v || 0);
    if (Math.abs(n) >= 1e6) return "R$ " + (n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
    if (Math.abs(n) >= 1e3) return "R$ " + (n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil";
    return brl(n);
};
const qtd = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const qtdCurta = (v) => {
    const n = Number(v || 0);
    if (Math.abs(n) >= 1e6) return (n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
    if (Math.abs(n) >= 1e3) return (n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil";
    return qtd(n);
};
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const rotuloMes = (m) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");

let custo = "medio";
let medida = "quantidade";
let fornecedor = null; // { id, nome } (filtro vindo do clique no gráfico)
let dados = null;
const graficos = {};

// ---------- Filtros ----------

function parametros() {
    const p = { ano: $("#ee_ano").val(), mes: $("#ee_mes").val() };
    for (const [campo, id] of [["filial", "#ee_filial"], ["setor", "#ee_setor"], ["marca", "#ee_marca"], ["grupo", "#ee_grupo"]]) {
        if ($(id).val() !== "" && $(id).val() !== null) p[campo] = $(id).val();
    }
    if (fornecedor) p.fornecedor = fornecedor.id;
    return p;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            ano: $("#ee_ano").val(), mes: $("#ee_mes").val(), filial: $("#ee_filial").val(), setor: $("#ee_setor").val(),
            marca: $("#ee_marca").val(), grupo: $("#ee_grupo").val(), custo, medida, fornecedor,
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}

function descreverFiltros() {
    const partes = [];
    for (const [rotulo, id] of [["Empresa", "#ee_filial"], ["Setor", "#ee_setor"], ["Marca", "#ee_marca"], ["Grupo", "#ee_grupo"]]) {
        const v = $(id).val();
        if (v !== "" && v !== null) partes.push(`${rotulo}: ${$(`${id} option:selected`).text()}`);
    }
    if (fornecedor) partes.push(`Fornecedor: ${fornecedor.nome}`);
    return partes;
}

function marcar(seletor, atributo, valor) {
    $(seletor).each(function () {
        const ativo = String($(this).data(atributo)) === String(valor);
        $(this).attr("aria-pressed", ativo).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo);
    });
}

// ---------- Desenho ----------

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    graficos[id] = new Chart(document.getElementById(id).getContext("2d"), config);
}

function variacao(v) {
    if (v === null || v === undefined) return '<span class="kpi-neutro">sem base no mês anterior</span>';
    const classe = v > 0 ? "kpi-sobe" : v < 0 ? "kpi-desce" : "kpi-neutro";
    return `<span class="${classe}">${v > 0 ? "▲" : v < 0 ? "▼" : "■"} ${Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% vs. mês anterior</span>`;
}

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var">${extra}</div>` : ""}
    </div>`;
}

function semCustos(nome, icone) {
    return kpi(icone, nome, '<button type="button" class="btn btn-link p-0 ee-aviso-custos" style="font-size:.9rem">Sem permissão para ver</button>', "", "#9aa5b4");
}

function desenharKpis(d) {
    const r = d.resumo;
    $("#ee_kpis").html([
        kpi("fa-boxes", "Estoque (quantidade)", qtd(r.quantidade.valor), variacao(r.quantidade.variacao)),
        r.valor_medio ? kpi("fa-dollar-sign", "Estoque pelo custo médio", brl(r.valor_medio.valor), variacao(r.valor_medio.variacao)) : semCustos("Estoque pelo custo médio", "fa-dollar-sign"),
        r.valor_ultimo ? kpi("fa-tag", "Estoque pelo último custo", brl(r.valor_ultimo.valor), variacao(r.valor_ultimo.variacao)) : semCustos("Estoque pelo último custo", "fa-tag"),
        kpi("fa-cubes", "Produtos com saldo", inteiro(r.produtos)),
        kpi("fa-exclamation-triangle", "Produtos com saldo negativo", inteiro(r.negativos),
            r.valor_negativos ? `<span class="ee-negativo">${brl(r.valor_negativos)} pelo custo médio</span>` : "", r.negativos ? "#b91c1c" : ""),
    ].join(""));
    const aviso = $("#ee_painel").attr("data-aviso-custos");
    $("#ee_kpis .ee-aviso-custos").on("click", () => avisar(aviso));
}

function valorDe(x) {
    return custo === "medio" ? x.valor_medio : x.valor_ultimo;
}

function desenharEvolucao(d) {
    const s = d.serie;
    const comValor = d.custos;
    $("#ee_titulo_evolucao").text(comValor ? `Valor (${custo === "medio" ? "custo médio" : "último custo"}) e quantidade em estoque no fim de cada mês` : "Quantidade em estoque no fim de cada mês");
    const conjuntos = [{ type: "line", label: "Quantidade", data: s.map((x) => x.quantidade), yAxisID: "qtd", borderColor: "#14b8a6", backgroundColor: "#14b8a6", fill: false, lineTension: 0.2, pointRadius: 3 }];
    if (comValor) conjuntos.push({ label: custo === "medio" ? "Valor pelo custo médio" : "Valor pelo último custo", data: s.map(valorDe), yAxisID: "valor", backgroundColor: "#3d5170" });
    grafico("ee_grafico_evolucao", {
        type: "bar",
        data: { labels: s.map((x) => rotuloMes(x.mes)), datasets: conjuntos },
        options: {
            maintainAspectRatio: false,
            legend: { position: "top", align: "start" },
            tooltips: { mode: "index", intersect: false, callbacks: { label: (t, dd) => (dd.datasets[t.datasetIndex].yAxisID === "qtd" ? `Quantidade: ${qtd(t.yLabel)}` : `${dd.datasets[t.datasetIndex].label}: ${brl(t.yLabel)}`) } },
            scales: {
                yAxes: [
                    ...(comValor ? [{ id: "valor", position: "left", ticks: { beginAtZero: true, maxTicksLimit: 7, callback: (v) => brlCurto(v) } }] : []),
                    { id: "qtd", position: comValor ? "right" : "left", gridLines: { drawOnChartArea: !comValor }, ticks: { beginAtZero: true, maxTicksLimit: 7, callback: (v) => qtdCurta(v) } },
                ],
            },
        },
    });
}

function desenharDistribuicao(d) {
    const porValor = medida === "valor" && d.custos;
    $(".ee-sub-medida").text(porValor ? `· valor (${custo === "medio" ? "custo médio" : "último custo"})` : "· quantidade");
    const acoes = {
        setores_lista: (x) => { $("#ee_setor").val(String(x.id)); carregar(); },
        marcas: (x) => { $("#ee_marca").val(String(x.id)); carregar(); },
        fornecedores: (x) => { fornecedor = { id: x.id, nome: x.nome }; carregar(); },
        grupos: (x) => { $("#ee_grupo").val(String(x.id)); carregar(); },
    };
    for (const campo of Object.keys(acoes)) {
        const lista = [...d[campo]].sort((a, b) => (porValor ? valorDe(b) - valorDe(a) : b.quantidade - a.quantidade)).slice(0, 12);
        const valores = lista.map((x) => (porValor ? valorDe(x) : x.quantidade));
        grafico(`ee_grafico_${campo}`, {
            type: "horizontalBar",
            data: {
                labels: lista.map((x) => (x.nome.length > 26 ? x.nome.slice(0, 25) + "…" : x.nome)),
                datasets: [{ data: valores, backgroundColor: valores.map((v) => (v < 0 ? "#b91c1c" : "#3d5170")) }],
            },
            options: {
                maintainAspectRatio: false,
                legend: { display: false },
                tooltips: {
                    callbacks: {
                        title: (t) => lista[t[0].index].nome,
                        label: (t) => {
                            const x = lista[t.index];
                            const partes = [`Quantidade: ${qtd(x.quantidade)}`];
                            if (d.custos) partes.push(`Valor: ${brl(valorDe(x))}`);
                            partes.push(`${inteiro(x.produtos)} produto(s)`);
                            return partes;
                        },
                    },
                },
                scales: { xAxes: [{ ticks: { beginAtZero: true, maxTicksLimit: 6, callback: (v) => (porValor ? brlCurto(v) : qtdCurta(v)) } }], yAxes: [{ ticks: { fontSize: 11 } }] },
                onClick: (e, el) => { if (el[0]) acoes[campo](lista[el[0]._index]); },
            },
        });
    }
}

function desenharProdutos(d) {
    const comValor = d.custos;
    const linhas = d.produtos.map((p) => {
        const dif = p.quantidade - p.anterior;
        return `<tr><td><div class="grid-titulo">${escapar(p.descricao)}</div><div class="grid-subtitulo">${escapar([p.produto, p.marca, p.grupo].filter(Boolean).join(" · "))}</div></td>
            <td class="text-right grid-numero${p.quantidade < 0 ? " ee-negativo" : ""}">${qtd(p.quantidade)}</td>
            <td class="text-right grid-numero">${qtd(p.anterior)}</td>
            <td class="text-right grid-numero ${dif > 0 ? "kpi-sobe" : dif < 0 ? "kpi-desce" : ""}">${dif > 0 ? "+" : ""}${qtd(dif)}</td>
            ${comValor ? `<td class="text-right grid-numero">${moeda(custo === "medio" ? p.custo_medio : p.ultimo_custo)}</td><td class="text-right grid-numero${valorDe(p) < 0 ? " ee-negativo" : ""}">${moeda(valorDe(p))}</td>` : ""}</tr>`;
    }).join("");
    $("#ee_produtos").html(`<table class="table table-sm mb-0 grid-padrao"><thead><tr><th>Produto</th><th class="text-right">Quantidade</th><th class="text-right">Mês anterior</th><th class="text-right">Diferença</th>
        ${comValor ? `<th class="text-right">${custo === "medio" ? "Custo médio" : "Último custo"}</th><th class="text-right">Valor</th>` : ""}</tr></thead>
        <tbody>${linhas || `<tr><td colspan="6" class="text-muted">Nenhum produto com saldo nestes filtros.</td></tr>`}</tbody></table>`);
}

function desenharResumo(d) {
    const partes = [`Fim de ${rotuloMes(d.data_referencia.slice(0, 7))} (${dataBr(d.data_referencia)})`, `comparado com o fim de ${rotuloMes(d.meses[d.meses.length - 2])}`];
    const filtros = descreverFiltros();
    const chip = fornecedor ? `<div class="mt-1"><span class="ee-chip">Fornecedor: ${escapar(fornecedor.nome)}<button type="button" class="ee-tirar-fornecedor" title="Remover este filtro" aria-label="Remover filtro de fornecedor">&times;</button></span></div>` : "";
    $("#ee_resumo").html(escapar([...partes, ...filtros.filter((f) => !f.startsWith("Fornecedor"))].join(" · ")) + chip);
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardar();
    const params = new URLSearchParams(parametros());
    const meu = ++pedido;
    $("#ee_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/evolucao_estoque?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#ee_resumo").text("");
        if (r.status === 403) {
            $("#ee_painel").addClass("d-none");
            $("#ee_sem_acesso").removeClass("d-none").html(mensagem);
        } else {
            toastr["error"]("Não foi possível montar a evolução do estoque. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    $("#ee_sem_acesso").addClass("d-none");
    if (!dados.resumo) {
        $("#ee_painel").addClass("d-none");
        $("#ee_resumo").text("Nenhum setor de estoque liberado para você com estes filtros.");
        return;
    }
    $("#ee_painel").removeClass("d-none");
    $(".ee-custo, .ee-medida[data-medida=valor]").prop("disabled", !dados.custos);
    desenharTudo();
}

function desenharTudo() {
    marcar(".ee-custo", "custo", custo);
    marcar(".ee-medida", "medida", dados && dados.custos ? medida : "quantidade");
    desenharKpis(dados);
    desenharEvolucao(dados);
    desenharDistribuicao(dados);
    desenharProdutos(dados);
    desenharResumo(dados);
}

function avisar(html) {
    Swal.fire({ icon: "error", title: "Acesso Negado", html, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
}

async function carregarSetores(selecionado) {
    const params = { limit: 500, offset: 0 };
    if ($("#ee_filial").val()) params.filial = $("#ee_filial").val();
    const resposta = await api_get("/setor/", params).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    lista.sort((a, b) => (a.ativo === "N") - (b.ativo === "N") || String(a.nome).localeCompare(String(b.nome), "pt-BR"));
    $("#ee_setor").html('<option value="">Todos</option>' + lista.map((s) => `<option value="${s.codigo}">${escapar(s.nome)}${s.ativo === "N" ? " (inativo)" : ""}</option>`).join(""));
    if (selecionado && lista.some((s) => String(s.codigo) === String(selecionado))) $("#ee_setor").val(String(selecionado));
}

$(async function () {
    const salvos = lerSalvos();
    const hoje = new Date();
    for (let a = hoje.getFullYear(); a >= hoje.getFullYear() - 5; a--) $("#ee_ano").append(`<option value="${a}">${a}</option>`);
    $("#ee_ano").val(salvos.ano || String(hoje.getFullYear()));
    $("#ee_mes").val(salvos.mes || String(hoje.getMonth() + 1));
    custo = salvos.custo === "ultimo" ? "ultimo" : "medio";
    medida = salvos.medida === "valor" ? "valor" : "quantidade";
    fornecedor = salvos.fornecedor && salvos.fornecedor.id !== undefined ? salvos.fornecedor : null;

    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#ee_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial) $("#ee_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas" */ }
    try {
        const resposta = await fetch(`${window.api_url}/evolucao_estoque/opcoes`, { headers: window.headers });
        if (resposta.ok) {
            const o = await resposta.json();
            $("#ee_marca").append(o.marcas.map((m) => `<option value="${m.codigo}">${escapar(m.nome)}</option>`).join(""));
            $("#ee_grupo").append(o.grupos.map((g) => `<option value="${g.codigo}">${escapar(g.nome)}</option>`).join(""));
        }
    } catch (e) { /* segue com "Todas" */ }
    for (const [id, campo] of [["#ee_marca", "marca"], ["#ee_grupo", "grupo"]]) {
        if (salvos[campo] !== undefined && salvos[campo] !== null && $(`${id} option[value="${salvos[campo]}"]`).length) $(id).val(salvos[campo]);
    }
    await carregarSetores(salvos.setor);

    $("#ee_ano, #ee_mes, #ee_setor, #ee_marca, #ee_grupo").on("change", carregar);
    $("#ee_filial").on("change", async () => { await carregarSetores($("#ee_setor").val()); carregar(); });
    $(".ee-custo").on("click", function () { custo = $(this).data("custo"); guardar(); if (dados) desenharTudo(); });
    $(".ee-medida").on("click", function () { medida = $(this).data("medida"); guardar(); if (dados) desenharTudo(); });
    $(document).on("click", ".ee-tirar-fornecedor", () => { fornecedor = null; carregar(); });
    $("#ee_limpar").on("click", async () => {
        $("#ee_ano").val(String(hoje.getFullYear()));
        $("#ee_mes").val(String(hoje.getMonth() + 1));
        $("#ee_filial, #ee_marca, #ee_grupo").val("");
        fornecedor = null;
        await carregarSetores("");
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if ($(this).attr("data-sem-permissao")) return;
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/crm/stock_evolution/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});
