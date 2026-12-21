import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { itensMenu, botaoMaisAcoes, rodapePrevia, moeda } from "../../helpers/acoes_registro.js";

/*
 * Integrações > Demander > Pedidos importados (molde: Pedidos da Loja Integrada). Grid com seleção múltipla; "Reprocessar" e
 * "Descartar" (433.94) agem nos selecionados (tudo ou nada na API). Clique na linha abre a prévia (itens, totais, cliente,
 * pagamento e pendências, lidos do arquivo guardado); duplo clique ou Enter abre o pedido no Maestria ERP. Mais ações: abrir no Maestria ERP,
 * reprocessar, descartar e, do faturamento automático (etapa 3), abrir a nota, "Faturar agora" (019.16) e "Transmitir
 * agora" (033.20). Filtros na tela e filtro avançado no sessionStorage; colunas do usuário
 * (GET /grid_preferencia/demander_pedidos); exportação XLSX/CSV (colunas da grid) e PDF no servidor.
 */

const TELA = "demander_pedidos";
const CHAVE_FILTROS = "demander_pedidos_filtros";
const CHAVE_AVANCADO = "demander_pedidos_filtro_avancado";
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
const SELO_FAT = { FATURADO: "badge-success", TRANSMITIDO: "badge-success", TRANSMISSAO_PENDENTE: "badge-warning", ERRO_FATURAMENTO: "badge-danger", ERRO_TRANSMISSAO: "badge-danger" };
const SELO_SAX = { EA: "badge-warning", AI: "badge-primary", AP: "badge-primary", FP: "badge-info", FI: "badge-success", BM: "badge-success", CA: "badge-dark", RE: "badge-secondary" };
const semPermissao = () => $(".tela").is("[data-aviso-reprocessar]");

