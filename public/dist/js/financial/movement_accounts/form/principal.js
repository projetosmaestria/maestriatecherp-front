import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { ModalFilial, ModalBancos, ModalConciliadora, ModalVinculo } from "./buscas.js";
import { preencherConciliadora, dadosConciliadora, carregarCartoes, pendenciasCartoes, salvarCartoes } from "./conciliadora.js";
import { carregarCheque, salvarCheque } from "./cheque.js";
import { iniciarCampoProjuris, preencherProjuris, valorProjuris, problemaProjuris } from "../../../helpers/projuris_campo.js";

const urlBase = () => window.base_url || "";

// Campos do cadastro do desktop (CadConta): vínculos com busca, interruptores S/N e textos/números
const VINCULOS = ["plano_financeiro_pix_id", "centro_custo_pix_id", "conta_contabil_id", "historico_recebimento_id", "historico_pagamento_id"];
const INTERRUPTORES = ["pix", "valor_automatico", "tef", "gerar_bi"];
const TEXTOS = ["codigo_carteira", "codigo_convenio", "ofx_banco", "ofx_agencia", "ofx_conta", "chave_pix"];
const ROTULOS = {
    plano_financeiro_pix_id: "Plano financeiro do Pix", centro_custo_pix_id: "Centro de custo do Pix",
};

let alterado = false;
let salvando = false;
let original = { tipo: "", temCartoes: false };

