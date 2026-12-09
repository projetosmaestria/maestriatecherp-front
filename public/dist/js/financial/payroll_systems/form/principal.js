import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { layoutDe, seloLayout } from "../utils/layout.js";

/*
 * Cadastro de sistema de folha (criar, editar e visualizar), como o SAX desktop (FINANCEIRO/CadSistemaFolha.pas):
 * só a descrição. A tela mostra na hora qual layout a importação da planilha de holerites vai usar. A API confere
 * de novo a descrição repetida (422 com a lista).
 */

let alterado = false;
let usoAtual = 0;
let layoutOriginal = null;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/financial/payroll_systems");

/** Selo do layout da descrição digitada, com o aviso quando um sistema em uso perde o layout. */
function mostrarLayout() {
    const layout = layoutDe($("#descricao").val());
    let html = seloLayout(layout);
    if (!layout) html += '<div class="small text-muted mt-1">A importação da planilha de holerites não reconhece este nome.</div>';
    if (usoAtual && layoutOriginal && layout !== layoutOriginal) {
        html += '<div class="small text-warning mt-1"><i class="fas fa-exclamation-triangle mr-1" aria-hidden="true"></i>Este sistema já tem códigos nos vencimentos/descontos: com o novo nome, a importação passa a usar outro layout.</div>';
    }
    $("#layout_importacao").html(html);
}

function mostrarUso(qtd) {
    const n = Number(qtd) || 0;
    $("#uso_sistema").text(n
        ? `${n.toLocaleString("pt-BR")} ${n === 1 ? "vencimento/desconto tem código" : "vencimentos/descontos têm código"} neste sistema (Cadastro Vencimentos/Descontos › Referências). Com códigos ligados, o sistema não pode ser excluído.`
        : "Nenhum vencimento/desconto tem código neste sistema.");
}

function validar() {
    $("#descricao").removeClass("is-invalid");
    if ($("#descricao").val().trim()) return true;
    $("#descricao").addClass("is-invalid");
    Swal.fire({ icon: "warning", title: "Revise os campos", text: "Informe a descrição do sistema de folha." })
        .then(() => $("#descricao").trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { descricao: $("#descricao").val().trim() };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/sistema_folha/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/sistema_folha/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o sistema de folha");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Sistema atualizado." : "Sistema cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const s = await api_get_id("/sistema_folha/", $("#id").val());
    if (!s || typeof s !== "object" || s.descricao === undefined) {
        Swal.fire({ icon: "error", title: "Sistema de folha não encontrado" }).then(voltar);
        return;
    }
    usoAtual = Number(s.vencimentos) || 0;
    layoutOriginal = s.layout || null;
    $("#descricao").val(s.descricao || "");
    mostrarUso(usoAtual);
    mostrarLayout();
}

export function iniciarFormulario(modo) {
    $(function () {
        mostrarLayout();
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "sistema_folha", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#descricao").on("input", mostrarLayout);
        $("#form-sistema").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-sistema").on("keydown", "input", (e) => {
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
