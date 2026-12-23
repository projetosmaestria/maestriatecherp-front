import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { itensMenu, botaoMaisAcoes, rodapePrevia, moeda } from "../../helpers/acoes_registro.js";

/*
 * Integrações > API Distribuidor > Pedidos. Grid com seleção múltipla; "Reprocessar" (1069.02) e "Descartar pendência"
 * (1069.04) agem nos selecionados (tudo ou nada na API). Clique na linha abre a prévia (avisos, cliente, integrador, itens,
 * totais e pagamento); duplo clique ou Enter abre o pedido no Maestria ERP. O pedido já importado nunca muda sozinho: quando ele muda
 * no distribuidor a linha ganha o selo "Alterado no distribuidor" e, no orçamento em aberto, "Atualizar com os dados do
 * distribuidor" (1069.02, POST .../pedidos/:id/atualizar) regrava o orçamento.
 * Filtros na tela e filtro avançado no sessionStorage; colunas do usuário (GET /grid_preferencia/distribuidor_pedidos);
 * exportação XLSX/CSV (colunas da grid) e PDF no servidor.
 */

const TELA = "distribuidor_pedidos";
const CHAVE_FILTROS = "distribuidor_pedidos_filtros";
const CHAVE_AVANCADO = "distribuidor_pedidos_filtro_avancado";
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
        busca: $("#filtro_busca").val().trim(), situacao: $("#filtro_situacao").val(), com_pendencia: $("#filtro_pendencia").val(),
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
    $("#filtro_busca").val(f.busca || "");
    $("#filtro_situacao").val(situacao || (q.get("pendencia") ? "" : (f.situacao || "")));
    $("#filtro_pendencia").val(q.get("pendencia") ? "1" : (situacao ? "" : (f.com_pendencia || "")));
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    return q.get("empresa") || f.empresa || "";
}

