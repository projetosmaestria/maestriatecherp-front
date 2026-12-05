import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { botaoMaisAcoes, janela, tabela as tabelaHtml } from "../../helpers/acoes_registro.js";
import { carregarResumo, desenharResumo } from "../clients/utils/detalhe.js";
import { itensMenu, ligarAcoesCliente, lembrar } from "../clients/utils/acoes.js";
import { telefoneValido, textoValido } from "../clients/utils/listagem.js";

/*
 * Vendas > Gestão de Vendas > Dashboard (TFRM_DashboardGestaoVendas do desktop). API /gestao_vendas/dashboard/...:
 *   opcoes   vendedores (com 478.01), empresas liberadas, frotas e parâmetros;
 *   resumo   dias úteis, vendas e pedidos do mês, meta, estimado, faturamento (394.04), gráfico e limite;
 *   carteira clientes do vendedor classificados em ativos/inativos/nunca compraram (regra da rede/grupo na API),
 *            com o filtro avançado de clientes e as colunas escolhidas (tela "gestao_vendas_carteira");
 *   cliente  contatos, contatos efetuados, frotas e catálogos para a prévia.
 * Filtros guardados na sessão do navegador.
 */

const CHAVE = "gestao_vendas_dashboard_filtros";
const CHAVE_AVANCADO = "gestao_vendas_dashboard_filtro_avancado";
const TELA_COLUNAS = "gestao_vendas_carteira";
const API = "/gestao_vendas/dashboard";
const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const dataBr = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const dataHoraBr = (v) => (v ? `${dataBr(v)} ${String(v).slice(11, 16)}`.trim() : "");
const CLASSES = { A: "Ativo", I: "Inativo", N: "Nunca comprou" };
const COR = { meta: "#b45309", realizado: "#375265", ativo: "#15803d", inativo: "#b91c1c", nunca: "#64748b" };

let opcoes = null;
let resumo = null;
let tabela = null;
let filtroAvancado = null;
let estadoColunas = null;
let painel = null;
let grafico = null;
let ultimaCarteira = null;

// ---------- Formatação ----------

/** Vendas com as casas decimais e o divisor dos Parâmetros de Ranque de Vendas (como no desktop). */
function valor(v) {
    const casas = resumo ? resumo.parametros.casas_decimais : opcoes ? opcoes.parametros.casas_decimais : 2;
    return Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}
const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function cadeado(titulo = "Sem permissão para ver valores (394.04)") {
    const aviso = avisoPermissao("valores");
    return `<span class="gv-cadeado" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""} title="${escapar(titulo)}"><i class="fas fa-lock" aria-hidden="true"></i><span class="sr-only">${escapar(titulo)}</span></span>`;
}

function kpi(icone, nome, valorHtml, extra, cor, classeExtra = "kpi-neutro") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valorHtml}</div>${extra ? `<div class="kpi-var ${classeExtra}">${extra}</div>` : ""}
    </div>`;
}

// ---------- Filtros ----------

function filtrosBase() {
    const f = { vendedor: $("#gv_vendedor").val() || "", empresa: $("#gv_empresa").val() || "", mes: $("#gv_mes").val() || "" };
    return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== ""));
}

function filtrosCarteira() {
    const f = { vendedor: $("#gv_vendedor").val() || "", empresa: $("#gv_empresa").val() || "", classe: $("#gv_classe").val() || "A", frota: $("#gv_frota").val() || "", texto: $("#gv_texto").val().trim() };
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== ""));
}

const textoDe = (s) => ($(s).val() ? $(`${s} option:selected`).text().trim() : "");

function descreverFiltros() {
    const partes = [`Clientes: ${textoDe("#gv_classe")}`];
    if ($("#gv_empresa").val()) partes.push(`Empresa: ${textoDe("#gv_empresa")}`);
    if ($("#gv_frota").val()) partes.push(`Frota: ${textoDe("#gv_frota")}`);
    if ($("#gv_texto").val().trim()) partes.push(`Busca: "${$("#gv_texto").val().trim()}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push(filtroAvancado.descricao());
    return partes;
}

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            vendedor: $("#gv_vendedor").val(), empresa: $("#gv_empresa").val(), mes: $("#gv_mes").val(), classe: $("#gv_classe").val(),
            frota: $("#gv_frota").val(), texto: $("#gv_texto").val(), aba: $(".gv-abas .nav-link.active").attr("href"),
        }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

