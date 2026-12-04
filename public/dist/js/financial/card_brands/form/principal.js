import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { carregarRedes, preencherSelectRedes } from "../utils/redes.js";

/*
 * Cadastro de bandeira de cartão (criar, editar e visualizar), como o SAX desktop (FINANCEIRO/forms_cadastro/
 * uFrmCadastroBandeiraCartao.pas): rede opcional (ou uma nova, cadastrada ao salvar), tipo e nome. A API confere de
 * novo a repetição na mesma rede e tipo (422 com a lista) e as permissões (403).
 */

let alterado = false;
let original = null;

const NOVA_REDE = "__nova__";
const TIPOS = { "01": "Débito", "02": "Crédito", "03": "Voucher", "06": "PIX/QR Code" };
const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/financial/card_brands");
const qtd = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;

function mostrarSemTabela(mensagem) {
    $("#aviso_sem_tabela").removeClass("d-none").find(".texto").text(mensagem);
    $("#btn_salvar").prop("disabled", true);
}

function alternarRedeNova() {
    const nova = $("#rede_id").val() === NOVA_REDE;
    // Cadastrar rede exige a permissão Novo (1025.02): sem ela, avisa e volta para "(sem rede)"
    const aviso = avisoPermissao("novo");
    if (nova && aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        $("#rede_id").val(original ? String(original.rede_id) : "0");
        return;
    }
    $("#grupo_rede_nova").toggleClass("d-none", !nova);
    if (nova) $("#rede_nova").trigger("focus");
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = [];
    if ($("#rede_id").val() === NOVA_REDE && !$("#rede_nova").val().trim()) {
        $("#rede_nova").addClass("is-invalid");
        faltando.push("Nome da nova rede");
    }
    if (!TIPOS[$("#tipo").val()]) {
        $("#tipo").addClass("is-invalid");
        faltando.push("Tipo (Débito, Crédito, Voucher ou PIX)");
    }
    if (!$("#nome").val().trim()) {
        $("#nome").addClass("is-invalid");
        faltando.push("Bandeira");
    }
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((f) => `<li>${f}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

/** Bandeira usada em cartões: confirma antes de mudar rede, tipo ou nome (a mudança vale para esses cartões). */
async function confirmarMudancaEmUso(dados) {
    if (!original || !original.cartoes) return true;
    const mudou = String(dados.rede_id) !== String(original.rede_id) || dados.tipo !== original.tipo || dados.nome !== original.nome || dados.rede_nova;
    if (!mudou) return true;
    const r = await Swal.fire({
        icon: "warning",
        title: "Bandeira em uso",
        text: `Esta bandeira está em ${qtd(original.cartoes, "cartão", "cartões")} das contas movimento. A mudança vale para ${original.cartoes === 1 ? "ele" : "eles"}, inclusive na escolha automática do cartão na baixa por link de pagamento. Continuar?`,
        showCancelButton: true,
        confirmButtonText: "Salvar mesmo assim",
        cancelButtonText: "Revisar",
    });
    return r.isConfirmed;
}

async function salvar(modo) {
    if (!validar()) return;
    const dados = { rede_id: $("#rede_id").val(), tipo: $("#tipo").val(), nome: $("#nome").val().trim() };
    if (dados.rede_id === NOVA_REDE) dados.rede_nova = $("#rede_nova").val().trim();
    if (modo === "edit" && !(await confirmarMudancaEmUso(dados))) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const liberar = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // Rede nova: cadastrada primeiro; se a bandeira falhar depois, a rede já fica escolhida no campo
    if (dados.rede_nova) {
        const rede = await api_requisicao("POST", "/cartao_bandeira/redes", { nome: dados.rede_nova });
        if (!rede.ok) {
            liberar();
            avisarErroApi(rede, "Não foi possível cadastrar a rede");
            return;
        }
        const r = await carregarRedes();
        if (r.ok) preencherSelectRedes($("#rede_id"), r.redes, String(rede.dados.codigo));
        $("#rede_nova").val("");
        $("#grupo_rede_nova").addClass("d-none");
        dados.rede_id = rede.dados.codigo;
    }
    delete dados.rede_nova;

    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 sem as tabelas); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/cartao_bandeira/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/cartao_bandeira/", dados);
    if (!resultado.ok) {
        liberar();
        avisarErroApi(resultado, "Não foi possível salvar a bandeira");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Bandeira atualizada." : "Bandeira cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const b = await api_get_id("/cartao_bandeira/", $("#id").val());
    if (!b || typeof b !== "object" || !b.nome) {
        Swal.fire({ icon: "error", title: "Bandeira não encontrada" }).then(voltar);
        return;
    }
    original = b;
    // Rede que não está no select (lista carregada antes): acrescenta para não perder o valor
    if (Number(b.rede_id) && !$(`#rede_id option[value="${b.rede_id}"]`).length) {
        $("#rede_id").append($("<option>").val(String(b.rede_id)).text(b.rede));
    }
    $("#rede_id").val(String(b.rede_id || 0));
    $("#tipo").val(b.tipo);
    $("#nome").val(b.nome);
    $("#uso_cartoes").text(b.cartoes
        ? `Usada em ${qtd(b.cartoes, "cartão", "cartões")} das contas movimento. Para excluir, troque a bandeira desses cartões antes.`
        : "Nenhum cartão das contas movimento usa esta bandeira.");
}

export function iniciarFormulario(modo) {
    $(async function () {
        const redes = await carregarRedes();
        if (redes.semTabela) return mostrarSemTabela(redes.mensagem);
        if (redes.ok) preencherSelectRedes($("#rede_id"), redes.redes, "0");

        if (modo !== "create") {
            await carregar();
            iniciarHistorico({ tabela: "ct_cartao_bandeira", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-bandeira").on("input change", () => (alterado = true));
        $("#rede_id").on("change", alternarRedeNova);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-bandeira").on("keydown", "input", (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            salvar(modo);
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#nome").trigger("focus");
    });
}
