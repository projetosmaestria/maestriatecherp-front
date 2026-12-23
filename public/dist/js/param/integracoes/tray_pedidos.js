import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { itensMenu, botaoMaisAcoes, rodapePrevia, moeda } from "../../helpers/acoes_registro.js";
import { buscarFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarProduto } from "../../helpers/buscas/produto.js";

/*
 * Integrações > Tray > Pedidos importados. Grid com seleção múltipla; "Reprocessar" (433.78) e
 * "Descartar pendência" (433.79) agem nos selecionados (tudo ou nada na API). Clique na linha abre a prévia (itens, totais,
 * pagamento, canal, entrega e pendências); duplo clique ou Enter abre o pedido no Maestria ERP. Mais ações: abrir no Maestria ERP, reprocessar,
 * descartar. O pedido que espera a transportadora (forma de entrega), o canal de venda (intermediador) ou um produto tem
 * "Ligar ..." na prévia e no Mais ações (433.78, POST .../pedidos/:id/ligar): a ligação vale para os próximos pedidos e os
 * que esperavam a mesma são reprocessados. Pedido de compra automático com erro: "Gerar pedido de compra" (433.78, POST
 * .../pedidos/:id/compra). Filtros na tela e filtro avançado no sessionStorage; colunas do usuário (GET /grid_preferencia/tray_pedidos);
 * exportação XLSX/CSV (colunas da grid) e PDF no servidor. A loja manda as datas no horário de Brasília.
 */

const TELA = "tray_pedidos";
const CHAVE_FILTROS = "tray_pedidos_filtros";
const CHAVE_AVANCADO = "tray_pedidos_filtro_avancado";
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
const SELO = { I: "badge-success", E: "badge-danger", P: "badge-warning", G: "badge-secondary", C: "badge-dark" };
const SELO_SAX = { EA: "badge-warning", AI: "badge-primary", AP: "badge-primary", FP: "badge-info", FI: "badge-success", BM: "badge-success", CA: "badge-dark", RE: "badge-secondary" };

