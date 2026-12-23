import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";
import { abrirBuscaCampo, codigoNome } from "./buscas.js";
import { iniciarCampoProjuris, preencherProjuris, valorProjuris } from "../../../helpers/projuris_campo.js";
import { iniciarCobrancaRegistrada, cobrancaPendente } from "./cobranca_registrada.js";
import { iniciarLink, preencherLink, valorLink, pendentesLink } from "./link_pagamento.js";
import { iniciarBbpay, preencherBbpay, valorBbpay, pendentesBbpay } from "./bbpay.js";

let alterado = false;

// Espécie na Nextop: o cartão só aparece com a Nextop ligada em alguma empresa liberada ao usuário (GET /nextop/ativa)
async function iniciarNextop() {
    const ativa = await fetch(api_url + "/nextop/ativa", { headers })
        .then((r) => (r.ok ? r.json() : { ativa: false }))
        .then((d) => !!(d && d.ativa))
        .catch(() => false);
    $("#card_nextop").prop("hidden", !ativa);
}

const MOMENTOS = ["juros", "multa", "desconto"];
// Campos de busca (código no hidden + texto exibido) e o nome devolvido pela API para montar o texto
const BUSCAS = {
    filial: "nome_filial",
    conta: "nome_conta",
    conta_dinheiro: "nome_conta_dinheiro",
    conta_cartao: "nome_conta_cartao",
    ...Object.fromEntries(MOMENTOS.flatMap((m) => [
        [`plano_financeiro_${m}_id`, `nome_plano_financeiro_${m}`],
        [`centro_custo_${m}_id`, `nome_centro_custo_${m}`],
        [`tipo_pagamento_${m}_id`, `nome_tipo_pagamento_${m}`],
        [`conta_corrente_${m}_id`, `nome_conta_corrente_${m}`],
    ])),
};
const MARCACOES = ["dinheiro", "cheque", "cartao", "cobranca", "movimento_conta", "usa_pag_rec_antecipado", "considerar_apenas_dias_uteis", "no_site", "integracao_forca_vendas"];
const NUMEROS = ["juros", "multa", "acrescimo", "tarifa_bancaria"];
const TEXTOS = ["nome", "codigo_externo", "tipo_recebimento_xml", "tipo_juros", "tipo_dias_compensacao", "dias_multa", "dias_para_compensacao"];

function urlBase() {
    return window.base_url || "";
}

// "1.234,56" / "0,3333" / "0.5" -> número; vazio -> 0; texto inválido -> NaN
function lerNumero(campo) {
    let texto = String($("#" + campo).val() ?? "").trim();
    if (texto.includes(",")) texto = texto.replace(/\./g, "").replace(",", ".");
    return texto === "" ? 0 : Number(texto);
}

function mostrarNumero(campo, valor) {
    const casas = Number($("#" + campo).data("casas")) || 2;
    $("#" + campo).val((Number(valor) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas === 4 ? 2 : casas, maximumFractionDigits: casas }));
}

function coletar() {
    const dados = {};
    TEXTOS.forEach((campo) => (dados[campo] = String($("#" + campo).val() ?? "").trim()));
    Object.keys(BUSCAS).forEach((campo) => (dados[campo] = $("#" + campo).val() || ""));
    MARCACOES.forEach((campo) => (dados[campo] = $("#" + campo).is(":checked") ? "S" : "N"));
    NUMEROS.forEach((campo) => (dados[campo] = lerNumero(campo)));
    dados.ativo = $("#ativo").is(":checked") ? "S" : "N";
    // Conta de dinheiro/cartão só vale com a espécie marcada (o desktop grava 0 para "sem conta")
    if (dados.dinheiro !== "S") dados.conta_dinheiro = "";
    if (dados.cartao !== "S") dados.conta_cartao = "";
    // Tipo de pagamento do ProJuris: só com a integração ligada (campo visível)
    const projuris = valorProjuris();
    if (projuris !== undefined) dados.projuris_id = projuris;
    // Sem a Nextop o campo fica oculto e não vai (a API mantém o que está gravado)
    if (!$("#card_nextop").prop("hidden")) dados.especie_nextop = $("#especie_nextop").val() || "99";
    // Link de pagamento (MaestriaTech Pagamentos): idem
    const link = valorLink();
    if (link) dados.link_pagamento = link;
    // BB Pay: idem
    const bbpay = valorBbpay();
    if (bbpay) dados.bbpay = bbpay;
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = [];
    const exigir = (ok, campo, texto) => { if (!ok) pendentes.push({ campo, texto }); };

    exigir(d.nome, "#nome", "Nome");
    exigir(d.filial, "#filial-texto", "Empresa / Filial");
    exigir(d.tipo_recebimento_xml, "#tipo_recebimento_xml", "Forma de pagamento na NF-e");
    exigir(d.conta, "#conta-texto", "Conta movimento");
    exigir(!Number.isNaN(d.juros) && d.juros >= 0 && d.juros <= 9.9999, "#juros", "% de juros ao dia (de 0 a 9,9999)");
    exigir(!Number.isNaN(d.multa) && d.multa >= 0 && d.multa <= 9.9999, "#multa", "% de multa (de 0 a 9,9999)");
    exigir(!Number.isNaN(d.acrescimo) && d.acrescimo >= 0, "#acrescimo", "Acréscimo (R$)");
    exigir(!Number.isNaN(d.tarifa_bancaria) && d.tarifa_bancaria >= 0, "#tarifa_bancaria", "Tarifa bancária (R$)");
    exigir(/^\d{0,3}$/.test(d.dias_multa), "#dias_multa", "Dias para multa (número inteiro)");
    exigir(/^\d{0,4}$/.test(d.dias_para_compensacao), "#dias_para_compensacao", "Dias para compensação (número inteiro)");
    pendentes.push(...pendentesLink(), ...pendentesBbpay());
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    // Campo dentro de seção recolhida: abre a seção para o usuário ver
    $(pendentes[0].campo).closest(".collapse").collapse("show");
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;
    // O quadro "Cobrança registrada" tem gravação própria: avisa antes de sair da tela sem gravá-lo
    if (cobrancaPendente()) {
        const r = await Swal.fire({
            icon: "warning", title: "Cobrança registrada não gravada",
            text: "O quadro \"Cobrança registrada\" tem alterações que não são gravadas pelo Salvar do tipo. Use \"Gravar cobrança registrada\" no quadro, ou salve o tipo e descarte essas alterações.",
            showCancelButton: true, confirmButtonText: "Salvar o tipo e descartar", cancelButtonText: "Voltar ao quadro", confirmButtonColor: "#1e1d3f",
        });
        if (!r.isConfirmed) {
            $("#secao_cobranca_registrada").collapse("show");
            document.getElementById("card_cobranca_registrada")?.scrollIntoView({ behavior: "smooth", block: "start" });
            return;
        }
    }

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/tipo_recebimento/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/tipo_recebimento/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar o tipo de pagamento/recebimento");
        return;
    }
    alterado = false;
    const id = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Tipo de pagamento/recebimento atualizado." : `Tipo de pagamento/recebimento ${id} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/financial/receipt_type/view/" + id), 600);
}

