import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

/*
 * Parâmetros da empresa > aba "Guia GNRE": ambiente, último lote e os padrões de cada UF de destino (receita, documento
 * de origem, produto e detalhamento), os mesmos do SAX desktop. Grava na hora, com o botão da própria aba.
 * API: GET/PUT /gnre/parametros/:filial (315.03).
 */

let empresa = null;
let opcoes = null;
let alterado = false;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const AUXILIARES = { receita: "Receita", documento: "Documento de origem", produto: "Produto", detalhamento: "Detalhamento da receita" };
let sequencia = 0;

const listaDe = (chave, uf, atual) => `<option value="">Não informar</option>${(opcoes[chave] || []).filter((x) => x.uf === uf)
    .map((x) => `<option value="${x.id}"${Number(atual) === Number(x.id) ? " selected" : ""}>${escapar(x.codigo)} - ${escapar(x.descricao)}</option>`).join("")}`;

function linha(p) {
    const n = ++sequencia;
    const id = (nome) => `gnre_${nome}_${n}`;
    return `<div class="gnre-padrao border rounded p-3 mb-2" data-n="${n}">
        <div class="form-row">
            <div class="form-group col-4 col-md-2"><label for="${id("uf")}" class="obrigatorio">UF</label><select class="form-control gnre-uf" id="${id("uf")}"><option value="">--</option>${opcoes.ufs.map((u) => `<option${u === p.uf ? " selected" : ""}>${u}</option>`).join("")}</select></div>
            <div class="form-group col-8 col-md-4"><label for="${id("imposto")}">Imposto</label><select class="form-control gnre-imposto" id="${id("imposto")}">${Object.entries(opcoes.impostos).map(([v, t]) => `<option value="${v}"${v === p.tipo_imposto ? " selected" : ""}>${escapar(t)}</option>`).join("")}</select></div>
            <div class="form-group col-9 col-md-5 d-flex align-items-end"><div class="custom-control custom-checkbox mb-2"><input type="checkbox" class="custom-control-input gnre-ie" id="${id("ie")}"${p.transmitir_ie === "S" ? " checked" : ""}><label class="custom-control-label" for="${id("ie")}">Transmitir a inscrição estadual</label></div></div>
            <div class="form-group col-3 col-md-1 d-flex align-items-end justify-content-end"><button type="button" class="btn btn-outline-danger gnre-remover" title="Remover o padrão desta UF" aria-label="Remover o padrão desta UF"><i class="fas fa-trash-alt"></i></button></div>
            ${Object.entries(AUXILIARES).map(([k, rotulo]) => `<div class="form-group col-12 col-md-6 mb-md-2"><label for="${id(k)}">${rotulo}</label><select class="form-control gnre-aux" data-campo="${k}" id="${id(k)}">${listaDe(k, p.uf, p[k])}</select></div>`).join("")}
        </div></div>`;
}

const semPadroes = () => $("#gnre_vazio").toggleClass("d-none", $("#gnre_padroes .gnre-padrao").length > 0);

function preencher(p) {
    $("#gnre_ambiente").val(p.ambiente);
    $("#gnre_ultimo_lote").val(p.ultimo_lote);
    $("#gnre_padroes").html(p.padroes.map(linha).join(""));
    semPadroes();
    alterado = false;
}

async function carregar() {
    const r = await api_requisicao("GET", `/gnre/parametros/${empresa}`);
    if (!r.ok) {
        $("#gnre_carregando").text("Não foi possível carregar os parâmetros da GNRE. Abra a aba de novo para tentar outra vez.");
        return avisarErroApi(r, "Não foi possível carregar os parâmetros da GNRE");
    }
    opcoes = r.dados.opcoes;
    preencher(r.dados.parametros);
    $("#gnre_carregando").addClass("d-none");
    $("#gnre_conteudo").removeClass("d-none");
}

async function salvar() {
    const padroes = $("#gnre_padroes .gnre-padrao").map(function () {
        const $l = $(this);
        const item = { uf: $l.find(".gnre-uf").val(), tipo_imposto: $l.find(".gnre-imposto").val(), transmitir_ie: $l.find(".gnre-ie").is(":checked") ? "S" : "N" };
        $l.find(".gnre-aux").each(function () { item[$(this).data("campo")] = $(this).val(); });
        return item;
    }).get();
    const $b = $("#btn_gnre_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/gnre/parametros/${empresa}`, { ambiente: $("#gnre_ambiente").val(), ultimo_lote: $("#gnre_ultimo_lote").val().trim(), padroes });
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar os parâmetros da GNRE");
    preencher(r.dados.parametros);
    toastr["success"]("Parâmetros da GNRE gravados.");
}

export function iniciarGnre(empresaId) {
    empresa = empresaId;
    $("#btn_gnre_salvar").on("click", salvar);
    $("#btn_gnre_adicionar").on("click", () => {
        $("#gnre_padroes").append(linha({ uf: "", tipo_imposto: "ICMS", transmitir_ie: "N" }));
        semPadroes();
        alterado = true;
        $("#gnre_padroes .gnre-uf").last().trigger("focus");
    });
    $("#tab-gnre").on("input change", "input, select", () => { alterado = true; });
    // Os cadastros da GNRE são de cada UF: ao trocar, as listas são refeitas
    $("#gnre_padroes").on("change", ".gnre-uf", function () {
        const uf = $(this).val();
        $(this).closest(".gnre-padrao").find(".gnre-aux").each(function () { $(this).html(listaDe($(this).data("campo"), uf, null)); });
    }).on("click", ".gnre-remover", function () {
        $(this).closest(".gnre-padrao").remove();
        semPadroes();
        alterado = true;
    });
    $(window).on("beforeunload", (e) => { if (alterado) { e.preventDefault(); return ""; } return undefined; });
    $('a[data-toggle="pill"]').on("shown.bs.tab", function (e) {
        if ($(e.target).attr("href") !== "#tab-gnre") return;
        $("#btnSalvarParametros").addClass("d-none");
        if (!opcoes) carregar();
    });
}
