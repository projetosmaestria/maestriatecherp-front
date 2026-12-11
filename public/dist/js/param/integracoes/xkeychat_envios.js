import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";

/*
 * Integrações > MaestriaTech Chat > Envios (fila e histórico em xkeychat_envio). Grid com seleção múltipla; "Reenviar" (falha ou
 * cancelado) e "Cancelar" (na fila), 1032.04; clique na linha mostra a mensagem inteira e o motivo da falha, com
 * "Atualizar situação" no MaestriaTech Chat. Filtros na tela e filtro avançado no sessionStorage; colunas do usuário
 * (GET /grid_preferencia/xkeychat_envios); exportação XLSX/CSV (colunas da grid) e PDF no servidor.
 */

const TELA = "xkeychat_envios";
const CHAVE_FILTROS = "xkeychat_envios_filtros";
const CHAVE_AVANCADO = "xkeychat_envios_filtro_avancado";
let tabela = null;
let ordenacao = {};
let colunasGrid = null;
let filtroAvancado = null;
let espera = null;
let linhas = new Map();

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const dataHoraBr = (v) => (v ? `${String(v).slice(0, 10).split("-").reverse().join("/")} ${String(v).slice(11, 16)}` : "");
const fone = (t) => { const m = String(t || "").match(/^55(\d{2})(\d{4,5})(\d{4})$/); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : String(t || ""); };
const SELO = {
    PENDENTE: "badge-warning", ENVIANDO: "badge-info", ENVIADO: "badge-primary", ENTREGUE: "badge-success", LIDO: "badge-success", FALHA: "badge-danger", CANCELADO: "badge-secondary", BLOQUEADO: "badge-dark",
};

function lerFiltrosRapidos() {
    return {
        busca: $("#filtro_busca").val().trim(), situacao: $("#filtro_situacao").val(), origem: $("#filtro_origem").val(),
        data_inicial: $("#filtro_data_inicial").val(), data_final: $("#filtro_data_final").val(),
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
    const pedida = new URLSearchParams(location.search).get("situacao");
    $("#filtro_busca").val(f.busca || "");
    $("#filtro_situacao").val(pedida ? (pedida === "PENDENTE" ? "PENDENTE,ENVIANDO" : pedida) : (f.situacao || ""));
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    return f.origem || "";
}

function resumo(total) {
    const f = lerFiltros();
    const partes = [`<strong>${Number(total).toLocaleString("pt-BR")}</strong> envio(s)`];
    if (f.situacao) partes.push(escapar($("#filtro_situacao option:selected").text()).toLowerCase());
    if (f.origem) partes.push(escapar($("#filtro_origem option:selected").text()));
    if (f.data_inicial || f.data_final) partes.push(`de ${f.data_inicial ? f.data_inicial.split("-").reverse().join("/") : "…"} a ${f.data_final ? f.data_final.split("-").reverse().join("/") : "…"}`);
    if (f.busca) partes.push(`“${escapar(f.busca)}”`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").html(partes.join(" · "));
}

const DESENHOS = {
    destinatario: (e) => `<div class="grid-titulo">${escapar(e.destinatario)}</div><div class="grid-subtitulo grid-numero">${escapar(fone(e.telefone)) || "sem telefone"}${e.documento ? ` · ${escapar(e.documento)}` : ""}</div>`,
    mensagem: (e) => `<span class="small">${escapar(String(e.resumo || "").slice(0, 140)) || '<span class="text-muted">—</span>'}${String(e.resumo || "").length > 140 ? "…" : ""}${e.arquivo_nome && e.tipo !== "ARQUIVO" ? ` <i class="fas fa-paperclip text-muted" title="${escapar(e.arquivo_nome)}"></i>` : ""}</span>`,
    situacao_envio: (e) => `<span class="badge ${SELO[e.situacao] || "badge-light"}">${escapar(e.situacao_nome)}</span>${e.situacao === "PENDENTE" && e.tentativas ? `<div class="grid-subtitulo">nova tentativa ${dataHoraBr(e.proxima_tentativa)}</div>` : ""}${e.erro && ["FALHA", "PENDENTE", "BLOQUEADO"].includes(e.situacao) ? `<div class="grid-subtitulo text-danger">${escapar(String(e.erro).slice(0, 90))}</div>` : ""}`,
    datahora: (e, c) => dataHoraBr(e[c.dado]) || '<span class="grid-subtitulo">—</span>',
};
const PRIORIDADE = { destinatario: 1, situacao: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);
const celula = (c, e) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](e, c) : formatarValor(c, e[c.dado]));