async function consultar(caminho, params = {}) {
    const q = new URLSearchParams(params).toString();
    const r = await fetch(`${window.api_url}${API}${caminho}${q ? `?${q}` : ""}`, { headers: window.headers }).catch(() => null);
    const corpo = r ? await r.json().catch(() => null) : null;
    if (!r || !r.ok) throw { status: r ? r.status : 0, mensagem: (corpo && corpo.message) || "" };
    return corpo;
}

// ---------- Opções ----------

async function carregarOpcoes() {
    opcoes = await consultar("/opcoes");
    $("#gv_empresa").append(opcoes.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join(""));
    $("#gv_frota").append(opcoes.frotas.map((f) => `<option value="${f.codigo}">${escapar(f.nome)}</option>`).join(""));
    const usuario = `<option value="${opcoes.usuario.codigo}">${escapar(`${opcoes.usuario.codigo} - ${opcoes.usuario.nome || "Eu"}`)}</option>`;
    if (opcoes.pode.vendedores) {
        const outros = opcoes.vendedores.filter((v) => v.codigo !== opcoes.usuario.codigo)
            .map((v) => `<option value="${v.codigo}">${escapar(`${v.codigo} - ${v.nome}${v.apelido && v.apelido !== v.nome ? ` (${v.apelido})` : ""}`)}</option>`);
        $("#gv_vendedor").html(usuario + outros.join(""));
    } else {
        // Sem a 478.01 só o próprio usuário: o campo continua visível e o clique explica
        const aviso = avisoPermissao("outro-vendedor");
        $("#gv_vendedor").html(usuario);
        if (aviso) $("#gv_vendedor").attr("data-sem-permissao", aviso);
    }
    $("#gv_mes").val(opcoes.mes.mes).attr("max", opcoes.mes.mes);
}

// ---------- Resumo (indicadores, pedidos e vendas, gráfico) ----------

let pedidoResumo = 0;
async function carregarResumoVendedor() {
    const meu = ++pedidoResumo;
    $("#gv_kpis").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando os números do vendedor…</div>');
    try {
        const r = await consultar("/resumo", filtrosBase());
        if (meu !== pedidoResumo) return;
        resumo = r;
        desenharKpis();
        desenharVendas();
        desenharGrafico();
    } catch (e) {
        if (meu !== pedidoResumo) return;
        $("#gv_kpis").html(`<div class="alert alert-warning mb-0">${e.status === 403 ? e.mensagem : escapar(e.mensagem || "Não foi possível carregar os números agora. Tente novamente.")}</div>`);
    }
}

