import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Produtos Mercos (GET /mercos/produtos?consultar=S), como o TFrmProdutosMercos do desktop: a lista da Mercos com saldo e
 * preço de tabela, em duas abas (cadastrados e não cadastrados no Maestria ERP), e a exportação da aba aberta (CSV com ";").
 */

const COLUNAS = [
    { titulo: "Empresa", valor: (p) => p.empresa },
    { titulo: "Código na Mercos", valor: (p) => p.codigo },
    { titulo: "Descrição na Mercos", valor: (p) => p.descricao },
    { titulo: "Produto no Maestria ERP", valor: (p) => (p.produto ? `${p.produto} - ${p.produto_descricao}` : ""), soSax: true },
    { titulo: "Unidade", valor: (p) => p.unidade },
    { titulo: "Estoque", valor: (p) => p.estoque, numero: true },
    { titulo: "Preço de tabela", valor: (p) => p.valor, moeda: true },
    { titulo: "Situação", valor: (p) => (p.excluido ? "Excluído" : p.ativo ? "Ativo" : "Inativo") },
    { titulo: "ID Mercos", valor: (p) => p.mercos_id },
];
let resultado = null;
const tabelas = {};

function tabela(id, lista, comSax) {
    const cols = COLUNAS.filter((c) => comSax || !c.soSax);
    if (tabelas[id]) { tabelas[id].destroy(); $(`#${id}`).empty(); }
    tabelas[id] = $(`#${id}`).DataTable({
        data: lista.map((p) => cols.map((c) => (c.moeda ? moeda(c.valor(p)) : c.numero ? Number(c.valor(p) || 0).toLocaleString("pt-BR") : escapar(c.valor(p) ?? "")))),
        columns: cols.map((c) => ({ title: c.titulo, className: c.moeda || c.numero ? "text-right text-nowrap" : "" })),
        responsive: true, autoWidth: false, pageLength: 50, language: IDIOMA_DATATABLE, order: [],
        sDom: "<'d-flex justify-content-end mb-2'f>rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
    });
}

function exportar() {
    const naoCadastrados = $("#tab_nao").hasClass("active");
    const lista = naoCadastrados ? resultado.nao_cadastrados : resultado.cadastrados;
    const cols = COLUNAS.filter((c) => !naoCadastrados || !c.soSax);
    const celula = (v) => { const t = v === null || v === undefined ? "" : (typeof v === "number" ? String(v).replace(".", ",") : String(v)); return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const csv = [cols.map((c) => c.titulo), ...lista.map((p) => cols.map((c) => c.valor(p)))].map((l) => l.map(celula).join(";")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    link.download = naoCadastrados ? "produtos-mercos-nao-cadastrados.csv" : "produtos-mercos.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function consultar() {
    const produto = $("#produto").val();
    const ok = await Swal.fire({
        icon: "question", title: "Consultar na Mercos",
        text: produto ? "Consultar o produto escolhido na Mercos?" : "Consultar todos os produtos cadastrados na Mercos?",
        showCancelButton: true, confirmButtonText: "Consultar", cancelButtonText: "Voltar",
    });
    if (!ok.isConfirmed) return;
    const $b = $("#btnConsultar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Consultando…');
    const r = await consultarApi("/mercos/produtos", { consultar: "S", empresa: $("#empresa").val(), produto });
    $b.prop("disabled", false).html('<i class="fas fa-cloud-download-alt mr-1"></i> Consultar na Mercos');
    if (!r.ok) { avisarErroApi(r, "Produtos Mercos"); return; }
    resultado = r.dados;
    $("#avisos_consulta").toggleClass("d-none", !resultado.avisos.length).html(resultado.avisos.map(escapar).join("<br>"));
    $("#card_resultado").removeClass("d-none");
    $("#tab_cadastrados").text(`Cadastrados no Maestria ERP (${resultado.cadastrados.length.toLocaleString("pt-BR")})`).tab("show");
    $("#tab_nao").text(`Não cadastrados no Maestria ERP (${resultado.nao_cadastrados.length.toLocaleString("pt-BR")})`).closest("li").toggleClass("d-none", !resultado.nao_cadastrados.length);
    tabela("grid_cadastrados", resultado.cadastrados, true);
    tabela("grid_nao", resultado.nao_cadastrados, false);
    $("#btnExportar").prop("disabled", !(resultado.cadastrados.length || resultado.nao_cadastrados.length));
    toastr["success"]("Os produtos foram recuperados da Mercos.");
}

function montarEmpresas(dados) {
    const empresas = dados.empresas || [];
    $("#empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome || "")}</option>`).join(""));
    if (empresas.length > 1) $("#empresa").prepend('<option value="">Todas as empresas</option>').val("");
    const semConfig = empresas.filter((e) => !e.configurada).map((e) => e.codigo);
    const aviso = dados.aviso || (semConfig.length ? `A Integração Mercos está ativa sem a URL ou os tokens da API na(s) empresa(s) ${semConfig.join(", ")} (Parâmetros da Integração Mercos).` : "");
    $("#aviso").toggleClass("d-none", !aviso).text(aviso);
    $("#btnConsultar").prop("disabled", !empresas.length);
}

$(async function () {
    const r = await consultarApi("/mercos/produtos");
    if (!r.ok) { avisarErroApi(r, "Produtos Mercos"); return; }
    montarEmpresas(r.dados);
    $("#btnProduto").on("click", () => buscarProduto({ aoSelecionar: (p) => { $("#produto").val(p.codigo); $("#produto_nome").val(textoProduto(p)); } }));
    $("#btnLimparProduto").on("click", () => { $("#produto").val(""); $("#produto_nome").val(""); });
    $("#btnConsultar").on("click", consultar);
    $("#btnExportar").on("click", exportar);
    $('a[data-toggle="tab"]').on("shown.bs.tab", () => Object.values(tabelas).forEach((t) => t.columns.adjust().responsive.recalc()));
});