function resumo(total) {
    const f = lerFiltros();
    const partes = [`<strong>${Number(total).toLocaleString("pt-BR")}</strong> pedido(s)`];
    if (f.situacao) partes.push(escapar($("#filtro_situacao option:selected").text()).toLowerCase());
    if (f.com_pendencia) partes.push("com aviso");
    if (f.empresa) partes.push(`empresa ${escapar(f.empresa)}`);
    if (f.data_inicial || f.data_final) partes.push(`de ${f.data_inicial ? f.data_inicial.split("-").reverse().join("/") : "…"} a ${f.data_final ? f.data_final.split("-").reverse().join("/") : "…"}`);
    if (f.busca) partes.push(`“${escapar(f.busca)}”`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").html(partes.join(" · "));
}

const abreviar = (t, n = 70) => `${escapar(String(t).slice(0, n))}${String(t).length > n ? "…" : ""}`;
const selosDistribuidor = (p) => `${p.cancelado === "S" ? '<span class="badge badge-dark">Cancelado no distribuidor</span> ' : ""}${p.alterado === "S" ? '<span class="badge badge-warning">Alterado no distribuidor</span>' : ""}`;

function menuDoPedido(p) {
    const grupos = [];
    if (p.pedido_id) {
        const sax = [["abrir_sax", "fa-external-link-alt", `Abrir o ${p.pedido_situacao === "EA" ? "orçamento" : "pedido"} ${p.pedido_id}`]];
        if (p.pode_atualizar) sax.push(["atualizar", "fa-sync-alt", "Atualizar com os dados do distribuidor"]);
        grupos.push(["Pedido no Maestria ERP", sax]);
    }
    const acoes = [];
    if (p.pode_reprocessar) acoes.push(["reprocessar", "fa-redo", "Reprocessar (tentar importar de novo)"]);
    if (p.pode_descartar) acoes.push(["descartar", "fa-ban", p.situacao === "I" ? "Descartar o aviso" : "Descartar (não importar)"]);
    if (acoes.length) grupos.push(["Importação", acoes]);
    return grupos.length ? itensMenu(grupos, { atributo: "acao-li", codigo: p.id }) : "";
}

const DESENHOS = {
    pedido_loja: (p) => `<div class="grid-titulo grid-numero">${escapar(p.numero)}</div>${selosDistribuidor(p)}`,
    cliente_li: (p) => `<div class="grid-titulo">${escapar(p.cliente_nome)}</div>${p.cliente_documento ? `<div class="grid-subtitulo grid-numero">${escapar(p.cliente_documento)}</div>` : ""}`,
    situacao_li: (p) => `<span class="badge ${SELO[p.situacao] || "badge-light"}">${escapar(p.situacao_nome)}</span>${p.pendencia ? `<div class="grid-subtitulo text-wrap ${p.situacao === "E" ? "text-danger" : "text-warning"}" style="min-width:180px;max-width:300px" title="${escapar(p.pendencia)}">${abreviar(p.pendencia)}</div>` : ""}${p.situacao === "E" && p.proxima_tentativa ? `<div class="grid-subtitulo">nova tentativa ${dataLocal(p.proxima_tentativa)}</div>` : ""}`,
    pedido_sax: (p) => (p.pedido_id
        ? `<div class="d-flex align-items-center" style="gap:.35rem"><div><span class="grid-numero">${p.pedido_id}</span> <span class="badge ${SELO_SAX[p.pedido_situacao] || "badge-light"}">${escapar(p.pedido_situacao_nome)}</span></div>
            <div class="btn-group ml-auto"><a href="${base()}/sales/details_view/${p.pedido_id}" class="btn btn-sm btn-light border">Ver</a>${menuDoPedido(p) ? botaoMaisAcoes(menuDoPedido(p)) : ""}</div></div>`
        : `<div class="d-flex align-items-center"><span class="grid-subtitulo">—</span>${menuDoPedido(p) ? `<div class="btn-group ml-auto">${botaoMaisAcoes(menuDoPedido(p))}</div>` : ""}</div>`),
    datahora: (p, c) => dataLocal(p[c.dado]) || '<span class="grid-subtitulo">—</span>',
};
const PRIORIDADE = { numero: 1, pedido_sax: 2, situacao: 3, cliente: 4, valor_total: 5 };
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
            api_get("/integracao/distribuidor/pedidos", { offset: data.start, limit: data.length, ordem: JSON.stringify(ordem), ...lerFiltros() })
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

/** Regrava o orçamento em aberto com o último conteúdo lido do distribuidor (só a pedido do usuário). */
async function atualizar(id) {
    if ($("#btnReprocessar").is("[data-sem-permissao]")) return $("#btnReprocessar").trigger("click");
    const p = linhas.get(Number(id)) || {};
    const c = await Swal.fire({ icon: "warning", title: `Atualizar o orçamento ${p.pedido_id}?`, showCancelButton: true, confirmButtonText: "Atualizar", cancelButtonText: "Voltar",
        html: `Os itens, o frete, o desconto, o vendedor, o pagamento, o endereço de entrega e a observação do orçamento passam a ser os do distribuidor. <b>O que foi alterado nesses campos no Maestria ERP se perde.</b> O setor, a tabela de preços e a transação continuam como estão.` });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", `/integracao/distribuidor/pedidos/${id}/atualizar`, {});
    if (!r.ok) return avisarErroApi(r, "Não foi possível atualizar o orçamento");
    if (r.dados.pendencia) Swal.fire({ icon: "warning", title: "Orçamento atualizado", text: r.dados.message });
    else toastr.success(r.dados.message);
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
const reprocessar = (ids) => acao("/integracao/distribuidor/pedidos/reprocessar", "Reprocessar", ids, "O Maestria ERP tenta importar de novo os pedidos já lidos, com o cadastro e a configuração atuais.");
const descartar = (ids) => acao("/integracao/distribuidor/pedidos/descartar", "Descartar", ids, "Pedido com erro descartado não entra no Maestria ERP; pedido importado só perde o aviso.");

async function sincronizar() {
    const empresas = [...new Set($("#filtro_empresa option").map(function () { return this.value; }).get().filter(Boolean))];
    const empresa = $("#filtro_empresa").val() || empresas[0];
    if (!empresa) return toastr.warning("Nenhuma empresa liberada com a API Distribuidor.");
    const $b = $("#btnSincronizar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
    const r = await api_requisicao("POST", `/integracao/distribuidor/empresa/${empresa}/sincronizar`, {});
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
    else toastr.info("Este pedido do distribuidor ainda não entrou no Maestria ERP.");
}

function desenharPrevia(d) {
    const r = d.resumo || {};
    const t = r.totais || {};
    const linha = (rotulo, valor, item = false) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha${item ? " pd-linha-item" : ""}"><span>${rotulo}</span><span>${valor}</span></div>`);
    const itens = (r.itens || []).map((i) => linha(`<span class="grid-numero">${escapar(i.codigo || "sem código")}</span>${i.grupo ? `<div class="grid-subtitulo">${escapar(i.grupo.replace(/_/g, " "))}</div>` : ""}`,
        `${Number(i.quantidade).toLocaleString("pt-BR")} × ${moeda(i.unitario)}`, true)).join("");
    const pend = (d.pendencias || []).map((x) => `<li>${escapar(x)}</li>`);
    if (d.alterado === "S") {
        pend.push(`<li>O pedido mudou no distribuidor depois de entrar no Maestria ERP. ${d.pode_atualizar ? "O orçamento continua como estava até você atualizá-lo." : "O pedido no Maestria ERP não está mais em aberto: altere-o em Vendas, se for o caso."}${d.alterado_no_sax ? " <b>Ele também foi alterado no Maestria ERP.</b>" : ""}</li>`);
    }
    const botao = d.alterado === "S" && d.pode_atualizar
        ? `<button type="button" class="btn btn-sm btn-outline-primary mt-2" data-acao-li="atualizar" data-codigo="${d.id}"><i class="fas fa-sync-alt mr-1"></i>Atualizar com os dados do distribuidor</button>` : "";
    const selos = `<span class="badge ${SELO[d.situacao] || "badge-light"}">${escapar(d.situacao_nome)}</span>${d.pedido_id ? ` <span class="badge ${SELO_SAX[d.pedido_situacao] || "badge-light"}">${escapar(d.pedido_situacao_nome)} ${d.pedido_id}</span>` : ""}`;
    const cli = r.cliente || {};
    const integ = r.integrador || {};
    const corpo = `
        ${pend.length ? `<section class="pd-secao"><h3>Avisos</h3><ul class="small mb-0 pl-3 ${d.situacao === "E" ? "text-danger" : "text-warning"}">${pend.join("")}</ul>${botao}</section>` : ""}
        <section class="pd-secao"><h3>Pedido no distribuidor</h3>
            ${linha("Situação", selos)}
            ${d.cancelado === "S" ? linha("Cancelado", escapar(r.motivo_cancelamento || "sim")) : ""}
            ${linha("Data", dataLocal(r.data || d.data_pedido))}
            ${linha("Descrição", escapar(r.descricao || ""))}
            ${linha("Status (código)", escapar(d.status || ""))}
            ${linha("Vendedor", escapar(d.vendedor_email || "não informado"))}
            ${r.observacoes ? linha("Observação", escapar(r.observacoes)) : ""}
            ${d.tentativas ? linha("Tentativas", d.tentativas) : ""}
        </section>
        <section class="pd-secao"><h3>Cliente</h3>
            ${linha("Nome", escapar(d.cliente_nome))}
            ${linha("CPF/CNPJ", `<span class="grid-numero">${escapar(cli.documento || d.cliente_documento || "não informado")}</span>`)}
            ${cli.email ? linha("E-mail", escapar(cli.email)) : ""}
            ${r.entrega && r.entrega.cidade ? linha("Entrega", `${escapar(r.entrega.cidade)}/${escapar(r.entrega.estado)} · ${escapar(r.entrega.cep)}`) : ""}
        </section>
        <section class="pd-secao"><h3>Integrador</h3>
            ${integ.nome || integ.documento ? `${linha("Nome", escapar(integ.nome || ""))}${linha("CNPJ", `<span class="grid-numero">${escapar(integ.documento || "")}</span>`)}` : '<div class="grid-subtitulo">Não informado</div>'}
            ${d.projeto_id ? linha("Projeto no Maestria ERP", escapar(`${d.projeto_id} - ${d.projeto_nome || ""}`)) : ""}
        </section>
        <section class="pd-secao"><h3>Itens</h3>${itens || '<div class="grid-subtitulo">Sem itens</div>'}</section>
        <section class="pd-secao"><h3>Totais no distribuidor</h3>
            ${linha("Itens", moeda(t.produtos))}
            ${t.comissao ? linha("Comissão do integrador", moeda(t.comissao)) : ""}
            ${linha("Frete", moeda(t.frete))}
            ${t.desconto ? linha("Desconto", `− ${moeda(t.desconto)}`) : ""}
            ${linha("<b>Total</b>", `<b>${moeda(t.total ?? d.valor_total)}</b>`)}
            ${d.pedido_total !== null && d.pedido_total !== undefined ? linha("Total no Maestria ERP", moeda(d.pedido_total)) : ""}
            ${linha("Forma de pagamento (código)", d.forma_pagamento || "não informada")}
        </section>`;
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
    abrirExportacao({ url: `${base()}/param/integracoes/distribuidor/pedidos/exportar/${formato}?${q}`, formato, tabela, titulo: "Pedidos da API Distribuidor" });
}

async function iniciar() {
    const empresaSalva = restaurar();
    const recarregarTudo = () => { guardar(); recarregar(); };
    filtroAvancado = criarFiltroAvancado({
        tela: TELA, catalogo: "/integracao/distribuidor/pedidos/filtros", nomeSingular: "pedido", nomePlural: "pedidos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/integracao/distribuidor/pedidos", { ...lerFiltros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregarTudo,
    });
    const [catalogo, estadoColunas] = await Promise.all([
        api_requisicao("GET", "/integracao/distribuidor/pedidos/filtros"),
        carregarColunasGrid(TELA),
        filtroAvancado.restaurar(/[?&](situacao|pendencia)=/.test(location.search) ? null : lerSalvo(CHAVE_AVANCADO)),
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
            const r = await api_requisicao("GET", `/integracao/distribuidor/pedidos/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: (r.dados && r.dados.message) || "Não foi possível carregar o pedido." };
            linhas.set(Number(id), { ...(linhas.get(Number(id)) || {}), ...r.dados });
            return r.dados;
        },
        desenhar: desenharPrevia,
    });
    ligarPreviaGrid({ painel, container: "#lista_pedidos_ds", grid: "#tabela_pedidos_li", tabela: () => tabela, abrir: abrirNoSax });
    $(document).on("click", "[data-acao-li]", function (e) {
        e.preventDefault();
        const id = Number($(this).data("codigo"));
        const qual = $(this).data("acao-li");
        if (qual === "abrir_sax") abrirNoSax(id);
        if (qual === "atualizar") atualizar(id);
        if (qual === "reprocessar") reprocessar([id]);
        if (qual === "descartar") descartar([id]);
    });
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: criarGrid }));
    $("#filtro_busca").on("input", () => { clearTimeout(espera); espera = setTimeout(recarregarTudo, 400); });
    $("#filtro_situacao, #filtro_pendencia, #filtro_empresa, #filtro_data_inicial, #filtro_data_final").on("change", recarregarTudo);
    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_busca, #filtro_data_inicial, #filtro_data_final").val("");
        $("#filtro_situacao, #filtro_empresa").val("");
        $("#filtro_pendencia").val("");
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
