import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, dataBr, base, qtd } from "../../helpers/acoes_registro.js";

/*
 * Catálogos e Frotas da Gestão de Vendas (GET/POST/PUT/DELETE /gestao_vendas/catalogos e /gestao_vendas/frotas):
 * busca, situação, a lista, a prévia (uso do catálogo nos lotes; clientes da frota) e o cadastro (descrição e ativo).
 * A tela vem de data-tela (catalogos ou frotas); permissões de novo/alterar/excluir chegam da API em "pode".
 */

const cfg = JSON.parse(document.getElementById("tela-simples").dataset.tela);
const CHAVE_FILTROS = `gestao_vendas_${cfg.tela}_filtros`;
const ORDENACOES = { 0: "codigo", 1: "descricao", 3: "cadastro" };
const Titulo = cfg.singular.charAt(0).toUpperCase() + cfg.singular.slice(1);
let tabela = null;
let previa = null;
let editando = null;

const selo = (ativo) => `<span class="selo-ativo ${ativo ? "sim" : "nao"}">${ativo ? "Ativo" : "Inativo"}</span>`;
const lerFiltros = () => ({ texto: $("#filtro_texto").val().trim(), ativo: $("#filtro_ativo").val() });
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };
const guardar = () => { try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* sem armazenamento */ } };

function descreverFiltros() {
    const f = lerFiltros();
    return [$("#filtro_ativo option:selected").text(), f.texto ? `Busca: "${f.texto}"` : ""].filter(Boolean).join(" · ");
}

// ---------------------------------------------------------------- prévia

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function corpoCatalogo(d) {
    return bloco("Uso nos envios", [
        linha("Lotes", qtd(d.lotes, 0)), linha("Clientes/contatos nos lotes", qtd(d.clientes_lotes, 0)),
        linha("Envios individuais", qtd(d.envios_individuais, 0)), linha("Último envio de lote", escapar(dataBr(d.ultimo_envio)) || "—"),
    ].join(""));
}

function corpoFrota(d) {
    const clientes = d.clientes.map((c) => `<tr><td class="text-wrap">${escapar(c.cliente)} - ${escapar(c.nome)}</td><td class="text-right">${qtd(c.quantidade, 0)}</td></tr>`).join("");
    return bloco("Clientes com a frota", [
        linha("Clientes", qtd(d.total_clientes, 0)), linha("Veículos", qtd(d.total_veiculos, 0)),
        clientes ? `<div class="table-responsive mt-2"><table class="table table-sm small mb-0"><thead><tr><th>Cliente</th><th class="text-right">Veículos</th></tr></thead><tbody>${clientes}</tbody></table></div>`
            + (d.total_clientes > d.clientes.length ? `<div class="small text-muted">Mostrando ${d.clientes.length} de ${qtd(d.total_clientes, 0)}.</div>` : "")
            : '<div class="small text-muted">Nenhum cliente com esta frota.</div>',
    ].join(""));
}

function desenhar(d) {
    return {
        titulo: `${escapar(d.descricao)} ${selo(d.ativo)}`,
        subtitulo: `${Titulo} ${d.id}${d.data_cadastro ? ` · cadastro ${escapar(dataBr(d.data_cadastro))}` : ""}`,
        corpo: cfg.tela === "frotas" ? corpoFrota(d) : corpoCatalogo(d),
        rodape: `
            ${d.pode.alterar ? `<button type="button" class="btn btn-primary btn-alterar" data-id="${d.id}"><i class="fas fa-pen mr-1"></i>Alterar</button>` : ""}
            ${d.pode.excluir ? `<button type="button" class="btn btn-outline-danger btn-excluir" data-id="${d.id}"><i class="fas fa-trash-alt mr-1"></i>Excluir</button>` : ""}`,
    };
}

// ---------------------------------------------------------------- cadastro

async function abrirCadastro(id = null) {
    editando = null;
    if (id) {
        const r = await consultarApi(`${cfg.api}/${id}`);
        if (!r.ok) { avisarErroApi(r, Titulo); return; }
        editando = r.dados;
    }
    $("#titulo_cadastro").text(editando ? `${Titulo} ${editando.id}` : `Nov${cfg.artigo} ${cfg.singular}`);
    $("#descricao").val(editando ? editando.descricao : "").removeClass("is-invalid");
    $("#ativo").prop("checked", editando ? editando.ativo : true);
    $("#info_cadastro").text(editando && editando.data_cadastro ? `Cadastrad${cfg.artigo} em ${dataBr(editando.data_cadastro)}.` : "");
    $("#modal-cadastro").modal("show");
}