function criarGrid() {
    const colunas = colunasEscolhidas(colunasGrid);
    if (tabela) { tabela.destroy(); tabela = null; }
    $("#grid_envios").html(`<table id="tabela_envios" class="table grid-padrao" style="width:100%"><thead><tr>
        <th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead><tbody></tbody></table>`);
    ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    tabela = $("#tabela_envios").DataTable({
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
            const ordem = o && ordenacao[o.column] ? [{ campo: ordenacao[o.column], ordem: o.dir }] : [{ campo: "id", ordem: "desc" }];
            api_get("/xkeychat/envios", { offset: data.start, limit: data.length, ordem: JSON.stringify(ordem), ...lerFiltros() })
                .then((r) => {
                    if (r === "HTTP error: 422") toastr.warning("O filtro avançado não é válido. Revise as condições.");
                    const lista = r && Array.isArray(r.data) ? r.data : [];
                    const total = r && r.total ? Number(r.total) : 0;
                    linhas = new Map(lista.map((e) => [e.id, e]));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: lista.map((e) => [e.id, ...colunas.map((c) => celula(c, e))]) });
                    resumo(total);
                    atualizarBotoes();
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr.error("Não foi possível carregar os envios. Tente novamente.");
                });
        },
    });
    tabela.on("select deselect draw", atualizarBotoes);
    // A caixa de seleção nem sempre dispara select/deselect: confere os botões também no clique da caixa
    $(tabela.table().container()).on("change", "input[type=checkbox]", () => setTimeout(atualizarBotoes));
    $("#tabela_envios tbody").on("click", "td:not(:first-child)", function () {
        const id = Number(tabela.row($(this).closest("tr")).data()?.[0]);
        if (id) detalhe(id);
    });
}

const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(Number) : []);

function atualizarBotoes() {
    const ids = selecionados();
    const lista = ids.map((id) => linhas.get(id)).filter(Boolean);
    for (const [id, texto, icone, pode] of [["btnReenviar", "Reenviar", "fa-redo", (e) => e.pode_reenviar], ["btnCancelar", "Cancelar", "fa-ban", (e) => e.pode_cancelar]]) {
        const $b = $("#" + id);
        if ($b.is("[data-sem-permissao]")) continue;
        $b.prop("disabled", !ids.length || (lista.length === ids.length && !lista.some(pode)));
        $b.html(`<i class="fas ${icone} mr-1"></i> ${texto}${ids.length ? ` (${ids.length})` : ""}`);
    }
}

function recarregar() { if (tabela) tabela.ajax.reload(null, false); }

async function acao(rota, verbo) {
    const ids = selecionados();
    if (!ids.length) return;
    const c = await Swal.fire({ icon: "question", title: `${verbo} ${ids.length} envio(s)?`, showCancelButton: true, confirmButtonText: verbo, cancelButtonText: "Voltar" });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", rota, { ids });
    if (!r.ok) return avisarErroApi(r, `Não foi possível ${verbo.toLowerCase()}`);
    toastr.success(r.dados.message);
    tabela.column(0).checkboxes.deselectAll();
    recarregar();
}

