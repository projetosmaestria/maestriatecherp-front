import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { itensMenu, botaoMaisAcoes, rodapePrevia, moeda } from "../../helpers/acoes_registro.js";

/*
 * Integrações > AnyMarket > Pedidos importados. Grid com seleção múltipla; "Reprocessar" (433.51) e "Descartar pendência"
 * (433.52) agem nos selecionados (tudo ou nada na API). Clique na linha abre a prévia (marketplace, itens, totais,
 * pagamento, entrega e pendências); duplo clique ou Enter abre o pedido no Maestria ERP. Mais ações: abrir no Maestria ERP, "Faturar agora" (Full
 * ainda não faturado, pelo mesmo reprocessar), reprocessar,
 * descartar. Filtros na tela e filtro avançado no sessionStorage; colunas do usuário (GET /grid_preferencia/anymarket_pedidos);
 * exportação XLSX/CSV (colunas da grid) e PDF no servidor. A API devolve as datas no horário de Brasília.
 */

const TELA = "anymarket_pedidos";
const CHAVE_FILTROS = "anymarket_pedidos_filtros";
const CHAVE_AVANCADO = "anymarket_pedidos_filtro_avancado";
let tabela = null;
let ordenacao = {};
let colunasGrid = null;
let filtroAvancado = null;
let espera = null;
let linhas = new Map();
let painel = null;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const dataLocal = (v) => (v ? `${String(v).slice(8, 10)}/${String(v).slice(5, 7)}/${String(v).slice(0, 4)} ${String(v).slice(11, 16)}` : "");
const SELO = { IMPORTADO: "badge-success", COM_ERRO: "badge-danger", AGUARDANDO: "badge-warning", DESCARTADO: "badge-secondary", CANCELADO: "badge-dark" };
const SELO_SAX = { EA: "badge-warning", AI: "badge-primary", AP: "badge-primary", FP: "badge-info", FI: "badge-success", BM: "badge-success", CA: "badge-dark", RE: "badge-secondary" };
const numeroDo = (p) => p.marketplace_numero || p.anymarket_id || p.id;
const nomeMarketplace = (m) => String(m || "").replace(/_/g, " ").toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase());

function lerFiltrosRapidos() {
    return {
        busca: $("#filtro_busca").val().trim(), situacao: $("#filtro_situacao").val(), com_pendencia: $("#filtro_pendencia").val(),
        marketplace: $("#filtro_marketplace").val(), fulfillment: $("#filtro_full").val(),
        empresa: $("#filtro_empresa").val(), data_inicial: $("#filtro_data_inicial").val(), data_final: $("#filtro_data_final").val(),
    };
}
function lerFiltros() {
    const f = lerFiltrosRapidos();
    Object.keys(f).forEach((k) => { if (!f[k]) delete f[k]; });
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
function guardar() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* sem armazenamento */ }
}
function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}
/** Filtros salvos, com os da URL (atalhos da tela de configuração) por cima. Devolve { empresa, marketplace } para depois das listas. */
function restaurar() {
    const f = lerSalvo(CHAVE_FILTROS) || {};
    const q = new URLSearchParams(location.search);
    const situacao = q.get("situacao");
    const daUrl = !!(situacao || q.get("pendencia"));
    $("#filtro_busca").val(daUrl ? "" : (f.busca || ""));
    if (situacao && !$(`#filtro_situacao option[value="${situacao.replace(/"/g, "")}"]`).length) $("#filtro_situacao").append(`<option value="${escapar(situacao)}">${escapar(situacao)}</option>`);
    $("#filtro_situacao").val(daUrl ? (situacao || "") : (f.situacao || ""));
    $("#filtro_pendencia").val(daUrl ? (q.get("pendencia") ? "1" : "") : (f.com_pendencia || ""));
    $("#filtro_full").val(daUrl ? "" : (f.fulfillment || ""));
    $("#filtro_data_inicial").val(daUrl ? "" : (f.data_inicial || ""));
    $("#filtro_data_final").val(daUrl ? "" : (f.data_final || ""));
    return { empresa: q.get("empresa") || f.empresa || "", marketplace: daUrl ? "" : (f.marketplace || "") };
}

