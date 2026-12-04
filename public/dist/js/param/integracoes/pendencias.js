import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";

/*
 * Parâmetros e Configurações > Pendências de integração (fila pendencias_integracao do SAX desktop).
 * Grid com seleção múltipla; "Enviar de novo" (433.108) e "Excluir" (433.112) só para as do ProJuris e as dos módulos
 * contratados à parte, com as permissões de cada módulo (a API recusa as demais e a seleção que mistura integrações). Filtros na tela e filtro avançado, guardados no sessionStorage; colunas escolhidas pelo usuário
 * (GET /grid_preferencia/pendencias_integracao); exportação XLSX/CSV (com as colunas da grid) e PDF no servidor com
 * todos os filtrados.
 */

const TELA = "pendencias_integracao";
const CHAVE_FILTROS = "pendencias_integracao_filtros";
const CHAVE_AVANCADO = "pendencias_integracao_filtro_avancado";
let tabela = null;
let ordenacao = {};
let colunasGrid = null;
let filtroAvancado = null;
let espera = null;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataHoraBr = (v) => (v ? `${String(v).slice(0, 10).split("-").reverse().join("/")} ${String(v).slice(11, 16)}` : "");

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    return {
        busca: $("#filtro_busca").val().trim(),
        api: $("#filtro_api").val(),
        situacao: $("#filtro_situacao").val(),
        empresa: $("#filtro_empresa").val().replace(/\D/g, ""),
    };
}
function lerFiltros() {
    const f = lerFiltrosRapidos();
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
function restaurar(apiInicial) {
    const f = lerSalvo(CHAVE_FILTROS) || {};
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
    if (f.avancado) partes.push("filtro avançado");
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

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    integracao: (p) => `<div class="grid-titulo">${escapar(p.api_nome)}</div><div class="grid-subtitulo">${escapar(p.origem)}${p.ultimo_evento ? ` · ${escapar(p.ultimo_evento)}` : ""}</div>`,
    registro: (p) => colunaRegistro(p),
    empresa: (p) => `<span class="grid-numero">${escapar(p.empresa)}</span>`,
    datahora: (p, c) => dataHoraBr(p[c.dado]) || '<span class="grid-subtitulo">—</span>',
    situacao_pendencia: (p) => colunaSituacao(p),
    mensagem: (p) => `<span class="small">${escapar(p.resultado) || '<span class="text-muted">—</span>'}</span>`,
};
const PRIORIDADE = { registro: 1, situacao: 3 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);
const celula = (c, p) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](p, c) : formatarValor(c, p[c.dado]));

// Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
function criarGrid() {
    const colunas = colunasEscolhidas(colunasGrid);
    if (tabela) { tabela.destroy(); tabela = null; }
    $("#grid_pendencias").html(`<table id="tabela_pendencias" class="table grid-padrao" style="width:100%"><thead><tr>
        <th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead><tbody></tbody></table>`);
    ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    // Ordem inicial: mais recentes primeiro (coluna "Desde", se escolhida)
    const indiceDesde = colunas.findIndex((c) => c.coluna === "data_cadastro");
    const inicial = indiceDesde >= 0 ? [[indiceDesde + 1, "desc"]] : [];
    tabela = $("#tabela_pendencias").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: inicial, language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["empresa", "datahora", "data", "numero"].includes(c.tipo) ? "text-nowrap" : "",
            })),
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const o = data.order && data.order[0] ? data.order[0] : null;
            const ordem = o && ordenacao[o.column] ? [{ campo: ordenacao[o.column], ordem: o.dir }] : [{ campo: "data_cadastro", ordem: "desc" }];
            api_get("/pendencias_integracao", { offset: data.start, limit: data.length, ordem: JSON.stringify(ordem), colunas: colunas.map((c) => c.coluna).join(","), ...lerFiltros() })
                .then((r) => {
                    if (r === "HTTP error: 422") toastr.warning("O filtro avançado não é válido. Revise as condições.");
                    const lista = r && Array.isArray(r.data) ? r.data : [];
                    const total = r && r.total ? Number(r.total) : 0;
                    callback({
                        draw: data.draw, recordsTotal: total, recordsFiltered: total,
                        data: lista.map((p) => [p.id, ...colunas.map((c) => celula(c, p))]),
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

/** Quantidade de cada integração no filtro: refeita depois de enviar ou excluir. */
async function atualizarContagens() {
    const r = await api_requisicao("GET", "/pendencias_integracao/apis");
    if (!r.ok) return;
    (r.dados.data || []).forEach((a) => {
        $("#filtro_api option").filter((_, o) => o.value === a.codigo).text(`${a.nome} (${Number(a.quantidade).toLocaleString("pt-BR")})`);
    });
    $("#filtro_api option").filter((_, o) => o.value && !(r.dados.data || []).some((a) => a.codigo === o.value)).each((_, o) => { o.text = o.text.replace(/\(\d[\d.]*\)$/, "(0)"); });
}

async function reprocessar() {
    const ids = selecionados();
    if (!ids.length || $("#btnReprocessar").is("[data-sem-permissao]")) return;
    const $b = $("#btnReprocessar").prop("disabled", true);
    const r = await api_requisicao("POST", "/pendencias_integracao/reprocessar", { ids });
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível enviar");
    const erros = (r.dados.itens || []).filter((x) => !x.ok);
    if (erros.length) {
        Swal.fire({ icon: "warning", title: r.dados.message, html: `<ul class="text-left small mb-0">${erros.map((x) => `<li>${x.titulo !== undefined ? `Título ${escapar(x.titulo)}` : `Pendência ${escapar(x.id)}`}: ${escapar(x.mensagem)}</li>`).join("")}</ul>` });
    } else {
        toastr.success(r.dados.message);
    }
    tabela.column(0).checkboxes.deselectAll();
    recarregar();
    atualizarContagens();
}

async function excluir() {
    const ids = selecionados();
    if (!ids.length || $("#btnExcluir").is("[data-sem-permissao]")) return;
    const c = await Swal.fire({
        icon: "warning", title: `Excluir ${ids.length} pendência(s)?`,
        html: '<p class="small mb-0">Elas saem da fila e não são mais enviadas (ex.: o que já foi resolvido à mão na outra plataforma). O registro no Maestria ERP não é alterado.</p>',
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#dc3545",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("DELETE", "/pendencias_integracao", { ids });
    if (!r.ok) return avisarErroApi(r, "Nenhuma pendência foi excluída");
    toastr.success(r.dados.message);
    tabela.column(0).checkboxes.deselectAll();
    recarregar();
    atualizarContagens();
}

function exportar(formato) {
    const f = lerFiltros();
    const o = tabela.order()[0];
    const ordem = o && ordenacao[o[0]] ? [{ campo: ordenacao[o[0]], ordem: o[1] }] : [{ campo: "data_cadastro", ordem: "desc" }];
    // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
    const extras = { colunas: colunasGrid.atuais.join(",") };
    if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
    const q = new URLSearchParams({ ...f, ...extras, ordem: JSON.stringify(ordem) });
    abrirExportacao({ url: `${base()}/param/integracoes/pendencias/exportar/${formato}?${q}`, formato, tabela, titulo: "Pendências de integração" });
}

async function iniciar() {
    const apiPedida = restaurar($("#api_inicial").val());
    const recarregarTudo = () => { guardar(); recarregar(); };
    // Filtro avançado: condições com qualquer campo da pendência e do título (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/pendencias_integracao/filtros",
        nomeSingular: "pendência",
        nomePlural: "pendências",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/pendencias_integracao", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregarTudo,
    });
    const [apis, estadoColunas] = await Promise.all([
        api_requisicao("GET", "/pendencias_integracao/apis"),
        carregarColunasGrid(TELA),
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)),
    ]);
    colunasGrid = estadoColunas;
    if (apis.ok) {
        const lista = apis.dados.data || [];
        if (apiPedida && !lista.some((a) => a.codigo === apiPedida)) lista.push({ codigo: apiPedida, nome: apiPedida === "PROJURIS" ? "ProJuris" : apiPedida, quantidade: 0 });
        $("#filtro_api").append(lista.map((a) => `<option value="${escapar(a.codigo)}">${escapar(a.nome)} (${Number(a.quantidade).toLocaleString("pt-BR")})</option>`).join(""));
    } else if (apis.status === 403) {
        return avisarErroApi(apis, "Sem acesso");
    }
    $("#filtro_api").val(apiPedida);
    criarGrid();
    // A caixa de seleção nem sempre dispara select/deselect da grid: confere os botões também no clique da caixa
    $("#grid_pendencias").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotoes));
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: criarGrid }));
    $("#filtro_busca, #filtro_empresa").on("input", () => { clearTimeout(espera); espera = setTimeout(() => { guardar(); recarregar(); }, 400); });
    $("#filtro_api, #filtro_situacao").on("change", () => { guardar(); recarregar(); });
    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_busca, #filtro_empresa").val("");
        $("#filtro_api").val("");
        $("#filtro_situacao").val("");
        filtroAvancado.limpar();
        guardar(); recarregar();
    });
    $("#btnReprocessar").on("click", reprocessar);
    $("#btnExcluir").on("click", excluir);
    $(".btn-exportar").on("click", function (e) { e.preventDefault(); exportar($(this).data("formato")); });
}

$(iniciar);
