import { IDIOMA_DATATABLE } from "../helpers/datatable_idioma.js";
import { criarFiltroAvancado } from "../helpers/filtro_avancado.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../helpers/painel_detalhe.js";
import { abrirExportacao } from "../helpers/exportacao.js";
import { abrirMensagemXkeychat } from "../helpers/xkeychat_mensagem.js";
import { avisoPermissao } from "../helpers/permissao.js";
import { carregarResumo, desenharResumo } from "../general/clients/utils/detalhe.js";
import { ligarAcoesCliente } from "../general/clients/utils/acoes.js";
import { telefoneValido, textoValido } from "../general/clients/utils/listagem.js";

/*
 * CRM > Carteira de clientes > Reativação de clientes (GET /clientes_reativacao, /lista e /opcoes).
 * Indicadores e gráficos da carteira pelos dias sem comprar (regra única de compra da API: notas de saída não
 * canceladas das empresas liberadas) e a lista "Clientes para reativar" (grid com seleção, prévia do cliente,
 * mensagem pelo MaestriaTech Chat, Alteração dinâmica e exportação). Filtros guardados na sessão do navegador.
 * Sem 394.04 os valores aparecem com cadeado; sem 477.02 a data dos clientes de outros vendedores também.
 */

const CHAVE = "reativacao_clientes_filtros";
const CHAVE_AVANCADO = "reativacao_clientes_filtro_avancado";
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
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const COR = { ativo: "#15803d", risco: "#d97706", inativo: "#b91c1c", nunca: "#64748b", barra: "#3d5170" };
const COR_FAIXA = { "0_30": "#15803d", "31_90": "#65a30d", "91_180": "#d97706", "181_365": "#dc2626", 365: "#991b1b", nunca: "#64748b" };
const SITUACAO = { ativo: "Ativo", risco: "Em risco", inativo: "Inativo", nunca: "Nunca comprou" };
const SEGMENTOS = { ativ: "Atividade", cnae: "Atividade/CNAE", midia: "Mídia (CRM)", campanha: "Campanha (CRM)" };
const cadeado = (titulo) => `<span class="rc-cadeado" title="${escapar(titulo)}"><i class="fas fa-lock" aria-hidden="true"></i><span class="sr-only">${escapar(titulo)}</span></span>`;

let opcoes = null;
let dados = null;
let tabela = null;
let filtroAvancado = null;
let valores = true;
const graficos = {};

// ---------- Filtros ----------

function filtrosPainel() {
    const f = {
        filial: $("#rc_filial").val() || "", vendedor: $("#rc_vendedor").val() ?? "", estado: $("#rc_estado").val() || "",
        cidade: $("#rc_cidade").val().trim(), rede: $("#rc_rede").val() ?? "", segmento: $("#rc_segmento").val() || "",
        situacao: $("#rc_situacao").val() || "ativos",
    };
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== "" && v !== null && v !== undefined));
}

function filtrosLista() {
    const f = { ...filtrosPainel(), faixa: $("#rc_faixa").val() || "" };
    const minimo = valores ? $("#rc_valor_minimo").val() : "";
    if (minimo && Number(minimo) > 0) f.valor_minimo = minimo;
    return f;
}

let periodoAtual = 90;
const periodo = () => periodoAtual;

