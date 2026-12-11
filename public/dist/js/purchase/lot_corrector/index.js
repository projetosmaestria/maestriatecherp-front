import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { distribuirLotes } from "../../helpers/buscas/lote_serie.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { base } from "../../helpers/acoes_registro.js";

/*
 * Compras > Estoque > Corretor de lotes/séries (API: /corretor_lotes, api/controllers/compra/corretor_lotes.js).
 *   Saldo dos lotes por setor: prévia (saldo atual × saldo pelos movimentos de lote), marca e corrige (379.02).
 *   Movimentos sem lote/série: liga lotes já cadastrados ao movimento, pelo modal compartilhado de lotes (379.02).
 * Filtros na sessionStorage; ?produto=<código> (link do Log de usuário) abre o produto.
 */

const CHAVE_FILTROS = "corretor_lotes_filtros";
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => Number(v) || 0;
const qtd = (v) => num(v).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const dataBr = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const nomeLote = (l) => [l.lote && `Lote ${l.lote}`, l.serie && `Série ${l.serie}`].filter(Boolean).join(" · ") || `Lote/série ${l.lote_serie}`;
const SITUACOES = {
    corrigir: '<span class="badge badge-warning">Corrigir</span>',
    ok: '<span class="badge badge-success">Certo</span>',
    sem_movimento: '<span class="badge badge-secondary" title="O lote não tem nenhum movimento: o saldo fica como está">Sem movimento</span>',
};

let opcoes = { empresas: [], setores: [], tipos: [], controle: "L", controle_nome: "", limite: 5000 };
let produto = null;
let saldos = null;
const DOM_GRID = "<'d-flex flex-wrap justify-content-between align-items-center'lf>t<'d-flex flex-wrap justify-content-between align-items-center'ip>";
let gridSaldos = null;
let gridMovimentos = null;
let movimentos = [];
let pedido = 0;

function lerFiltros() {
    return {
        produto: num($("#filtro_produto").val()) || "",
        produto_texto: $("#filtro_produto_texto").val(),
        filial: $("#filtro_filial").val(),
        setor: $("#filtro_setor").val(),
        funcao: $("#filtro_funcao").val() || "saldos",
        data_inicial: $("#filtro_data_inicial").val(),
        data_final: $("#filtro_data_final").val(),
        ent_sai: $("#filtro_ent_sai").val(),
        tipo: $("#filtro_tipo").val(),
        situacao: $("#filtro_situacao").val(),
    };
}

function gravarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros()));
}

function aplicarFiltros(f) {
    $("#filtro_produto").val(f.produto || "");
    $("#filtro_produto_texto").val(f.produto ? (f.produto_texto || f.produto) : "");
    $("#filtro_filial").val(f.filial || "");
    preencherSetores();
    $("#filtro_setor").val(f.setor || "");
    $("#filtro_funcao").val(f.funcao || "saldos");
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    $("#filtro_ent_sai").val(f.ent_sai || "");
    $("#filtro_tipo").val(f.tipo || "");
    $("#filtro_situacao").val(f.situacao ?? "corrigir");
}

function preencherSetores() {
    const filial = num($("#filtro_filial").val());
    const atual = $("#filtro_setor").val();
    const setores = opcoes.setores.filter((s) => !filial || num(s.filial) === filial);
    $("#filtro_setor").html(`<option value="">Todos os setores</option>${setores.map((s) => `<option value="${s.codigo}">${esc(`${s.codigo} - ${s.nome}${s.ativo === "N" ? " (inativo)" : ""}`)}</option>`).join("")}`);
    if (setores.some((s) => String(s.codigo) === String(atual))) $("#filtro_setor").val(atual);
}

function resumoFiltros() {
    const f = lerFiltros();
    const partes = [];
    if (f.produto) partes.push(`<b>${esc(f.produto_texto)}</b>`);
    partes.push(f.filial ? esc($("#filtro_filial option:selected").text()) : "todas as empresas liberadas");
    if (f.setor) partes.push(esc($("#filtro_setor option:selected").text()));
    if (opcoes.controle_nome) partes.push(`controle ${esc(opcoes.controle_nome.toLowerCase())}`);
    $("#resumo_filtros").html(partes.join(" · "));
}

