import { api_get } from "../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../helpers/datatable_idioma.js";

/*
 * CRM e BI > Vendas e Faturamento > Lucratividade de pedidos (GET /lucratividade_vendas).
 * Filtros na tela (guardados na sessão do navegador), grid server-side recriada a cada troca de visão, clique na
 * linha detalha (marca/grupo → produtos, vendedor/cliente → notas, nota/produto → itens) e exportação no servidor.
 */

const CHAVE = "lucratividade_vendas_filtros";
const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl = (v) => "R$ " + moeda(v);
const qtd = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const pct = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%");
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");

// Filtros de detalhamento (vindos do clique na linha), mostrados como etiquetas no resumo
let detalhe = {}; // { cliente: {valor, rotulo}, produto: {...}, nota: {...} }
let visao = "itens";
let escopo = null;
let tabela = null;
let ultimaResposta = null;

const num = (titulo, campo, fmt = moeda) => ({ titulo, campo, classe: "text-right grid-numero", fmt });
const COLUNAS_VALOR = [
    num("Desconto", "desconto"), num("Vl. líquido", "liquido"), num("Custo médio", "custo"),
    { titulo: "Vl. lucro", campo: "lucro", classe: "text-right grid-numero", fmt: (v) => (v < 0 ? `<span class="lv-negativo">${moeda(v)}</span>` : moeda(v)) },
    { titulo: "% Lucro", campo: "margem", classe: "text-right", fmt: (v) => selo(v) },
    num("Frete", "frete"),
];
const titulo = (t, sub) => `<div class="grid-titulo">${escapar(t)}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
// Valores do marketplace (comissões, tarifas, resultado após o canal): negativos em vermelho
const sinal = (v) => (v < 0 ? `<span class="lv-negativo">${moeda(v)}</span>` : moeda(v));
const COLUNAS_MKTP = [
    { titulo: "Comissões e tarifas", campo: "marketplace", classe: "text-right grid-numero", fmt: sinal },
    { titulo: "Resultado após o marketplace", campo: "resultado_mktp", classe: "text-right grid-numero", fmt: sinal },
];
// Canal da nota (só o marketplace aparece; venda direta fica sem texto)
const canalDe = (l) => (l.canal && l.canal !== "Venda direta" ? l.canal : "");
// Nota de devolução de venda (entra com valores negativos)
const seloDevolucao = (l) => (l.devolucao ? ' <span class="badge badge-warning" title="Devolução de venda: descontada do período">Devolução</span>' : "");

const VISOES = {
    itens: [
        { titulo: "Nota", campo: "numero_nf", render: (l) => titulo(`NF ${l.numero_nf}`, [dataBr(l.data), canalDe(l)].filter(Boolean).join(" · ")) + seloDevolucao(l) },
        { titulo: "Produto", campo: "descricao", classe: "lv-largo", render: (l) => titulo(l.descricao, [l.produto, l.marca, l.grupo].filter(Boolean).join(" · ")) },
        { titulo: "Cliente", campo: "cliente", classe: "lv-medio", render: (l) => titulo(l.cliente || "—", l.vendedor) },
        num("Qtd.", "quantidade", qtd), num("Vl. unitário", "unitario"),
        { titulo: "Custo médio un.", campo: "custo_medio", classe: "text-right grid-numero", fmt: moeda },
        { titulo: "Total custo médio", campo: "custo", classe: "text-right grid-numero", fmt: moeda },
        num("Desconto", "desconto"), num("Vl. líquido", "liquido"),
        COLUNAS_VALOR[3], COLUNAS_VALOR[4], COLUNAS_VALOR[5], ...COLUNAS_MKTP,
    ],
    notas: [
        { titulo: "Nota", campo: "numero_nf", render: (l) => titulo(`NF ${l.numero_nf}`, [dataBr(l.data), canalDe(l)].filter(Boolean).join(" · ")) + seloDevolucao(l) },
        { titulo: "Cliente", campo: "cliente", render: (l) => titulo(l.cliente || "—", l.vendedor) },
        num("Itens", "itens", qtd), num("Vl. bruto", "bruto"), ...COLUNAS_VALOR, ...COLUNAS_MKTP,
    ],
    produtos: [
        { titulo: "Produto", campo: "nome", render: (l) => titulo(l.nome || "—", [l.chave, l.marca, l.grupo].filter(Boolean).join(" · ")) },
        num("Notas", "notas", qtd), num("Qtd.", "quantidade", qtd), ...COLUNAS_VALOR,
    ],
    marcas: [{ titulo: "Marca", campo: "nome", render: (l) => titulo(l.nome) }, num("Notas", "notas", qtd), num("Qtd.", "quantidade", qtd), ...COLUNAS_VALOR],
    grupos: [{ titulo: "Grupo", campo: "nome", render: (l) => titulo(l.nome) }, num("Notas", "notas", qtd), num("Qtd.", "quantidade", qtd), ...COLUNAS_VALOR],
    vendedores: [{ titulo: "Vendedor", campo: "nome", render: (l) => titulo(l.nome) }, num("Notas", "notas", qtd), num("Qtd.", "quantidade", qtd), ...COLUNAS_VALOR],
    // Rentabilidade por canal: venda direta e cada marketplace (intermediador do pedido)
    canais: [
        { titulo: "Canal", campo: "nome", render: (l) => titulo(l.nome, l.eh_marketplace ? "Marketplace" : "Pedidos sem marketplace") },
        num("Notas", "notas", qtd), num("Vl. líquido", "liquido"), num("Custo médio", "custo"),
        { titulo: "Comissões e tarifas", campo: "comissoes", classe: "text-right grid-numero", fmt: sinal },
        { titulo: "Frete do marketplace", campo: "frete_mktp", classe: "text-right grid-numero", fmt: sinal },
        { titulo: "Outros descontos/acréscimos", campo: "outros_mktp", classe: "text-right grid-numero", fmt: sinal },
        { titulo: "Resultado", campo: "resultado_mktp", classe: "text-right grid-numero", fmt: sinal },
        { titulo: "% Resultado", campo: "margem_mktp", classe: "text-right", fmt: (v) => selo(v) },
        COLUNAS_VALOR[3], COLUNAS_VALOR[4],
    ],
    clientes: [
        { titulo: "Cliente", campo: "nome", render: (l) => titulo(l.nome || "—", [l.razao !== l.nome ? l.razao : "", l.cidade].filter(Boolean).join(" · ")) },
        num("Notas", "notas", qtd), num("Qtd.", "quantidade", qtd), ...COLUNAS_VALOR,
    ],
};
// Ordem inicial de cada visão: [índice da coluna, direção]
const ORDEM_INICIAL = { itens: [0, "desc"], notas: [0, "desc"] };

function referencia() {
    const v = Number($("#lv_referencia").val());
    return isNaN(v) ? 20 : v;
}

function selo(v) {
    if (v === null || v === undefined) return '<span class="lv-margem vazia">—</span>';
    const classe = v < 0 ? "negativa" : v < referencia() ? "baixa" : "boa";
    return `<span class="lv-margem ${classe}">${pct(v)}</span>`;
}

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    switch ($("#lv_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0)) };
        case "ano":
            return { ini: `${hoje.getFullYear()}-01-01`, fim: iso(hoje) };
        case "12meses":
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)), fim: iso(hoje) };
        case "personalizado":
            if ($("#lv_data_inicial").val() && $("#lv_data_final").val()) return { ini: $("#lv_data_inicial").val(), fim: $("#lv_data_final").val() };
        // falls through
        default:
            return { ini: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: iso(hoje) };
    }
}

function filtros() {
    const { ini, fim } = periodo();
    const f = { data_inicial: ini, data_final: fim, visao };
    if ($("#lv_filial").val()) f.filial = $("#lv_filial").val();
    if ($("#lv_canal").val()) f.canal = $("#lv_canal").val();
    if (escopo) f.escopo = escopo;
    for (const [campo, id] of [["vendedor", "#lv_vendedor"], ["marca", "#lv_marca"], ["grupo", "#lv_grupo"]]) {
        if ($(id).val() !== "" && $(id).val() !== null) f[campo] = $(id).val();
    }
    const texto = $("#lv_texto").val().trim();
    if (texto) f.texto = texto;
    if ($("#lv_abaixo").is(":checked")) f.margem_abaixo = referencia();
    for (const [campo, d] of Object.entries(detalhe)) f[campo] = d.valor;
    return f;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            periodo: $("#lv_periodo").val(), ini: $("#lv_data_inicial").val(), fim: $("#lv_data_final").val(), filial: $("#lv_filial").val(),
            vendedor: $("#lv_vendedor").val(), marca: $("#lv_marca").val(), grupo: $("#lv_grupo").val(), canal: $("#lv_canal").val(), texto: $("#lv_texto").val(),
            referencia: $("#lv_referencia").val(), abaixo: $("#lv_abaixo").is(":checked"), escopo, visao, detalhe,
        }));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {}; } catch (e) { return {}; }
}

/** Texto dos filtros para o resumo e para o cabeçalho do relatório exportado. */
function descreverFiltros() {
    const partes = [];
    const nomes = { minhas: "Minhas vendas", departamento: "Meu departamento", todos: "Todos os vendedores" };
    if (escopo) partes.push(nomes[escopo]);
    if ($("#lv_filial").val()) partes.push(`Empresa: ${$("#lv_filial option:selected").text()}`);
    if ($("#lv_canal").val()) partes.push(`Canal: ${$("#lv_canal option:selected").text()}`);
    for (const [rotulo, id] of [["Vendedor", "#lv_vendedor"], ["Marca", "#lv_marca"], ["Grupo", "#lv_grupo"]]) {
        if ($(id).val()) partes.push(`${rotulo}: ${$(`${id} option:selected`).text()}`);
        else if ($(id).val() === "0") partes.push($(`${id} option:selected`).text());
    }
    if ($("#lv_texto").val().trim()) partes.push(`Busca: "${$("#lv_texto").val().trim()}"`);
    if ($("#lv_abaixo").is(":checked")) partes.push(`% lucro abaixo de ${referencia()}%`);
    for (const d of Object.values(detalhe)) partes.push(d.rotulo);
    return partes;
}

