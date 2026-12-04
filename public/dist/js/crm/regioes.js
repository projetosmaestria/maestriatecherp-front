import { api_get } from "../helpers/api/get.js";

/*
 * CRM e BI > Vendas e Faturamento > Vendas por região (GET /regioes_vendas).
 * Indicadores com a comparação com o mês anterior, tabela Estado → Cidade → Bairro e mapa (Leaflet) com bolhas por
 * cidade. Clicar numa cidade (na tabela ou no mapa) ou aproximar o mapa até uma cidade mostra os bairros dela.
 */

const CHAVE = "vendas_regiao_filtros";
const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl = (v) => "R$ " + moeda(v);
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const pct = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const ESTADOS = {
    AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo",
    GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba",
    PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul",
    RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins", EX: "Exterior",
};
const ZOOM_CIDADE = 11;

let escopo = null;
let baseFat = "tudo"; // Tudo / Só produtos / Só serviços (base dos números)
const BASES = { tudo: "Tudo (total das notas)", produtos: "Só produtos", servicos: "Só serviços" };
let dados = null;
let cidade = null; // chave da cidade com os bairros abertos
let abertos = new Set(); // estados abertos na tabela
let mapa = null;
let camada = null;
let enquadrar = true;
let carregandoBairros = false;

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    switch ($("#vr_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0)) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: iso(hoje) };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: iso(hoje) };
        case "personalizado":
            if ($("#vr_data_inicial").val() && $("#vr_data_final").val()) return { ini: $("#vr_data_inicial").val(), fim: $("#vr_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: iso(hoje) };
    }
}

function parametros() {
    const { ini, fim } = periodo();
    const p = { data_inicial: ini, data_final: fim };
    for (const [campo, id] of [["filial", "#vr_filial"], ["vendedor", "#vr_vendedor"], ["uf", "#vr_uf"]]) {
        if ($(id).val()) p[campo] = $(id).val();
    }
    if (escopo) p.escopo = escopo;
    if (baseFat !== "tudo") p.base = baseFat;
    return p;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#vr_periodo").val(), ini: $("#vr_data_inicial").val(), fim: $("#vr_data_final").val(), filial: $("#vr_filial").val(),
            vendedor: $("#vr_vendedor").val(), uf: $("#vr_uf").val(), escopo, base: baseFat, cidade, abertos: [...abertos],
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}

function descreverFiltros() {
    const partes = [];
    const nomes = { minhas: "Minhas vendas", departamento: "Meu departamento", todos: "Todos os vendedores" };
    if (escopo) partes.push(nomes[escopo]);
    partes.push(`Base: ${BASES[baseFat]}`);
    if ($("#vr_filial").val()) partes.push(`Empresa: ${$("#vr_filial option:selected").text()}`);
    if ($("#vr_vendedor").val()) partes.push(`Vendedor: ${$("#vr_vendedor option:selected").text()}`);
    if ($("#vr_uf").val()) partes.push(`Estado: ${ESTADOS[$("#vr_uf").val()] || $("#vr_uf").val()}`);
    return partes;
}

function marcarBase() {
    $(".vr-base").each(function () {
        const ativo = $(this).data("base") === baseFat;
        $(this).attr("aria-pressed", ativo).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo);
    });
}

function marcarEscopo() {
    $(".vr-escopo").each(function () {
        const ativo = $(this).data("escopo") === escopo;
        $(this).attr("aria-pressed", ativo).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo);
    });
}

// ---------- Indicadores ----------