function guardar() {
    try {
        sessionStorage.setItem(CHAVE, JSON.stringify({
            filial: $("#rc_filial").val(), vendedor: $("#rc_vendedor").val(), estado: $("#rc_estado").val(), cidade: $("#rc_cidade").val(),
            rede: $("#rc_rede").val(), segmento: $("#rc_segmento").val(), situacao: $("#rc_situacao").val(), faixa: $("#rc_faixa").val(),
            valor_minimo: $("#rc_valor_minimo").val(), periodo: periodo(), dim_local: $("#rc_dim_local").val(), dim_segmento: $("#rc_dim_segmento").val(),
        }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

const textoDe = (s) => ($(s).val() !== "" && $(s).val() !== null ? $(`${s} option:selected`).text().trim() : "");

function descreverFiltros({ lista = false } = {}) {
    const partes = [];
    if ($("#rc_filial").val()) partes.push(`Empresa: ${textoDe("#rc_filial")}`);
    if ($("#rc_vendedor").prop("disabled")) partes.push("minha carteira");
    else if ($("#rc_vendedor").val() !== "") partes.push(`Vendedor: ${textoDe("#rc_vendedor")}`);
    if ($("#rc_estado").val()) partes.push($("#rc_estado").val());
    if ($("#rc_cidade").val().trim()) partes.push(`Cidade: "${$("#rc_cidade").val().trim()}"`);
    if ($("#rc_rede").val() !== "") partes.push(`Rede/grupo: ${textoDe("#rc_rede")}`);
    if ($("#rc_segmento").val()) partes.push(`Segmento: ${textoDe("#rc_segmento")}`);
    if ($("#rc_situacao").val() !== "ativos") partes.push(textoDe("#rc_situacao"));
    if (filtroAvancado && filtroAvancado.definicao()) partes.push(filtroAvancado.descricao());
    if (lista) {
        partes.push(`Dias sem comprar: ${$("#rc_faixa option:selected").text().trim()}`);
        if (valores && Number($("#rc_valor_minimo").val()) > 0) partes.push(`Valor histórico a partir de ${brl($("#rc_valor_minimo").val())}`);
    }
    return partes;
}

// ---------- Opções ----------

async function carregarOpcoes() {
    const r = await fetch(`${window.api_url}/clientes_reativacao/opcoes`, { headers: window.headers }).catch(() => null);
    const corpo = r ? await r.json().catch(() => null) : null;
    if (!r || !r.ok) return { erro: r ? r.status : 0, mensagem: corpo && corpo.message };
    opcoes = corpo;
    valores = !!opcoes.permissoes.valores;
    $("#rc_filial").append(opcoes.empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome || "")}</option>`).join(""));
    if (!opcoes.permissoes.ve_outros_clientes) {
        $("#rc_vendedor").html('<option value="">Minha carteira</option>').prop("disabled", true).attr("title", "Você vê apenas os clientes da sua carteira (Ver clientes de outros vendedores, 001.18)");
    } else {
        $("#rc_vendedor").append('<option value="0">Sem vendedor</option>' + opcoes.vendedores.map((v) => `<option value="${escapar(v.valor)}">${escapar(v.texto)}</option>`).join(""));
    }
    $("#rc_rede").append(opcoes.redes.map((r2) => `<option value="${r2.valor}">${escapar(r2.texto)}</option>`).join(""));
    const grupos = Object.entries(SEGMENTOS).map(([tipo, rotulo]) => {
        const lista = opcoes.segmentos[tipo] || [];
        return lista.length ? `<optgroup label="${escapar(rotulo)}">${lista.map((o) => `<option value="${tipo}:${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("")}</optgroup>` : "";
    });
    $("#rc_segmento").append(grupos.join(""));
    const p = opcoes.parametros;
    $("#rc_faixa").html(`<option value="">Em risco e inativos (mais de ${p.dias_risco} dias)</option>`
        + opcoes.faixas.map((f) => `<option value="${f.chave}">${escapar(f.rotulo)}</option>`).join("")
        + '<option value="todos">Todos os clientes</option>');
    return { erro: null };
}

// ---------- Painel ----------

function grafico(id, config) {
    if (graficos[id]) graficos[id].destroy();
    const el = document.getElementById(id);
    if (el) graficos[id] = new Chart(el.getContext("2d"), config);
}

function kpi(icone, nome, valor, extra, cor, ajuda = "") {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true"${cor ? ` style="background:${cor}"` : ""}><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}${ajuda ? `<div class="rc-kpi-ajuda">${ajuda}</div>` : ""}
    </div>`;
}

function desenharKpis(d) {
    const i = d.indicadores;
    const p = d.parametros;
    const pct = (x) => (i.carteira ? `${((x / i.carteira) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% da carteira` : "");
    const avisoValores = avisoPermissao("valores");
    const valorParado = i.valor_parado === null
        ? `<span data-sem-permissao="${escapar(avisoValores)}">${cadeado("Sem permissão para ver valores (394.04)")}</span>`
        : brl(i.valor_parado);
    const seletor = `<select id="rc_periodo" class="form-control form-control-sm d-inline-block w-auto ml-1" aria-label="Período dos reativados">
        ${[30, 90, 180, 365].map((n) => `<option value="${n}"${n === d.periodo_reativados ? " selected" : ""}>${n} dias</option>`).join("")}</select>`;
    $("#rc_kpis").html([
        kpi("fa-users", "Clientes da carteira", inteiro(i.carteira), "ativos no cadastro, sem prospects", COR.barra),
        kpi("fa-user-check", "Ativos", inteiro(i.ativos), `compraram nos últimos ${p.dias_risco} dias · ${pct(i.ativos)}`, COR.ativo),
        kpi("fa-user-clock", "Em risco", inteiro(i.risco), `${p.dias_risco + 1} a ${p.dias_inativo} dias sem comprar · ${pct(i.risco)}`, COR.risco),
        kpi("fa-user-slash", "Inativos", inteiro(i.inativos), `mais de ${p.dias_inativo} dias sem comprar · ${pct(i.inativos)}`, COR.inativo),
        kpi("fa-user-plus", "Nunca compraram", inteiro(i.nunca), pct(i.nunca), COR.nunca, "Pelas notas das empresas liberadas para você."),
        kpi("fa-hand-holding-usd", "Valor que deixou de comprar", valorParado, `${inteiro(i.valor_parado_clientes)} inativo(s)`, COR.inativo,
            "Média mensal dos 12 meses antes da última compra × meses parado (no máximo 12 meses), só dos inativos."),
        kpi("fa-redo", "Reativados", inteiro(i.reativados), `no período: ${seletor}`, COR.ativo,
            `Voltaram a comprar depois de mais de ${p.dias_inativo} dias parados${i.reativados_valor ? ` · ${brl(i.reativados_valor)}` : ""}.`),
    ].join(""));
    $("#rc_nota_kpis").text(`Compra = nota fiscal de saída não cancelada emitida até hoje para o cliente, só nas empresas liberadas para você (quem comprou só em outra empresa aparece como "nunca comprou"). Ativo até ${p.dias_risco} dias, em risco até ${p.dias_inativo}, inativo acima (Empresas > Parâmetros da empresa > CRM: reativação de clientes).`);
}

function barrasHorizontais(id, lista, rotulo) {
    const itens = lista.slice(0, 10);
    grafico(id, {
        type: "horizontalBar",
        data: { labels: itens.map((x) => (x.rotulo.length > 24 ? x.rotulo.slice(0, 23) + "…" : x.rotulo)), datasets: [{ label: rotulo, data: itens.map((x) => x.clientes), backgroundColor: COR.inativo, maxBarThickness: 26 }] },
        options: {
            maintainAspectRatio: false, legend: { display: false },
            tooltips: { callbacks: { title: (t) => itens[t[0].index].rotulo, label: (t) => `${inteiro(t.xLabel)} cliente(s) inativo(s)` } },
            scales: { xAxes: [{ ticks: { beginAtZero: true, precision: 0 } }], yAxes: [{ ticks: { fontSize: 11 } }] },
        },
    });
}

function desenharGraficos(d) {
    const f = d.faixas;
    grafico("rc_grafico_faixas", {
        type: "bar",
        data: { labels: f.map((x) => x.rotulo), datasets: [{ label: "Clientes", data: f.map((x) => x.clientes), backgroundColor: f.map((x) => COR_FAIXA[x.chave] || COR.barra) }] },
        options: {
            maintainAspectRatio: false, legend: { display: false },
            onClick: (e, el) => {
                if (!el || !el.length) return;
                $("#rc_faixa").val(f[el[0]._index].chave);
                guardar();
                recarregarLista();
                document.getElementById("rc_grid").scrollIntoView({ behavior: "smooth", block: "start" });
            },
            onHover: (e, el) => { e.target.style.cursor = el && el.length ? "pointer" : "default"; },
            tooltips: { callbacks: { label: (t) => `${inteiro(t.yLabel)} cliente(s)` } },
            scales: { yAxes: [{ ticks: { beginAtZero: true, precision: 0 } }], xAxes: [{ ticks: { fontSize: 11 } }] },
        },
    });
    const ev = d.evolucao;
    grafico("rc_grafico_evolucao", {
        type: "bar",
        data: {
            labels: ev.map((x) => `${MESES[Number(x.mes.slice(5, 7)) - 1]}/${x.mes.slice(2, 4)}`),
            datasets: [
                { label: "Ativos", data: ev.map((x) => x.ativos), backgroundColor: COR.ativo },
                { label: "Em risco", data: ev.map((x) => x.risco), backgroundColor: COR.risco },
                { label: "Inativos", data: ev.map((x) => x.inativos), backgroundColor: COR.inativo },
            ],
        },
        options: {
            maintainAspectRatio: false, legend: { position: "top", align: "start" },
            tooltips: { mode: "index", intersect: false, callbacks: { title: (t) => `Fim de ${dataBr(ev[t[0].index].fim)}`, label: (t) => `${t.datasetIndex === 0 ? "Ativos" : t.datasetIndex === 1 ? "Em risco" : "Inativos"}: ${inteiro(t.yLabel)}` } },
            scales: { xAxes: [{ stacked: true }], yAxes: [{ stacked: true, ticks: { beginAtZero: true, precision: 0 } }] },
        },
    });
    desenharQuebras();
}

function desenharQuebras() {
    if (!dados) return;
    const q = dados.quebras;
    barrasHorizontais("rc_grafico_vendedor", q.vendedor, "Inativos");
    barrasHorizontais("rc_grafico_local", q[$("#rc_dim_local").val()] || q.estado, "Inativos");
    barrasHorizontais("rc_grafico_rede", q.rede, "Inativos");
    barrasHorizontais("rc_grafico_segmento", q[$("#rc_dim_segmento").val()] || q.ativ, "Inativos");
}

let pedido = 0;
async function carregarPainel({ atualizar = false } = {}) {
    guardar();
    const meu = ++pedido;
    $("#rc_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    const params = new URLSearchParams({ ...filtrosPainel(), periodo_reativados: periodo(), ...(atualizar ? { atualizar: 1 } : {}) });
    let r;
    try {
        const resposta = await fetch(`${window.api_url}/clientes_reativacao?${params}`, { headers: window.headers });
        r = { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (meu !== pedido) return;
    if (!r.ok) {
        const mensagem = (r.dados && r.dados.message) || "";
        $("#rc_resumo").text("");
        if (r.status === 403) {
            $("#rc_painel").addClass("d-none");
            $("#rc_sem_acesso").removeClass("d-none").html(mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise os filtros", text: mensagem });
        } else {
            toastr["error"]("Não foi possível montar a reativação de clientes. Tente novamente.");
        }
        return;
    }
    dados = r.dados;
    $("#rc_painel").removeClass("d-none");
    $("#rc_sem_acesso").addClass("d-none");
    desenharKpis(dados);
    desenharGraficos(dados);
    const partes = descreverFiltros();
    $("#rc_resumo").text(`${inteiro(dados.indicadores.carteira)} cliente(s) na carteira${partes.length ? " · " + partes.join(" · ") : ""}`);
}

// ---------- Lista ----------

const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

function atualizarSelecao() {
    const qtd = selecionados().length;
    $(".rc-qtd").text(qtd ? `(${inteiro(qtd)})` : "");
}

function celulaTelefone(c) {
    const celular = telefoneValido(c.celular);
    const fixo = telefoneValido(c.telefone) || telefoneValido(c.telefone_res);
    const partes = [];
    if (celular) {
        const digitos = celular.replace(/\D/g, "");
        const zap = c.nao_receber_whatsapp === "S"
            ? '<span class="text-muted" title="O cliente pediu para não receber WhatsApp"><i class="fab fa-whatsapp"></i></span>'
            : `<a href="https://wa.me/55${digitos}" target="_blank" rel="noopener" class="text-success" title="Abrir conversa no WhatsApp"><i class="fab fa-whatsapp"></i></a>`;
        partes.push(`<span class="grid-numero text-nowrap">${escapar(celular)} ${zap}</span>`);
    }
    if (fixo) partes.push(`<div class="grid-subtitulo text-nowrap">${escapar(fixo)}</div>`);
    return partes.join("") || '<span class="grid-subtitulo">—</span>';
}

function montarGrid() {
    if (tabela) { tabela.destroy(); tabela = null; }
    const semValor = cadeado("Sem permissão para ver valores (394.04)");
    const semData = cadeado("Sem permissão para ver a última compra de clientes de outros vendedores (477.02)");
    // [chave da ordem na API, título, classe, prioridade no responsivo, desenho]
    const colunas = [
        ["cliente", "Cliente", "", 1, (c) => {
            const titulo = textoValido(c.titulo) || c.nome;
            const sub = [titulo !== c.nome ? c.nome : "", c.bloqueado === "S" ? "bloqueado" : ""].filter(Boolean).join(" · ");
            return `<div class="grid-titulo">${escapar(titulo)}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
        }],
        ["cidade", "Cidade/UF", "", 7, (c) => escapar([c.cidade, c.estado].filter(Boolean).join(" - ")) || "—"],
        ["vendedor", "Vendedor", "", 8, (c) => (c.vendedor_nome ? escapar(c.vendedor_nome) : '<span class="badge badge-light border">Sem vendedor</span>')],
        ["ultima", "Última compra", "text-nowrap", 4, (c) => (c.data_bloqueada ? semData : c.ultima ? dataBr(c.ultima) : '<span class="grid-subtitulo">Nunca</span>')],
        ["dias", "Dias", "text-right", 3, (c) => (c.data_bloqueada ? semData : c.dias === null ? "—"
            : `<span class="grid-numero">${inteiro(c.dias)}</span><div><span class="rc-situacao ${c.situacao}">${SITUACAO[c.situacao] || ""}</span></div>`)],
        ["notas", "Qtd. notas", "text-right", 6, (c) => `<span class="grid-numero">${inteiro(c.notas)}</span>`],
        ["valor", "12 meses antes", "text-right", 2, (c) => (c.valor_historico === null ? semValor : `<span class="grid-numero">${moeda(c.valor_historico)}</span>`)],
        ["ticket", "Ticket médio", "text-right", 9, (c) => (c.ticket === null ? semValor : `<span class="grid-numero">${moeda(c.ticket)}</span>`)],
        [null, "Telefone/WhatsApp", "", 10, celulaTelefone],
    ];
    const ordemPadrao = valores ? 7 : 6;
    $("#rc_grid").html(`<table id="rc_tabela" class="table grid-padrao w-100"><thead><tr><th></th>${colunas.map((c) => `<th class="${c[2]}">${c[1]}</th>`).join("")}<th></th></tr></thead><tbody></tbody></table>`);
    let ultimoPedido = 0;
    tabela = $("#rc_tabela").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[ordemPadrao, "desc"]],
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum cliente com estes filtros", zeroRecords: "Nenhum cliente com estes filtros" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c[0] && (valores || !["valor", "ticket"].includes(c[0])), className: c[2], responsivePriority: c[3] + 1,
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 3, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const meu = ++ultimoPedido;
            const ordem = data.order && data.order[0] ? data.order[0] : { column: ordemPadrao, dir: "desc" };
            const campo = (colunas[ordem.column - 1] || [])[0] || (valores ? "valor" : "notas");
            const params = new URLSearchParams({ ...filtrosLista(), offset: data.start, limit: data.length, ordem: JSON.stringify([{ campo, ordem: ordem.dir }]) });
            fetch(`${window.api_url}/clientes_reativacao/lista?${params}`, { headers: window.headers })
                .then(async (resposta) => {
                    const r = await resposta.json().catch(() => null);
                    if (meu !== ultimoPedido) return;
                    if (!resposta.ok) {
                        callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                        if (resposta.status === 422) Swal.fire({ icon: "warning", title: "Revise os filtros", text: (r && r.message) || "" });
                        else if (resposta.status !== 403) toastr["error"]("Não foi possível carregar os clientes. Tente novamente.");
                        return;
                    }
                    const lista = Array.isArray(r.data) ? r.data : [];
                    callback({
                        draw: data.draw, recordsTotal: r.total, recordsFiltered: r.total,
                        data: lista.map((c) => [
                            c.codigo,
                            ...colunas.map((col) => col[4](c)),
                            `<a href="${base()}/general/clients/view/${encodeURIComponent(c.codigo)}" class="btn btn-sm btn-light border" title="Abrir o cadastro do cliente">Abrir</a>`,
                        ]),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os clientes. Tente novamente.");
                });
        },
    });
    tabela.on("select deselect", atualizarSelecao);
    $("#rc_grid").off("change.rc").on("change.rc", "input[type=checkbox]", () => setTimeout(atualizarSelecao, 50));
    atualizarSelecao();
}