function desenharResumo(r) {
    const partes = r ? [`${dataBr(r.data_inicial)} a ${dataBr(r.data_final)}`, `${Number(r.total).toLocaleString("pt-BR")} registro(s)`] : [];
    const filtrosTexto = descreverFiltros().filter((p) => !Object.values(detalhe).some((d) => d.rotulo === p));
    const chips = Object.entries(detalhe).map(([campo, d]) =>
        `<span class="lv-chip">${escapar(d.rotulo)}<button type="button" data-remover="${campo}" title="Remover este filtro" aria-label="Remover ${escapar(d.rotulo)}">&times;</button></span>`).join("");
    let aviso = "";
    if (r && r.sem_departamento) aviso = " · sem departamento no seu cadastro: só as suas vendas";
    $("#lv_resumo").html(`${escapar([...partes, ...filtrosTexto].join(" · "))}${aviso}${chips ? `<div class="mt-1">${chips}</div>` : ""}`);
}

function kpi(icone, nome, valor, extra = "", cor = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}
    </div>`;
}

function desenharKpis(r) {
    const s = r.resumo;
    const corMargem = s.margem === null ? "#9aa5b4" : s.margem < 0 ? "#b91c1c" : s.margem < referencia() ? "#b45309" : "#15803d";
    $("#lv_kpis").html([
        kpi("fa-dollar-sign", "Vl. líquido", brl(s.liquido), `bruto ${brl(s.bruto)}${s.devolvido
            ? `<br><span title="Devoluções de venda do período já descontadas">Líquido de devoluções: ${brl(s.devolvido)} · ${qtd(s.devolvido_quantidade)} unidades devolvidas</span>` : ""}`),
        kpi("fa-boxes", "Custo médio", brl(s.custo)),
        kpi("fa-chart-line", "Lucro", brl(s.lucro), "", s.lucro < 0 ? "#b91c1c" : ""),
        kpi("fa-percent", "% Lucro", pct(s.margem), `referência ${pct(referencia())}`, corMargem),
        kpi("fa-tags", "Descontos", brl(s.desconto), s.bruto ? `${pct((s.desconto / s.bruto) * 100)} do bruto` : ""),
        kpi("fa-truck", "Frete", brl(s.frete), `${qtd(s.quantidade)} unidades vendidas`),
        // Marketplace: só quando há valores do canal no período ou o filtro de canal está ligado
        ...(s.marketplace || $("#lv_canal").val() ? [kpi("fa-store", "Comissões e tarifas do marketplace", brl(s.marketplace),
            `resultado após o marketplace ${brl(s.resultado_mktp)} (${pct(s.margem_mktp)})`, s.marketplace < 0 ? "#b45309" : "")] : []),
    ].join(""));
}

// ---------- Grid ----------

function criarGrid() {
    if (tabela) { tabela.destroy(); tabela = null; }
    const colunas = VISOES[visao];
    $("#lv_grid").html(`<table id="lv_tabela" class="table grid-padrao w-100"><thead><tr>${colunas.map((c) => `<th class="${c.classe || ""}">${c.titulo}</th>`).join("")}</tr></thead><tbody></tbody></table>`);
    const inicial = ORDEM_INICIAL[visao] || [colunas.findIndex((c) => c.campo === "liquido"), "desc"];
    tabela = $("#lv_tabela").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        order: [inicial],
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhuma venda encontrada com estes filtros", zeroRecords: "Nenhuma venda encontrada com estes filtros" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        // Colunas que ficam por último a recolher no celular (na visão Canais, o resultado após o marketplace)
        columnDefs: colunas.map((c, i) => ({ targets: i, className: c.classe || "", responsivePriority: i === 0 ? 1 : (visao === "canais"
            ? { margem_mktp: 2, resultado_mktp: 3, liquido: 4, comissoes: 5 } : { margem: 2, lucro: 3, liquido: 4 })[c.campo] || 10 + i })),
        ajax: (data, callback) => carregarGrid(data, callback),
        createdRow: (linha) => { if (visao !== "itens") $(linha).addClass("lv-abre"); },
    });
}

let pedido = 0;
async function carregarGrid(data, callback) {
    guardar();
    const colunas = VISOES[visao];
    const ordem = data.order && data.order[0] ? data.order[0] : { column: 0, dir: "desc" };
    const params = new URLSearchParams({ ...filtros(), offset: data.start, limit: data.length, ordem: colunas[ordem.column].campo, direcao: ordem.dir });
    const meu = ++pedido;
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/lucratividade_vendas?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
        const mensagem = (r.dados && r.dados.message) || "";
        if (r.status === 403) {
            $("#lv_painel").addClass("d-none");
            $("#lv_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: mensagem });
        } else {
            toastr["error"]("Não foi possível carregar a lucratividade. Tente novamente.");
        }
        return;
    }
    ultimaResposta = r.dados;
    escopo = r.dados.escopo;
    desenharEscopo();
    $("#lv_painel").removeClass("d-none");
    $("#lv_sem_acesso").addClass("d-none");
    desenharKpis(r.dados);
    desenharResumo(r.dados);
    callback({
        draw: data.draw,
        recordsTotal: r.dados.total,
        recordsFiltered: r.dados.total,
        data: r.dados.data.map((l) => colunas.map((c) => (c.render ? c.render(l) : c.fmt(l[c.campo])))),
    });
    tabela.rows().every(function (i) { $(this.node()).data("linha", r.dados.data[i]); });
}

function recarregar() {
    if (tabela) tabela.ajax.reload();
}

// ---------- Detalhar pelo clique na linha ----------

function mudarVisao(nova) {
    visao = nova;
    $(".lv-visao").each(function () {
        const ativo = $(this).data("visao") === visao;
        $(this).attr("aria-pressed", ativo).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo);
    });
    criarGrid();
}

function detalhar(l) {
    if (!l) return;
    switch (visao) {
        case "marcas":
            $("#lv_marca").val(String(l.chave));
            return mudarVisao("produtos");
        case "grupos":
            $("#lv_grupo").val(String(l.chave));
            return mudarVisao("produtos");
        case "vendedores":
            if (!$(`#lv_vendedor option[value="${l.chave}"]`).length) $("#lv_vendedor").append(`<option value="${l.chave}">${escapar(l.nome)}</option>`);
            $("#lv_vendedor").val(String(l.chave));
            return mudarVisao("notas");
        case "canais":
            $("#lv_canal").val(l.chave === "D" ? "direta" : String(l.chave));
            if (!$("#lv_canal").val()) $("#lv_canal").append(`<option value="${escapar(l.chave)}">${escapar(l.nome)}</option>`).val(String(l.chave));
            return mudarVisao("notas");
        case "clientes":
            detalhe.cliente = { valor: l.chave, rotulo: `Cliente: ${l.nome}` };
            return mudarVisao("notas");
        case "produtos":
            detalhe.produto = { valor: l.chave, rotulo: `Produto: ${l.nome}` };
            return mudarVisao("itens");
        case "notas":
            detalhe.nota = { valor: l.chave, rotulo: `NF ${l.numero_nf} (${dataBr(l.data)})` };
            return mudarVisao("itens");
        default:
            return undefined;
    }
}

