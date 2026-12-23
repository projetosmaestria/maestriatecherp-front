import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, moeda, janela, tabela, qtd } from "../../../helpers/acoes_registro.js";
import { buscarNota } from "../../../helpers/buscas/nota.js";
import { buscarProduto, textoProduto } from "../../../helpers/buscas/produto.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../../helpers/buscas/financeiro.js";
import { itensMenu, ligarAcoes } from "../utils/acoes.js";
import { desenharParcelas, ligarParcelas, lerValor } from "./parcelas.js";

/*
 * Bem do CIAP (criar, editar e visualizar). A nota de compra preenche o formulário; a API confere tudo de novo (422 com
 * a lista dos problemas, 409 com o item repetido ou com o bem já usado em SPED). Na visualização, as parcelas e o menu
 * com o crédito, as parcelas e a baixa.
 */

const LISTAGEM = () => `${window.base_url || ""}/accounting/ciap`;
const TEXTOS = ["numero_nf", "item", "chave", "data_emissao", "data_entrada", "unidade", "total_parcelas"];
const VALORES = ["valor_icms", "valor_difal"];
const codigos = { produto: 0, fornecedor: 0, plano: 0, centro: 0, nota: 0, serie: 0 };
let alterado = false;
let registro = null;

const numeroCampo = (v, casas = 2, minimo = casas) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: minimo, maximumFractionDigits: casas, useGrouping: false });

function escolher(campo, codigo, texto) {
    codigos[campo] = Number(codigo) || 0;
    const $b = $(`#${campo}_texto`);
    $b.text(codigos[campo] ? texto : $b.data("vazio")).toggleClass("text-muted", !codigos[campo]).removeClass("is-invalid");
}

function mostrarParcela() {
    const total = (lerValor($("#valor_icms").val()) || 0) + (lerValor($("#valor_difal").val()) || 0);
    const n = Number($("#total_parcelas").val());
    $("#valor_parcela").text(total > 0 && n >= 1 && n <= 48 ? moeda(Math.floor(Math.round(total * 100) / n) / 100) : "—");
}

/** Preenche o formulário; campos ausentes ficam como estão. */
function preencher(d) {
    if (d.filial) {
        if (!$(`#filial option[value="${d.filial}"]`).length) $("#filial").append($("<option>").val(d.filial).text(d.empresa || `Empresa ${d.filial}`));
        $("#filial").val(String(d.filial));
    }
    TEXTOS.forEach((c) => { if (d[c] !== undefined) $(`#${c}`).val(d[c] || ""); });
    VALORES.forEach((c) => { if (d[c] !== undefined) $(`#${c}`).val(numeroCampo(d[c])); });
    if (d.quantidade !== undefined) $("#quantidade").val(numeroCampo(d.quantidade, 6, 0));
    if (d.creditar !== undefined) $("#creditar").prop("checked", d.creditar === "S");
    ["produto", "fornecedor", "plano", "centro"].forEach((c) => { if (d[c] !== undefined) escolher(c, d[c], `${d[c]} - ${d[`${c}_nome`] || ""}`); });
    ["nota", "serie"].forEach((c) => { if (d[c] !== undefined) codigos[c] = Number(d[c]) || 0; });
    mostrarParcela();
}