function recarregarLista() {
    if (!tabela) return;
    tabela.column(0).checkboxes.deselectAll();
    tabela.ajax.reload();
    atualizarSelecao();
}

// ---------- Ações ----------

function alteracaoDinamica() {
    const codigos = selecionados();
    const filtros = filtrosLista();
    const descricao = codigos.length ? `${codigos.length} cliente(s) marcado(s)` : descreverFiltros({ lista: true }).join(" · ") || "todos os clientes";
    const estado = { texto: "", vendedor_id: "", rede_grupo_id: "", estado: "", ativo: "", compras: "", compras_dias: "", compras_data: "", origem_texto: `Reativação de clientes: ${descricao}` };
    if (codigos.length) estado.codigos = codigos.join(",");
    else estado.reativacao = filtros;
    try {
        sessionStorage.setItem("clientes_alteracao_filtros", JSON.stringify(estado));
        sessionStorage.removeItem("clientes_alteracao_filtro_avancado");
    } catch (e) { /* armazenamento indisponível: abre sem o filtro */ }
    location.href = `${base()}/general/clients_bulk`;
}

function exportar(formato) {
    const params = new URLSearchParams({ ...filtrosLista(), periodo_reativados: periodo(), filtros_texto: descreverFiltros({ lista: true }).join(" · ") });
    if (tabela) {
        const o = tabela.order()[0];
        const campos = [null, "cliente", "cidade", "vendedor", "ultima", "dias", "notas", "valor", "ticket"];
        if (o && campos[o[0]]) params.set("ordem", JSON.stringify([{ campo: campos[o[0]], ordem: o[1] }]));
    }
    abrirExportacao({ url: `${base()}/crm/reactivation/exportar/${formato}?${params}`, formato, tabela, titulo: "Reativação de clientes" });
}

