import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { lerNumero, formatarNumero } from "../../../general/products/form/numeros.js";
import { mesBr } from "../utils/acoes.js";

/*
 * Lançamento da importação ou da antecipação (RS): dados da importação, mês do crédito e valores de cada item. A nota e os
 * itens vêm da inclusão e não mudam aqui. O mês do débito sai da entrada (antecipação) ou do desembaraço (importação); a
 * API calcula os meses e confere tudo de novo.
 */

const LISTAGEM = () => `${window.base_url || ""}/accounting/icms_rs`;
const AJUDA_FORMA = {
    PAGAMENTO_FATO_GERADOR: "Pago no desembaraço da carga. O arquivo leva a guia e lança o pagamento no mês em que ela foi paga.",
    SISTEMA_ESPECIAL: "Prazo do sistema especial de pagamento: o débito é pago na apuração e o crédito vem no mês seguinte.",
    COMPENSACAO_SALDO: "Pago com saldo credor, com autorização da Receita Estadual.",
};
const GUIA = { guia_tipo: "Tipo da guia", guia_numero: "Número da guia", guia_valor: "Valor da guia", guia_vencimento: "Vencimento da guia", guia_pagamento: "Pagamento da guia" };
let registro = null;
let leitura = false;
let alterado = false;
let creditoManual = false; // o usuário escolheu um mês diferente do sugerido