function resumo(total) {
    const f = lerFiltros();
    const partes = [`<strong>${Number(total).toLocaleString("pt-BR")}</strong> pedido(s)`];
    if (f.situacao) partes.push(escapar($("#filtro_situacao option:selected").text()).toLowerCase());
    if (f.com_pendencia) partes.push("com pendência");
    if (f.marketplace) partes.push(escapar(nomeMarketplace(f.marketplace)));
    if (f.fulfillment) partes.push(f.fulfillment === "S" ? "só Full" : "sem os do Full");
    if (f.empresa) partes.push(`empresa ${escapar(f.empresa)}`);
    if (f.data_inicial || f.data_final) partes.push(`de ${f.data_inicial ? f.data_inicial.split("-").reverse().join("/") : "…"} a ${f.data_final ? f.data_final.split("-").reverse().join("/") : "…"}`);
    if (f.busca) partes.push(`“${escapar(f.busca)}”`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").html(partes.join(" · "));
}

function menuDoPedido(p) {
    const grupos = [];
    if (p.pedido_id) grupos.push(["Pedido no Maestria ERP", [["abrir_sax", "fa-external-link-alt", `Abrir o ${p.pedido_situacao === "EA" ? "orçamento" : "pedido"} ${p.pedido_id}`]]]);
    // Full ainda não faturado no Maestria ERP (ou com a pendência do faturamento): "Faturar agora" (o mesmo reprocessar, 433.51)
    if (p.pode_faturar) grupos.push(["Faturamento do Full", [["faturar", "fa-file-invoice-dollar", "Faturar agora"]]]);
    const acoes = [];
    if (p.pode_reprocessar) acoes.push(["reprocessar", "fa-redo", "Reprocessar (ler de novo na AnyMarket)"]);
    if (p.pode_descartar) acoes.push(["descartar", "fa-ban", p.situacao === "IMPORTADO" ? "Descartar a pendência" : "Descartar (não importar)"]);
    if (acoes.length) grupos.push(["Importação", acoes]);
    return grupos.length ? itensMenu(grupos, { atributo: "acao-am", codigo: p.id }) : "";
}

const DESENHOS = {
    pedido_anymarket: (p) => `<div class="grid-titulo grid-numero">${escapar(numeroDo(p))}${p.fulfillment === "S" ? ' <span class="badge badge-info">Full</span>' : ""}</div><div class="grid-subtitulo">AnyMarket ${escapar(p.anymarket_id)}${p.status_anymarket_nome ? ` · ${escapar(p.status_anymarket_nome)}` : ""}</div>`,
    marketplace: (p) => `<div class="grid-titulo">${escapar(nomeMarketplace(p.marketplace) || "—")}</div>${p.conta ? `<div class="grid-subtitulo">${escapar(p.conta)}</div>` : ""}`,
    cliente_am: (p) => `<div class="grid-titulo">${escapar(p.cliente_nome)}</div>${p.cliente_documento ? `<div class="grid-subtitulo grid-numero">${escapar(p.cliente_documento)}</div>` : ""}`,
    situacao_am: (p) => `<span class="badge ${SELO[p.situacao] || "badge-light"}">${escapar(p.situacao_nome)}</span>${p.pendencia ? `<div class="grid-subtitulo ${p.situacao === "COM_ERRO" ? "text-danger" : "text-warning"}" title="${escapar(p.pendencia)}">${escapar(String(p.pendencia).slice(0, 70))}${String(p.pendencia).length > 70 ? "…" : ""}</div>` : ""}${p.situacao === "COM_ERRO" && p.proxima_tentativa ? `<div class="grid-subtitulo">nova tentativa ${dataLocal(p.proxima_tentativa)}</div>` : ""}`,
    pedido_sax: (p) => (p.pedido_id
        ? `<div class="d-flex align-items-center" style="gap:.35rem"><div><span class="grid-numero">${p.pedido_id}</span> <span class="badge ${SELO_SAX[p.pedido_situacao] || "badge-light"}">${escapar(p.pedido_situacao_nome)}</span></div>
            <div class="btn-group ml-auto"><a href="${base()}/sales/details_view/${p.pedido_id}" class="btn btn-sm btn-light border">Ver</a>${menuDoPedido(p) ? botaoMaisAcoes(menuDoPedido(p)) : ""}</div></div>`
        : `<div class="d-flex align-items-center"><span class="grid-subtitulo">—</span>${menuDoPedido(p) ? `<div class="btn-group ml-auto">${botaoMaisAcoes(menuDoPedido(p))}</div>` : ""}</div>`),
    datahora: (p, c) => dataLocal(p[c.dado]) || '<span class="grid-subtitulo">—</span>',
};
const PRIORIDADE = { pedido_anymarket: 1, pedido_sax: 2, situacao: 3, cliente: 4 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);
const celula = (c, p) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](p, c) : formatarValor(c, p[c.dado]));

