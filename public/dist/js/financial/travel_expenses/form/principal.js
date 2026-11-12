import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de despesa de viagem (criar, editar e visualizar), como o SAX desktop (_Shared/CadDespesasViagem.pas),
 * com a situação escolhida na tela (o desktop reativava ao alterar). A API confere de novo a descrição
 * repetida e o valor (422 com a lista).
 */

let alterado = false;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/financial/travel_expenses");

/** "1.234,56" ou "1234.56" -> número; vazio vale 0; texto inválido -> NaN. */
function lerValor(texto) {
    const t = String(texto || "").trim();
    if (!t) return 0;
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
}

const formatarValor = (n) => Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = [];
    if (!$("#descricao").val().trim()) {
        $("#descricao").addClass("is-invalid");
        faltando.push("Descrição");
    }
    const valor = lerValor($("#valor").val());
    if (!Number.isFinite(valor) || valor < 0) {
        $("#valor").addClass("is-invalid");
        faltando.push("Valor padrão (zero ou maior)");
    }
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((f) => `<li>${f}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        descricao: $("#descricao").val().trim(),
        valor: lerValor($("#valor").val()),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/despesa_viagem/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/despesa_viagem/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a despesa");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Despesa atualizada." : "Despesa cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const d = await api_get_id("/despesa_viagem/", $("#id").val());
    if (!d || typeof d !== "object" || d.descricao === undefined) {
        Swal.fire({ icon: "error", title: "Despesa de viagem não encontrada" }).then(voltar);
        return;
    }
    $("#descricao").val(d.descricao || "");
    $("#valor").val(formatarValor(d.valor));
    $("#ativo").prop("checked", d.ativo !== "N");
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "despesas_viagem", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#form-despesa").on("input change", () => (alterado = true));
        $("#valor").on("blur", function () {
            const v = lerValor($(this).val());
            if (Number.isFinite(v)) $(this).val(formatarValor(v));
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-despesa").on("keydown", "input", (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            salvar(modo);
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#descricao").trigger("focus");
    });
}
