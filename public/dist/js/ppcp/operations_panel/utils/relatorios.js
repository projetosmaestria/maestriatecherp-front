import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { base } from "../../../helpers/acoes_registro.js";
import { abrirExportacao } from "../../../helpers/exportacao.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { buscarProduto, textoProduto } from "../../../helpers/buscas/produto.js";
import { buscarRecurso } from "../../routings/form/buscas.js";

/*
 * Menu "Relatórios" de Operações/Apontamentos (400.03): os 4 relatórios da consulta de operações do SAX desktop
 * (u_relOperacoes), com os filtros dele num modal. Os dados vêm de GET /operacoes/relatorio/:tipo e o PDF sai de
 * ppcp/operations_panel/exportar/relatorio/pdf. Como no desktop, cada relatório usa só os seus filtros (os demais ficam
 * desabilitados) e os de produção externa exigem o fornecedor. Como a exportação das listagens (abrirExportacao): até
 * 1.000 linhas o PDF abre na hora; acima disso é gerado em segundo plano e o sino avisa quando estiver pronto.
 */

const TITULOS = {
    operacoes: "Relatório de operações",
    producao_final: "Relatório de produção final",
    externa_pendente: "Produção externa pendente",
    externa_pagamentos: "Produção externa com dados financeiros",
};
const AJUDA = {
    operacoes: "Por ordem de produção: cada operação com a célula, início, término, produzido, perdido e situação, as entradas e saídas apontadas e os totais (saldo e perdidos).",
    producao_final: "Ordens encerradas no período da produção, por produto: o total produzido e, em cada operação, o lote, a O.S., o colaborador (recurso) e a quantidade.",
    externa_pendente: "O que está com o fornecedor: operações em que as entradas enviadas a ele passam do que voltou produzido e perdido.",
    externa_pagamentos: "Por operação com movimento do fornecedor: entradas, saídas, saldo e perdido, com as contas a pagar geradas pelo apontamento (valor e valor pago).",
};
const CAMPOS = ["filial", "tipo_celula", "celula", "producao", "situacao_op", "situacao_operacao", "fornecedor", "tipo_apontamento", "apon_inicio", "apon_fim", "prod_inicio", "prod_fim", "produto", "recurso", "contrato_pedido"];
const NOMES = { filial: "#rel_filial option:selected", celula: "#rel_celula option:selected", fornecedor: "#rel_fornecedor_texto", produto: "#rel_produto_texto", recurso: "#rel_recurso_texto" };

const hoje = () => new Date().toISOString().slice(0, 10);
const inicioDoMes = () => `${hoje().slice(0, 8)}01`;

function aplicarTipo() {
    const tipo = $("#rel_tipo").val();
    const grupo = tipo.startsWith("externa_") ? "externa" : tipo;
    $("#form_relatorio [data-rel]").each(function () {
        const valeAqui = $(this).data("rel") === "todos" || String($(this).data("rel")).split(" ").includes(grupo);
        $(this).find("input, select, button").prop("disabled", !valeAqui);
        $(this).toggleClass("text-muted", !valeAqui);
    });
    $("#form_relatorio select[data-segmentos]").each(function () { $(this).val($(this).val()); });
    $("#rel_fornecedor_rotulo").toggleClass("obrigatorio", grupo === "externa");
    $("#rel_prod_rotulo").toggleClass("obrigatorio", tipo === "producao_final");
    $("#rel_ajuda").text(AJUDA[tipo] || "");
}

function limpar() {
    CAMPOS.forEach((c) => $(`#rel_${c}`).val(""));
    $("#rel_fornecedor_texto, #rel_produto_texto, #rel_recurso_texto").val("");
    $("#rel_prod_inicio").val(inicioDoMes());
    $("#rel_prod_fim").val(hoje());
    aplicarTipo();
}

function parametros() {
    const p = { tipo: $("#rel_tipo").val() };
    CAMPOS.forEach((c) => {
        const $c = $(`#rel_${c}`);
        const v = String($c.val() ?? "").trim();
        if (v && !$c.prop("disabled")) {
            p[c] = v;
            if (NOMES[c]) p[`${c}_nome`] = $(NOMES[c]).is("option") ? $(NOMES[c]).text() : $(NOMES[c]).val();
        }
    });
    return p;
}