function criarGrid() {
    const colunas = colunasEscolhidas(colunasGrid);
    if (tabela) { tabela.destroy(); tabela = null; }
    $("#grid_pedidos").html(`<table id="tabela_pedidos_am" class="table grid-padrao" style="width:100%"><thead><tr>
        <th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead><tbody></tbody></table>`);
    ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    tabela = $("#tabela_pedidos_am").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["datahora", "data"].includes(c.tipo) ? "text-nowrap" : "",
            })),
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const o = data.order && data.order[0] ? data.order[0] : null;
            const ordem = o && ordenacao[o.column] ? [{ campo: ordenacao[o.column], ordem: o.dir }] : [{ campo: "data_pedido", ordem: "desc" }];
            api_get("/integracao/anymarket/pedidos", { offset: data.start, limit: data.length, ordem: JSON.stringify(ordem), ...lerFiltros() })
                .then((r) => {
                    if (r === "HTTP error: 422") toastr.warning("O filtro avançado não é válido. Revise as condições.");
                    const lista = r && Array.isArray(r.data) ? r.data : [];
                    const total = r && r.total ? Number(r.total) : 0;
                    linhas = new Map(lista.map((p) => [p.id, p]));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: lista.map((p) => [p.id, ...colunas.map((c) => celula(c, p))]) });
                    resumo(total);
                    atualizarBotoes();
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr.error("Não foi possível carregar os pedidos. Tente novamente.");
                });
        },
    });
    tabela.on("select deselect draw", atualizarBotoes);
    $(tabela.table().container()).on("change", "input[type=checkbox]", () => setTimeout(atualizarBotoes));
}

const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(Number) : []);

function atualizarBotoes() {
    const ids = selecionados();
    const lista = ids.map((id) => linhas.get(id)).filter(Boolean);
    for (const [id, texto, icone, pode] of [["btnReprocessar", "Reprocessar", "fa-redo", (p) => p.pode_reprocessar || p.pode_faturar], ["btnDescartar", "Descartar pendência", "fa-ban", (p) => p.pode_descartar]]) {
        const $b = $("#" + id);
        if ($b.is("[data-sem-permissao]")) continue;
        $b.prop("disabled", !ids.length || (lista.length === ids.length && !lista.some(pode)));
        $b.html(`<i class="fas ${icone} mr-1"></i> ${texto}${ids.length ? ` (${ids.length})` : ""}`);
    }
}

function recarregar() { if (tabela) tabela.ajax.reload(null, false); }