async function gravar() {
    const descricao = $("#descricao").val().trim();
    if (!descricao) { $("#descricao").addClass("is-invalid").trigger("focus"); return; }
    const corpo = { descricao, ativo: $("#ativo").is(":checked") };
    const $b = $("#btnGravar").prop("disabled", true);
    const r = editando ? await api_requisicao("PUT", `${cfg.api}/${editando.id}`, corpo) : await api_requisicao("POST", cfg.api, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, `Gravar ${cfg.artigo} ${cfg.singular}`); return; }
    $("#modal-cadastro").modal("hide");
    toastr["success"](r.dados.message);
    tabela.ajax.reload(null, false);
    if (previa.aberto()) previa.abrir(r.dados.id);
}

async function excluir(id) {
    const ok = await Swal.fire({
        icon: "warning", title: `Excluir ${cfg.singular}`, html: `Excluir ${cfg.artigo} ${cfg.singular} <b>${id}</b>?`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `${cfg.api}/${id}`);
    if (!r.ok) { avisarErroApi(r, `Excluir ${cfg.artigo} ${cfg.singular}`); return; }
    toastr["success"](r.dados.message);
    previa.fechar();
    tabela.ajax.reload(null, false);
}

// ---------------------------------------------------------------- lista

function criarTabela() {
    $("#grid-lista").html(`<table id="datatable-simples" class="table grid-padrao">
        <thead><tr><th class="text-right">Código</th><th>Descrição</th><th>Situação</th><th>Cadastro</th></tr></thead><tbody></tbody></table>`);
    let pedido = 0;
    tabela = $("#datatable-simples").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50, order: [[1, "asc"]],
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, className: "text-right text-nowrap", responsivePriority: 2 },
            { targets: 1, responsivePriority: 1 },
            { targets: 2, orderable: false, className: "text-nowrap", responsivePriority: 3 },
            { targets: 3, className: "text-nowrap", responsivePriority: 4 },
        ],
        ajax: (data, callback) => {
            const o = data.order && data.order[0];
            const params = { ...lerFiltros(), offset: data.start, limit: data.length };
            if (o && ORDENACOES[o.column]) params.ordem = JSON.stringify([{ campo: ORDENACOES[o.column], ordem: o.dir }]);
            const meu = ++pedido;
            consultarApi(cfg.api, params).then((r) => {
                if (meu !== pedido) return;
                if (!r.ok) { callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); $("#resumo_filtros").text(""); avisarErroApi(r, cfg.titulo); return; }
                const d = r.dados;
                $("#resumo_filtros").text(`${d.total.toLocaleString("pt-BR")} registro${d.total === 1 ? "" : "s"}`);
                callback({
                    draw: data.draw, recordsTotal: d.total, recordsFiltered: d.total,
                    data: d.data.map((x) => [`<b>${x.id}</b>`, escapar(x.descricao), selo(x.ativo), escapar(dataBr(x.data_cadastro)), x.id]),
                });
            });
        },
    });
}

function recarregar() {
    guardar();
    tabela.ajax.reload();
}

$(function () {
    const salvo = lerSalvo();
    if (salvo) { $("#filtro_texto").val(salvo.texto || ""); $("#filtro_ativo").val(salvo.ativo ?? "S"); }
    criarTabela();
    previa = criarPainelDetalhe({
        chave: `gestao_vendas_${cfg.tela}`,
        carregar: async (id) => { const r = await consultarApi(`${cfg.api}/${id}`); if (!r.ok) throw { status: r.status, mensagem: r.mensagem }; return r.dados; },
        desenhar,
    });
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-simples", tabela: () => tabela, abrir: (id) => previa.abrir(id), chaveLinha: (d) => d[4] });

    $("#filtros").on("change", ".filtro-recarrega", recarregar);
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $("#btnLimparFiltros").on("click", () => { $("#filtro_texto").val(""); $("#filtro_ativo").val("S"); recarregar(); });
    $("#btnNovo").on("click", function () { if (!$(this).is("[data-sem-permissao]")) abrirCadastro(); });
    $(document).on("click", ".btn-alterar", function () { abrirCadastro(Number(this.dataset.id)); });
    $(document).on("click", ".btn-excluir", function () { excluir(Number(this.dataset.id)); });
    $("#form-cadastro").on("submit", gravar);
    $("#descricao").on("input", function () { $(this).removeClass("is-invalid"); });
    $("#modal-cadastro").on("shown.bs.modal", () => $("#descricao").trigger("focus"));
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACOES[coluna] || "descricao", direcao, descricao_filtros: descreverFiltros() });
        for (const [k, v] of [...params.entries()]) if (v === "") params.delete(k);
        abrirExportacao({ url: `${base()}/general/sales_management/exportar/${cfg.tela}/${formato}?${params}`, formato, tabela, titulo: cfg.titulo });
    });
});
