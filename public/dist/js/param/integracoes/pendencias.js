import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Parâmetros e Configurações > Pendências de integração (fila pendencias_integracao do SAX desktop).
 * Grid com seleção múltipla; "Enviar de novo" (433.108) e "Excluir" (433.112) só para as do ProJuris (a API recusa as
 * demais). Filtros na tela, guardados no sessionStorage; exportação XLSX/CSV/PDF no servidor com todos os filtrados.
 */

const CHAVE_FILTROS = "pendencias_integracao_filtros";
const ORDENACAO = { 1: "api", 2: "id_objeto", 3: "empresa", 4: "data_cadastro", 6: "data_integracao" };
let tabela = null;
let espera = null;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataHoraBr = (v) => (v ? `${String(v).slice(0, 10).split("-").reverse().join("/")} ${String(v).slice(11, 16)}` : "");

function lerFiltros() {
    return {
        busca: $("#filtro_busca").val().trim(),
        api: $("#filtro_api").val(),
        situacao: $("#filtro_situacao").val(),
        empresa: $("#filtro_empresa").val().replace(/\D/g, ""),
    };
}
function guardar() { try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* sem armazenamento */ } }
function restaurar(apiInicial) {
    let f = {};
    try { f = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "{}") || {}; } catch (e) { f = {}; }
    if (apiInicial) f.api = apiInicial;
    $("#filtro_busca").val(f.busca || "");
    $("#filtro_situacao").val(f.situacao || "");
    $("#filtro_empresa").val(f.empresa || "");
    return f.api || "";
}

function resumo(total) {
    const f = lerFiltros();
    const partes = [`<strong>${Number(total).toLocaleString("pt-BR")}</strong> pendência(s)`];
    if (f.api) partes.push(escapar($("#filtro_api option:selected").text()));
    if (f.situacao) partes.push(f.situacao === "erro" ? "com erro" : "aguardando envio");
    if (f.empresa) partes.push(`empresa ${escapar(f.empresa)}`);
    if (f.busca) partes.push(`“${escapar(f.busca)}”`);
    $("#resumo_filtros").html(partes.join(" · "));
}

function colunaRegistro(p) {
    if (p.objeto === "CONTA_RECEBER") {
        return `<div class="grid-titulo">${escapar(p.documento || `Título ${p.id_objeto}`)}${p.valor !== null ? ` <span class="grid-numero font-weight-normal">${moeda(p.valor)}</span>` : ""}</div>
            <div class="grid-subtitulo">${escapar(p.cliente_nome || "")}${p.cliente_nome ? " · " : ""}título ${escapar(p.id_objeto)}${p.valor_pago > 0 ? " · recebido" : " · em aberto"}</div>`;
    }
    return `<div class="grid-titulo">${escapar(p.objeto_nome)} ${escapar(p.id_objeto)}</div>`;
}

function colunaSituacao(p) {
    if (p.situacao === "erro") return `<span class="badge badge-danger">Com erro</span>${p.tentativas > 1 ? `<div class="grid-subtitulo">${p.tentativas} tentativas</div>` : ""}`;
    return '<span class="badge badge-warning">Aguardando</span>';
}

function criarGrid() {
    $("#grid_pendencias").html(`<table id="tabela_pendencias" class="table grid-padrao" style="width:100%"><thead><tr>
        <th></th><th>Integração</th><th>Registro</th><th>Empresa</th><th>Desde</th><th>Situação</th><th>Última tentativa</th><th>Mensagem</th></tr></thead><tbody></tbody></table>`);
    tabela = $("#tabela_pendencias").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: [[4, "desc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2 },
            { targets: 1, responsivePriority: 4 },
            { targets: 2, orderable: true, responsivePriority: 1 },
            { targets: 3, responsivePriority: 7, className: "text-nowrap" },
            { targets: 4, responsivePriority: 6, className: "text-nowrap" },
            { targets: 5, orderable: false, responsivePriority: 3 },
            { targets: 6, responsivePriority: 8, className: "text-nowrap" },
            { targets: 7, orderable: false, responsivePriority: 5 },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const o = data.order && data.order[0] ? data.order[0] : { column: 4, dir: "desc" };
            api_get("/pendencias_integracao", { offset: data.start, limit: data.length, ordem: JSON.stringify([{ campo: ORDENACAO[o.column] || "data_cadastro", ordem: o.dir }]), ...lerFiltros() })
                .then((r) => {
                    const lista = r && Array.isArray(r.data) ? r.data : [];
                    const total = r && r.total ? Number(r.total) : 0;
                    callback({
                        draw: data.draw, recordsTotal: total, recordsFiltered: total,
                        data: lista.map((p) => [
                            p.id,
                            `<div class="grid-titulo">${escapar(p.api_nome)}</div><div class="grid-subtitulo">${escapar(p.origem)}${p.ultimo_evento ? ` · ${escapar(p.ultimo_evento)}` : ""}</div>`,
                            colunaRegistro(p),
                            `<span class="grid-numero">${escapar(p.empresa)}</span>`,
                            dataHoraBr(p.data_cadastro),
                            colunaSituacao(p),
                            dataHoraBr(p.data_integracao) || "—",
                            `<span class="small">${escapar(p.resultado) || '<span class="text-muted">—</span>'}</span>`,
                        ]),
                    });
                    resumo(total);
                    atualizarBotoes();
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr.error("Não foi possível carregar as pendências. Tente novamente.");
                });
        },
    });
    tabela.on("select deselect draw", atualizarBotoes);
}