async function acao(rota, verbo, ids, texto) {
    if (!ids.length) return;
    const c = await Swal.fire({ icon: "question", title: `${verbo} ${ids.length} pedido(s)?`, text: texto, showCancelButton: true, confirmButtonText: verbo, cancelButtonText: "Voltar" });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", rota, { ids });
    if (!r.ok) return avisarErroApi(r, `Não foi possível ${verbo.toLowerCase()}`);
    const res = (r.dados.resultados || []).filter((x) => x.pendencia);
    if (res.length) {
        Swal.fire({ icon: "warning", title: r.dados.message, html: `<ul class="text-left small mb-0">${res.map((x) => {
            const p = linhas.get(Number(x.id));
            return `<li><b>${escapar(p ? numeroDo(p) : x.anymarket_id)}</b>: ${escapar(x.pendencia)}</li>`;
        }).join("")}</ul>` });
    } else {
        // Faturamento do Full: o que aconteceu com a nota (faturado com a nota do marketplace, transmitido, já faturado...)
        const notas = (r.dados.resultados || []).map((x) => x.faturamento && x.faturamento.descricao).filter(Boolean);
        toastr.success(notas.length ? `${r.dados.message} ${notas.join("; ")}.` : r.dados.message);
    }
    if (tabela) tabela.column(0).checkboxes.deselectAll();
    recarregar();
    if (painel && painel.aberto()) painel.abrir(painel.atual());
}
const reprocessar = (ids) => acao("/integracao/anymarket/pedidos/reprocessar", "Reprocessar", ids, "Os pedidos são lidos de novo na AnyMarket e importados com o cadastro atual.");
const faturarAgora = (ids) => acao("/integracao/anymarket/pedidos/reprocessar", "Faturar", ids, "O pedido Full é lido de novo na AnyMarket e faturado com a transação e a série do Faturamento do Full (com a nota do marketplace, ou emitindo e transmitindo a nota). Nota que ficou pela metade recebe o XML ou é transmitida de novo.");
const descartar = (ids) => acao("/integracao/anymarket/pedidos/descartar", "Descartar", ids, "Pedido com erro descartado não entra no Maestria ERP; pedido importado só perde o aviso.");

