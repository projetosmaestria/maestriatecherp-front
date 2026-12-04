import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { janela, moeda, dataBr, escapar } from "../../../helpers/acoes_registro.js";
// Campos de busca (plano, centro, tipo de pagamento, fornecedor) compartilhados com as telas financeiras
import { campoBusca, ligarBuscas, valorCampo } from "../../issued_checks/utils/campos.js";
import { avisarProblemas } from "./acoes.js";

/*
 * Janela "Conciliar" (ConciliaCartao.pas do desktop) para os lançamentos selecionados:
 *   - cada lançamento mostra a taxa % e o líquido, editáveis (o que foi digitado por último manda, como no desktop);
 *   - data da conciliação, plano financeiro e centro de custo do crédito na conta, ou o plano/centro do título
 *     original (só quando o parâmetro "Permitir baixa múltipla" = N);
 *   - fornecedor, plano, centro, tipo de pagamento e empresa do título da taxa (pago na hora), pedidos só quando há taxa.
 * As escolhas ficam guardadas neste navegador para a próxima conciliação.
 */

const CHAVE = "cartoes_recebidos_conciliacao";
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const decimal = (v) => (v === "" || v === null || v === undefined ? NaN : Number(String(v).replace(/\./g, "").replace(",", ".")));
const casas2 = (v) => r2(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function lembrar() {
    try { return JSON.parse(localStorage.getItem(CHAVE) || "{}") || {}; } catch (e) { return {}; }
}
function guardar(escolhas) {
    try { localStorage.setItem(CHAVE, JSON.stringify(escolhas)); } catch (e) { /* armazenamento indisponível */ }
}

/** Taxa de um item a partir do que foi digitado (mesma conta da API: regras.calcularTaxa). */
export function calcularItem(bruto, { percentual, liquido }) {
    if (!Number.isNaN(liquido)) {
        if (liquido < 0 || liquido > bruto) return { erro: `O líquido deve ficar entre 0,00 e ${casas2(bruto)}.` };
        const taxa = r2(bruto - liquido);
        return { percentual: r2((taxa / bruto) * 100), taxa, liquido: r2(liquido) };
    }
    if (Number.isNaN(percentual) || percentual < 0 || percentual > 100) return { erro: "A taxa deve ficar entre 0 e 100%." };
    const taxa = r2((bruto * percentual) / 100);
    return { percentual: r2(percentual), taxa, liquido: r2(bruto - taxa) };
}

const linhaItem = (r) => `
    <tr data-codigo="${r.codigo}">
        <td>${r.codigo}</td>
        <td><div class="grid-titulo">${escapar(r.cartao_nome)}</div><div class="grid-subtitulo">${escapar(r.documento || r.nsu || "")}</div></td>
        <td class="text-nowrap">${dataBr(r.credito) || "—"}</td>
        <td class="text-right">${casas2(r.bruto)}</td>
        <td><input type="text" class="form-control form-control-sm text-right item-percentual" inputmode="decimal" value="${casas2(r.taxa)}" aria-label="Taxa % do lançamento ${r.codigo}"></td>
        <td class="text-right item-taxa text-danger">${casas2(r.valor_taxa)}</td>
        <td><input type="text" class="form-control form-control-sm text-right item-liquido" inputmode="decimal" value="${casas2(r.liquido)}" aria-label="Líquido do lançamento ${r.codigo}"></td>
    </tr>`;

function corpo(itens, opcoes, salvo) {
    const empresas = opcoes.empresas.map((e) => `<option value="${e.filial}"${Number(salvo.filial) === e.filial ? " selected" : ""}>${e.filial} - ${escapar(e.nome)}</option>`).join("");
    const campo = (id, rotulo, tipo, obrigatorio) => campoBusca(id, rotulo, { tipo, obrigatorio, valor: salvo[id]?.codigo || "", texto: salvo[id]?.texto || "" });
    return `
        <div class="table-responsive mb-3" style="max-height:40vh">
            <table class="table table-sm grid-padrao tabela-conciliacao mb-0">
                <thead><tr><th>Cód.</th><th>Cartão / documento</th><th>Crédito</th><th class="text-right">Bruto</th><th class="text-right">Taxa %</th><th class="text-right">Taxa R$</th><th class="text-right">Líquido</th></tr></thead>
                <tbody>${itens.map(linhaItem).join("")}</tbody>
                <tfoot><tr class="font-weight-bold"><td colspan="3">Total (${itens.length})</td><td class="text-right" id="cc_bruto"></td><td></td><td class="text-right text-danger" id="cc_taxa"></td><td class="text-right text-success" id="cc_liquido"></td></tr></tfoot>
            </table>
        </div>
        <div class="form-row">
            <div class="form-group col-sm-4">
                <label class="obrigatorio" for="cc_data">Data da conciliação</label>
                <input type="date" id="cc_data" class="form-control" value="${opcoes.hoje}">
            </div>
            <div class="form-group col-sm-8 d-flex align-items-end">
                ${opcoes.usar_titulo_original ? `<div class="custom-control custom-switch mb-2">
                    <input type="checkbox" class="custom-control-input" id="cc_usar_titulo"${salvo.usar_titulo ? " checked" : ""}>
                    <label class="custom-control-label" for="cc_usar_titulo">Usar o plano e o centro de custo do título original</label>
                </div>` : ""}
            </div>
        </div>
        <fieldset class="border rounded px-3 pt-2 mb-3" id="cc_credito">
            <legend class="w-auto px-1 small text-muted mb-0">Crédito do valor bruto na conta</legend>
            <div class="form-row">
                <div class="col-sm-6">${campo("cc_plano", "Plano financeiro", "plano", true)}</div>
                <div class="col-sm-6">${campo("cc_centro", "Centro de custo", "centro", false)}</div>
            </div>
        </fieldset>
        <fieldset class="border rounded px-3 pt-2" id="cc_taxa_pagar">
            <legend class="w-auto px-1 small text-muted mb-0">Título da taxa (lançado como pago)</legend>
            <div class="form-row">
                <div class="col-sm-6">${campo("cc_fornecedor", "Fornecedor (administradora)", "fornecedor", true)}</div>
                <div class="col-sm-6">${campo("cc_tipo", "Tipo de pagamento", "tipo", true)}</div>
                <div class="col-sm-6">${campo("cc_plano_taxa", "Plano financeiro da taxa", "plano", true)}</div>
                <div class="col-sm-6">${campo("cc_centro_taxa", "Centro de custo da taxa", "centro", false)}</div>
                <div class="form-group col-sm-6">
                    <label class="obrigatorio" for="cc_empresa">Empresa do título</label>
                    <select id="cc_empresa" class="form-control"><option value="">Escolha</option>${empresas}</select>
                </div>
            </div>
        </fieldset>
        <p class="ajuda mt-2 mb-0">Para cada lançamento: o valor bruto entra na conta na data escolhida e a taxa vira um título a pagar já pago. Para desfazer, use Estornar conciliação.</p>`;
}

/**
 * Abre a janela para os lançamentos selecionados (linhas da API). aoConcluir(resposta) roda depois de conciliar.
 */
export function abrirConciliacao({ itens, opcoes, aoConcluir }) {
    const salvo = lembrar();
    const $m = janela("Conciliar cartões recebidos", `${itens.length} lançamento(s) selecionado(s)`, "modal-xl");
    $m.find(".modal-body").html(corpo(itens, opcoes, salvo));
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="ac_confirmar"><i class="fas fa-check-double mr-1"></i> Conciliar</button>`);
    ligarBuscas($m);
    const porCodigo = new Map(itens.map((r) => [String(r.codigo), r]));
    // O que o usuário digitou em cada linha: { campo: "percentual" | "liquido", valor }
    const editados = new Map();

    const calculo = ($tr) => {
        const r = porCodigo.get(String($tr.data("codigo")));
        const e = editados.get(String(r.codigo));
        const pedido = !e ? { percentual: r.taxa, liquido: NaN }
            : e.campo === "liquido" ? { liquido: e.valor, percentual: NaN } : { percentual: e.valor, liquido: NaN };
        return { r, ...calcularItem(r.bruto, pedido) };
    };
    const atualizar = () => {
        const tot = { bruto: 0, taxa: 0, liquido: 0 };
        $m.find(".tabela-conciliacao tbody tr").each(function () {
            const c = calculo($(this));
            tot.bruto += c.r.bruto;
            if (c.erro) return;
            tot.taxa += c.taxa;
            tot.liquido += c.liquido;
        });
        $m.find("#cc_bruto").text(casas2(tot.bruto));
        $m.find("#cc_taxa").text(casas2(tot.taxa));
        $m.find("#cc_liquido").text(casas2(tot.liquido));
        // Sem taxa a pagar, os dados do título da taxa não são pedidos (a API também não cobra)
        $m.find("#cc_taxa_pagar").toggle(r2(tot.taxa) > 0);
        $m.find("#cc_credito").toggle(!$m.find("#cc_usar_titulo").is(":checked"));
    };
    $m.on("input", ".item-percentual, .item-liquido", function () {
        const $tr = $(this).closest("tr");
        const campo = $(this).hasClass("item-liquido") ? "liquido" : "percentual";
        editados.set(String($tr.data("codigo")), { campo, valor: decimal($(this).val()) });
        const c = calculo($tr);
        $(this).toggleClass("is-invalid", !!c.erro).attr("title", c.erro || "");
        if (!c.erro) {
            $tr.find(campo === "liquido" ? ".item-percentual" : ".item-liquido").val(casas2(campo === "liquido" ? c.percentual : c.liquido)).removeClass("is-invalid");
            $tr.find(".item-taxa").text(casas2(c.taxa));
        }
        atualizar();
    });
    $m.on("change", ".item-percentual, .item-liquido", function () {
        const v = decimal($(this).val());
        if (!Number.isNaN(v) && !$(this).hasClass("is-invalid")) $(this).val(casas2(v));
    });
    $m.on("change", "#cc_usar_titulo", atualizar);
    $m.on("change input", "select, input[type=date]", function () { $(this).removeClass("is-invalid"); });
    atualizar();

    $m.on("click", "#ac_confirmar", async () => {
        const linhas = $m.find(".tabela-conciliacao tbody tr").map(function () { return calculo($(this)); }).get();
        if (linhas.some((c) => c.erro)) { toastr["warning"]("Corrija a taxa ou o líquido marcados em vermelho."); return; }
        const usarTitulo = $m.find("#cc_usar_titulo").is(":checked");
        const comTaxa = linhas.some((c) => c.taxa > 0);
        const faltam = [];
        const exigir = (id, rotulo) => {
            const vazio = !valorCampo($m, id) && !$m.find(`select#${id}`).val();
            $m.find(`#${id}_texto, select#${id}`).toggleClass("is-invalid", vazio);
            if (vazio) faltam.push(rotulo);
        };
        if (!$m.find("#cc_data").val()) faltam.push("data da conciliação");
        if (!usarTitulo) exigir("cc_plano", "plano financeiro");
        if (comTaxa) {
            exigir("cc_fornecedor", "fornecedor da taxa");
            exigir("cc_tipo", "tipo de pagamento");
            exigir("cc_plano_taxa", "plano financeiro da taxa");
            exigir("cc_empresa", "empresa do título");
        }
        if (faltam.length) { toastr["warning"](`Preencha: ${faltam.join(", ")}.`); return; }

        const texto = (id) => ({ codigo: valorCampo($m, id), texto: $m.find(`#${id}_texto`).val() });
        guardar({
            usar_titulo: usarTitulo, cc_plano: texto("cc_plano"), cc_centro: texto("cc_centro"), cc_fornecedor: texto("cc_fornecedor"),
            cc_tipo: texto("cc_tipo"), cc_plano_taxa: texto("cc_plano_taxa"), cc_centro_taxa: texto("cc_centro_taxa"), filial: $m.find("#cc_empresa").val(),
        });
        const corpoPedido = {
            data: $m.find("#cc_data").val(),
            usar_titulo: usarTitulo ? "S" : "N",
            plano: usarTitulo ? 0 : valorCampo($m, "cc_plano"),
            centro: usarTitulo ? 0 : valorCampo($m, "cc_centro"),
            itens: linhas.map((c) => {
                const e = editados.get(String(c.r.codigo));
                if (!e) return { codigo: c.r.codigo };
                return e.campo === "liquido" ? { codigo: c.r.codigo, liquido: c.liquido } : { codigo: c.r.codigo, percentual: c.percentual };
            }),
            pagamento: comTaxa ? {
                fornecedor: valorCampo($m, "cc_fornecedor"), plano: valorCampo($m, "cc_plano_taxa"), centro: valorCampo($m, "cc_centro_taxa"),
                tipo_pagamento: valorCampo($m, "cc_tipo"), filial: Number($m.find("#cc_empresa").val()) || 0,
            } : {},
        };
        const ok = await Swal.fire({
            icon: "question", title: "Conciliar os lançamentos?",
            html: `${linhas.length} lançamento(s) em ${dataBr(corpoPedido.data)}: entram <b>${moeda(linhas.reduce((s, c) => s + c.r.bruto, 0))}</b> na conta`
                + `${comTaxa ? ` e é lançado o pagamento de <b>${moeda(linhas.reduce((s, c) => s + c.taxa, 0))}</b> de taxas` : ""}.`,
            showCancelButton: true, confirmButtonText: "Conciliar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        });
        if (!ok.isConfirmed) return;

        const $b = $m.find("#ac_confirmar");
        const original = $b.html();
        $b.prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Conciliando...');
        const r = await api_requisicao("POST", "/cartoes_recebidos/conciliar", corpoPedido);
        $b.prop("disabled", false).html(original);
        if (!r.ok) { avisarProblemas(r, "Nenhum lançamento foi conciliado"); return; }
        $m.modal("hide");
        const t = r.dados.totais || {};
        Swal.fire({
            icon: "success", title: r.dados.message,
            html: `Bruto ${moeda(t.bruto)} · taxas ${moeda(t.taxa)} · líquido <b>${moeda(t.liquido)}</b>`, confirmButtonColor: "#3d5170",
        });
        aoConcluir(r.dados);
    });
}