function desenharKpis() {
    const r = resumo;
    const v = r.vendas;
    const f = r.faturamento;
    const d = r.dias;
    const c = r.carteira;
    const abaixoMinimo = f.abaixo_minimo;
    const metaTexto = v.meta > 0 ? `meta ${valor(v.meta)}` : "sem meta cadastrada no mês";
    const limite = r.limite;
    const usado = limite.limite > 0 ? Math.min(100, Math.round((limite.utilizado / limite.limite) * 100)) : limite.utilizado > 0 ? 100 : 0;
    const estourado = limite.utilizado > limite.limite;
    $("#gv_kpis").html([
        kpi("fa-calendar-day", "Dias úteis", `${inteiro(d.trabalhados)} de ${inteiro(d.uteis)}`, `${inteiro(d.restantes)} dia(s) útil(eis) restante(s)`, COR.realizado),
        kpi("fa-receipt", "Vendas no mês", valor(v.total), abaixoMinimo ? "abaixo do mínimo do Ranque" : `${inteiro(f.notas)} nota(s)`, abaixoMinimo ? COR.inativo : COR.ativo, abaixoMinimo ? "kpi-desce" : "kpi-neutro"),
        kpi("fa-chart-bar", "Média por dia útil", valor(v.media_dia), `pedidos: ${valor(v.media_pedidos)} por dia`, COR.realizado),
        kpi("fa-bullseye", "Estimado no mês", valor(v.estimado), metaTexto, v.estimado_abaixo_meta ? COR.inativo : COR.ativo, v.estimado_abaixo_meta ? "kpi-desce" : v.meta > 0 ? "kpi-sobe" : "kpi-neutro"),
        kpi("fa-file-invoice", "Pedidos em aberto", valor(v.pedidos), "aprovados e em faturamento no mês", COR.meta),
        kpi("fa-users", "Carteira", inteiro(c.total), `${inteiro(c.A)} ativos · ${inteiro(c.I)} inativos · ${inteiro(c.N)} nunca`, COR.realizado),
        kpi("fa-address-card", "Atualizar cadastro", inteiro(c.atualizar), `títulos vencidos e cadastro com mais de ${inteiro(r.parametros.dias_atualizar)} dias`, c.atualizar ? COR.meta : COR.ativo),
        `<div class="kpi">
            <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true" style="background:${estourado ? COR.inativo : COR.realizado}"><i class="fas fa-wallet"></i></span><span class="kpi-titulo">Limite da conta corrente</span></div>
            <div class="kpi-valor${limite.saldo < 0 ? " text-danger" : ""}">${brl(limite.saldo)}</div>
            <div class="gv-limite-barra my-1${estourado ? " estourado" : ""}" title="${usado}% do limite usado"><span style="width:${usado}%"></span></div>
            <div class="kpi-var ${estourado ? "kpi-desce" : "kpi-neutro"}">limite ${brl(limite.limite)}${estourado ? " · ultrapassado" : ""}</div>
        </div>`,
    ].join(""));
    const notas = [];
    if (r.parametros.divisor > 1) notas.push(`Vendas, pedidos e meta divididos por ${inteiro(r.parametros.divisor)}.`);
    notas.push("Vendas: notas de saída não canceladas do vendedor no mês" + (r.parametros.com_transacoes ? ", só das transações dos Parâmetros de Ranque de Vendas" : "")
        + (r.parametros.descontar_devolucoes ? ", descontadas as devoluções." : "."));
    notas.push("Estimado = média por dia útil × dias úteis do mês.");
    notas.push(`Ativo: comprou nos últimos ${inteiro(r.parametros.prazo_ativo)} dias ou alguém da mesma rede/grupo comprou (Parâmetros do sistema).`);
    $("#gv_nota_kpis").text(notas.join(" "));
    $("#gv_resumo_filtros").html(`${escapar(r.vendedor.codigo)} - ${escapar(r.vendedor.nome)} · ${dataBr(r.filtros.de)} a ${dataBr(r.filtros.ate)}`);
}

function nomeEmpresa(codigo) {
    const e = opcoes.empresas.find((x) => x.codigo === codigo);
    return e ? e.texto : String(codigo).padStart(3, "0");
}

function tabelaDias(linhas, vazio, rotuloQtd) {
    const total = linhas.reduce((s, l) => s + Number(l.total || 0), 0);
    const qtd = linhas.reduce((s, l) => s + Number(l.quantidade || 0), 0);
    const corpo = linhas.map((l) => `<tr><td class="text-nowrap">${dataBr(l.data)}</td><td>${escapar(nomeEmpresa(l.empresa))}</td><td class="text-right grid-numero">${inteiro(l.quantidade)}</td><td class="text-right grid-numero">${valor(l.total)}</td></tr>`);
    if (corpo.length) corpo.push(`<tr class="font-weight-bold"><td colspan="2">Total</td><td class="text-right grid-numero">${inteiro(qtd)}</td><td class="text-right grid-numero">${valor(total)}</td></tr>`);
    return tabelaHtml([["Data"], ["Empresa"], [rotuloQtd, true], ["Valor", true]], corpo, vazio);
}

function desenharVendas() {
    const r = resumo;
    $("#gv_pedidos_dia").html(tabelaDias(r.pedidos_dia, "Nenhum pedido em aberto no mês.", "Pedidos"));
    $("#gv_vendas_dia").html(tabelaDias(r.vendas_dia, "Nenhuma venda faturada no mês.", "Notas"));
    const f = r.faturamento;
    if (f.bloqueado) {
        $("#gv_faturamento").html(`<p class="mb-0">${cadeado()} O detalhamento do faturamento (bruto, descontos e devoluções) precisa da permissão de ver valores (394.04). ${inteiro(f.notas)} nota(s) no mês.</p>`);
        return;
    }
    const linha = (rotulo, v, classe = "") => `<div class="pd-linha"><span>${rotulo}</span><span class="grid-numero ${classe}">${v}</span></div>`;
    $("#gv_faturamento").html(`
        <div class="row">
            <div class="col-md-6">
                ${linha("Bruto", valor(f.bruto))}
                ${linha("Descontos", valor(f.desconto))}
                ${r.parametros.descontar_devolucoes ? linha("Devoluções", valor(f.devolucao)) : ""}
                ${linha("<b>Líquido</b>", `<b>${valor(f.liquido)}</b>`)}
            </div>
            <div class="col-md-6">
                ${linha("Notas", inteiro(f.notas))}
                ${linha(f.minimo_pela_meta ? "Mínimo (proporcional à meta)" : "Mínimo do Ranque de Vendas", f.minimo > 0 ? valor(f.minimo) : "—")}
                ${f.minimo > 0 ? linha("Situação", f.abaixo_minimo ? "Abaixo do mínimo" : "Atingiu o mínimo", f.abaixo_minimo ? "text-danger" : "text-success") : ""}
            </div>
        </div>`);
}