const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(Number) : []);

function atualizarBotoes() {
    const n = selecionados().length;
    for (const [id, texto] of [["btnReprocessar", "Enviar de novo"], ["btnExcluir", "Excluir"]]) {
        const $b = $("#" + id);
        if ($b.is("[data-sem-permissao]")) continue;
        $b.prop("disabled", !n);
        const icone = id === "btnReprocessar" ? "fa-paper-plane" : "fa-trash-alt";
        $b.html(`<i class="fas ${icone} mr-1"></i> ${texto}${n ? ` (${n})` : ""}`);
    }
}

function recarregar() { if (tabela) tabela.ajax.reload(null, false); }

async function reprocessar() {
    const ids = selecionados();
    if (!ids.length || $("#btnReprocessar").is("[data-sem-permissao]")) return;
    const $b = $("#btnReprocessar").prop("disabled", true);
    const r = await api_requisicao("POST", "/pendencias_integracao/reprocessar", { ids });
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível enviar");
    const erros = (r.dados.itens || []).filter((x) => !x.ok);
    if (erros.length) {
        Swal.fire({ icon: "warning", title: r.dados.message, html: `<ul class="text-left small mb-0">${erros.map((x) => `<li>Título ${escapar(x.titulo)}: ${escapar(x.mensagem)}</li>`).join("")}</ul>` });
    } else {
        toastr.success(r.dados.message);
    }
    tabela.column(0).checkboxes.deselectAll();
    recarregar();
}

async function excluir() {
    const ids = selecionados();
    if (!ids.length || $("#btnExcluir").is("[data-sem-permissao]")) return;
    const c = await Swal.fire({
        icon: "warning", title: `Excluir ${ids.length} pendência(s)?`,
        html: '<p class="small mb-0">Os títulos não serão mais enviados ao ProJuris por elas (ex.: o que já foi feito à mão no ProJuris). O título no SAX não é alterado.</p>',
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#dc3545",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("DELETE", "/pendencias_integracao", { ids });
    if (!r.ok) return avisarErroApi(r, "Nenhuma pendência foi excluída");
    toastr.success(r.dados.message);
    tabela.column(0).checkboxes.deselectAll();
    recarregar();
}

function exportar(formato) {
    const f = lerFiltros();
    const o = tabela.order()[0] || [4, "desc"];
    const q = new URLSearchParams({ ...f, ordem: JSON.stringify([{ campo: ORDENACAO[o[0]] || "data_cadastro", ordem: o[1] }]) });
    abrirExportacao({ url: `${base()}/param/integracoes/pendencias/exportar/${formato}?${q}`, formato, tabela, titulo: "Pendências de integração" });
}

async function iniciar() {
    const apiPedida = restaurar($("#api_inicial").val());
    const apis = await api_requisicao("GET", "/pendencias_integracao/apis");
    if (apis.ok) {
        const lista = apis.dados.data || [];
        if (apiPedida && !lista.some((a) => a.codigo === apiPedida)) lista.push({ codigo: apiPedida, nome: apiPedida === "PROJURIS" ? "ProJuris" : apiPedida, quantidade: 0 });
        $("#filtro_api").append(lista.map((a) => `<option value="${escapar(a.codigo)}">${escapar(a.nome)} (${Number(a.quantidade).toLocaleString("pt-BR")})</option>`).join(""));
    } else if (apis.status === 403) {
        return avisarErroApi(apis, "Sem acesso");
    }
    $("#filtro_api").val(apiPedida);
    criarGrid();
    $("#filtro_busca, #filtro_empresa").on("input", () => { clearTimeout(espera); espera = setTimeout(() => { guardar(); recarregar(); }, 400); });
    $("#filtro_api, #filtro_situacao").on("change", () => { guardar(); recarregar(); });
    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_busca, #filtro_empresa").val("");
        $("#filtro_api").val("");
        $("#filtro_situacao").val("");
        guardar(); recarregar();
    });
    $("#btnReprocessar").on("click", reprocessar);
    $("#btnExcluir").on("click", excluir);
    $(".btn-exportar").on("click", function (e) { e.preventDefault(); exportar($(this).data("formato")); });
}

$(iniciar);