const importacao = () => registro.tipo === "IMPORTACAO";
const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
const mesSeguinte = (mes) => { const [a, m] = mes.split("-").map(Number); return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`; };

/** Meses do débito e do crédito, pela mesma regra da API. */
function mesesSugeridos() {
    const entrada = String(registro.entrada || "").slice(0, 7);
    if (!importacao()) return { debito: entrada, credito: entrada ? mesSeguinte(entrada) : "" };
    const debito = String($("#data_desembaraco").val() || "").slice(0, 7);
    if (!debito) return { debito: "", credito: "" };
    const depois = mesSeguinte(debito);
    return { debito, credito: $("#forma_pagamento").val() === "SISTEMA_ESPECIAL" && depois > entrada ? depois : entrada };
}

function atualizarMeses() {
    const s = mesesSugeridos();
    $("#mes_debito").val(s.debito);
    if (!creditoManual) $("#mes_credito").val(totais().credito > 0 ? s.credito : "");
    $("#ajuda_credito").text(s.credito ? `Sugerido: ${mesBr(s.credito)}. Confira com o contador antes de mudar.` : "");
}

function atualizarForma() {
    const forma = $("#forma_pagamento").val();
    $("#ajuda_forma").text(AJUDA_FORMA[forma] || "");
    $("#grupo_guia").toggleClass("d-none", forma !== "PAGAMENTO_FATO_GERADOR");
    $("#grupo_autorizacao").toggleClass("d-none", forma !== "COMPENSACAO_SALDO");
}

/* ------------------------------------------------------------------ itens */

const campoItem = (i, nome, rotulo, valor) => `<div class="form-group col-6 col-md-4 mb-1"><label for="item_${i.item}_${nome}">${rotulo}</label>
    <input type="text" class="form-control text-right" id="item_${i.item}_${nome}" data-campo="${nome}" inputmode="decimal" autocomplete="off" value="${formatarNumero(valor)}"${leitura ? " disabled" : ""}></div>`;

function desenharItens() {
    $("#lista_itens").html(registro.itens.map((i) => `
        <div class="border rounded p-2 mb-2 item-nota" data-item="${i.item}">
            <div class="grid-titulo">${escapar(i.produto_nome)}</div>
            <div class="grid-subtitulo mb-2">Item ${i.item} · código ${i.produto} · base ${moeda(i.base)} · ICMS da nota ${moeda(i.icms)} (${formatarNumero(i.aliquota, 2, 0)}%)</div>
            <div class="form-row">
                ${importacao() ? "" : campoItem(i, "aliquota_interna", "Alíquota interna (%)", i.aliquota_interna)}
                ${campoItem(i, "valor_debito", "Débito", i.valor_debito)}
                ${campoItem(i, "valor_credito", "Crédito", i.valor_credito)}
            </div>
        </div>`).join(""));
}

const valorDo = ($item, campo) => lerNumero($item.find(`[data-campo="${campo}"]`).val());
const lerItens = () => $(".item-nota").toArray().map((el) => {
    const $i = $(el);
    return { item: Number($i.data("item")), ...(importacao() ? {} : { aliquota_interna: valorDo($i, "aliquota_interna") }), valor_debito: valorDo($i, "valor_debito"), valor_credito: valorDo($i, "valor_credito") };
});
function totais() {
    const soma = (campo) => r2(lerItens().reduce((s, i) => s + (i[campo] || 0), 0));
    return { debito: soma("valor_debito"), credito: soma("valor_credito") };
}
function mostrarTotais() {
    const t = totais();
    $("#totais_itens").html(`<span>Débito: <b>${moeda(t.debito)}</b></span><span>Crédito: <b>${moeda(t.credito)}</b></span>`);
}

/** Alíquota muda o débito; o crédito acompanha o débito enquanto os dois forem iguais. */
function recalcularItem($campo) {
    const $item = $campo.closest(".item-nota");
    const i = registro.itens.find((x) => x.item === Number($item.data("item")));
    const nome = $campo.data("campo");
    const antes = $item.data("debito") ?? i.valor_debito;
    if (nome === "aliquota_interna") {
        const interna = lerNumero($campo.val());
        if (interna > 0 && interna < 100) $item.find('[data-campo="valor_debito"]').val(formatarNumero(Math.max(0, r2(r2((i.base * interna) / 100) - i.icms))));
    }
    const debito = valorDo($item, "valor_debito");
    if (nome !== "valor_credito" && debito >= 0) {
        if (valorDo($item, "valor_credito") === antes) $item.find('[data-campo="valor_credito"]').val(formatarNumero(debito));
        $item.data("debito", debito);
    }
    mostrarTotais();
    atualizarMeses();
}

/* ------------------------------------------------------------------ gravação */

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const falta = (campo, texto) => pendentes.push({ campo, texto });
    const forma = $("#forma_pagamento").val();
    if (importacao()) {
        if (!$("#data_desembaraco").val()) falta("#data_desembaraco", "Data do desembaraço");
        if (!forma) falta("#forma_pagamento", "Forma de pagamento");
        // A guia pode ficar para depois, mas incompleta não é aceita
        const preenchidos = Object.keys(GUIA).filter((c) => c !== "guia_tipo" && $(`#${c}`).val().trim());
        if (forma === "PAGAMENTO_FATO_GERADOR" && preenchidos.length) {
            Object.entries(GUIA).forEach(([c, texto]) => { if (!$(`#${c}`).val().trim() || (c === "guia_valor" && !(lerNumero($("#guia_valor").val()) > 0))) falta(`#${c}`, texto); });
        }
        if (forma === "COMPENSACAO_SALDO" && /\D/.test($("#autorizacao").val().trim())) falta("#autorizacao", "Número da autorização só com algarismos");
    }
    lerItens().forEach((i) => {
        const id = (campo) => `#item_${i.item}_${campo}`;
        if (!importacao() && !(i.aliquota_interna > 0 && i.aliquota_interna < 100)) falta(id("aliquota_interna"), `Item ${i.item}: alíquota interna`);
        if (!(i.valor_debito >= 0)) falta(id("valor_debito"), `Item ${i.item}: débito`);
        if (!(i.valor_credito >= 0)) falta(id("valor_credito"), `Item ${i.item}: crédito`);
        else if (i.valor_credito > i.valor_debito) falta(id("valor_credito"), `Item ${i.item}: o crédito não pode passar do débito`);
    });
    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` })
        .then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    const corpo = { mes_credito: creditoManual ? $("#mes_credito").val() : "", observacao: $("#observacao").val().trim(), itens: lerItens() };
    if (importacao()) {
        const temGuia = $("#guia_numero").val().trim();
        Object.assign(corpo, {
            data_desembaraco: $("#data_desembaraco").val(), forma_pagamento: $("#forma_pagamento").val(), autorizacao: $("#autorizacao").val().trim(),
            guia: temGuia ? { tipo: $("#guia_tipo").val(), numero: temGuia, valor: lerNumero($("#guia_valor").val()), vencimento: $("#guia_vencimento").val(), pagamento: $("#guia_pagamento").val() } : {},
        });
    }
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const r = await api_requisicao("PUT", `/contabil_icms_rs/${encodeURIComponent($("#id").val())}`, corpo);
    if (!r.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(r, "Não foi possível salvar o lançamento");
        return;
    }
    alterado = false;
    // Mês já transmitido: o aviso precisa ser lido antes de sair da página
    if (/transmitido/.test(r.dados.message)) await Swal.fire({ icon: "info", title: "Lançamento gravado", text: r.dados.message.replace("Lançamento gravado. ", ""), confirmButtonText: "Entendi", confirmButtonColor: "#1e1d3f" });
    else toastr["success"](escapar(r.dados.message));
    setTimeout(() => (location.href = LISTAGEM()), 500);
}

/* ------------------------------------------------------------------ carga */

function preencher(opcoes) {
    const lista = ($s, itens) => $s.empty().append(itens.map((o) => $("<option>").val(o.valor).text(o.texto)));
    const info = (rotulo, valor, coluna = "col-6 col-md-4 col-xl-2") => `<div class="${coluna} mb-3"><div class="grid-subtitulo">${rotulo}</div><div>${valor || "-"}</div></div>`;
    $("#titulo_tipo").text(importacao() ? "ICMS da importação (RS)" : "Antecipação do ICMS (RS)");
    $("#titulo_nota").text(`NF ${registro.numero || registro.nota}`);
    $("#dados_nota").html(info("Fornecedor", `${escapar(registro.participante)}${registro.uf ? ` (${escapar(registro.uf)})` : ""}`, "col-12 col-md-8 col-xl-4") + info("Empresa", escapar(registro.empresa), "col-12 col-md-4 col-xl-4")
        + info("Entrada", dataBr(registro.entrada)) + info("Total da nota", moeda(registro.total_nota)));
    if (registro.transmitidos.length) $("#aviso_transmitido").removeClass("d-none").html(`<i class="fas fa-exclamation-triangle mr-1"></i>O SPED Fiscal de ${escapar(registro.transmitidos.map(mesBr).join(" e "))} já foi transmitido. Se mudar o lançamento, gere e envie o arquivo substituto.`);
    if (importacao()) {
        $("#card_importacao").removeClass("d-none");
        lista($("#forma_pagamento"), opcoes.formas);
        lista($("#guia_tipo"), opcoes.guias);
        $("#data_desembaraco").val(registro.desembaraco).attr("max", registro.entrada);
        $("#forma_pagamento").val(registro.forma);
        ["guia_numero", "guia_vencimento", "guia_pagamento", "autorizacao"].forEach((c) => $(`#${c}`).val(registro[c] || ""));
        $("#guia_tipo").val(registro.guia_tipo || opcoes.guias[0].valor);
        $("#guia_valor").val(registro.guia_valor ? formatarNumero(registro.guia_valor) : "");
        atualizarForma();
    }
    $("#observacao").val(registro.observacao);
    $("#ajuda_debito").text(importacao() ? "O mês do desembaraço." : "O mês da entrada da nota.");
    $("#ajuda_itens").text(importacao() ? "Valores da nota. Reduza o crédito do item que não dá direito a ele." : "Débito: base da nota pela alíquota interna do produto, menos o ICMS da nota. Confira a alíquota de cada item.");
    desenharItens();
    mostrarTotais();
    creditoManual = !!registro.mes_credito && registro.mes_credito !== registro.credito_sugerido;
    atualizarMeses();
    if (leitura || creditoManual) $("#mes_credito").val(registro.mes_credito || "");
}