function desenharGrafico() {
    const g = resumo.grafico;
    if (grafico) { grafico.destroy(); grafico = null; }
    const el = document.getElementById("gv_grafico");
    if (!el || !window.Chart) return;
    grafico = new Chart(el.getContext("2d"), {
        type: "line",
        data: {
            labels: g.map((p) => String(p.dia).padStart(2, "0")),
            datasets: [
                { label: "Realizado (acumulado)", data: g.map((p) => p.realizado), borderColor: COR.realizado, backgroundColor: "rgba(55,82,101,.12)", fill: true, lineTension: 0.15, pointRadius: 2 },
                { label: "Meta (proporcional ao dia)", data: g.map((p) => p.meta), borderColor: COR.meta, borderDash: [6, 4], fill: false, pointRadius: 0 },
            ],
        },
        options: {
            maintainAspectRatio: false, legend: { position: "top", align: "start" },
            tooltips: { mode: "index", intersect: false, callbacks: { title: (t) => dataBr(g[t[0].index].data), label: (t) => `${t.datasetIndex ? "Meta" : "Realizado"}: ${valor(t.yLabel)}` } },
            scales: { yAxes: [{ ticks: { beginAtZero: true, callback: (v) => Number(v).toLocaleString("pt-BR") } }] },
        },
    });
    const v = resumo.vendas;
    $("#gv_nota_grafico").text(v.meta > 0
        ? `Meta do mês: ${valor(v.meta)} (${inteiro(v.metas)} meta(s) ativa(s) do vendedor), distribuída igualmente pelos dias do mês. Calculado na hora, sem gravar nada.`
        : "O vendedor não tem meta ativa no mês (Vendas > Metas): só o realizado aparece.");
}

// ---------- Carteira ----------

const DIAS_DO_CAMPO = { ultimo_contato: "dias_sem_contato", ultima_compra: "dias_compra", recadastro: "dias_recadastro" };

function celulaCliente(c) {
    const titulo = textoValido(c.apelido) || c.nome;
    const sub = [titulo !== c.nome ? escapar(c.nome) : "", `Cód. ${escapar(c.codigo)}`].filter(Boolean).join(" · ");
    const selos = [
        `<span class="gv-classe ${c.classe}">${CLASSES[c.classe] || ""}</span>`,
        c.bloqueado === "S" ? '<span class="badge badge-danger">Bloqueado</span>' : "",
        c.atualizar ? `<span class="badge gv-atualizar" title="Cliente com títulos vencidos e cadastro sem atualização há mais de ${inteiro(ultimaCarteira ? ultimaCarteira.dias_atualizar : 0)} dias: confirme telefone e e-mail">Atualizar cadastro</span>` : "",
    ].filter(Boolean).join(" ");
    return `<div class="grid-titulo">${escapar(titulo)}</div><div class="grid-subtitulo">${sub}</div><div class="mt-1">${selos}</div>`;
}

function celulaTelefone(c) {
    const celular = telefoneValido(c.celular);
    const fixo = telefoneValido(c.telefone) || telefoneValido(c.telefone_res);
    const partes = [];
    if (celular) partes.push(`<span class="grid-numero text-nowrap">${escapar(celular)} <a href="https://wa.me/55${celular.replace(/\D/g, "")}" target="_blank" rel="noopener" class="text-success" title="Abrir conversa no WhatsApp"><i class="fab fa-whatsapp"></i></a></span>`);
    if (fixo) partes.push(`<div class="grid-subtitulo text-nowrap">${escapar(fixo)}</div>`);
    return partes.join("") || '<span class="grid-subtitulo">—</span>';
}

function celulaContato(c) {
    if (!c.contato || !textoValido(c.contato.nome)) return '<span class="grid-subtitulo">—</span>';
    const t = telefoneValido(c.contato.celular) || telefoneValido(c.contato.telefone);
    return `${escapar(c.contato.nome)}${t ? `<div class="grid-subtitulo text-nowrap">${escapar(t)}</div>` : ""}`;
}