function formatarMoeda(valor) {
    const num = Number(valor);
    if (isNaN(num)) return "R$ 0,00";
    return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function atualizarVisibilidadeBancaria() {
    const tipo = $("#tipo_conta").val();
    const isBancaria = tipo === "B";
    // Conta bancária: banco, agência e conta obrigatórios (regra do desktop, conferida também pela API)
    $("#rotulo_banco, #rotulo_agencia, #rotulo_conta").toggleClass("obrigatorio", isBancaria);
    if (isBancaria) $("#secao_dados_bancarios").show();
    // Limite só para conta bancária (o desktop só habilita o campo nela; a API grava 0 nas demais)
    $("#grupo_limite").toggle(isBancaria);
}

function atualizarPix() {
    const pix = $("#pix").is(":checked");
    $("#pix_campos").toggle(pix);
    $("#rotulo_plano_financeiro_pix_id, #rotulo_centro_custo_pix_id").toggleClass("obrigatorio", pix);
    $("#pix_resumo").text(pix ? "(movimenta Pix)" : "");
}

/** Campos do desktop vindos de GET /contas_movimento/:id. */
function preencherDesktop(conta, modo) {
    const descricoes = conta.desktop_descricoes || {};
    for (const campo of VINCULOS) {
        const codigo = Number(conta[campo]) || 0;
        $("#" + campo).val(codigo > 0 ? codigo : "");
        $("#" + campo + "-texto").text(codigo > 0 ? descricoes[campo] || String(codigo) : "");
    }
    for (const campo of INTERRUPTORES) $("#" + campo).prop("checked", conta[campo] === "S");
    for (const campo of TEXTOS) $("#" + campo).val(conta[campo] || "");
    $("#tipo_carteira").val(conta.tipo_carteira === "SR" ? "SR" : "RG");
    $("#limite").val(Number(conta.limite) ? Number(conta.limite).toFixed(2) : "");
    $("#nextop_id").val(Number(conta.nextop_id) || "");
    $("#id_interna").val(Number(conta.id_interna) || "");
    preencherProjuris(conta.projuris_id);
    atualizarPix();

    original = { tipo: conta.tipo_conta || "", temCartoes: !!conta.tem_cartoes };
    if (modo !== "edit") return;
    // Como o desktop: tipo de recebimento com cobrança homologada trava os dados da cobrança
    const h = conta.cobranca_homologada;
    if (h) {
        $("#tipo_conta, #agencia, #conta, #codigo_carteira, #codigo_convenio, #tipo_carteira, #banco-buscar").prop("disabled", true);
        $("#banco-texto").addClass("bloqueado");
        document.getElementById("tipo_carteira").dispatchEvent(new Event("change"));
        $("#aviso_homologacao").removeClass("d-none").html(
            `<i class="fas fa-lock mr-1"></i> O tipo de pagamento/recebimento <b>${String(h.codigo)} - ${$("<span>").text(h.nome || "").html()}</b> usa esta conta e já teve a cobrança homologada no banco: tipo, banco, agência, conta, carteira e convênio não podem ser alterados.`);
    } else if (original.tipo === "B" && original.temCartoes) {
        // Conta bancária com cartões não muda de tipo
        $("#tipo_conta option").not("[value=B]").prop("disabled", true);
        $("#tipo_conta").closest(".form-group").append('<small class="ajuda d-block">A conta tem cartões cadastrados: o tipo não pode deixar de ser Bancária.</small>');
    }
}

async function carregarDados(id, modo) {
    try {
        const conta = await api_get_id("/contas_movimento/", id);
        if (!conta) return;

        const isAtiva = conta.ativa === "S" || conta.ativo === "S" || conta.ativa === true;
        $("#ativo").prop("checked", isAtiva);

        $("#codigo").val(conta.codigo || id);
        $("#nome").val(conta.nome || "");
        $("#tipo_conta").val(conta.tipo_conta || "").trigger("change");

        $("#saldo_sistema").val(formatarMoeda(conta.saldo_sistema));
        $("#saldo_conciliado").val(formatarMoeda(conta.saldo_conciliado));

        if (conta.filial) {
            const filialCod = typeof conta.filial === "object" ? conta.filial.codigo : conta.filial;
            const filialNome = typeof conta.filial === "object" 
                ? (conta.filial.razao_social || conta.filial.nome_fantasia || conta.filial.nome_reduz)
                : "";
            $("#filial_id").val(filialCod);
            $("#filial-texto").text(filialNome ? `${filialCod} / ${filialNome}` : filialCod);
        }

        if (conta.banco) {
            const bancoCod = typeof conta.banco === "object" ? conta.banco.codigo : conta.banco;
            const bancoNome = typeof conta.banco === "object" ? conta.banco.nome : "";
            $("#banco_id").val(bancoCod);
            $("#banco-texto").text(bancoNome ? `${bancoCod} / ${bancoNome}` : bancoCod);
        }

        $("#agencia").val(conta.agencia || "");
        $("#conta").val(conta.conta || "");
        $("#titular").val(conta.titular || "");

        preencherConciliadora(conta);
        preencherDesktop(conta, modo);
        const filialCodigo = conta.filial && typeof conta.filial === "object" ? conta.filial.codigo : conta.filial;
        carregarCartoes(id, filialCodigo, modo === "view");

        if (modo === "view") {
            $("input, select, textarea").prop("disabled", true);
            $(".input-group-append button").prop("disabled", true);
            document.getElementById("tipo_carteira").dispatchEvent(new Event("change"));
        }
        alterado = false;
    } catch (err) {
        console.error("Erro ao carregar conta movimento:", err);
        if (typeof toastr !== "undefined") {
            toastr.error("Não foi possível carregar os dados da conta movimento.");
        }
    }
}

async function preCarregarEmpresaPadrao() {
    try {
        const res = await api_get("/empresa/", { situacao: "A", limit: 1 });
        if (res && res.data && res.data.length > 0) {
            const emp = res.data[0];
            $("#filial_id").val(emp.codigo);
            $("#filial-texto").text(`${emp.codigo} / ${emp.razao_social || emp.nome_fantasia || emp.nome_reduz}`);
        }
    } catch (e) {
        console.warn("Não foi possível pré-carregar filial padrão:", e);
    }
}

function validar() {
    const pendencias = [];

    const nome = ($("#nome").val() || "").trim();
    if (!nome) {
        pendencias.push({ id: "nome", mensagem: "Descrição da conta é obrigatória." });
    }

    const filial = $("#filial_id").val();
    if (!filial) {
        pendencias.push({ id: "filial-buscar", mensagem: "Empresa / Filial é obrigatória." });
    }

    const tipoConta = $("#tipo_conta").val();
    if (!tipoConta) {
        pendencias.push({ id: "tipo_conta", mensagem: "Tipo de Conta é obrigatório." });
    }

    if (tipoConta === "B") {
        const banco = $("#banco_id").val();
        if (!banco) {
            pendencias.push({ id: "banco-buscar", mensagem: "Banco é obrigatório para contas bancárias." });
        }
        if (!($("#agencia").val() || "").trim()) {
            pendencias.push({ id: "agencia", mensagem: "Agência é obrigatória para contas bancárias." });
        }
        if (!($("#conta").val() || "").trim()) {
            pendencias.push({ id: "conta", mensagem: "Conta corrente é obrigatória para contas bancárias." });
        }
    }

    if (tipoConta === "B") {
        const limite = $("#limite").val();
        if (limite !== "" && !(Number(limite) >= 0 && Number(limite) <= 99999999.99)) {
            pendencias.push({ id: "limite", mensagem: "Limite: informe um valor entre 0 e 99.999.999,99." });
        }
    }

    // Pix: plano financeiro e centro de custo obrigatórios (regra do desktop, conferida também pela API)
    if ($("#pix").is(":checked")) {
        for (const campo of ["plano_financeiro_pix_id", "centro_custo_pix_id"]) {
            if (!$("#" + campo).val()) pendencias.push({ id: campo + "-buscar", mensagem: `${ROTULOS[campo]} é obrigatório para contas que movimentam Pix.` });
        }
    }

    const nextop = $("#nextop_id").val();
    if (nextop !== "" && !(Number.isInteger(Number(nextop)) && Number(nextop) >= 0 && Number(nextop) <= 999)) {
        pendencias.push({ id: "nextop_id", mensagem: "ID na Nextop: informe um número inteiro de 0 a 999." });
    }
    const idInterna = $("#id_interna").val();
    if (idInterna !== "" && !(Number.isInteger(Number(idInterna)) && Number(idInterna) >= 0)) {
        pendencias.push({ id: "id_interna", mensagem: "ID interna: informe um número inteiro." });
    }

    if (problemaProjuris()) pendencias.push({ id: "projuris_id", mensagem: problemaProjuris() + "." });

    for (const p of pendenciasCartoes()) pendencias.push(p);

    if (pendencias.length > 0) {
        const primeiro = pendencias[0];
        // Seção recolhível do primeiro pendente aberta antes do foco
        const $secao = $("#" + primeiro.id).closest(".collapse");
        if ($secao.length) $secao.collapse("show");
        $("#" + primeiro.id).trigger("focus");

        const msgHtml = pendencias.map(p => p.mensagem).join("<br>");
        if (typeof toastr !== "undefined") {
            toastr.warning(msgHtml, "Campos obrigatórios");
        } else if (typeof Swal !== "undefined") {
            Swal.fire({ icon: "warning", title: "Atenção", html: msgHtml });
        } else {
            alert(pendencias.map(p => p.mensagem).join("\n"));
        }
        return false;
    }

    return true;
}

async function salvar(modo, id) {
    if (!validar()) return;

    const $btnSalvar = $("#btn_salvar");
    $btnSalvar.prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Salvando...');

    const isAtivo = $("#ativo").is(":checked") ? "S" : "N";

    const payload = {
        filial: $("#filial_id").val(),
        nome: ($("#nome").val() || "").trim(),
        tipo_conta: $("#tipo_conta").val(),
        banco: $("#banco_id").val() || null,
        agencia: ($("#agencia").val() || "").trim(),
        conta: ($("#conta").val() || "").trim(),
        titular: ($("#titular").val() || "").trim(),
        ativo: isAtivo,
        ativa: isAtivo,
        id_interna: $("#id_interna").val() || 0,
        limite: $("#tipo_conta").val() === "B" ? $("#limite").val() || 0 : 0,
        tipo_carteira: $("#tipo_carteira").val(),
        nextop_id: $("#nextop_id").val() || 0,
        ...Object.fromEntries(INTERRUPTORES.map((c) => [c, $("#" + c).is(":checked") ? "S" : "N"])),
        ...Object.fromEntries(TEXTOS.map((c) => [c, ($("#" + c).val() || "").trim()])),
        ...Object.fromEntries(VINCULOS.map((c) => [c, $("#" + c).val() || ""])),
        ...dadosConciliadora()
    };
    // Conta do ProJuris: só com a integração ligada (campo visível)
    const projuris = valorProjuris();
    if (projuris !== undefined) payload.projuris_id = projuris;

    // A API confere a permissão (Novo 122.02 / Alterar 122.03); em erro, os dados continuam na tela
    const resultado = modo === "create"
        ? await api_requisicao("POST", "/contas_movimento/", payload)
        : await api_requisicao("PUT", "/contas_movimento/" + id, payload);

    if (!resultado.ok) {
        $btnSalvar.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a conta movimento");
        return;
    }

    if (modo !== "create" && !((await salvarCartoes(id)) && (await salvarCheque(id)))) {
        $btnSalvar.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        return;
    }

    salvando = true;

    if (typeof toastr !== "undefined") {
        toastr.success(modo === "create"
            ? `Conta movimento #${(resultado.dados && resultado.dados.codigo) || ""} criada com sucesso!`
            : `Conta movimento #${id} atualizada com sucesso!`);
    }
    window.location.href = `${urlBase()}/financial/movement_accounts`;
}

function iniciarFormulario(modo) {
    $(document).ready(function() {
        const id = $("#id").val();

        $("#tipo_conta").on("change", atualizarVisibilidadeBancaria);

        // Disparo das buscas modais
        $("#filial-buscar, #filial-texto").on("click", function() {
            if (modo !== "view") ModalFilial();
        });

        $("#banco-buscar, #banco-texto").on("click", function() {
            // Travado quando a cobrança da conta já foi homologada
            if (modo !== "view" && !$("#banco-buscar").prop("disabled")) ModalBancos();
        });

        $(".btn-busca-conciliadora, .campo-conciliadora").on("click", function() {
            if (modo !== "view") ModalConciliadora($(this).data("campo"));
        });

        // Pix e Contabilidade
        $(".btn-busca-vinculo, .campo-vinculo").on("click", function() {
            if (modo !== "view" && !$(this).closest(".input-group").find("button").prop("disabled")) ModalVinculo($(this).data("campo"));
        });
        $("#pix").on("change", atualizarPix);
        atualizarPix();

        // Aviso de alterações não salvas ao sair
        if (modo !== "view") {
            $("#form-conta-movimento, #ativo").on("input change", () => { alterado = true; });
            window.addEventListener("beforeunload", (e) => {
                if (alterado && !salvando) { e.preventDefault(); e.returnValue = ""; }
            });
        }

        // Link do checklist "Falta configurar" (Parâm. da Empresa) abre a seção já aberta
        if (location.hash === "#conciliadora") {
            $("#secao_conciliadora").collapse("show");
            setTimeout(() => document.getElementById("card_conciliadora").scrollIntoView({ behavior: "smooth" }), 300);
        }

        // Link do aviso "Impressão não configurada" de Cheques emitidos
        if (location.hash === "#cheque" && $("#card_cheque").length) {
            $("#secao_cheque").collapse("show");
            setTimeout(() => document.getElementById("card_cheque").scrollIntoView({ behavior: "smooth" }), 300);
        }

        iniciarCampoProjuris({ lista: "contas", modo });

        if (modo === "create") {
            preCarregarEmpresaPadrao();
            atualizarVisibilidadeBancaria();
        } else {
            carregarDados(id, modo);
            carregarCheque(id, modo);
            iniciarHistorico({ tabela: "ct_mvto", registroId: id });
        }

        $("#btn_salvar").on("click", function(e) {
            e.preventDefault();
            salvar(modo, id);
        });
    });
}

export { iniciarFormulario };