async function sincronizar() {
    const empresas = [...new Set($("#filtro_empresa option").map(function () { return this.value; }).get().filter(Boolean))];
    const empresa = $("#filtro_empresa").val() || empresas[0];
    if (!empresa) return toastr.warning("Nenhuma empresa liberada com a AnyMarket.");
    const $b = $("#btnSincronizar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
    const r = await api_requisicao("POST", `/integracao/anymarket/empresa/${empresa}/sincronizar`, {});
    $b.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos');
    if (!r.ok) return avisarErroApi(r, "Não foi possível sincronizar os pedidos");
    const m = r.dados.mensagens || [];
    Swal.fire({ icon: r.dados.com_erro ? "warning" : "success", title: "Pedidos sincronizados", html: `${escapar(r.dados.message)}${m.length ? `<ul class="text-left small mt-2">${m.slice(0, 10).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` : ""}` });
    recarregar();
}

// ----------------------------------------------------------------------------------------------- prévia

function abrirNoSax(id) {
    const p = linhas.get(Number(id));
    if (p && p.pedido_id) location.href = `${base()}/sales/details_view/${p.pedido_id}`;
    else toastr.info("Este pedido da AnyMarket ainda não entrou no Maestria ERP.");
}

function desenharPrevia(d) {
    const r = d.resumo || {};
    const t = r.totais || {};
    const linha = (rotulo, valor, item = false) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha${item ? " pd-linha-item" : ""}"><span>${rotulo}</span><span>${valor}</span></div>`);
    const itens = (r.itens || []).map((i) => linha(`${escapar(i.nome)}<div class="grid-subtitulo grid-numero">${escapar(i.sku || "")}</div>`,
        `${Number(i.quantidade).toLocaleString("pt-BR")} × ${moeda(i.preco)}`, true)).join("");
    const pend = (d.pendencias || []).map((x) => `<li>${escapar(x)}</li>`).join("");
    const avisos = (d.avisos_lista || []).map((x) => `<li>${escapar(x)}</li>`).join("");
    const selos = `<span class="badge ${SELO[d.situacao] || "badge-light"}">${escapar(d.situacao_nome)}</span>${d.pedido_id ? ` <span class="badge ${SELO_SAX[d.pedido_situacao] || "badge-light"}">${escapar(d.pedido_situacao_nome)} ${d.pedido_id}</span>` : ""}${d.fulfillment === "S" ? ' <span class="badge badge-info">Full</span>' : ""}`;
    const cli = r.cliente || {};
    const ent = r.entrega || {};
    const pagamentos = (r.pagamentos || []).map((p) => linha(escapar(p.forma || "Pagamento"), `${p.parcelas || 1}x · ${moeda(p.valor)}`)).join("");
    const corpo = `
        ${pend ? `<section class="pd-secao"><h3>Pendências</h3><ul class="small mb-0 pl-3 ${d.situacao === "COM_ERRO" ? "text-danger" : "text-warning"}">${pend}</ul></section>` : ""}
        ${d.mensagem && !pend ? `<section class="pd-secao"><h3>Última mensagem</h3><div class="small text-break">${escapar(d.mensagem)}</div></section>` : ""}
        <section class="pd-secao"><h3>Pedido no marketplace</h3>
            ${linha("Situação", selos)}
            ${linha("Marketplace", escapar(`${nomeMarketplace(d.marketplace)}${d.conta ? ` · ${d.conta}` : ""}`))}
            ${linha("Número", `<span class="grid-numero">${escapar(d.marketplace_numero || "—")}</span>`)}
            ${linha("Código na AnyMarket", `<span class="grid-numero">${escapar(d.anymarket_id)}</span>`)}
            ${linha("Data", dataLocal(r.criado_em || d.data_pedido))}
            ${r.pago_em ? linha("Pago em", dataLocal(r.pago_em)) : ""}
            ${linha("Situação na AnyMarket", escapar(d.status_anymarket_nome || ""))}
            ${r.tipo_anuncio && r.tipo_anuncio !== "TODOS" ? linha("Tipo de anúncio", escapar(r.tipo_anuncio === "MERCADOLIVRE_PREMIUM" ? "Premium" : "Clássico")) : ""}
            ${d.tentativas ? linha("Tentativas", d.tentativas) : ""}
        </section>
        <section class="pd-secao"><h3>Cliente</h3>
            ${linha("Nome", escapar(d.cliente_nome))}
            ${linha("CPF/CNPJ", `<span class="grid-numero">${escapar(cli.documento || d.cliente_documento || "não informado")}</span>`)}
            ${ent.cidade ? linha("Entrega", `${escapar(ent.cidade)}/${escapar(ent.estado)} · ${escapar(ent.cep)}`) : ""}
            ${ent.previsao ? linha("Previsão de entrega", escapar(String(ent.previsao).slice(0, 10).split("-").reverse().join("/"))) : ""}
            ${r.transportadora ? linha("Forma de envio", escapar(r.transportadora)) : ""}
        </section>
        <section class="pd-secao"><h3>Itens</h3>${itens || '<div class="grid-subtitulo">Sem itens</div>'}</section>
        <section class="pd-secao"><h3>Totais no marketplace</h3>
            ${linha("Produtos", moeda(t.produtos))}
            ${t.desconto ? linha("Desconto", `− ${moeda(t.desconto)}`) : ""}
            ${linha("Frete", moeda(t.frete))}
            ${t.outras_despesas ? linha("Outras despesas", moeda(t.outras_despesas)) : ""}
            ${linha("<b>Total</b>", `<b>${moeda(t.total ?? d.valor_total)}</b>`)}
            ${d.pedido_total !== null && d.pedido_total !== undefined ? linha("Total no Maestria ERP", moeda(d.pedido_total)) : ""}
        </section>
        ${pagamentos ? `<section class="pd-secao"><h3>Pagamento</h3>${pagamentos}</section>` : ""}
        ${d.retorno_status || d.retorno_rastreio ? `<section class="pd-secao"><h3>Avisado à AnyMarket</h3>
            ${linha("Situação", escapar(d.retorno_status_nome || ""))}
            ${d.retorno_rastreio ? linha("Rastreio", `<span class="grid-numero">${escapar(d.retorno_rastreio)}</span>`) : ""}
            ${d.retorno_data ? linha("Em", dataLocal(d.retorno_data)) : ""}</section>` : ""}
        ${avisos ? `<section class="pd-secao"><h3>Avisos</h3><ul class="small mb-0 pl-3">${avisos}</ul></section>` : ""}`;
    const menu = menuDoPedido(d);
    return {
        titulo: `Pedido ${escapar(numeroDo(d))}`, subtitulo: `${escapar(d.cliente_nome)} · ${moeda(d.valor_total)}`, corpo,
        rodape: d.pedido_id ? rodapePrevia({ abrir: `${base()}/sales/details_view/${d.pedido_id}`, menu, rotuloAbrir: `Abrir no Maestria ERP (${d.pedido_id})` })
            : (menu ? `<div class="btn-group dropup w-100"><button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button><div class="dropdown-menu w-100 menu-acoes-registro">${menu}</div></div>` : ""),
    };
}

// ------------------------------------------------------------------------------------------------ exportar

function exportar(formato) {
    const f = lerFiltros();
    const o = tabela.order()[0];
    const ordem = o && ordenacao[o[0]] ? [{ campo: ordenacao[o[0]], ordem: o[1] }] : [{ campo: "data_pedido", ordem: "desc" }];
    const extras = { colunas: colunasGrid.atuais.join(",") };
    if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
    const q = new URLSearchParams({ ...f, ...extras, ordem: JSON.stringify(ordem) });
    abrirExportacao({ url: `${base()}/param/integracoes/anymarket/pedidos/exportar/${formato}?${q}`, formato, tabela, titulo: "Pedidos da AnyMarket" });
}

async function iniciar() {
    const salvos = restaurar();
    const recarregarTudo = () => { guardar(); recarregar(); };
    filtroAvancado = criarFiltroAvancado({
        tela: TELA, catalogo: "/integracao/anymarket/pedidos/filtros", nomeSingular: "pedido", nomePlural: "pedidos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/integracao/anymarket/pedidos", { ...lerFiltros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregarTudo,
    });
    const [catalogo, estadoColunas] = await Promise.all([
        api_requisicao("GET", "/integracao/anymarket/pedidos/filtros"),
        carregarColunasGrid(TELA),
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)),
    ]);
    colunasGrid = estadoColunas;
    if (catalogo.ok) {
        const opcoesDe = (campo) => { const c = (catalogo.dados.campos || []).find((x) => x.campo === campo); return (c && c.opcoes) || []; };
        $("#filtro_empresa").append(opcoesDe("empresa").map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("")).val(salvos.empresa);
        $("#filtro_marketplace").append(opcoesDe("marketplace").map((o) => `<option value="${escapar(o.valor)}">${escapar(nomeMarketplace(o.texto))}</option>`).join("")).val(salvos.marketplace);
    } else if (catalogo.status === 403) {
        return avisarErroApi(catalogo, "Sem acesso");
    }
    criarGrid();
    painel = criarPainelDetalhe({
        chave: TELA,
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/integracao/anymarket/pedidos/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: (r.dados && r.dados.message) || "Não foi possível carregar o pedido." };
            linhas.set(Number(id), { ...(linhas.get(Number(id)) || {}), ...r.dados });
            return r.dados;
        },
        desenhar: desenharPrevia,
    });
    ligarPreviaGrid({ painel, container: "#lista_pedidos_am", grid: "#tabela_pedidos_am", tabela: () => tabela, abrir: abrirNoSax });
    $(document).on("click", "[data-acao-am]", function (e) {
        e.preventDefault();
        const id = Number($(this).data("codigo"));
        const qual = $(this).data("acao-am");
        if (qual === "abrir_sax") abrirNoSax(id);
        if (qual === "reprocessar") reprocessar([id]);
        if (qual === "faturar") faturarAgora([id]);
        if (qual === "descartar") descartar([id]);
    });
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: criarGrid }));
    $("#filtro_busca").on("input", () => { clearTimeout(espera); espera = setTimeout(recarregarTudo, 400); });
    $("#filtro_situacao, #filtro_pendencia, #filtro_marketplace, #filtro_full, #filtro_empresa, #filtro_data_inicial, #filtro_data_final").on("change", recarregarTudo);
    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_busca, #filtro_data_inicial, #filtro_data_final").val("");
        $("#filtro_situacao, #filtro_empresa, #filtro_marketplace").val("");
        $("#filtro_pendencia, #filtro_full").val("");
        filtroAvancado.limpar();
        if (history.replaceState) history.replaceState(null, "", location.pathname);
        recarregarTudo();
    });
    $("#btnReprocessar").on("click", function () { if (!$(this).is("[data-sem-permissao]")) reprocessar(selecionados()); });
    $("#btnDescartar").on("click", function () { if (!$(this).is("[data-sem-permissao]")) descartar(selecionados()); });
    $("#btnSincronizar").on("click", function () { if (!$(this).is("[data-sem-permissao]")) sincronizar(); });
    $(".btn-exportar").on("click", function (e) { e.preventDefault(); exportar($(this).data("formato")); });
    guardar();
}

$(iniciar);