export function iniciarFormulario(modo) {
    leitura = modo === "view";
    $(async function () {
        iniciarHistorico({ tabela: "sped_icms_rs", registroId: $("#id").val() });
        const [r, o] = await Promise.all([api_requisicao("GET", `/contabil_icms_rs/${encodeURIComponent($("#id").val())}`), api_requisicao("GET", "/contabil_icms_rs/opcoes")]);
        if (!r.ok || !o.ok) {
            await avisarErroApi(r.ok ? o : r, "Não foi possível abrir o lançamento");
            location.href = LISTAGEM();
            return;
        }
        registro = r.dados;
        preencher(o.dados);
        if (leitura) return;

        $("#lista_itens").on("input", "input", function () { recalcularItem($(this)); });
        $("#lista_itens").on("blur", "input", function () {
            const v = lerNumero($(this).val());
            if (v >= 0) $(this).val(formatarNumero(v));
        });
        $("#guia_valor").on("blur", function () { const v = lerNumero($(this).val()); if (v > 0) $(this).val(formatarNumero(v)); });
        $("#forma_pagamento").on("change", () => { atualizarForma(); atualizarMeses(); });
        $("#data_desembaraco").on("change", atualizarMeses);
        $("#mes_credito").on("change", function () { creditoManual = !!$(this).val() && $(this).val() !== mesesSugeridos().credito; atualizarMeses(); });
        $("#form-icms-rs").on("input change", () => (alterado = true));
        $(document).on("change input", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $(importacao() ? "#data_desembaraco" : "#mes_credito").trigger("focus");
    });
}