function lerDados() {
    const d = { ...codigos, filial: Number($("#filial").val()) || 0, quantidade: lerValor($("#quantidade").val()) || 0, creditar: $("#creditar").is(":checked") ? "S" : "N" };
    TEXTOS.forEach((c) => { d[c] = String($(`#${c}`).val() || "").trim(); });
    VALORES.forEach((c) => { d[c] = lerValor($(`#${c}`).val()) || 0; });
    d.numero_nf = Number(d.numero_nf.replace(/\D/g, "")) || 0;
    d.item = Number(d.item) || 0;
    d.total_parcelas = Number(d.total_parcelas) || 0;
    d.chave = d.chave.replace(/\D/g, "");
    return d;
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    const exigir = (ok, campo, texto) => { if (!ok) p.push({ campo, texto }); };
    exigir(d.filial, "#filial", "Empresa");
    exigir(d.fornecedor, "#fornecedor_texto", "Fornecedor");
    exigir(d.numero_nf, "#numero_nf", "Número da nota");
    exigir(d.item, "#item", "Item da nota");
    exigir(!d.chave || d.chave.length === 44, "#chave", "Chave de acesso com 44 números");
    exigir(d.data_emissao, "#data_emissao", "Data de emissão");
    exigir(d.data_entrada, "#data_entrada", "Data de entrada");
    exigir(!d.data_emissao || !d.data_entrada || d.data_entrada >= d.data_emissao, "#data_entrada", "Data de entrada a partir da emissão");
    exigir(d.produto, "#produto_texto", "Produto");
    exigir(d.quantidade > 0, "#quantidade", "Quantidade maior que zero");
    exigir(d.unidade, "#unidade", "Unidade");
    exigir(d.plano, "#plano_texto", "Plano financeiro");
    exigir(d.centro, "#centro_texto", "Centro de custo");
    exigir(d.valor_icms + d.valor_difal > 0, "#valor_icms", "ICMS da nota ou diferencial de alíquota");
    exigir(d.total_parcelas >= 1 && d.total_parcelas <= 48, "#total_parcelas", "Parcelas de 1 a 48");
    if (!p.length) return true;
    p.forEach((x) => $(x.campo).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map((x) => `<li>${escapar(x.texto)}</li>`).join("")}</ul>` })
        .then(() => $(p[0].campo).trigger("focus"));
    return false;
}

const BUSCAS = {
    produto: (campo) => buscarProduto({ titulo: "Produto do bem", ...campo, aoSelecionar: (r) => { campo.aoSelecionar(r, textoProduto(r)); if (r.unidade && !$("#unidade").val()) $("#unidade").val(r.unidade); } }),
    fornecedor: (campo) => buscarFornecedor({ titulo: "Fornecedor da nota", params: {}, ...campo, aoSelecionar: (r) => campo.aoSelecionar(r, textoFornecedor(r)) }),
    plano: (campo) => abrirBusca({ ...configBuscaPlanoFinanceiro({ titulo: "Conta do ativo", params: { tipo_conta: "A" } }), ...campo, aoSelecionar: (r) => campo.aoSelecionar(r, textoPlanoFinanceiro(r)) }),
    centro: (campo) => abrirBusca({ ...configBuscaCentroCusto(), ...campo, aoSelecionar: (r) => campo.aoSelecionar(r, textoCentroCusto(r)) }),
};

/** Escolhe a nota de compra e, se tiver mais de um item, o item; preenche o formulário. */
function preencherPelaNota() {
    const filial = $("#filial").val();
    buscarNota({
        titulo: "Nota de compra do bem",
        params: { cli_for: "F", ent_sai: "E", ...(filial ? { filial } : {}) },
        aoSelecionar: async (n) => {
            const r = await api_requisicao("GET", `/contabil_ciap/nota/${encodeURIComponent(n.codigo)}`);
            if (!r.ok) { avisarErroApi(r, "Não foi possível carregar a nota"); return; }
            const { itens, ...nota } = r.dados;
            const usar = (i) => { preencher({ ...nota, ...i }); alterado = true; };
            if (!itens.length) { Swal.fire({ icon: "info", title: "Nota sem produtos", text: "Escolha outra nota." }); return; }
            if (itens.length === 1) { usar(itens[0]); return; }
            const $m = janela(`Item da nota ${escapar(nota.numero_nf)}`, escapar(nota.fornecedor_nome), "modal-lg");
            $m.find(".modal-body").html(tabela([["Item"], ["Produto"], ["Quantidade", true], ["ICMS", true], [""]], itens.map((i, k) => `
                <tr><td>${i.item}</td><td>${escapar(i.produto_nome)}${i.patrimonio ? ' <span class="badge badge-info">Patrimônio</span>' : ""}</td><td class="text-right text-nowrap">${qtd(i.quantidade)} ${escapar(i.unidade)}</td>
                <td class="text-right text-nowrap grid-numero">${moeda(i.valor_icms)}</td><td class="text-right"><button type="button" class="btn btn-sm btn-primary" data-item="${k}">Usar</button></td></tr>`), ""));
            $m.on("click", "[data-item]", function () { usar(itens[Number($(this).data("item"))]); $m.modal("hide"); });
        },
    });
}

async function salvar(modo) {
    const d = lerDados();
    if (!validar(d)) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/contabil_ciap/${encodeURIComponent($("#id").val())}`, d) : await api_requisicao("POST", "/contabil_ciap/", d);
    if (!r.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        if (r.status === 409 && r.dados && r.dados.existente) {
            const abrir = await Swal.fire({ icon: "warning", title: "Item já cadastrado", text: r.mensagem, showCancelButton: true, confirmButtonText: "Abrir o bem", cancelButtonText: "Continuar aqui", confirmButtonColor: "#1e1d3f" });
            if (abrir.isConfirmed) { alterado = false; location.href = `${LISTAGEM()}/view/${encodeURIComponent(r.dados.existente)}`; }
            return;
        }
        avisarErroApi(r, "Não foi possível salvar o bem");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Bem atualizado." : "Bem cadastrado.", "Sucesso");
    setTimeout(() => (location.href = LISTAGEM()), 600);
}

