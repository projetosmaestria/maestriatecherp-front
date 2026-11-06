import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { initBlocksEditor, renderBlocks, serializeBlocks, problemasBlocos } from "../utils/blocks.js";

/*
 * Cadastro de modelo de DRE (criar, editar e visualizar) num único módulo. A API valida de novo os blocos
 * (422 com a lista: contas inexistentes, fórmula com bloco seguinte/próprio/repetido...).
 */

let alterado = false;
let salvando = false;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/financial/dre_models");
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Valida tudo de uma vez: lista os pendentes numa única mensagem e foca o primeiro. */
function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const problemas = [];
    if (!$("#nome").val().trim()) problemas.push({ texto: "Nome do modelo", $campo: $("#nome") });
    problemas.push(...problemasBlocos());
    if (!problemas.length) return true;
    problemas.forEach((p) => p.$campo && p.$campo.addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${[...new Set(problemas.map((p) => p.texto))].map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` })
        .then(() => {
            const $primeiro = problemas.find((p) => p.$campo && p.$campo.length).$campo.first();
            if ($primeiro.hasClass("select2-hidden-accessible")) $primeiro.select2("open");
            else $primeiro.trigger("focus");
        });
    return false;
}

async function salvar(modo) {
    if (salvando || !validar()) return;
    salvando = true;
    const $botao = $("#btnSalvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const corpo = {
        nome: $("#nome").val().trim(),
        descricao: $("#descricao").val().trim(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        blocos: serializeBlocks(),
    };
    // 403 com o caminho da permissão e 422 com os blocos a corrigir vêm da API; os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/dre_modelo/" + $("#id").val(), corpo)
        : await api_requisicao("POST", "/dre_modelo/", corpo);
    if (!resultado.ok) {
        salvando = false;
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o modelo de DRE");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Modelo de DRE atualizado." : "Modelo de DRE cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const leitura = modo === "view";
        const marcarAlterado = () => (alterado = true);
        const editor = initBlocksEditor({ readonly: leitura, aoAlterar: marcarAlterado });

        if (modo === "create") {
            await editor;
            renderBlocks([]);
        } else {
            const id = $("#id").val();
            iniciarHistorico({ tabela: "dre_modelo", registroId: id });
            try {
                const [, modelo] = await Promise.all([editor, api_get_id("/dre_modelo/", id)]);
                if (!modelo || typeof modelo !== "object" || !modelo.nome) {
                    Swal.fire({ icon: "error", title: "Modelo de DRE não encontrado" }).then(voltar);
                    return;
                }
                $("#ativo").prop("checked", modelo.ativo !== "N");
                $("#nome").val(modelo.nome || "");
                $("#descricao").val(modelo.descricao || "");
                renderBlocks(modelo.blocos || [], { readonly: leitura });
            } catch (e) {
                toastr["error"]("Não foi possível carregar o modelo de DRE. Tente novamente.");
                return;
            }
        }
        if (leitura) return;

        $("#formDreModelo").on("input change", marcarAlterado);
        $("#btnSalvar").on("click", () => salvar(modo));
        $("#formDreModelo").on("keydown", "input", (e) => {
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