function celulaDias(col, c) {
    const data = c[col.dado];
    if (!data) return `<span class="grid-subtitulo">${col.coluna === "ultima_compra" ? "Nunca" : "—"}</span>`;
    const dias = c[DIAS_DO_CAMPO[col.coluna]];
    return `<span class="text-nowrap">${dataBr(data)}</span>${dias !== null && dias !== undefined ? `<div class="grid-subtitulo">há ${inteiro(dias)} dia(s)</div>` : ""}`;
}

function celula(col, c) {
    switch (col.tipo) {
        case "cliente": return celulaCliente(c);
        case "cidade": return escapar([c.cidade, c.estado].filter(Boolean).join("/")) || '<span class="grid-subtitulo">—</span>';
        case "telefone": return celulaTelefone(c);
        case "contato": return celulaContato(c);
        case "dias": return celulaDias(col, c);
        case "data_hora": {
            if (!c[col.dado]) return '<span class="grid-subtitulo">—</span>';
            const vencido = new Date(String(c[col.dado]).replace(" ", "T")) < new Date();
            return `<span class="text-nowrap${vencido ? " text-danger" : ""}" ${vencido ? 'title="Retorno já passou"' : ""}>${dataHoraBr(c[col.dado])}</span>`;
        }
        case "moeda": return c[col.dado] === null || c[col.dado] === undefined ? cadeado() : `<span class="grid-numero">${valor(c[col.dado])}</span>`;
        default: return formatarValor(col, c[col.dado]);
    }
}

/** Itens da Gestão de Vendas no "Mais ações" (antes dos de clientes). */
function itensGestao(c) {
    const itens = [
        ["contatos-efetuados", "fa-comments", "Contatos efetuados"],
        ["email", "fa-envelope", "Enviar e-mail"],
        ["frotas-catalogos", "fa-book-open", "Frotas e catálogos"],
    ];
    return `<h6 class="dropdown-header">Gestão de Vendas</h6>${itens.map(([acao, icone, texto]) => {
        const aviso = acao === "frotas-catalogos" ? "" : avisoPermissao(acao);
        const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-gv="${acao}" data-codigo="${escapar(c.codigo)}"`;
        return `<a class="dropdown-item" href="#" ${atributos}><i class="fas ${icone} fa-fw mr-2 text-muted"></i>${texto}</a>`;
    }).join("")}<div class="dropdown-divider"></div>`;
}

const menuCliente = (c) => itensGestao(c) + itensMenu(c);

function colunaAcoes(c) {
    return `<div class="btn-group">
        <a href="${base()}/general/clients/view/${encodeURIComponent(c.codigo)}" class="btn btn-sm btn-light border">Ver</a>
        ${botaoMaisAcoes(menuCliente(c))}
    </div>`;
}

function montarGrid() {
    if (tabela) { tabela.destroy(); tabela = null; }
    const colunas = colunasEscolhidas(estadoColunas);
    const principais = { cliente: 1, telefone: 4, ultimo_contato: 5, ultima_compra: 6 };
    $("#gv_grid").html(`<table id="gv_tabela" class="table grid-padrao w-100"><thead><tr><th></th>${colunas.map((c) => `<th class="${["moeda", "numero"].includes(c.tipo) ? "text-right" : ""}">${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead><tbody></tbody></table>`);
    const indiceOrdem = Math.max(0, colunas.findIndex((c) => c.ordem === "ultimo_contato"));
    let ultimoPedido = 0;
    tabela = $("#gv_tabela").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: colunas[indiceOrdem] && colunas[indiceOrdem].ordem ? [[indiceOrdem + 1, "asc"]] : [],
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum cliente com estes filtros", zeroRecords: "Nenhum cliente com estes filtros" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(principais, c, i),
                className: ["moeda", "numero"].includes(c.tipo) ? "text-right" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 3, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const meu = ++ultimoPedido;
            const o = data.order && data.order[0];
            const col = o ? colunas[o.column - 1] : null;
            const params = { ...filtrosCarteira(), offset: data.start, limit: data.length };
            if (col && col.ordem) params.ordem = JSON.stringify([{ campo: col.ordem, ordem: o.dir }]);
            consultar("/carteira", params)
                .then((r) => {
                    if (meu !== ultimoPedido) return;
                    ultimaCarteira = r;
                    desenharResumoCarteira(r);
                    callback({
                        draw: data.draw, recordsTotal: r.total, recordsFiltered: r.total,
                        data: r.data.map((c) => { lembrar(c); return [c.codigo, ...colunas.map((col2) => celula(col2, c)), colunaAcoes(c)]; }),
                    });
                })
                .catch((e) => {
                    if (meu !== ultimoPedido) return;
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    if (e.status === 422) Swal.fire({ icon: "warning", title: "Revise os filtros", text: e.mensagem || "" });
                    else if (e.status === 403 || e.status === 404) Swal.fire({ icon: "error", title: "Acesso Negado", html: e.mensagem || "Sem permissão para ver esta carteira.", confirmButtonColor: "#758da6" });
                    else toastr["error"]("Não foi possível carregar a carteira. Tente novamente.");
                });
        },
    });
}