async function carregar() {
    const r = await api_requisicao("GET", `/contabil_ciap/${encodeURIComponent($("#id").val())}`);
    if (!r.ok) {
        await avisarErroApi(r, "Bem não encontrado");
        location.href = LISTAGEM();
        return false;
    }
    registro = r.dados;
    preencher(registro);
    $("#titulo_codigo").text(registro.codigo_bem);
    $("#avisos_bem").toggleClass("d-none", !registro.avisos.length).html(registro.avisos.map((a) => `<div><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(a)}</div>`).join(""));
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        const opcoes = await api_requisicao("GET", "/contabil_ciap/opcoes");
        const empresas = opcoes.ok ? opcoes.dados.empresas : [];
        $("#filial").append($("<option>").val("").text("Escolha a empresa"), empresas.map((e) => $("<option>").val(e.valor).text(e.texto)));
        if (modo === "create") {
            if (empresas.length === 1) $("#filial").val(String(empresas[0].valor));
        } else {
            iniciarHistorico({ tabela: "prod_ciap", registroId: $("#id").val() });
            if (!await carregar()) return;
        }
        if (modo === "view") {
            const desenhar = () => { desenharParcelas(registro); $("#menu_bem").html(itensMenu(registro)); };
            const recarregar = async () => { if (await carregar()) desenhar(); };
            desenhar();
            ligarParcelas({ bem: () => registro, aoConcluir: recarregar });
            ligarAcoes("#menu_bem", { registro: () => registro, aoConcluir: recarregar });
            return;
        }
        // Com parcela em SPED entregue, o que mudaria o arquivo fica travado (a API também recusa)
        if (registro && registro.usadas > 0) {
            $("#filial, #numero_nf, #item, #data_entrada, #valor_icms, #valor_difal, #total_parcelas, #btn_nota, [data-busca=produto]").prop("disabled", true);
            $("#avisos_bem").removeClass("d-none").append('<div><i class="fas fa-lock mr-1"></i>O bem já tem parcela em SPED Fiscal entregue: empresa, produto, nota, entrada, valores e parcelas não mudam mais.</div>');
        }
        $("#btn_nota").on("click", preencherPelaNota);
        $(".campo-busca").on("click", function () {
            const campo = $(this).data("busca");
            BUSCAS[campo]({
                aoSelecionar: (r, texto) => { escolher(campo, r.codigo, texto); alterado = true; },
                aoLimpar: () => { escolher(campo, 0); alterado = true; },
                temValor: () => codigos[campo] > 0,
            });
        });
        $("#valor_icms, #valor_difal, #total_parcelas").on("input", mostrarParcela);
        $(".valor").on("change", function () { const v = lerValor(this.value); if (this.value.trim() && v >= 0) this.value = numeroCampo(v); });
        $("#form-ciap").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $(document).on("change input", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $(modo === "create" ? "#btn_nota" : "#fornecedor_texto").trigger("focus");
    });
}