// Contas de dinheiro e cartão só aparecem com a espécie marcada
function atualizarEspecies() {
    $("#grupo_conta_dinheiro").toggleClass("d-none", !$("#dinheiro").is(":checked"));
    $("#grupo_conta_cartao").toggleClass("d-none", !$("#cartao").is(":checked"));
}

function preencher(r) {
    TEXTOS.forEach((campo) => $("#" + campo).val(r[campo] ?? ""));
    // Código inválido gravado pelo desktop (ex.: "< ") fica sem seleção para o usuário escolher
    if ($("#tipo_recebimento_xml").val() === null) $("#tipo_recebimento_xml").val("");
    if ($("#tipo_juros").val() === null) $("#tipo_juros").val("S");
    if ($("#tipo_dias_compensacao").val() === null) $("#tipo_dias_compensacao").val("U");
    Object.entries(BUSCAS).forEach(([campo, nome]) => {
        const codigo = Number(r[campo]) ? r[campo] : "";
        $("#" + campo).val(codigo);
        $("#" + campo + "-texto").text(codigoNome(codigo, r[nome]));
    });
    MARCACOES.forEach((campo) => $("#" + campo).prop("checked", r[campo] === "S"));
    NUMEROS.forEach((campo) => mostrarNumero(campo, r[campo]));
    $("#ativo").prop("checked", r.ativo !== "N");
    preencherProjuris(r.projuris_id);
    $("#especie_nextop").val(String(Number(r.especie_nextop) || 99));
    preencherLink(r.link_pagamento);
    preencherBbpay(r.bbpay);
    atualizarEspecies();
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/tipo_recebimento/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Tipo de pagamento/recebimento não encontrado." }, "Tipo de pagamento/recebimento não disponível");
        location.href = urlBase() + "/financial/receipt_type";
        return false;
    }
    preencher(resultado.dados);
    return true;
}

function valoresPadrao() {
    preencher({
        tipo_juros: "S", tipo_dias_compensacao: "U", dias_multa: 0, dias_para_compensacao: 0,
        juros: 0, multa: 0, acrescimo: 0, tarifa_bancaria: 0, movimento_conta: "S", cobranca: "S", ativo: "S",
    });
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo === "create") {
            valoresPadrao();
        } else {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "tip_rece", registroId: $("#id").val() });
        }
        iniciarCampoProjuris({ lista: "tipos_pagamento", modo });
        iniciarNextop();
        iniciarLink();
        iniciarBbpay();
        iniciarCobrancaRegistrada($("#id").val());
        if (modo === "view") return;

        $(".especie").on("change", atualizarEspecies);
        $("#form-cadastro").on("click", ".campo-busca", function () {
            abrirBuscaCampo($(this).data("campo"), () => (alterado = true));
        });
        $("#form-cadastro").on("keydown", "span.campo-busca", function (e) {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                abrirBuscaCampo($(this).data("campo"), () => (alterado = true));
            }
        });
        $(".numero").on("blur", function () {
            const valor = lerNumero(this.id);
            if (!Number.isNaN(valor)) mostrarNumero(this.id, valor);
        });

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        // Os campos do quadro "Cobrança registrada" têm gravação e aviso próprios (cobranca_registrada.js)
        $("#form-cadastro").on("input change", "input, select", function () { if (!$(this).hasClass("cr-campo")) alterado = true; });
        $("#ativo").on("change", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#nome").trigger("focus");
    });
}