async function detalhe(id) {
    const r = await api_requisicao("GET", `/xkeychat/envios/${id}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível abrir o envio");
    const e = r.dados;
    const parametros = Object.entries(e.parametros || {});
    const resultado = await Swal.fire({
        title: escapar(e.destinatario || "Envio"), width: 640, showCancelButton: true, showConfirmButton: !!e.situacao && ["ENVIADO", "ENTREGUE"].includes(e.situacao),
        confirmButtonText: '<i class="fas fa-sync-alt mr-1"></i> Atualizar situação', cancelButtonText: "Fechar",
        html: `<div class="text-left small">
            <p class="mb-1"><span class="badge ${SELO[e.situacao] || "badge-light"}">${escapar(e.situacao_nome)}</span> · ${escapar(e.origem_nome)} · ${escapar(fone(e.telefone))}</p>
            <p class="mb-1 text-muted">Pedido em ${dataHoraBr(e.data_cadastro)}${e.data_envio ? ` · enviada em ${dataHoraBr(e.data_envio)}` : ""}${e.data_situacao ? ` · situação em ${dataHoraBr(e.data_situacao)}` : ""}${e.tentativas ? ` · ${e.tentativas} tentativa(s)` : ""}</p>
            ${e.erro ? `<div class="alert alert-danger py-1 px-2 mb-2">${escapar(e.erro)}</div>` : ""}
            ${e.finalizacao ? `<p class="mb-1"><i class="fas fa-comment-slash mr-1 text-muted"></i><b>Atendimento no MaestriaTech Chat:</b> ${escapar(e.finalizacao)}</p>` : ""}
            ${e.tipo === "MODELO" ? `<p class="mb-1"><b>Modelo aprovado</b>${e.texto ? `: ${escapar(e.texto)}` : ""}</p>${parametros.length ? `<ul class="mb-2">${parametros.map(([k, v]) => `<li><b>${escapar(k)}</b>: ${escapar(v)}</li>`).join("")}</ul>` : ""}` : ""}
            ${e.tipo === "TEXTO" ? `<div class="border rounded p-2 mb-2" style="white-space:pre-wrap;max-height:300px;overflow:auto">${escapar(e.texto)}</div>` : ""}
            ${e.arquivo_nome ? `<p class="mb-0"><i class="fas fa-paperclip mr-1"></i>${escapar(e.arquivo_nome)}</p>` : ""}
        </div>`,
    });
    if (resultado.isConfirmed) {
        const s = await api_requisicao("POST", `/xkeychat/envios/${id}/situacao`, {});
        if (!s.ok) return avisarErroApi(s, "Não foi possível consultar o MaestriaTech Chat");
        toastr.info(s.dados.situacao_nome ? `Situação: ${s.dados.situacao_nome}` : "Sem mudança.");
        recarregar();
    }
}

function exportar(formato) {
    const f = lerFiltros();
    const o = tabela.order()[0];
    const ordem = o && ordenacao[o[0]] ? [{ campo: ordenacao[o[0]], ordem: o[1] }] : [{ campo: "id", ordem: "desc" }];
    const extras = { colunas: colunasGrid.atuais.join(",") };
    if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
    const q = new URLSearchParams({ ...f, ...extras, ordem: JSON.stringify(ordem) });
    abrirExportacao({ url: `${base()}/param/integracoes/xkeychat/envios/exportar/${formato}?${q}`, formato, tabela, titulo: "Envios do MaestriaTech Chat" });
}

async function iniciar() {
    const origemSalva = restaurar();
    const recarregarTudo = () => { guardar(); recarregar(); };
    filtroAvancado = criarFiltroAvancado({
        tela: TELA, catalogo: "/xkeychat/envios/filtros", nomeSingular: "envio", nomePlural: "envios",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/xkeychat/envios", { ...lerFiltros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregarTudo,
    });
    const [catalogo, estadoColunas] = await Promise.all([
        api_requisicao("GET", "/xkeychat/envios/filtros"),
        carregarColunasGrid(TELA),
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)),
    ]);
    colunasGrid = estadoColunas;
    if (catalogo.ok) {
        const origem = (catalogo.dados.campos || []).find((c) => c.campo === "origem");
        $("#filtro_origem").append(((origem && origem.opcoes) || []).map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("")).val(origemSalva);
    } else if (catalogo.status === 403) {
        return avisarErroApi(catalogo, "Sem acesso");
    }
    criarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: criarGrid }));
    $("#filtro_busca").on("input", () => { clearTimeout(espera); espera = setTimeout(recarregarTudo, 400); });
    $("#filtro_situacao, #filtro_origem, #filtro_data_inicial, #filtro_data_final").on("change", recarregarTudo);
    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_busca, #filtro_data_inicial, #filtro_data_final").val("");
        $("#filtro_situacao, #filtro_origem").val("");
        filtroAvancado.limpar();
        if (history.replaceState) history.replaceState(null, "", location.pathname);
        recarregarTudo();
    });
    $("#btnReenviar").on("click", () => acao("/xkeychat/envios/reenviar", "Reenviar"));
    $("#btnCancelar").on("click", () => acao("/xkeychat/envios/cancelar", "Cancelar"));
    $(".btn-exportar").on("click", function (e) { e.preventDefault(); exportar($(this).data("formato")); });
}

$(iniciar);