function variacao(v, pontos = false) {
    if (v === null || v === undefined) return '<span class="vr-igual">sem base no mês anterior</span>';
    // Arredonda antes de escolher a cor: -0,04 p.p. aparece como 0 p.p. e deve ser neutro
    v = Math.round(v * 10) / 10;
    const classe = v > 0 ? "vr-sobe" : v < 0 ? "vr-desce" : "vr-igual";
    return `<span class="${classe}">${v > 0 ? "▲" : v < 0 ? "▼" : "■"} ${Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}${pontos ? " p.p." : "%"} vs. mês anterior</span>`;
}

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var">${extra}</div>` : ""}
    </div>`;
}

function desenharKpis(d) {
    const r = d.resumo;
    const aviso = $("#vr_painel").attr("data-aviso-margem");
    // Sem custo de serviço lançado: "Só serviços" não calcula a margem; "Tudo" avisa que os serviços entram sem custo
    const avisoCusto = r.margem && r.margem.sem_custo_servico
        ? `<div class="kpi-var vr-igual" title="Cadastre o custo dos serviços para a margem considerá-lo">${baseFat === "servicos" ? "os serviços não têm custo lançado" : "serviços sem custo lançado (entram com custo zero)"}</div>` : "";
    const margem = r.margem
        ? kpi("fa-percent", "Margem de lucro", r.margem.valor === null ? "—" : pct(r.margem.valor), (r.margem.valor === null ? "" : variacao(r.margem.pontos, true)) + avisoCusto)
        : kpi("fa-percent", "Margem de lucro", '<button type="button" class="btn btn-link p-0 vr-aviso-margem" style="font-size:.9rem">Sem permissão para ver</button>', "", "#9aa5b4");
    $("#vr_kpis").html([
        kpi("fa-dollar-sign", baseFat === "produtos" ? "Faturamento (só produtos)" : baseFat === "servicos" ? "Faturamento (só serviços)" : "Faturamento", brl(r.faturado.valor), variacao(r.faturado.variacao)
            + (r.devolucoes && r.devolucoes.valor ? `<div class="kpi-neutro" title="Devoluções de venda do período já descontadas">Líquido de devoluções: ${brl(r.devolucoes.valor)} · ${inteiro(r.devolucoes.notas)} nota(s)</div>` : "")),
        kpi("fa-file-invoice", baseFat === "produtos" ? "Vendas com produto" : baseFat === "servicos" ? "Vendas com serviço" : "Qtd. vendas", inteiro(r.notas.valor), variacao(r.notas.variacao)),
        kpi("fa-receipt", "Ticket médio", brl(r.ticket.valor), variacao(r.ticket.variacao)),
        margem,
        kpi("fa-map-marker-alt", "Cidades atendidas", inteiro(r.cidades), `${inteiro(r.clientes)} clientes`),
    ].join(""));
    $("#vr_kpis .vr-aviso-margem").on("click", () => avisar(aviso));
}

// ---------- Tabela ----------

function celulas(v) {
    // A cor e a seta seguem o valor exibido (1 casa): 0,0% é neutro
    if (v.variacao !== null && v.variacao !== undefined) v = { ...v, variacao: Math.round(v.variacao * 10) / 10 };
    const seta = v.variacao === null ? "" : v.variacao > 0 ? "▲" : v.variacao < 0 ? "▼" : "■";
    const classe = v.variacao === null ? "vr-igual" : v.variacao > 0 ? "vr-sobe" : v.variacao < 0 ? "vr-desce" : "vr-igual";
    return `<td class="text-right grid-numero">${moeda(v.faturado)}</td><td class="text-right grid-numero">${moeda(v.faturado_anterior)}</td>
        <td class="text-right text-nowrap ${classe}"><span class="vr-seta">${seta}</span>${v.variacao === null ? (v.faturado ? "nova" : "—") : pct(Math.abs(v.variacao))}</td>
        <td class="text-right grid-numero">${moeda(v.ticket)}</td><td class="text-right grid-numero">${inteiro(v.notas)}</td><td class="text-right grid-numero">${inteiro(v.clientes)}</td>`;
}

function desenharTabela() {
    const d = dados;
    const texto = $("#vr_texto").val().trim().toLowerCase();
    const estados = d.uf ? d.estados.filter((e) => e.uf === d.uf) : d.estados;
    const linhas = [];
    for (const e of estados) {
        const cidades = d.cidades.filter((c) => c.uf === e.uf && (!texto || c.cidade.toLowerCase().includes(texto)));
        if (texto && !cidades.length) continue;
        const aberto = abertos.has(e.uf) || !!texto || estados.length === 1;
        linhas.push(`<tr class="vr-estado" data-uf="${escapar(e.uf)}" aria-expanded="${aberto}"><td><span class="vr-nome"><i class="fas fa-${aberto ? "minus" : "plus"}-square text-muted" aria-hidden="true"></i><span>${escapar(ESTADOS[e.uf] || e.uf || "Sem UF")}</span></span></td>${celulas(e)}</tr>`);
        if (!aberto) continue;
        for (const c of cidades) {
            const escolhida = c.chave === cidade;
            linhas.push(`<tr class="vr-cidade${escolhida ? " vr-escolhida" : ""}" data-cidade="${escapar(c.chave)}"><td style="padding-left:1.6rem"><span class="vr-nome"><i class="fas fa-${escolhida ? "caret-down" : "caret-right"} text-muted" aria-hidden="true"></i><span>${escapar(c.cidade)}${c.lat === null ? ' <i class="fas fa-map-marker-alt text-muted" title="Sem código IBGE: fora do mapa"></i>' : ""}</span></span></td>${celulas(c)}</tr>`);
            if (escolhida && d.bairros) {
                for (const b of d.bairros) linhas.push(`<tr class="vr-bairro"><td style="padding-left:3.2rem">${escapar(b.bairro)}</td>${celulas(b)}</tr>`);
            }
        }
    }
    const r = d.resumo;
    linhas.push(`<tr class="vr-total"><td>Total</td>${celulas({ faturado: r.faturado.valor, faturado_anterior: r.faturado.anterior, variacao: r.faturado.variacao, ticket: r.ticket.valor, notas: r.notas.valor, clientes: r.clientes })}</tr>`);
    $("#vr_tabela").html(`<table class="table table-sm mb-0 vr-tabela">
        <thead><tr><th>Estado / cidade</th><th class="text-right">Faturamento</th><th class="text-right" title="Mesmo período um mês antes">Mês anterior</th><th class="text-right">%</th><th class="text-right">Ticket médio</th><th class="text-right">Vendas</th><th class="text-right">Clientes</th></tr></thead>
        <tbody>${linhas.join("") || '<tr><td colspan="7" class="text-muted">Nenhuma venda encontrada com estes filtros.</td></tr>'}</tbody></table>`);
}

// ---------- Mapa ----------

function corDa(c) {
    if (!c.faturado) return "#9aa5b4";
    if (c.variacao === null) return "#2563eb";
    return c.variacao >= 0 ? "#15803d" : "#b91c1c";
}

function popup(c) {
    return `<div class="vr-popup"><strong>${escapar(c.cidade)} - ${escapar(c.uf)}</strong><table>
        <tr><td>Faturamento</td><td class="text-right"><b>${brl(c.faturado)}</b></td></tr>
        <tr><td>Mês anterior</td><td class="text-right">${brl(c.faturado_anterior)}</td></tr>
        <tr><td>Variação</td><td class="text-right">${c.variacao === null ? "—" : pct(c.variacao)}</td></tr>
        <tr><td>Vendas · ticket</td><td class="text-right">${inteiro(c.notas)} · ${brl(c.ticket)}</td></tr>
        <tr><td>Clientes</td><td class="text-right">${inteiro(c.clientes)}</td></tr></table>
        <button type="button" class="btn btn-sm btn-outline-secondary mt-1 vr-ver-bairros" data-cidade="${escapar(c.chave)}">Ver bairros</button></div>`;
}

function desenharMapa() {
    if (!window.L) { $("#vr_mapa").html('<p class="text-muted p-3">Não foi possível carregar o mapa.</p>'); return; }
    if (!mapa) {
        mapa = L.map("vr_mapa", { zoomControl: true, scrollWheelZoom: true }).setView([-15.8, -50.5], 4);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(mapa);
        mapa.on("zoomend moveend", aoMoverMapa);
    }
    if (camada) camada.remove();
    camada = L.layerGroup().addTo(mapa);
    const lista = dados.cidades.filter((c) => c.lat !== null);
    const maior = Math.max(1, ...lista.map((c) => c.faturado || c.faturado_anterior));
    for (const c of lista) {
        const valor = c.faturado || c.faturado_anterior;
        const raio = 5 + Math.sqrt(valor / maior) * 26;
        L.circleMarker([c.lat, c.lng], {
            radius: raio, color: corDa(c), weight: c.chave === cidade ? 3 : 1, fillColor: corDa(c), fillOpacity: c.faturado ? 0.55 : 0.25,
        }).bindTooltip(`${escapar(c.cidade)} - ${brl(c.faturado)}`).bindPopup(popup(c)).on("click", () => abrirCidade(c.chave, { zoom: true }))
            .addTo(camada);
    }
    if (enquadrar && lista.length) {
        enquadrar = false;
        mapa.fitBounds(L.latLngBounds(lista.map((c) => [c.lat, c.lng])).pad(0.25), { maxZoom: 9 });
    }
}

/** Aproximou até uma cidade: mostra os bairros da cidade mais perto do centro do mapa. */
let esperaMapa = null;
function aoMoverMapa() {
    clearTimeout(esperaMapa);
    esperaMapa = setTimeout(() => {
        if (!dados || mapa.getZoom() < ZOOM_CIDADE || carregandoBairros) return;
        const centro = mapa.getCenter();
        const visiveis = dados.cidades.filter((c) => c.lat !== null && mapa.getBounds().contains([c.lat, c.lng]));
        if (!visiveis.length) return;
        visiveis.sort((a, b) => centro.distanceTo([a.lat, a.lng]) - centro.distanceTo([b.lat, b.lng]));
        if (visiveis[0].chave !== cidade) abrirCidade(visiveis[0].chave, { zoom: false });
    }, 400);
}

// ---------- Bairros ----------

function desenharBairros() {
    const d = dados;
    if (!cidade || !d.cidade) { $("#vr_bairros").addClass("d-none").empty(); return; }
    const c = d.cidade;
    const b = d.bairros || [];
    const maior = Math.max(1, ...b.map((x) => x.faturado));
    $("#vr_bairros").removeClass("d-none").html(`<div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
            <h2 class="card-title">Bairros de ${escapar(c.cidade)}${c.uf ? ` - ${escapar(c.uf)}` : ""} <small class="text-muted">· ${brl(c.faturado)} em ${inteiro(c.notas)} venda(s)</small></h2>
            <button type="button" class="btn btn-light border btn-sm" id="vr_fechar_bairros"><i class="fas fa-times mr-1"></i> Fechar</button></div>
        <div class="card-body p-0"><div class="table-responsive"><table class="table table-sm mb-0 vr-tabela">
            <thead><tr><th>Bairro</th><th class="text-right">Faturamento</th><th class="text-right">Mês anterior</th><th class="text-right">%</th><th class="text-right">Ticket médio</th><th class="text-right">Vendas</th><th class="text-right">Clientes</th><th style="width:22%"></th></tr></thead>
            <tbody>${b.map((x) => `<tr><td>${escapar(x.bairro)}</td>${celulas(x)}<td><div class="progress" style="height:8px" aria-hidden="true"><div class="progress-bar" style="width:${(x.faturado / maior) * 100}%;background:#3d5170"></div></div></td></tr>`).join("")
                || '<tr><td colspan="8" class="text-muted">Nenhuma venda nesta cidade no período.</td></tr>'}</tbody></table></div></div>`);
}

async function abrirCidade(chave, { zoom = false } = {}) {
    cidade = chave;
    if (chave) {
        const c = dados && dados.cidades.find((x) => x.chave === chave);
        if (c) abertos.add(c.uf);
        if (zoom && c && c.lat !== null && mapa && mapa.getZoom() < ZOOM_CIDADE) {
            carregandoBairros = true;
            mapa.setView([c.lat, c.lng], ZOOM_CIDADE + 1);
        }
    }
    await carregar({ manterMapa: true });
    carregandoBairros = false;
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar({ manterMapa = false } = {}) {
    guardar();
    const params = new URLSearchParams(parametros());
    if (cidade) params.set("cidade", cidade);
    const meu = ++pedido;
    $("#vr_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/regioes_vendas?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#vr_resumo").text("");
        if (r.status === 403) {
            $("#vr_painel").addClass("d-none");
            $("#vr_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: mensagem });
        } else {
            toastr["error"]("Não foi possível montar as vendas por região. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    escopo = dados.escopo;
    if (cidade && !dados.cidade) cidade = null;
    marcarEscopo();
    $("#vr_painel").removeClass("d-none");
    $("#vr_sem_acesso").addClass("d-none");
    if (!manterMapa) enquadrar = true;
    desenharKpis(dados);
    desenharTabela();
    desenharMapa();
    desenharBairros();
    const partes = [`${dataBr(dados.data_inicial)} a ${dataBr(dados.data_final)}`, `comparado com ${dataBr(dados.comparado_com.data_inicial)} a ${dataBr(dados.comparado_com.data_final)}`, ...descreverFiltros()];
    if (dados.resumo.sem_localizacao.cidades) partes.push(`${inteiro(dados.resumo.sem_localizacao.cidades)} cidade(s) sem código IBGE fora do mapa`);
    if (dados.sem_departamento) partes.push("sem departamento no seu cadastro: só as suas vendas");
    $("#vr_resumo").text(partes.join(" · "));
    guardar();
}

function avisar(html) {
    Swal.fire({ icon: "error", title: "Acesso Negado", html, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
}

async function carregarVendedores() {
    try {
        const resposta = await fetch(`${window.api_url}/regioes_vendas/opcoes?${new URLSearchParams(escopo ? { escopo } : {})}`, { headers: window.headers });
        if (!resposta.ok) return;
        const o = await resposta.json();
        const atual = $("#vr_vendedor").val();
        $("#vr_vendedor").html('<option value="">Todos do escopo</option>' + o.vendedores.map((v) => `<option value="${v.codigo}">${escapar(v.nome)}${v.ativo === "N" ? " (inativo)" : ""}</option>`).join(""));
        if (atual && $(`#vr_vendedor option[value="${atual}"]`).length) $("#vr_vendedor").val(atual);
    } catch (e) { /* segue com "Todos do escopo" */ }
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#vr_periodo", "periodo"], ["#vr_data_inicial", "ini"], ["#vr_data_final", "fim"], ["#vr_uf", "uf"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    escopo = salvos.escopo || null;
    baseFat = BASES[salvos.base] ? salvos.base : "tudo";
    marcarBase();
    cidade = salvos.cidade || null;
    abertos = new Set(Array.isArray(salvos.abertos) ? salvos.abertos : []);

    const avisoPeriodo = $("#vr_periodo").attr("data-sem-permissao-periodo");
    if (avisoPeriodo) $("#vr_periodo").val("mes").on("mousedown keydown", (e) => { e.preventDefault(); avisar(avisoPeriodo); });
    $("#vr_datas").toggleClass("d-none", $("#vr_periodo").val() !== "personalizado");

    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#vr_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial) $("#vr_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }
    await carregarVendedores();
    if (salvos.vendedor && $(`#vr_vendedor option[value="${salvos.vendedor}"]`).length) $("#vr_vendedor").val(salvos.vendedor);

    let espera = null;
    $("#vr_periodo").on("change", () => {
        $("#vr_datas").toggleClass("d-none", $("#vr_periodo").val() !== "personalizado");
        if ($("#vr_periodo").val() !== "personalizado") carregar();
    });
    $("#vr_data_inicial, #vr_data_final, #vr_filial, #vr_vendedor").on("change", () => carregar());
    $("#vr_uf").on("change", () => { cidade = null; if ($("#vr_uf").val()) abertos.add($("#vr_uf").val()); carregar(); });
    $("#vr_texto").on("input", () => { clearTimeout(espera); espera = setTimeout(() => dados && desenharTabela(), 250); });
    $(".vr-base").on("click", function () {
        baseFat = $(this).data("base");
        marcarBase();
        carregar({ manterMapa: true });
    });
    $(".vr-escopo").on("click", async function () {
        if ($(this).attr("data-aviso")) return avisar($(this).attr("data-aviso"));
        escopo = $(this).data("escopo");
        $("#vr_vendedor").val("");
        await carregarVendedores();
        carregar();
    });
    $("#vr_tabela").on("click", "tr.vr-estado", function () {
        const uf = String($(this).data("uf"));
        if (abertos.has(uf)) abertos.delete(uf); else abertos.add(uf);
        guardar();
        desenharTabela();
    });
    $("#vr_tabela").on("click", "tr.vr-cidade", function () {
        const chave = String($(this).data("cidade"));
        if (chave === cidade) { cidade = null; carregar({ manterMapa: true }); return; }
        abrirCidade(chave, { zoom: true });
    });
    $(document).on("click", ".vr-ver-bairros", function () { abrirCidade(String($(this).data("cidade")), { zoom: true }); });
    $(document).on("click", "#vr_fechar_bairros", () => { cidade = null; carregar({ manterMapa: true }); });
    $("#vr_limpar").on("click", () => {
        if (!avisoPeriodo) $("#vr_periodo").val("mes");
        $("#vr_datas").addClass("d-none");
        $("#vr_filial, #vr_vendedor, #vr_uf, #vr_texto").val("");
        cidade = null;
        abertos = new Set();
        baseFat = "tudo";
        marcarBase();
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        if (cidade) params.set("cidade", cidade);
        const url = `${base()}/crm/regions/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});