function lerFiltrosRapidos() {
    return {
        busca: $("#filtro_busca").val().trim(), situacao: $("#filtro_situacao").val(), com_pendencia: $("#filtro_pendencia").val(),
        faturamento: $("#filtro_faturamento").val(), origem: $("#filtro_origem").val(), empresa: $("#filtro_empresa").val(), data_inicial: $("#filtro_data_inicial").val(), data_final: $("#filtro_data_final").val(),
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
    $("#filtro_situacao").val(situacao ? (situacao === "COM_ERRO" ? "COM_ERRO,AGUARDANDO" : situacao) : (q.get("pendencia") ? "" : (f.situacao || "")));
    $("#filtro_pendencia").val(q.get("pendencia") ? "1" : (situacao ? "" : (f.com_pendencia || "")));
    $("#filtro_faturamento").val(q.get("faturamento") || f.faturamento || "");
    $("#filtro_origem").val(q.get("origem") || f.origem || "");
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    return q.get("empresa") || f.empresa || "";
}

function resumo(total) {
    const f = lerFiltros();
    const partes = [`<strong>${Number(total).toLocaleString("pt-BR")}</strong> pedido(s)`];
    if (f.situacao) partes.push(escapar($("#filtro_situacao option:selected").text()).toLowerCase());
    if (f.com_pendencia) partes.push("com pendência");
    if (f.faturamento) partes.push(escapar($("#filtro_faturamento option:selected").text()).toLowerCase());
    if (f.origem) partes.push(f.origem === "PRONTA_ENTREGA" ? "enviados pela Demander (pronta entrega)" : "lidos da Demander");
    if (f.empresa) partes.push(`empresa ${escapar(f.empresa)}`);
    if (f.data_inicial || f.data_final) partes.push(`de ${f.data_inicial ? f.data_inicial.split("-").reverse().join("/") : "…"} a ${f.data_final ? f.data_final.split("-").reverse().join("/") : "…"}`);
    if (f.busca) partes.push(`“${escapar(f.busca)}”`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").html(partes.join(" · "));
}

function menuDoPedido(p) {
    const grupos = [];
    if (p.pedido_id) grupos.push(["Pedido no Maestria ERP", [["abrir_sax", "fa-external-link-alt", `Abrir o ${p.pedido_situacao === "EA" ? "orçamento" : "pedido"} ${p.pedido_id}`]]]);
    const acoes = [];
    if (p.pode_reprocessar) acoes.push(["reprocessar", "fa-redo", "Reprocessar (importar de novo)"]);
    if (p.pode_descartar) acoes.push(["descartar", "fa-ban", p.situacao === "IMPORTADO" ? "Descartar a pendência" : "Descartar (não importar)"]);
    if (acoes.length) grupos.push(["Importação", acoes]);
    const fat = [];
    if (p.nota_id) fat.push(["abrir_nota", "fa-file-invoice", `Abrir a nota ${p.nota_serie ? `${escapar(p.nota_serie)}-` : ""}${escapar(p.nota_numero || p.nota_id)}`]);
    if (p.pode_faturar) fat.push(["faturar", "fa-file-invoice-dollar", "Faturar agora"]);
    if (p.pode_transmitir) fat.push(["transmitir", "fa-paper-plane", "Transmitir agora"]);
    if (fat.length) grupos.push(["Faturamento", fat]);
    return grupos.length ? itensMenu(grupos, { atributo: "acao-dm", codigo: p.id }) : "";
}

const DESENHOS = {
    pedido_demander: (p) => `<div class="grid-titulo grid-numero">${escapar(p.numero)}</div><div class="grid-subtitulo">${p.status_demander !== null && p.status_demander !== undefined ? `status ${escapar(p.status_demander)}` : ""}${p.cancelado_demander === "S" ? " · cancelado" : ""}</div>${p.origem === "PRONTA_ENTREGA" ? '<span class="badge badge-info" title="Enviado pela Demander (pronta entrega)">pronta entrega</span>' : ""}`,
    cliente_demander: (p) => `<div class="grid-titulo">${escapar(p.cliente_nome)}</div>${p.cliente_documento ? `<div class="grid-subtitulo grid-numero">${escapar(p.cliente_documento)}</div>` : ""}`,
    situacao_demander: (p) => `<span class="badge ${SELO[p.situacao] || "badge-light"}">${escapar(p.situacao_nome)}</span>${p.pendencia ? `<div class="grid-subtitulo ${p.situacao === "COM_ERRO" ? "text-danger" : "text-warning"}" title="${escapar(p.pendencia)}">${escapar(String(p.pendencia).slice(0, 70))}${String(p.pendencia).length > 70 ? "…" : ""}</div>` : ""}${p.situacao === "COM_ERRO" && p.proxima_tentativa ? `<div class="grid-subtitulo">nova tentativa ${dataLocal(p.proxima_tentativa)}</div>` : ""}`,
    pedido_sax: (p) => (p.pedido_id
        ? `<div class="d-flex align-items-center" style="gap:.35rem"><div><span class="grid-numero">${p.pedido_id}</span> <span class="badge ${SELO_SAX[p.pedido_situacao] || "badge-light"}">${escapar(p.pedido_situacao_nome)}</span></div>
            <div class="btn-group ml-auto"><a href="${base()}/sales/details_view/${p.pedido_id}" class="btn btn-sm btn-light border">Ver</a>${menuDoPedido(p) ? botaoMaisAcoes(menuDoPedido(p)) : ""}</div></div>`
        : `<div class="d-flex align-items-center"><span class="grid-subtitulo">—</span>${menuDoPedido(p) ? `<div class="btn-group ml-auto">${botaoMaisAcoes(menuDoPedido(p))}</div>` : ""}</div>`),
    datahora: (p, c) => dataLocal(p[c.dado]) || '<span class="grid-subtitulo">—</span>',
    faturamento_demander: (p) => (p.faturamento
        ? `<span class="badge ${SELO_FAT[p.faturamento] || "badge-light"}">${escapar(p.faturamento_nome)}</span>${p.nota_id ? `<div class="grid-subtitulo grid-numero">nota ${p.nota_serie ? `${escapar(p.nota_serie)}-` : ""}${escapar(p.nota_numero || p.nota_id)}</div>` : ""}${p.faturamento_mensagem && /^ERRO|PENDENTE/.test(p.faturamento) ? `<div class="grid-subtitulo ${p.faturamento.startsWith("ERRO") ? "text-danger" : "text-warning"}" title="${escapar(p.faturamento_mensagem)}">${escapar(String(p.faturamento_mensagem).slice(0, 70))}${String(p.faturamento_mensagem).length > 70 ? "…" : ""}</div>` : ""}`
        : '<span class="grid-subtitulo">—</span>'),
};
const PRIORIDADE = { pedido_demander: 1, pedido_sax: 2, situacao: 3, faturamento: 4, cliente: 5 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);
const celula = (c, p) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](p, c) : formatarValor(c, p[c.dado]));