/* ------------------------------------------------------------------ consulta */

async function consultar() {
    const f = lerFiltros();
    gravarFiltros();
    resumoFiltros();
    $(".so-movimentos").toggleClass("d-none", f.funcao !== "movimentos");
    if (!f.produto) {
        $("#sem_produto").removeClass("d-none");
        $("#secao_saldos, #secao_movimentos, #secoes_produto").addClass("d-none");
        return;
    }
    $("#sem_produto").addClass("d-none");
    const meu = ++pedido;
    const params = new URLSearchParams(Object.entries({ produto: f.produto, filial: f.filial, setor: f.setor }).filter(([, v]) => v !== "" && v !== undefined));
    if (f.funcao === "movimentos") {
        for (const c of ["data_inicial", "data_final", "ent_sai", "tipo"]) if (f[c]) params.set(c, f[c]);
        const r = await api_requisicao("GET", `/corretor_lotes/movimentos?${params}`);
        if (meu !== pedido) return;
        if (!r.ok) { avisarErroApi(r, "Movimentos sem lote/série"); return; }
        definirProduto(r.dados.produto);
        movimentos = r.dados.data || [];
        $("#secao_saldos").addClass("d-none");
        $("#secao_movimentos").removeClass("d-none");
        desenharMovimentos(r.dados.total);
    } else {
        const r = await api_requisicao("GET", `/corretor_lotes/saldos?${params}`);
        if (meu !== pedido) return;
        if (!r.ok) { avisarErroApi(r, "Saldo dos lotes"); return; }
        definirProduto(r.dados.produto);
        saldos = r.dados;
        $("#secao_movimentos").addClass("d-none");
        $("#secao_saldos").removeClass("d-none");
        desenharSaldos();
    }
    $("#secoes_produto").removeClass("d-none");
}

function definirProduto(p) {
    if (!p) return;
    const novo = !produto || produto.codigo !== p.codigo;
    produto = p;
    $("#filtro_produto_texto").val(textoProduto(p));
    gravarFiltros();
    resumoFiltros();
    if (novo) reiniciarHistorico();
}

/** Histórico do produto no corretor (seção só aparece com a permissão do Log de usuário, 065.01). */
function reiniciarHistorico() {
    const $secao = $("#secao_historico");
    if (!$secao.length || !produto) return;
    $secao.off("show.bs.collapse");
    $secao.find(".historico-mais").off("click").addClass("d-none");
    $secao.find(".historico-lista").empty();
    $secao.find(".historico-status").text("Carregando...").removeClass("d-none");
    $secao.closest(".card").find(".historico-total").text("");
    $secao.collapse("hide");
    iniciarHistorico({ tabela: "corretor_lotes", registroId: produto.codigo });
}

/* ------------------------------------------------------------------ saldo dos lotes */