async function gerar() {
    const p = parametros();
    const pendentes = [];
    if (p.tipo.startsWith("externa_") && !p.fornecedor) pendentes.push("o fornecedor (os relatórios de produção externa são de um fornecedor)");
    if (p.tipo === "producao_final" && (!p.prod_inicio || !p.prod_fim)) pendentes.push("o período da produção (de e até)");
    if (pendentes.length) return Swal.fire({ icon: "warning", title: "Informe os filtros", html: `Falta informar:<ul class="text-left mt-2 mb-0">${pendentes.map((x) => `<li>${x}</li>`).join("")}</ul>` });

    // Conta as linhas antes (a API valida os filtros e responde 422 com o motivo)
    const consulta = new URLSearchParams({ ...Object.fromEntries(Object.entries(p).filter(([k]) => CAMPOS.includes(k))), somente_total: 1 });
    const r = await api_requisicao("GET", `/operacoes/relatorio/${p.tipo}?${consulta}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível gerar o relatório");
    const total = Number(r.dados && r.dados.total) || 0;
    if (!total) return Swal.fire({ icon: "info", title: "Nada para imprimir", text: "Nenhum registro encontrado com estes filtros." });
    // Até 1.000 linhas abre na hora; acima disso agenda (notificacoes/exportar) e o sino avisa
    await abrirExportacao({ url: `${base()}/ppcp/operations_panel/exportar/relatorio/pdf?${new URLSearchParams(p)}`, formato: "pdf", total, titulo: TITULOS[p.tipo] || "Relatório de operações" });
}

/** Liga o menu e o modal. opcoes = { filial: [{valor, texto}], celula: [...] } do catálogo da tela. */
export function ligarRelatorios(opcoes) {
    const html = (lista) => (lista || []).map((o) => `<option value="${o.valor}">${$("<div>").text(o.texto).html()}</option>`).join("");
    $("#rel_filial").append(html(opcoes.filial));
    $("#rel_celula").append(html(opcoes.celula));
    if ((opcoes.filial || []).length <= 1) $("#rel_filial").closest(".form-group").addClass("d-none");
    limpar();

    $(".btn-relatorio").on("click", function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        $("#rel_tipo").val($(this).data("relatorio"));
        aplicarTipo();
        $("#modal_relatorios").modal("show");
    });
    $("#rel_tipo").on("change", aplicarTipo);
    $("#rel_limpar").on("click", limpar);
    $("#rel_gerar").on("click", gerar);
    $("#rel_btn_fornecedor, #rel_fornecedor_texto").on("click", () => {
        if ($("#rel_fornecedor_texto").prop("disabled")) return;
        buscarFornecedor({
            titulo: "Fornecedor do relatório", params: {},
            aoSelecionar: (f) => { $("#rel_fornecedor").val(f.codigo); $("#rel_fornecedor_texto").val(textoFornecedor(f)); },
            aoLimpar: () => $("#rel_fornecedor, #rel_fornecedor_texto").val(""),
            temValor: () => !!$("#rel_fornecedor").val(),
        });
    });
    $("#rel_btn_produto, #rel_produto_texto").on("click", () => {
        if ($("#rel_produto_texto").prop("disabled")) return;
        buscarProduto({
            titulo: "Produto do relatório", params: {},
            aoSelecionar: (p) => { $("#rel_produto").val(p.codigo); $("#rel_produto_texto").val(textoProduto(p)); },
            aoLimpar: () => $("#rel_produto, #rel_produto_texto").val(""),
            temValor: () => !!$("#rel_produto").val(),
        });
    });
    $("#rel_btn_recurso, #rel_recurso_texto").on("click", () => {
        if ($("#rel_recurso_texto").prop("disabled")) return;
        buscarRecurso({
            aoSelecionar: (r) => { $("#rel_recurso").val(r.codigo); $("#rel_recurso_texto").val(`${r.codigo} - ${String(r.nome || "").trim()}`); },
            aoLimpar: () => $("#rel_recurso, #rel_recurso_texto").val(""),
            temValor: () => !!$("#rel_recurso").val(),
        });
    });
}