function desenharResumoCarteira(r) {
    const n = r.contagem || {};
    const partes = [
        `<b>${inteiro(r.total)}</b> cliente(s)`,
        `${inteiro(n.A)} ativos · ${inteiro(n.I)} inativos · ${inteiro(n.N)} nunca compraram`,
    ];
    if (r.atualizar) partes.push(`<span class="badge gv-atualizar">${inteiro(r.atualizar)} para atualizar o cadastro</span>`);
    const filtros = descreverFiltros().slice(1);
    if (filtros.length) partes.push(escapar(filtros.join(" · ")));
    $("#gv_resumo").html(partes.join(" · "));
    $("#gv_ajuda_carteira").text(`Ativos compraram nos últimos ${inteiro(r.prazo_ativo)} dias; inativos compraram antes disso; quem nunca comprou entra como ativo ou inativo quando alguém da mesma rede/grupo do vendedor é ativo ou inativo. `
        + `"Atualizar cadastro": títulos vencidos e cadastro sem atualização há mais de ${inteiro(r.dias_atualizar)} dias. Clique num cliente para ver a prévia; duplo clique abre o cadastro.`);
}

function recarregarCarteira() {
    if (!tabela) return;
    tabela.column(0).checkboxes.deselectAll();
    tabela.ajax.reload();
}

// ---------- Prévia ----------

async function carregarPrevia(codigo) {
    const [c, gv] = await Promise.all([carregarResumo(codigo), consultar(`/cliente/${encodeURIComponent(codigo)}`).catch(() => null)]);
    return { ...c, gestao: gv };
}

function secoesGestao(g) {
    if (!g) return '<section class="pd-secao"><h3>Gestão de Vendas</h3><p class="text-muted mb-0">Não foi possível carregar os contatos e as frotas agora.</p></section>';
    const contatos = g.contatos.map((x) => {
        const t = telefoneValido(x.celular) || telefoneValido(x.telefone);
        const selos = [x.comprador ? '<span class="badge badge-light border">Comprador</span>' : "", x.catalogo ? '<span class="badge badge-light border">Recebe catálogo</span>' : ""].filter(Boolean).join(" ");
        return `<li><b>${escapar(x.nome || "—")}</b>${x.setor ? ` <span class="grid-subtitulo">(${escapar(x.setor)})</span>` : ""} ${selos}
            <div class="grid-subtitulo">${[t ? escapar(t) : "", x.email ? escapar(x.email) : ""].filter(Boolean).join(" · ") || "sem telefone ou e-mail"}</div></li>`;
    });
    const efetuados = g.contatos_efetuados.map((x) => `<li><b>${dataBr(x.data)} ${escapar(x.hora || "")}</b> · ${escapar(x.canal_nome)}${x.efetivado ? ' <i class="fas fa-check text-success" title="Efetivado"></i>' : ""}
        <div class="grid-subtitulo">${escapar(x.vendedor || "")}${x.mensagem ? ` · ${escapar(x.mensagem.slice(0, 160))}` : ""}</div></li>`);
    const frotas = g.frotas.map((x) => `${escapar(x.nome)} (${inteiro(x.quantidade)})`).join(" · ");
    const catalogos = g.catalogos.map((x) => `<li>${escapar(x.catalogo)} <span class="grid-subtitulo">· lote ${inteiro(x.lote)} · ${x.enviou ? `enviado${x.envio ? ` em ${dataBr(x.envio)}` : ""}` : "não enviado"}</span></li>`);
    return `
        <section class="pd-secao"><h3>Lista de contatos</h3>${contatos.length ? `<ul class="gv-pd-lista">${contatos.join("")}</ul>` : '<p class="text-muted mb-0">Nenhum contato cadastrado.</p>'}</section>
        <section class="pd-secao"><h3>Contatos efetuados</h3>${efetuados.length ? `<ul class="gv-pd-lista">${efetuados.join("")}</ul>` : '<p class="text-muted mb-0">Nenhum contato registrado.</p>'}</section>
        <section class="pd-secao"><h3>Frotas e catálogos</h3>
            <div class="pd-linha"><span>Frotas</span><span>${frotas || "—"}</span></div>
            ${catalogos.length ? `<ul class="gv-pd-lista mt-1">${catalogos.join("")}</ul>` : '<p class="text-muted mb-0 mt-1">Nenhum catálogo enviado.</p>'}
        </section>`;
}