function desenharSaldos() {
    const situacao = $("#filtro_situacao").val();
    const linhas = (saldos.linhas || []).filter((l) => !situacao || l.situacao === situacao);
    const t = saldos.totais || {};
    $("#qtd_saldos").text(`· ${t.corrigir || 0} com diferença${t.sem_movimento ? ` · ${t.sem_movimento} sem movimento` : ""}`);

    const setores = saldos.setores || [];
    $("#resumo_setores").html(setores.length ? `
        <div class="table-responsive"><table class="table table-sm mb-0 text-nowrap">
          <thead><tr><th>Setor</th><th class="text-right">Saldo do produto</th><th class="text-right">Soma dos lotes hoje</th><th class="text-right">Soma depois de corrigir</th><th></th></tr></thead>
          <tbody>${setores.map((s) => `<tr>
            <td>${esc(`${s.setor} - ${s.setor_nome}`)}</td>
            <td class="text-right grid-numero">${qtd(s.saldo_produto)} ${esc(s.unidade || "")}</td>
            <td class="text-right grid-numero">${qtd(s.soma_atual)}</td>
            <td class="text-right grid-numero">${qtd(s.soma_depois)}</td>
            <td>${Math.abs(num(s.diferenca_depois)) > 0.0000001
                ? `<span class="badge badge-warning" title="Depois de corrigir os lotes, a soma deles ainda difere do saldo do produto no setor. Confira o saldo do produto no Corretor de estoque.">Ainda difere ${qtd(s.diferenca_depois)} do produto</span>`
                : '<span class="badge badge-success">Bate com o produto</span>'}</td>
          </tr>`).join("")}</tbody></table></div>` : "");

    if (gridSaldos) { gridSaldos.destroy(); $("#grid_saldos tbody").empty(); }
    gridSaldos = $("#grid_saldos").DataTable({
        data: linhas,
        language: IDIOMA_DATATABLE,
        responsive: true,
        dom: DOM_GRID,
        pageLength: 50,
        lengthMenu: [25, 50, 100, 500],
        order: [[1, "asc"]],
        columns: [
            { data: (l) => `${l.setor}:${l.lote_serie}`, orderable: false, checkboxes: { selectRow: true } },
            { data: (l) => `${l.setor_nome} ${l.setor}`, render: (d, tipo, l) => (tipo === "display" ? `<div class="grid-titulo">${esc(l.setor_nome)}</div><div class="grid-subtitulo">Setor ${l.setor}</div>` : d) },
            { data: (l) => `${l.lote} ${l.serie}`, render: (d, tipo, l) => (tipo === "display"
                ? `<div class="grid-titulo">${esc(nomeLote(l))}</div><div class="grid-subtitulo">${l.validade ? `Validade ${dataBr(l.validade)}` : "Sem validade"}${l.existe ? "" : " · ainda sem saldo no setor"}</div>` : d) },
            { data: "atual", className: "text-right grid-numero", render: (d, tipo) => (tipo === "display" ? qtd(d) : d) },
            { data: "calculado", className: "text-right grid-numero", render: (d, tipo) => (tipo === "display" ? qtd(d) : d) },
            { data: "diferenca", className: "text-right grid-numero", render: (d, tipo) => (tipo === "display" ? (num(d) ? `<span class="${d > 0 ? "text-success" : "text-danger"}">${d > 0 ? "+" : ""}${qtd(d)}</span>` : "—") : d) },
            { data: "situacao", render: (d, tipo) => (tipo === "display" ? SITUACOES[d] || "" : d) },
        ],
        select: { style: "multi", selector: "td:first-child" },
        rowCallback: (row, l) => {
            if (l.situacao !== "corrigir") $("input.dt-checkboxes", row).prop("disabled", true).attr("title", "Só as linhas com diferença são corrigidas");
        },
    });
    // Sem a extensão Select: o plugin de caixas de seleção só dispara "change" nas caixas (inclusive a de marcar todos).
    gridSaldos.on("draw", atualizarBotaoCorrigir);
    $("#grid_saldos").off("change.corretor").on("change.corretor", "input", () => setTimeout(atualizarBotaoCorrigir));
    atualizarBotaoCorrigir();
}

function marcadas() {
    if (!gridSaldos) return [];
    const chaves = new Set(gridSaldos.column(0).checkboxes.selected().toArray());
    return (saldos.linhas || []).filter((l) => l.situacao === "corrigir" && chaves.has(`${l.setor}:${l.lote_serie}`));
}

function atualizarBotaoCorrigir() {
    const n = marcadas().length;
    $("#btnCorrigir").prop("disabled", !n).html(`<i class="fas fa-check mr-1"></i> Corrigir marcados${n ? ` (${n})` : ""}`);
    const aviso = avisoPermissao("corrigir");
    if (aviso) $("#btnCorrigir").attr("data-sem-permissao", aviso).prop("disabled", false);
}