function desenharEscopo() {
    $(".lv-escopo").each(function () {
        const ativo = $(this).data("escopo") === escopo;
        $(this).attr("aria-pressed", ativo).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo);
    });
}

function avisar(html) {
    Swal.fire({ icon: "error", title: "Acesso Negado", html, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
}

function preencher(select, lista, rotulo = (x) => x.nome) {
    const fixas = $(select).find("option").filter((_, o) => o.value === "" || o.value === "0").clone();
    $(select).empty().append(fixas).append(lista.map((x) => `<option value="${x.codigo}">${escapar(rotulo(x))}</option>`).join(""));
}

async function carregarOpcoes() {
    const params = new URLSearchParams(escopo ? { escopo } : {});
    try {
        const resposta = await fetch(`${window.api_url}/lucratividade_vendas/opcoes?${params}`, { headers: window.headers });
        if (!resposta.ok) return;
        const o = await resposta.json();
        const atual = $("#lv_vendedor").val();
        preencher("#lv_vendedor", o.vendedores, (v) => `${v.nome}${v.ativo === "N" ? " (inativo)" : ""}`);
        if (atual && $(`#lv_vendedor option[value="${atual}"]`).length) $("#lv_vendedor").val(atual);
        for (const [id, lista] of [["#lv_marca", o.marcas], ["#lv_grupo", o.grupos]]) {
            const v = $(id).val();
            preencher(id, lista);
            $(id).val(v);
        }
        // Canal: Todos, Venda direta e Marketplace (todos) fixos; depois cada marketplace (intermediador)
        const canal = $("#lv_canal").val();
        $("#lv_canal").find("option.lv-canal-mktp").remove();
        $("#lv_canal").append((o.canais || []).map((c) => `<option class="lv-canal-mktp" value="${escapar(c.codigo)}">&nbsp;&nbsp;${escapar(c.nome)}</option>`).join(""));
        if (canal && $(`#lv_canal option[value="${canal}"]`).length) $("#lv_canal").val(canal);
    } catch (e) { /* os filtros seguem só com "Todos" */ }
}

$(async function () {
    const salvos = lerSalvos();
    for (const [id, campo] of [["#lv_periodo", "periodo"], ["#lv_data_inicial", "ini"], ["#lv_data_final", "fim"], ["#lv_texto", "texto"], ["#lv_referencia", "referencia"]]) {
        if (salvos[campo] !== undefined && salvos[campo] !== null && salvos[campo] !== "") $(id).val(salvos[campo]);
    }
    $("#lv_abaixo").prop("checked", !!salvos.abaixo);
    escopo = salvos.escopo || null;
    visao = VISOES[salvos.visao] ? salvos.visao : "itens";
    detalhe = salvos.detalhe && typeof salvos.detalhe === "object" ? salvos.detalhe : {};

    // Período: sem a permissão 394.05 fica no mês atual e o clique mostra o aviso
    const avisoPeriodo = $("#lv_periodo").attr("data-sem-permissao-periodo");
    if (avisoPeriodo) $("#lv_periodo").val("mes").on("mousedown keydown", (e) => { e.preventDefault(); avisar(avisoPeriodo); });
    $("#lv_datas").toggleClass("d-none", $("#lv_periodo").val() !== "personalizado");

    try {
        const empresas = await api_get("/empresa/", { situacao: "A" });
        const lista = Array.isArray(empresas) ? empresas : (empresas && empresas.data) || [];
        $("#lv_filial").append(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome_fantasia || e.nome_reduz || e.razao_social || "")}</option>`).join(""));
        if (salvos.filial) $("#lv_filial").val(salvos.filial);
    } catch (e) { /* segue com "Todas as minhas" */ }
    await carregarOpcoes();
    for (const [id, campo] of [["#lv_vendedor", "vendedor"], ["#lv_marca", "marca"], ["#lv_grupo", "grupo"], ["#lv_canal", "canal"]]) {
        if (salvos[campo] !== undefined && salvos[campo] !== null && $(`${id} option[value="${salvos[campo]}"]`).length) $(id).val(salvos[campo]);
    }

    mudarVisao(visao);

    let espera = null;
    const aoDigitar = () => { clearTimeout(espera); espera = setTimeout(recarregar, 400); };
    $("#lv_texto").on("input", aoDigitar);
    $("#lv_referencia").on("input", () => {
        clearTimeout(espera);
        espera = setTimeout(() => ($("#lv_abaixo").is(":checked") ? recarregar() : (ultimaResposta && (desenharKpis(ultimaResposta), tabela.rows().invalidate("data").draw(false)))), 400);
    });
    $("#lv_periodo").on("change", () => {
        $("#lv_datas").toggleClass("d-none", $("#lv_periodo").val() !== "personalizado");
        if ($("#lv_periodo").val() !== "personalizado") recarregar();
    });
    $("#lv_data_inicial, #lv_data_final, #lv_filial, #lv_vendedor, #lv_marca, #lv_grupo, #lv_canal, #lv_abaixo").on("change", recarregar);
    $(".lv-escopo").on("click", async function () {
        if ($(this).attr("data-aviso")) return avisar($(this).attr("data-aviso"));
        escopo = $(this).data("escopo");
        desenharEscopo();
        $("#lv_vendedor").val("");
        await carregarOpcoes();
        recarregar();
    });
    $(".lv-visao").on("click", function () { mudarVisao($(this).data("visao")); });
    $("#lv_grid").on("click", "#lv_tabela tbody tr.lv-abre", function (e) {
        if ($(e.target).closest(".dtr-control, a, button").length) return;
        detalhar($(this).data("linha"));
    });
    $("#lv_resumo").on("click", "[data-remover]", function () {
        delete detalhe[$(this).data("remover")];
        recarregar();
    });
    $("#lv_limpar").on("click", () => {
        $("#lv_texto").val("");
        $("#lv_vendedor, #lv_marca, #lv_grupo, #lv_filial, #lv_canal").val("");
        if (!avisoPeriodo) $("#lv_periodo").val("mes");
        $("#lv_datas").addClass("d-none");
        $("#lv_referencia").val(20);
        $("#lv_abaixo").prop("checked", false);
        detalhe = {};
        mudarVisao("itens");
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if ($(this).attr("data-sem-permissao")) return;
        const ordem = tabela ? tabela.order()[0] : [0, "desc"];
        const params = new URLSearchParams({
            ...filtros(), ordem: VISOES[visao][ordem[0]].campo, direcao: ordem[1], referencia: referencia(), filtros_texto: descreverFiltros().join(" · "),
        });
        const url = `${base()}/crm/profitability/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });
});