// ---------- Tela ----------

$(async function () {
    const resultado = await carregarOpcoes();
    if (resultado.erro) {
        $("#rc_painel").addClass("d-none");
        $("#rc_sem_acesso").removeClass("d-none").html(resultado.mensagem || "Não foi possível carregar a reativação de clientes. Tente novamente.");
        return;
    }

    const salvos = lerSalvos(CHAVE) || {};
    // Restaura os filtros (só valores que ainda existem nas listas)
    const restaurar = (id, valor) => {
        if (valor === undefined || valor === null) return;
        const $c = $(id);
        if ($c.is("select") && !$c.find("option").filter((i, o) => o.value === String(valor)).length) return;
        $c.val(valor);
    };
    for (const [id, campo] of [["#rc_filial", "filial"], ["#rc_estado", "estado"], ["#rc_cidade", "cidade"], ["#rc_rede", "rede"], ["#rc_segmento", "segmento"],
        ["#rc_situacao", "situacao"], ["#rc_faixa", "faixa"], ["#rc_dim_local", "dim_local"], ["#rc_dim_segmento", "dim_segmento"]]) restaurar(id, salvos[campo]);
    if (!$("#rc_vendedor").prop("disabled")) restaurar("#rc_vendedor", salvos.vendedor);
    if (valores) restaurar("#rc_valor_minimo", salvos.valor_minimo);
    if (!$("#rc_situacao").val()) $("#rc_situacao").val("ativos");
    periodoAtual = [30, 90, 180, 365].includes(Number(salvos.periodo)) ? Number(salvos.periodo) : 90;

    const recarregar = () => { guardar(); carregarPainel(); recarregarLista(); };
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
            const params = new URLSearchParams({ ...filtrosLista(), avancado: JSON.stringify(definicao), somente_total: 1 });
            const r = await fetch(`${window.api_url}/clientes_reativacao/lista?${params}`, { headers: window.headers }).catch(() => null);
            const j = r && r.ok ? await r.json().catch(() => null) : null;
            return j && j.total !== undefined ? Number(j.total) : null;
        },
        aoAplicar: recarregar,
    });
    await filtroAvancado.restaurar(lerSalvos(CHAVE_AVANCADO));

    // Prévia do cliente (a mesma da listagem de clientes) e o menu "Mais ações" dela
    const painel = criarPainelDetalhe({ chave: "reativacao_clientes", carregar: carregarResumo, desenhar: desenharResumo });
    ligarAcoesCliente({ aoAlterar: (codigo) => { if (String(painel.atual()) === String(codigo)) painel.abrir(codigo); } });
    montarGrid();
    ligarPreviaGrid({
        painel, container: "#rc_grid", grid: "#rc_tabela", tabela: () => tabela,
        abrir: (codigo) => { location.href = `${base()}/general/clients/view/${encodeURIComponent(codigo)}`; },
    });

    let espera = null;
    $("#rc_filial, #rc_vendedor, #rc_estado, #rc_rede, #rc_segmento, #rc_situacao").on("change", recarregar);
    $("#rc_cidade").on("input", () => { clearTimeout(espera); espera = setTimeout(recarregar, 400); });
    $("#rc_faixa").on("change", () => { guardar(); recarregarLista(); });
    $("#rc_valor_minimo").on("input", () => { clearTimeout(espera); espera = setTimeout(() => { guardar(); recarregarLista(); }, 500); });
    $(document).on("change", "#rc_periodo", function () { periodoAtual = Number(this.value) || 90; guardar(); carregarPainel(); });
    $("#rc_dim_local, #rc_dim_segmento").on("change", () => { guardar(); desenharQuebras(); });
    $("#rc_limpar").on("click", () => {
        filtroAvancado.limpar();
        $("#rc_filial, #rc_estado, #rc_cidade, #rc_rede, #rc_segmento, #rc_faixa, #rc_valor_minimo").val("");
        if (!$("#rc_vendedor").prop("disabled")) $("#rc_vendedor").val("");
        $("#rc_situacao").val("ativos");
        recarregar();
    });
    $("#rc_xkeychat").on("click", () => {
        abrirMensagemXkeychat({ clientes: selecionados(), origem: "reativacao", textoPadrao: "Olá, {primeiro_nome}! Sentimos sua falta. Preparamos condições especiais para você voltar a comprar conosco. Podemos conversar?" });
    });
    $("#rc_alteracao").on("click", alteracaoDinamica);
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });

    carregarPainel();
});