async function corrigir() {
    const linhas = marcadas();
    if (!linhas.length) {
        Swal.fire("Corretor de lotes/séries", "Marque na grid os lotes com diferença que quer corrigir.", "info");
        return;
    }
    if (linhas.length > opcoes.limite) {
        Swal.fire("Corretor de lotes/séries", `Corrija até ${opcoes.limite.toLocaleString("pt-BR")} lotes/séries por vez.`, "warning");
        return;
    }
    const confirma = await Swal.fire({
        icon: "question", title: "Corrigir o saldo dos lotes?", showCancelButton: true, confirmButtonText: "Corrigir", cancelButtonText: "Voltar",
        html: `${linhas.length === 1 ? "O saldo do lote marcado passa" : `O saldo dos <b>${linhas.length}</b> lotes marcados passa`} a ser o saldo pelos movimentos.<br>O saldo do produto não muda e nenhum movimento é gravado.`,
    });
    if (!confirma.isConfirmed) return;
    const f = lerFiltros();
    const r = await api_requisicao("POST", "/corretor_lotes/saldos", {
        produto: f.produto, filial: f.filial, setor: f.setor, observacao: $("#observacao_saldos").val(),
        linhas: linhas.map((l) => ({ setor: l.setor, lote_serie: l.lote_serie })),
    });
    if (!r.ok) {
        avisarErroApi(r, "Corrigir o saldo dos lotes");
        if (r.status === 409) consultar();
        return;
    }
    $("#observacao_saldos").val("");
    await Swal.fire({ icon: "success", title: "Lotes corrigidos", text: r.dados.message });
    consultar();
}

/* ------------------------------------------------------------------ movimentos sem lote */

function desenharMovimentos(total) {
    $("#qtd_movimentos").text(`· ${total.toLocaleString("pt-BR")}${total > movimentos.length ? ` (mostrando os ${movimentos.length.toLocaleString("pt-BR")} mais antigos)` : ""}`);
    const aviso = avisoPermissao("corrigir");
    if (gridMovimentos) { gridMovimentos.destroy(); $("#grid_movimentos tbody").empty(); }
    gridMovimentos = $("#grid_movimentos").DataTable({
        data: movimentos,
        language: IDIOMA_DATATABLE,
        responsive: true,
        dom: DOM_GRID,
        pageLength: 50,
        lengthMenu: [25, 50, 100, 500],
        order: [[1, "asc"]],
        columns: [
            { data: "codigo", orderable: false, checkboxes: { selectRow: true } },
            { data: "data", render: (d, tipo) => (tipo === "display" ? dataBr(d) : d) },
            { data: "tipo_nome", render: (d, tipo, m) => (tipo === "display"
                ? `<div class="grid-titulo">${esc(d)} <span class="badge ${m.ent_sai === "E" ? "badge-success" : "badge-danger"}">${m.ent_sai === "E" ? "Entrada" : "Saída"}</span></div>
                   <div class="grid-subtitulo">${esc([m.documento, m.participante].filter(Boolean).join(" · ") || `Movimento ${m.codigo}`)}</div>` : d) },
            { data: "setor_nome", render: (d, tipo, m) => (tipo === "display" ? `<div>${esc(d || "")}</div><div class="grid-subtitulo">Setor ${m.setor}</div>` : d) },
            { data: "quantidade", className: "text-right grid-numero", render: (d, tipo, m) => (tipo === "display" ? `${qtd(d)} ${esc(m.unidade || "")}` : d) },
            { data: null, orderable: false, className: "text-right", render: (d, tipo, m) => `<button type="button" class="btn btn-sm btn-outline-primary btn-ligar" data-codigo="${m.codigo}" ${aviso ? `data-sem-permissao="${esc(aviso)}"` : ""}><i class="fas fa-link mr-1"></i>Ligar lote</button>` },
        ],
        select: { style: "multi", selector: "td:first-child" },
    });
}