function lerFiltrosRapidos() {
    return {
        busca: $("#filtro_busca").val().trim(), situacao: $("#filtro_situacao").val(), com_pendencia: $("#filtro_pendencia").val(), compra_erro: $("#filtro_compra").val(),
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
function restaurar() {
    const f = lerSalvo(CHAVE_FILTROS) || {};
    const q = new URLSearchParams(location.search);
    const situacao = q.get("situacao");
    const daUrl = !!(situacao || q.get("pendencia") || q.get("compra"));
    $("#filtro_busca").val(f.busca || "");
    $("#filtro_situacao").val(situacao ? (situacao === "E" ? "E,P" : situacao) : (daUrl ? "" : (f.situacao || "")));
    $("#filtro_pendencia").val(q.get("pendencia") ? "1" : (daUrl ? "" : (f.com_pendencia || "")));
    $("#filtro_compra").val(q.get("compra") ? "1" : (daUrl ? "" : (f.compra_erro || "")));
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    return q.get("empresa") || f.empresa || "";
}

function resumo(total) {
    const f = lerFiltros();
    const partes = [`<strong>${Number(total).toLocaleString("pt-BR")}</strong> pedido(s)`];
    if (f.situacao) partes.push(escapar($("#filtro_situacao option:selected").text()).toLowerCase());
    if (f.com_pendencia) partes.push("com pendência");
    if (f.compra_erro) partes.push("com erro no pedido de compra");
    if (f.empresa) partes.push(`empresa ${escapar(f.empresa)}`);
    if (f.data_inicial || f.data_final) partes.push(`de ${f.data_inicial ? f.data_inicial.split("-").reverse().join("/") : "…"} a ${f.data_final ? f.data_final.split("-").reverse().join("/") : "…"}`);
    if (f.busca) partes.push(`“${escapar(f.busca)}”`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").html(partes.join(" · "));
}

const LIGACOES = {
    transportadora: { icone: "fa-truck", titulo: "Ligar transportadora", feito: "Transportadora ligada", de: (r) => r.envio && (r.envio.nome || r.envio.codigo), rotulo: "forma de entrega", artigo: "A" },
    intermediador: { icone: "fa-handshake", titulo: "Ligar canal de venda", feito: "Canal de venda ligado", de: (r) => r.canal && r.canal.nome, rotulo: "canal de venda", artigo: "O" },
};

/** Ligações que faltam: a prévia sabe quais são; na grid, o texto da pendência diz se falta alguma. */
function ligacoesDoPedido(p) {
    const esperando = (texto) => p.situacao === "E" && new RegExp(texto, "i").test(p.pendencia || "");
    const lista = Object.keys(LIGACOES).filter((k) => (p.falta ? p.falta[k] : esperando(LIGACOES[k].titulo)))
        .map((k) => ({ acao: `ligar_${k}`, icone: LIGACOES[k].icone, texto: LIGACOES[k].titulo }));
    if (!p.falta) {
        if (esperando("Ligar produto")) lista.push({ acao: "ligar_produto", icone: "fa-box", texto: "Ligar produto" });
        return lista;
    }
    const itens = (p.resumo && p.resumo.itens) || [];
    (p.falta.produtos || []).forEach((posicao) => {
        const item = itens[posicao - 1] || {};
        lista.push({ acao: `ligar_produto_${posicao}`, icone: "fa-box", texto: `Ligar produto: ${String(item.nome || `item ${posicao}`).slice(0, 40)}` });
    });
    return lista;
}

function menuDoPedido(p) {
    const grupos = [];
    const ligar = ligacoesDoPedido(p).map((l) => [l.acao, l.icone, escapar(l.texto)]);
    if (ligar.length) grupos.push(["Falta para importar", ligar]);
    if (p.pedido_id) grupos.push(["Pedido no Maestria ERP", [["abrir_sax", "fa-external-link-alt", `Abrir o ${p.pedido_situacao === "EA" ? "orçamento" : "pedido"} ${p.pedido_id}`]]]);
    const acoes = [];
    if (p.pode_gerar_compra) acoes.push(["compra", "fa-shopping-cart", "Gerar o pedido de compra"]);
    if (p.pode_reprocessar) acoes.push(["reprocessar", "fa-redo", "Reprocessar (ler de novo na loja)"]);
    if (p.pode_descartar) acoes.push(["descartar", "fa-ban", p.situacao === "I" ? "Descartar a pendência" : "Descartar (não importar)"]);
    if (acoes.length) grupos.push(["Importação", acoes]);
    return grupos.length ? itensMenu(grupos, { atributo: "acao-li", codigo: p.id }) : "";
}

const DESENHOS = {
    pedido_loja: (p) => `<div class="grid-titulo grid-numero">${escapar(p.numero)}</div><div class="grid-subtitulo">${escapar(p.canal_venda || "")}${p.status_loja ? ` · ${escapar(p.status_loja)}` : ""}</div>`,
    cliente_li: (p) => `<div class="grid-titulo">${escapar(p.cliente_nome)}</div>${p.cliente_documento ? `<div class="grid-subtitulo grid-numero">${escapar(p.cliente_documento)}</div>` : ""}`,
    situacao_li: (p) => `<span class="badge ${SELO[p.situacao] || "badge-light"}">${escapar(p.situacao_nome)}</span>${p.pendencia ? `<div class="grid-subtitulo ${p.situacao === "E" ? "text-danger" : "text-warning"}" title="${escapar(p.pendencia)}">${escapar(String(p.pendencia).slice(0, 70))}${String(p.pendencia).length > 70 ? "…" : ""}</div>` : ""}${p.situacao === "E" && p.proxima_tentativa ? `<div class="grid-subtitulo">nova tentativa ${dataLocal(p.proxima_tentativa)}</div>` : ""}${p.pode_gerar_compra ? '<div class="grid-subtitulo text-danger">Pedido de compra com erro</div>' : ""}`,
    pedido_sax: (p) => (p.pedido_id
        ? `<div class="d-flex align-items-center" style="gap:.35rem"><div><span class="grid-numero">${p.pedido_id}</span> <span class="badge ${SELO_SAX[p.pedido_situacao] || "badge-light"}">${escapar(p.pedido_situacao_nome)}</span></div>
            <div class="btn-group ml-auto"><a href="${base()}/sales/details_view/${p.pedido_id}" class="btn btn-sm btn-light border">Ver</a>${menuDoPedido(p) ? botaoMaisAcoes(menuDoPedido(p)) : ""}</div></div>`
        : `<div class="d-flex align-items-center"><span class="grid-subtitulo">—</span>${menuDoPedido(p) ? `<div class="btn-group ml-auto">${botaoMaisAcoes(menuDoPedido(p))}</div>` : ""}</div>`),
    datahora: (p, c) => dataLocal(p[c.dado]) || '<span class="grid-subtitulo">—</span>',
};
const PRIORIDADE = { pedido_loja: 1, pedido_sax: 2, situacao: 3, cliente: 4 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);
const celula = (c, p) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](p, c) : formatarValor(c, p[c.dado]));

function criarGrid() {
    const colunas = colunasEscolhidas(colunasGrid);
    if (tabela) { tabela.destroy(); tabela = null; }
    $("#grid_pedidos").html(`<table id="tabela_pedidos_li" class="table grid-padrao" style="width:100%"><thead><tr>
        <th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead><tbody></tbody></table>`);
    ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    tabela = $("#tabela_pedidos_li").DataTable({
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
            api_get("/integracao/tray/pedidos", { offset: data.start, limit: data.length, ordem: JSON.stringify(ordem), ...lerFiltros() })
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
    for (const [id, texto, icone, pode] of [["btnReprocessar", "Reprocessar", "fa-redo", (p) => p.pode_reprocessar], ["btnDescartar", "Descartar pendência", "fa-ban", (p) => p.pode_descartar]]) {
        const $b = $("#" + id);
        if ($b.is("[data-sem-permissao]")) continue;
        $b.prop("disabled", !ids.length || (lista.length === ids.length && !lista.some(pode)));
        $b.html(`<i class="fas ${icone} mr-1"></i> ${texto}${ids.length ? ` (${ids.length})` : ""}`);
    }
}

/** Escolhe o cadastro do Maestria ERP e liga o que falta no pedido; os pedidos que esperavam a mesma ligação são reprocessados. */
async function ligar(id, tipo, posicao = 0) {
    if ($("#btnReprocessar").is("[data-sem-permissao]")) return $("#btnReprocessar").trigger("click");
    const d = await api_requisicao("GET", `/integracao/tray/pedidos/${id}`);
    if (!d.ok) return avisarErroApi(d, "Não foi possível carregar o pedido");
    const falta = d.dados.falta || {};
    const resumoPedido = d.dados.resumo || {};
    if (tipo === "produto" && !posicao) [posicao] = falta.produtos || [];
    const aindaFalta = tipo === "produto" ? (falta.produtos || []).includes(posicao) : falta[tipo];
    if (!aindaFalta) { recarregar(); return toastr.info("Este pedido não precisa mais dessa ligação. Use \"Reprocessar\"."); }
    const confirmar = async (titulo, feito, html, corpo) => {
        const c = await Swal.fire({ icon: "question", title: `${titulo}?`, showCancelButton: true, confirmButtonText: "Ligar e importar", cancelButtonText: "Voltar", html });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("POST", `/integracao/tray/pedidos/${id}/ligar`, { tipo, ...corpo });
        if (!r.ok) return avisarErroApi(r, "Não foi possível ligar");
        const res = (r.dados.resultados || []).filter((x) => x.pendencia);
        Swal.fire({ icon: res.length ? "warning" : "success", title: feito,
            html: `${escapar(r.dados.message)}${res.length ? `<ul class="text-left small mt-2 mb-0">${res.slice(0, 10).map((x) => `<li><b>${escapar(x.numero)}</b>: ${escapar(x.pendencia)}</li>`).join("")}</ul>` : ""}` });
        recarregar();
        if (painel && painel.aberto()) painel.abrir(painel.atual());
    };
    if (tipo === "produto") {
        const item = (resumoPedido.itens || [])[posicao - 1] || {};
        const nome = item.nome || `item ${posicao}`;
        return buscarProduto({
            titulo: `Ligar produto: "${nome}"`,
            aoSelecionar: (p) => confirmar("Ligar produto", "Produto ligado",
                `O item <b>${escapar(nome)}</b> da loja fica ligado ao produto <b>${escapar(`${p.codigo} - ${p.descricao || ""}`)}</b>. Vale para a empresa deste pedido, e os pedidos que esperavam esta ligação são importados agora.`,
                { produto: p.codigo, posicao }),
        });
    }
    const l = LIGACOES[tipo];
    const codigo = l.de(resumoPedido) || "";
    buscarFornecedor({
        titulo: `${l.titulo}: ${l.rotulo} "${codigo}"`,
        aoSelecionar: (f) => confirmar(l.titulo, l.feito,
            `${l.artigo} ${l.rotulo} <b>${escapar(codigo)}</b> da loja fica ligad${l.artigo === "A" ? "a" : "o"} a <b>${escapar(`${f.codigo} - ${f.nome_fantasia || f.razao_social || ""}`)}</b>. Vale para todos os pedidos e empresas, e os pedidos que esperavam esta ligação são importados agora.`,
            { fornecedor: f.codigo }),
    });
}

/** Gera de novo o pedido de compra que falhou (um por fornecedor; os que já existem não se repetem). */
async function gerarCompra(id) {
    if ($("#btnReprocessar").is("[data-sem-permissao]")) return $("#btnReprocessar").trigger("click");
    const c = await Swal.fire({ icon: "question", title: "Gerar o pedido de compra?", text: "Um pedido de compra por fornecedor dos itens com compra automática. O que já foi gerado não se repete.", showCancelButton: true, confirmButtonText: "Gerar", cancelButtonText: "Voltar" });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", `/integracao/tray/pedidos/${id}/compra`, {});
    if (!r.ok) avisarErroApi(r, "Não foi possível gerar o pedido de compra");
    else Swal.fire({ icon: "success", title: "Pedido de compra", text: r.dados.message });
    recarregar();
    if (painel && painel.aberto()) painel.abrir(painel.atual());
}

function recarregar() { if (tabela) tabela.ajax.reload(null, false); }

async function acao(rota, verbo, ids, texto) {
    if (!ids.length) return;
    const c = await Swal.fire({ icon: "question", title: `${verbo} ${ids.length} pedido(s)?`, text: texto, showCancelButton: true, confirmButtonText: verbo, cancelButtonText: "Voltar" });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", rota, { ids });
    if (!r.ok) return avisarErroApi(r, `Não foi possível ${verbo.toLowerCase()}`);
    const res = (r.dados.resultados || []).filter((x) => x.pendencia);
    if (res.length) Swal.fire({ icon: "warning", title: r.dados.message, html: `<ul class="text-left small mb-0">${res.map((x) => `<li><b>${escapar(x.numero)}</b>: ${escapar(x.pendencia)}</li>`).join("")}</ul>` });
    else toastr.success(r.dados.message);
    if (tabela) tabela.column(0).checkboxes.deselectAll();
    recarregar();
    if (painel && painel.aberto()) painel.abrir(painel.atual());
}
const reprocessar = (ids) => acao("/integracao/tray/pedidos/reprocessar", "Reprocessar", ids, "Os pedidos são lidos de novo na loja e importados com o cadastro atual.");
const descartar = (ids) => acao("/integracao/tray/pedidos/descartar", "Descartar", ids, "Pedido com erro descartado não entra no Maestria ERP; pedido importado só perde o aviso.");

async function sincronizar() {
    const empresas = [...new Set($("#filtro_empresa option").map(function () { return this.value; }).get().filter(Boolean))];
    const empresa = $("#filtro_empresa").val() || empresas[0];
    if (!empresa) return toastr.warning("Nenhuma empresa liberada com a Tray.");
    const $b = $("#btnSincronizar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
    const r = await api_requisicao("POST", `/integracao/tray/empresa/${empresa}/sincronizar`, {});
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
    else toastr.info("Este pedido da loja ainda não entrou no Maestria ERP.");
}

function desenharPrevia(d) {
    const r = d.resumo || {};
    const t = r.totais || {};
    const linha = (rotulo, valor, item = false) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha${item ? " pd-linha-item" : ""}"><span>${rotulo}</span><span>${valor}</span></div>`);
    const itens = (r.itens || []).map((i) => linha(`${escapar(i.nome)}<div class="grid-subtitulo grid-numero">${escapar([i.codigo && `Código ${i.codigo}`, i.variacao && Number(i.variacao) ? `variação ${i.variacao}` : "", i.referencia && `ref. ${i.referencia}`].filter(Boolean).join(" · "))}</div>`,
        `${Number(i.quantidade).toLocaleString("pt-BR")} × ${moeda(i.preco)}`, true)).join("");
    const pend = (d.pendencias || []).map((x) => `<li>${escapar(x)}</li>`).join("");
    const selos = `<span class="badge ${SELO[d.situacao] || "badge-light"}">${escapar(d.situacao_nome)}</span>${d.pedido_id ? ` <span class="badge ${SELO_SAX[d.pedido_situacao] || "badge-light"}">${escapar(d.pedido_situacao_nome)} ${d.pedido_id}</span>` : ""}`;
    const pg = r.pagamento || {};
    const env = r.envio || {};
    const cli = r.cliente || {};
    const botoes = ligacoesDoPedido(d).map((l) => `<button type="button" class="btn btn-sm btn-outline-primary mr-2 mt-2 text-left" data-acao-li="${l.acao}" data-codigo="${d.id}"><i class="fas ${l.icone} mr-1"></i>${escapar(l.texto)}</button>`).join("");
    const botaoCompra = d.pode_gerar_compra ? `<button type="button" class="btn btn-sm btn-outline-primary mt-2" data-acao-li="compra" data-codigo="${d.id}"><i class="fas fa-shopping-cart mr-1"></i>Gerar o pedido de compra</button>` : "";
    const corpo = `
        ${pend ? `<section class="pd-secao"><h3>Pendências</h3><ul class="small mb-0 pl-3 ${d.situacao === "E" ? "text-danger" : "text-warning"}">${pend}</ul>${botoes}</section>` : ""}
        <section class="pd-secao"><h3>Pedido na loja</h3>
            ${linha("Situação", selos)}
            ${linha("Data", dataLocal(r.data || d.data_pedido))}
            ${linha("Status na loja", escapar(r.status || d.status_loja || ""))}
            ${linha("Canal de venda", escapar((r.canal && r.canal.nome) || d.canal_venda || ""))}
            ${d.numero_marketplace ? linha("Número no marketplace", `<span class="grid-numero">${escapar(d.numero_marketplace)}</span>`) : ""}
            ${d.tentativas ? linha("Tentativas", d.tentativas) : ""}
        </section>
        <section class="pd-secao"><h3>Cliente</h3>
            ${linha("Nome", escapar(d.cliente_nome))}
            ${linha("CPF/CNPJ", `<span class="grid-numero">${escapar(cli.documento || d.cliente_documento || "não informado")}</span>`)}
            ${cli.email ? linha("E-mail", escapar(cli.email)) : ""}
            ${r.entrega && r.entrega.cidade ? linha("Entrega", `${escapar(r.entrega.cidade)}/${escapar(r.entrega.estado)} · ${escapar(r.entrega.cep)}`) : ""}
        </section>
        <section class="pd-secao"><h3>Itens</h3>${itens || '<div class="grid-subtitulo">Sem itens</div>'}</section>
        <section class="pd-secao"><h3>Totais na loja</h3>
            ${linha("Itens", moeda(t.itens))}
            ${t.desconto ? linha("Desconto", `− ${moeda(t.desconto)}`) : ""}
            ${linha(`Frete${env.nome ? ` (${escapar(env.nome)})` : ""}`, moeda(t.frete))}
            ${t.outras_despesas ? linha("Taxas", moeda(t.outras_despesas)) : ""}
            ${t.acrescimo ? linha("Acréscimo", moeda(t.acrescimo)) : ""}
            ${linha("<b>Total</b>", `<b>${moeda(t.total ?? d.valor_total)}</b>`)}
            ${d.pedido_total !== null && d.pedido_total !== undefined ? linha("Total no Maestria ERP", moeda(d.pedido_total)) : ""}
        </section>
        <section class="pd-secao"><h3>Pagamento e envio</h3>
            ${linha("Forma de pagamento", escapar(pg.forma || d.forma_pagamento || "—"))}
            ${linha("Parcelas", `${pg.parcelas || 1}x`)}
            ${env.nome ? linha("Forma de entrega", escapar(env.nome)) : ""}
            ${d.retorno_nome ? linha("Aviso à loja", escapar(d.retorno_nome)) : ""}
        </section>
        ${d.compra_situacao ? `<section class="pd-secao"><h3>Pedido de compra automático</h3>
            ${linha("Situação", `<span class="${d.compra_situacao === "ERRO" ? "text-danger" : ""}">${escapar(d.compra_situacao_nome)}</span>`)}
            ${d.compra_mensagem ? `<div class="small ${d.compra_situacao === "ERRO" ? "text-danger" : "text-muted"}">${escapar(d.compra_mensagem)}</div>` : ""}${botaoCompra}
        </section>` : ""}`;
    const menu = menuDoPedido(d);
    return {
        titulo: `Pedido ${escapar(d.numero)}`, subtitulo: `${escapar(d.cliente_nome)} · ${moeda(d.valor_total)}`, corpo,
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
    abrirExportacao({ url: `${base()}/param/integracoes/tray/pedidos/exportar/${formato}?${q}`, formato, tabela, titulo: "Pedidos da Tray" });
}

async function iniciar() {
    const empresaSalva = restaurar();
    const recarregarTudo = () => { guardar(); recarregar(); };
    filtroAvancado = criarFiltroAvancado({
        tela: TELA, catalogo: "/integracao/tray/pedidos/filtros", nomeSingular: "pedido", nomePlural: "pedidos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/integracao/tray/pedidos", { ...lerFiltros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregarTudo,
    });
    const [catalogo, estadoColunas] = await Promise.all([
        api_requisicao("GET", "/integracao/tray/pedidos/filtros"),
        carregarColunasGrid(TELA),
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)),
    ]);
    colunasGrid = estadoColunas;
    if (catalogo.ok) {
        const emp = (catalogo.dados.campos || []).find((c) => c.campo === "empresa");
        $("#filtro_empresa").append(((emp && emp.opcoes) || []).map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("")).val(empresaSalva);
    } else if (catalogo.status === 403) {
        return avisarErroApi(catalogo, "Sem acesso");
    }
    criarGrid();
    painel = criarPainelDetalhe({
        chave: TELA,
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/integracao/tray/pedidos/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: (r.dados && r.dados.message) || "Não foi possível carregar o pedido." };
            linhas.set(Number(id), { ...(linhas.get(Number(id)) || {}), ...r.dados });
            return r.dados;
        },
        desenhar: desenharPrevia,
    });
    ligarPreviaGrid({ painel, container: "#lista_pedidos_ty", grid: "#tabela_pedidos_li", tabela: () => tabela, abrir: abrirNoSax });
    $(document).on("click", "[data-acao-li]", function (e) {
        e.preventDefault();
        const id = Number($(this).data("codigo"));
        const qual = $(this).data("acao-li");
        if (qual === "abrir_sax") abrirNoSax(id);
        const ligacao = /^ligar_([a-z]+)(?:_(\d+))?$/.exec(qual);
        if (ligacao) ligar(id, ligacao[1], Number(ligacao[2]) || 0);
        if (qual === "compra") gerarCompra(id);
        if (qual === "reprocessar") reprocessar([id]);
        if (qual === "descartar") descartar([id]);
    });
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: criarGrid }));
    $("#filtro_busca").on("input", () => { clearTimeout(espera); espera = setTimeout(recarregarTudo, 400); });
    $("#filtro_situacao, #filtro_pendencia, #filtro_compra, #filtro_empresa, #filtro_data_inicial, #filtro_data_final").on("change", recarregarTudo);
    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_busca, #filtro_data_inicial, #filtro_data_final").val("");
        $("#filtro_situacao, #filtro_empresa").val("");
        $("#filtro_pendencia, #filtro_compra").val("");
        filtroAvancado.limpar();
        if (history.replaceState) history.replaceState(null, "", location.pathname);
        recarregarTudo();
    });
    $("#btnReprocessar").on("click", function () { if (!$(this).is("[data-sem-permissao]")) reprocessar(selecionados()); });
    $("#btnDescartar").on("click", function () { if (!$(this).is("[data-sem-permissao]")) descartar(selecionados()); });
    $("#btnSincronizar").on("click", function () { if (!$(this).is("[data-sem-permissao]")) sincronizar(); });
    $(".btn-exportar").on("click", function (e) { e.preventDefault(); exportar($(this).data("formato")); });
}

$(iniciar);
