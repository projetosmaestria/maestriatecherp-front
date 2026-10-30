import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { ModalFilial, ModalBancos, ModalConciliadora } from "./buscas.js";
import { preencherConciliadora, dadosConciliadora, carregarCartoes, pendenciasCartoes, salvarCartoes } from "./conciliadora.js";

const urlBase = () => window.base_url || "";

function formatarMoeda(valor) {
    const num = Number(valor);
    if (isNaN(num)) return "R$ 0,00";
    return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function atualizarVisibilidadeBancaria() {
    const tipo = $("#tipo_conta").val();
    const isBancaria = tipo === "B";
    if (isBancaria) {
        $("#rotulo_banco").addClass("obrigatorio");
        $("#secao_dados_bancarios").show();
    } else {
        $("#rotulo_banco").removeClass("obrigatorio");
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
        const filialCodigo = conta.filial && typeof conta.filial === "object" ? conta.filial.codigo : conta.filial;
        carregarCartoes(id, filialCodigo, modo === "view");

        if (modo === "view") {
            $("input, select, textarea").prop("disabled", true);
            $(".input-group-append button").prop("disabled", true);
        }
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
    }

    for (const p of pendenciasCartoes()) pendencias.push(p);

    if (pendencias.length > 0) {
        const primeiro = pendencias[0];
        if ($("#" + primeiro.id).closest("#secao_conciliadora").length) $("#secao_conciliadora").collapse("show");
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
        ...dadosConciliadora()
    };

    // A API confere a permissão (Novo 122.02 / Alterar 122.03); em erro, os dados continuam na tela
    const resultado = modo === "create"
        ? await api_requisicao("POST", "/contas_movimento/", payload)
        : await api_requisicao("PUT", "/contas_movimento/" + id, payload);

    if (!resultado.ok) {
        $btnSalvar.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a conta movimento");
        return;
    }

    if (modo !== "create" && !(await salvarCartoes(id))) {
        $btnSalvar.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        return;
    }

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
            if (modo !== "view") ModalBancos();
        });

        $(".btn-busca-conciliadora, .campo-conciliadora").on("click", function() {
            if (modo !== "view") ModalConciliadora($(this).data("campo"));
        });

        // Link do checklist "Falta configurar" (Parâm. da Empresa) abre a seção já aberta
        if (location.hash === "#conciliadora") {
            $("#secao_conciliadora").collapse("show");
            setTimeout(() => document.getElementById("card_conciliadora").scrollIntoView({ behavior: "smooth" }), 300);
        }

        if (modo === "create") {
            preCarregarEmpresaPadrao();
            atualizarVisibilidadeBancaria();
        } else {
            carregarDados(id, modo);
            iniciarHistorico({ tabela: "ct_mvto", registroId: id });
        }

        $("#btn_salvar").on("click", function(e) {
            e.preventDefault();
            salvar(modo, id);
        });
    });
}

export { iniciarFormulario };