async function ligar(codigo) {
    const m = movimentos.find((x) => x.codigo === codigo);
    if (!m || !produto) return;
    const lotes = await distribuirLotes({
        produto, quantidade: m.quantidade, unidade: m.unidade || "", setor: m.setor, entSai: m.ent_sai, somenteCadastrados: true,
    });
    if (!lotes) return;
    const r = await api_requisicao("POST", `/corretor_lotes/movimentos/${codigo}`, {
        lotes: lotes.map((l) => ({ lote_serie: l.lote_serie_id, quantidade: l.quantidade })),
    });
    if (!r.ok) { avisarErroApi(r, "Ligar lote/série ao movimento"); if (r.status === 409 || r.status === 404) consultar(); return; }
    const avisos = (r.dados.avisos || []).map((a) => `<li>${esc(a)}</li>`).join("");
    await Swal.fire({ icon: "success", title: "Lote ligado", html: `${esc(r.dados.message)}${avisos ? `<ul class="text-left small mt-2 mb-0">${avisos}</ul>` : ""}` });
    consultar();
}

/* ------------------------------------------------------------------ início */

async function iniciar() {
    const r = await api_requisicao("GET", "/corretor_lotes/opcoes");
    if (!r.ok) { avisarErroApi(r, "Corretor de lotes/séries"); return; }
    opcoes = { ...opcoes, ...r.dados };
    $("#filtro_filial").append(opcoes.empresas.map((e) => `<option value="${e.codigo}">${esc(`${String(e.codigo).padStart(2, "0")} - ${e.nome}`)}</option>`).join(""));
    $("#filtro_tipo").append(opcoes.tipos.map((t) => `<option value="${t.codigo}">${esc(t.nome)}</option>`).join(""));
    preencherSetores();

    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { salvos = null; }
    const inicial = num($(".tela").data("produto-inicial"));
    if (inicial) salvos = { ...(salvos || {}), produto: inicial, produto_texto: String(inicial), funcao: "saldos" };
    if (salvos) aplicarFiltros(salvos);
    consultar();
}

$(function () {
    $("#btnProduto, #filtro_produto_texto").on("click", () => buscarProduto({
        titulo: "Produto que controla lote/série",
        params: { ativo: "S", avancado: JSON.stringify({ op: "E", itens: [{ campo: "contr_lote_serie", operador: "sim" }] }) },
        temValor: () => !!$("#filtro_produto").val(),
        aoSelecionar: (p) => {
            $("#filtro_produto").val(p.codigo);
            $("#filtro_produto_texto").val(textoProduto(p));
            consultar();
        },
        aoLimpar: () => {
            $("#filtro_produto, #filtro_produto_texto").val("");
            produto = null;
            consultar();
        },
    }));
    $("#filtro_filial").on("change", () => { preencherSetores(); consultar(); });
    $("#filtro_setor, #filtro_funcao, #filtro_ent_sai, #filtro_tipo").on("change", consultar);
    let espera = null;
    $("#filtro_data_inicial, #filtro_data_final").on("change", () => { clearTimeout(espera); espera = setTimeout(consultar, 400); });
    $("#filtro_situacao").on("change", () => { gravarFiltros(); if (saldos) desenharSaldos(); });
    $("#btnLimpar").on("click", () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        produto = null;
        aplicarFiltros({});
        consultar();
    });
    $("#btnCorrigir").on("click", function () { if (!this.hasAttribute("data-sem-permissao")) corrigir(); });
    $("#grid_movimentos").on("click", ".btn-ligar", function () { if (!this.hasAttribute("data-sem-permissao")) ligar(Number($(this).data("codigo"))); });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const f = lerFiltros();
        if (!f.produto) {
            Swal.fire("Exportar", "Escolha o produto antes de exportar.", "info");
            return;
        }
        const formato = $(this).data("formato");
        const params = new URLSearchParams(Object.entries({
            produto: f.produto, filial: f.filial, setor: f.setor, situacao: f.situacao,
            empresa_texto: f.filial ? $("#filtro_filial option:selected").text() : "", setor_texto: f.setor ? $("#filtro_setor option:selected").text() : "",
        }).filter(([, v]) => v !== "" && v !== undefined));
        const total = saldos ? (saldos.linhas || []).filter((l) => !f.situacao || l.situacao === f.situacao).length : 0;
        abrirExportacao({ url: `${base()}/purchase/lot_corrector/exportar/${formato}?${params}`, formato, total, titulo: "Corretor de lotes/séries" });
    });

    iniciar();
});