function desenharPrevia(c) {
    lembrar(c);
    const d = desenharResumo(c);
    // As seções da Gestão de Vendas vêm antes das do cadastro; o menu ganha os itens da Gestão de Vendas
    d.corpo = secoesGestao(c.gestao) + d.corpo;
    d.rodape = d.rodape.replace('<div class="dropdown-menu w-100 menu-acoes-cliente">', `<div class="dropdown-menu w-100 menu-acoes-cliente">${itensGestao(c)}`);
    return d;
}

// ---------- Ações da Gestão de Vendas ----------

function contatosEfetuados(c) {
    const hoje = new Date();
    const de = new Date(hoje.getFullYear() - 1, hoje.getMonth(), hoje.getDate() + 1);
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    try {
        sessionStorage.setItem("contatos_efetuados_filtros", JSON.stringify({
            empresa: "", de: iso(de), ate: iso(hoje), vendedor: "", vendedor_texto: "",
            cliente: String(c.codigo), cliente_texto: `${c.codigo} - ${textoValido(c.nome) || textoValido(c.apelido) || ""}`, canal: "", agrupar: "nenhum",
        }));
    } catch (e) { /* abre sem o filtro */ }
    location.href = `${base()}/general/sales_management/contatos_efetuados`;
}

async function frotasCatalogos(c) {
    const $m = janela("Frotas e catálogos", escapar(`${c.codigo} - ${textoValido(c.apelido) || c.nome || ""}`), "modal-lg");
    try {
        const g = await consultar(`/cliente/${encodeURIComponent(c.codigo)}`);
        $m.find(".modal-body").html(`
            <h6>Frotas</h6>
            ${tabelaHtml([["Frota"], ["Quantidade", true]], g.frotas.map((x) => `<tr><td>${escapar(x.nome)}</td><td class="text-right grid-numero">${inteiro(x.quantidade)}</td></tr>`), "Nenhuma frota informada no cadastro.")}
            <h6 class="mt-3">Catálogos (últimos lotes)</h6>
            ${tabelaHtml([["Catálogo"], ["Lote", true], ["Envio"]], g.catalogos.map((x) => `<tr><td>${escapar(x.catalogo)}</td><td class="text-right grid-numero">${inteiro(x.lote)}</td><td>${x.enviou ? `Enviado${x.envio ? ` em ${dataBr(x.envio)}` : ""}` : "Não enviado"}</td></tr>`), "Nenhum catálogo enviado ao cliente.")}`);
    } catch (e) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${e.status === 403 ? e.mensagem : escapar(e.mensagem || "Não foi possível carregar agora. Tente novamente.")}</div>`);
    }
}

function ligarAcoesGestao() {
    $(document).on("click", "[data-acao-gv]", function (e) {
        e.preventDefault();
        const codigo = String($(this).data("codigo"));
        const linha = (ultimaCarteira && ultimaCarteira.data.find((x) => String(x.codigo) === codigo)) || { codigo };
        switch ($(this).data("acao-gv")) {
            case "contatos-efetuados": contatosEfetuados(linha); break;
            case "email": location.href = `${base()}/general/sales_management/email?${new URLSearchParams({ cliente: codigo, nome: linha.nome || "", apelido: linha.apelido || "" })}`; break;
            case "frotas-catalogos": frotasCatalogos(linha); break;
            default: break;
        }
    });
}

function exportar(formato) {
    const params = new URLSearchParams({ ...filtrosCarteira(), filtros_texto: descreverFiltros().join(" · "), colunas: estadoColunas.atuais.join(",") });
    if (tabela) {
        const o = tabela.order()[0];
        const col = o ? colunasEscolhidas(estadoColunas)[o[0] - 1] : null;
        if (col && col.ordem) params.set("ordem", JSON.stringify([{ campo: col.ordem, ordem: o[1] }]));
    }
    abrirExportacao({ url: `${base()}/general/sales_management/dashboard/exportar/${formato}?${params}`, formato, tabela, titulo: "Carteira do vendedor" });
}

// ---------- Tela ----------

$(async function () {
    try {
        await carregarOpcoes();
    } catch (e) {
        $("#gv_painel").addClass("d-none");
        $("#gv_sem_acesso").removeClass("d-none").html(e.status === 403 ? e.mensagem : escapar(e.mensagem || "Não foi possível carregar o dashboard. Tente novamente."));
        return;
    }

    const salvos = lerSalvos(CHAVE) || {};
    const restaurar = (id, v) => {
        if (v === undefined || v === null || v === "") return;
        const $c = $(id);
        if ($c.is("select") && !$c.find("option").filter((i, o) => o.value === String(v)).length) return;
        $c.val(v);
    };
    restaurar("#gv_vendedor", salvos.vendedor);
    restaurar("#gv_empresa", salvos.empresa);
    restaurar("#gv_frota", salvos.frota);
    restaurar("#gv_classe", salvos.classe);
    restaurar("#gv_texto", salvos.texto);
    if (/^\d{4}-\d{2}$/.test(salvos.mes || "") && salvos.mes <= opcoes.mes.mes) $("#gv_mes").val(salvos.mes);
    if (salvos.aba && $(`.gv-abas a[href="${salvos.aba}"]`).length) $(`.gv-abas a[href="${salvos.aba}"]`).tab("show");

    filtroAvancado = criarFiltroAvancado({
        tela: "clientes",
        catalogo: "/cliente/filtros",
        nomeSingular: "cliente",
        nomePlural: "clientes",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: async (definicao) => {
            const r = await consultar("/carteira", { ...filtrosCarteira(), avancado: JSON.stringify(definicao), somente_total: 1 }).catch(() => null);
            return r && r.total !== undefined ? Number(r.total) : null;
        },
        aoAplicar: () => { guardar(); recarregarCarteira(); },
    });
    await filtroAvancado.restaurar(lerSalvos(CHAVE_AVANCADO));

    estadoColunas = await carregarColunasGrid(TELA_COLUNAS);
    painel = criarPainelDetalhe({ chave: "gestao_vendas_dashboard", carregar: carregarPrevia, desenhar: desenharPrevia });
    ligarAcoesCliente({ aoAlterar: (codigo) => { if (String(painel.atual()) === String(codigo)) painel.abrir(codigo); } });
    ligarAcoesGestao();
    montarGrid();
    ligarPreviaGrid({
        painel, container: "#gv_grid", grid: "#gv_tabela", tabela: () => tabela,
        abrir: (codigo) => { location.href = `${base()}/general/clients/view/${encodeURIComponent(codigo)}`; },
    });

    const tudo = () => { guardar(); carregarResumoVendedor(); recarregarCarteira(); };
    let espera = null;
    $("#gv_vendedor, #gv_empresa").on("change", tudo);
    $("#gv_mes").on("change", function () {
        if (this.value && this.value > opcoes.mes.mes) this.value = opcoes.mes.mes;
        guardar();
        carregarResumoVendedor();
    });
    $("#gv_atualizar").on("click", tudo);
    $("#gv_classe, #gv_frota").on("change", () => { guardar(); recarregarCarteira(); });
    $("#gv_texto").on("input", () => { clearTimeout(espera); espera = setTimeout(() => { guardar(); recarregarCarteira(); }, 400); });
    $("#gv_limpar").on("click", () => {
        filtroAvancado.limpar();
        $("#gv_texto, #gv_frota").val("");
        $("#gv_classe").val("A");
        guardar();
        recarregarCarteira();
    });
    $(".gv-abas a").on("shown.bs.tab", (e) => {
        guardar();
        if ($(e.target).attr("href") === "#gv_aba_meta" && grafico) grafico.resize();
        if ($(e.target).attr("href") === "#gv_aba_carteira" && tabela) tabela.columns.adjust().responsive.recalc();
    });
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({
        tela: TELA_COLUNAS, estado: estadoColunas,
        aoAplicar: (chaves) => { estadoColunas.atuais = chaves; montarGrid(); },
    }));
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });

    carregarResumoVendedor();
});