function criarGrid() {
    const colunas = colunasEscolhidas(colunasGrid);
    if (tabela) { tabela.destroy(); tabela = null; }
    $("#grid_pedidos").html(`<table id="tabela_pedidos_dm" class="table grid-padrao" style="width:100%"><thead><tr>
        <th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead><tbody></tbody></table>`);
    ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    tabela = $("#tabela_pedidos_dm").DataTable({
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
            api_get("/integracao/demander/pedidos", { offset: data.start, limit: data.length, ordem: JSON.stringify(ordem), ...lerFiltros() })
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
    for (const [id, texto, icone, pode] of [["btnReprocessar", "Reprocessar", "fa-redo", (p) => p.pode_reprocessar], ["btnDescartar", "Descartar", "fa-ban", (p) => p.pode_descartar]]) {
        const $b = $("#" + id);
        if ($b.is("[data-sem-permissao]")) continue;
        $b.prop("disabled", !ids.length || (lista.length === ids.length && !lista.some(pode)));
        $b.html(`<i class="fas ${icone} mr-1"></i> ${texto}${ids.length ? ` (${ids.length})` : ""}`);
    }
}

function recarregar() { if (tabela) tabela.ajax.reload(null, false); }

/** Ação do "Mais ações" sem a permissão 433.94: o mesmo aviso dos botões. */
function avisoSemPermissao() {
    const $b = $("#btnReprocessar");
    if ($b.is("[data-sem-permissao]")) { $b.trigger("click"); return true; }
    return false;
}

async function acao(rota, verbo, ids, texto) {
    if (!ids.length) return;
    if (semPermissao() && avisoSemPermissao()) return;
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
const reprocessar = (ids) => acao("/integracao/demander/pedidos/reprocessar", "Reprocessar", ids, "Os pedidos guardados são importados de novo, com o cadastro atual do Maestria ERP.");
const descartar = (ids) => acao("/integracao/demander/pedidos/descartar", "Descartar", ids, "Pedido com erro descartado não entra no Maestria ERP; pedido importado só perde o aviso.");

/** "Faturar agora" e "Transmitir agora" de um pedido (permissões 019.16 e 033.20 conferidas de novo na API). */
async function acaoFaturamento(id, qual) {
    const p = linhas.get(Number(id)) || {};
    const faturar = qual === "faturar";
    const c = await Swal.fire({
        icon: "question", title: faturar ? `Faturar o pedido ${p.pedido_id || ""}?` : `Transmitir a nota ${p.nota_numero || ""}?`,
        text: faturar ? "O pedido é faturado pela linha da empresa em \"Faturamento por empresa\" (transação, série e plano), com a conferência de crédito. Com \"Faturar e transmitir\", a nota também é transmitida."
            : "A nota gerada pela integração é transmitida à SEFAZ pelo mesmo caminho do Gerenciador de faturamentos.",
        showCancelButton: true, confirmButtonText: faturar ? "Faturar" : "Transmitir", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    Swal.fire({ title: faturar ? "Faturando..." : "Transmitindo...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const r = await api_requisicao("POST", `/integracao/demander/pedidos/${id}/${qual}`, {});
    Swal.close();
    const d = r.dados || {};
    if (r.status === 422 && d.resultado) {
        await Swal.fire({ icon: "warning", title: faturar && d.resultado === "erro_faturamento" ? "Pedido não faturado" : "Nota não transmitida", text: d.mensagem || d.message, confirmButtonText: "Entendi" });
    } else if (!r.ok) {
        return avisarErroApi(r, faturar ? "Não foi possível faturar o pedido" : "Não foi possível transmitir a nota");
    } else {
        const avisos = Array.isArray(d.avisos) && d.avisos.length ? `<div class="text-left small mt-2"><b>Confira:</b><ul class="mb-0">${d.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></div>` : "";
        await Swal.fire({ icon: d.resultado === "transmissao_pendente" ? "warning" : "success", title: d.mensagem || d.message || "Concluído", html: avisos || undefined, confirmButtonText: "OK" });
    }
    recarregar();
    if (painel && painel.aberto()) painel.abrir(painel.atual());
}

async function sincronizar() {
    const empresas = [...new Set($("#filtro_empresa option").map(function () { return this.value; }).get().filter(Boolean))];
    const empresa = $("#filtro_empresa").val() || empresas[0];
    if (!empresa) return toastr.warning("Nenhuma empresa liberada com a Demander.");
    const $b = $("#btnSincronizar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
    const r = await api_requisicao("POST", `/integracao/demander/empresa/${empresa}/sincronizar`, {});
    $b.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos');
    if (r.status === 429) {
        const s = r.dados && r.dados.esperar_segundos;
        return Swal.fire({ icon: "info", title: "Aguarde a Demander", text: `${(r.dados && r.dados.message) || "A Demander aceita 2 leituras a cada 5 minutos."}${s ? ` Tente de novo em ${Math.ceil(Number(s) / 60)} minuto(s).` : ""}` });
    }
    if (!r.ok) return avisarErroApi(r, "Não foi possível sincronizar os pedidos");
    Swal.fire({ icon: r.dados.com_erro || r.dados.com_pendencia || r.dados.nao_faturados ? "warning" : "success", title: "Pedidos sincronizados", text: r.dados.message });
    recarregar();
}

// ----------------------------------------------------------------------------------------------- prévia

function abrirNota(id) {
    const p = linhas.get(Number(id));
    if (p && p.nota_id) location.href = `${base()}/financial/billings/view/${p.nota_id}`;
}

function abrirNoSax(id) {
    const p = linhas.get(Number(id));
    if (p && p.pedido_id) location.href = `${base()}/sales/details_view/${p.pedido_id}`;
    else toastr.info("Este pedido da Demander ainda não entrou no Maestria ERP.");
}

const comNome = (codigo, nome) => (codigo === null || codigo === undefined || codigo === "" ? "" : (nome ? `${codigo} - ${nome}` : `${codigo} (não cadastrado no Maestria ERP)`));

function desenharPrevia(d) {
    const r = d.resumo || {};
    const linha = (rotulo, valor, item = false) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha${item ? " pd-linha-item" : ""}"><span>${rotulo}</span><span>${valor}</span></div>`);
    const itens = (r.itens || []).map((i) => linha(`${escapar(i.descricao || "Produto não encontrado no Maestria ERP")}<div class="grid-subtitulo grid-numero${i.no_sax ? "" : " text-danger"}">${escapar(i.produto)}</div>`,
        `${Number(i.quantidade).toLocaleString("pt-BR")} × ${moeda(i.unitario)}`, true)).join("");
    const pend = (d.pendencias || []).map((x) => `<li>${escapar(x)}</li>`).join("");
    const selos = `<span class="badge ${SELO[d.situacao] || "badge-light"}">${escapar(d.situacao_nome)}</span>${d.pedido_id ? ` <span class="badge ${SELO_SAX[d.pedido_situacao] || "badge-light"}">${escapar(d.pedido_situacao_nome)} ${d.pedido_id}</span>` : ""}`;
    const cli = r.cliente || {};
    const corpo = `
        ${pend ? `<section class="pd-secao"><h3>Pendências</h3><ul class="small mb-0 pl-3 ${d.situacao === "COM_ERRO" ? "text-danger" : "text-warning"}">${pend}</ul></section>` : ""}
        <section class="pd-secao"><h3>Pedido na Demander</h3>
            ${linha("Situação", selos)}
            ${linha("Data", dataLocal(r.emissao || d.data_pedido))}
            ${d.origem_nome ? linha("Origem", escapar(d.origem_nome)) : ""}
            ${linha("Status na Demander", escapar(r.status ?? d.status_demander ?? ""))}
            ${r.tipo_pedido ? linha("Tipo de pedido", escapar(comNome(r.tipo_pedido, r.tipo_pedido_nome))) : ""}
            ${linha("Vendedor", escapar(d.vendedor_nome || d.vendedor_id || ""))}
            ${r.ordem_compra ? linha("Ordem de compra", `<span class="grid-numero">${escapar(r.ordem_compra)}</span>`) : ""}
            ${r.previsao_entrega ? linha("Previsão de entrega", escapar(dataLocal(r.previsao_entrega).slice(0, 10))) : ""}
            ${d.cancelado_demander === "S" ? linha("Cancelado na Demander", "Sim") : ""}
            ${d.tentativas ? linha("Tentativas", d.tentativas) : ""}
        </section>
        ${d.faturamento ? `<section class="pd-secao"><h3>Faturamento automático</h3>
            ${linha("Situação", `<span class="badge ${SELO_FAT[d.faturamento] || "badge-light"}">${escapar(d.faturamento_nome)}</span>`)}
            ${d.nota_id ? linha("Nota fiscal", `<span class="grid-numero">${d.nota_serie ? `${escapar(d.nota_serie)}-` : ""}${escapar(d.nota_numero || d.nota_id)}</span>`) : ""}
            ${d.data_faturamento ? linha("Em", dataLocal(d.data_faturamento)) : ""}
            ${d.faturamento_mensagem ? `<p class="small mb-0 ${String(d.faturamento).startsWith("ERRO") ? "text-danger" : "text-muted"}" style="white-space:pre-line">${escapar(d.faturamento_mensagem)}</p>` : ""}
        </section>` : ""}
        <section class="pd-secao"><h3>Cliente</h3>
            ${linha("Nome", escapar(cli.nome || d.cliente_nome))}
            ${cli.fantasia ? linha("Fantasia", escapar(cli.fantasia)) : ""}
            ${linha("CPF/CNPJ", `<span class="grid-numero">${escapar(cli.documento || d.cliente_documento || "não informado")}</span>`)}
            ${cli.codigo_demander ? linha("Código na Demander", `<span class="grid-numero">${escapar(cli.codigo_demander)}</span>`) : ""}
            ${cli.endereco ? linha("Endereço", escapar(`${cli.endereco}${cli.cidade_uf ? ` · ${cli.cidade_uf}` : ""}`)) : ""}
        </section>
        <section class="pd-secao"><h3>Itens</h3>${itens || '<div class="grid-subtitulo">Sem itens</div>'}</section>
        <section class="pd-secao"><h3>Totais na Demander</h3>
            ${linha("Produtos", moeda(r.valor_produtos))}
            ${r.valor_desconto ? linha("Desconto", `− ${moeda(r.valor_desconto)}`) : ""}
            ${r.valor_frete ? linha("Frete", moeda(r.valor_frete)) : ""}
            ${r.despesas_acessorias ? linha("Outras despesas", moeda(r.despesas_acessorias)) : ""}
            ${linha("<b>Total</b>", `<b>${moeda(r.valor_total ?? d.valor_total)}</b>`)}
            ${d.pedido_total !== null && d.pedido_total !== undefined ? linha("Total no Maestria ERP", moeda(d.pedido_total)) : ""}
        </section>
        <section class="pd-secao"><h3>Pagamento e entrega</h3>
            ${linha("Forma de pagamento", escapar(comNome(r.forma_pagamento, r.forma_pagamento_nome) || "—"))}
            ${r.condicao_pagamento ? linha("Condição", escapar(comNome(r.condicao_pagamento, r.condicao_pagamento_nome))) : ""}
            ${r.lista_preco ? linha("Lista de preço", escapar(comNome(r.lista_preco, r.lista_preco_nome))) : ""}
            ${r.transportadora ? linha("Transportadora", escapar(comNome(r.transportadora, r.transportadora_nome))) : ""}
        </section>
        ${(r.observacoes || []).length ? `<section class="pd-secao"><h3>Observações</h3>${r.observacoes.map((o) => `<p class="small mb-1">${escapar(o)}</p>`).join("")}</section>` : ""}`;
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
    abrirExportacao({ url: `${base()}/param/integracoes/demander/pedidos/exportar/${formato}?${q}`, formato, tabela, titulo: "Pedidos da Demander" });
}

async function iniciar() {
    const empresaSalva = restaurar();
    const recarregarTudo = () => { guardar(); recarregar(); };
    filtroAvancado = criarFiltroAvancado({
        tela: TELA, catalogo: "/integracao/demander/pedidos/filtros", nomeSingular: "pedido", nomePlural: "pedidos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/integracao/demander/pedidos", { ...lerFiltros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregarTudo,
    });
    const [catalogo, estadoColunas] = await Promise.all([
        api_requisicao("GET", "/integracao/demander/pedidos/filtros"),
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
            const r = await api_requisicao("GET", `/integracao/demander/pedidos/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: (r.dados && r.dados.message) || "Não foi possível carregar o pedido." };
            linhas.set(Number(id), { ...(linhas.get(Number(id)) || {}), ...r.dados });
            return r.dados;
        },
        desenhar: desenharPrevia,
    });
    ligarPreviaGrid({ painel, container: "#lista_pedidos_dm", grid: "#tabela_pedidos_dm", tabela: () => tabela, abrir: abrirNoSax });
    $(document).on("click", "[data-acao-dm]", function (e) {
        e.preventDefault();
        const id = Number($(this).data("codigo"));
        const qual = $(this).data("acao-dm");
        if (qual === "abrir_sax") abrirNoSax(id);
        if (qual === "reprocessar") reprocessar([id]);
        if (qual === "descartar") descartar([id]);
        if (qual === "abrir_nota") abrirNota(id);
        if (qual === "faturar" || qual === "transmitir") acaoFaturamento(id, qual);
    });
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: criarGrid }));
    $("#filtro_busca").on("input", () => { clearTimeout(espera); espera = setTimeout(recarregarTudo, 400); });
    $("#filtro_situacao, #filtro_pendencia, #filtro_faturamento, #filtro_origem, #filtro_empresa, #filtro_data_inicial, #filtro_data_final").on("change", recarregarTudo);
    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_busca, #filtro_data_inicial, #filtro_data_final").val("");
        $("#filtro_situacao, #filtro_empresa, #filtro_faturamento, #filtro_origem").val("");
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
