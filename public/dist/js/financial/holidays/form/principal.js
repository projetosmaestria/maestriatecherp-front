import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisarSoDesktop, carregarEmpresas } from "../utils/regras.js";

/*
 * Cadastro de feriado (criar, editar e visualizar), como o menu Financeiro do SAX desktop
 * (PEDAGOGICO/forms_cadastro/u_cadastroferiado.pas com Tag 1: sem turma e sem "feriado pedagógico").
 * A API confere de novo a empresa liberada, o período e o período repetido (422 com a lista) e recusa
 * alterar feriado do Pedagógico (409).
 */

let alterado = false;
let somenteDesktop = false;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/financial/holidays");
const dataBr = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

/** Quantidade de dias do período abaixo da data final. */
function atualizarDias() {
    const inicio = $("#data_inicial").val();
    const fim = $("#data_final").val();
    if (!inicio || !fim) return $("#ajuda_dias").text("Para um só dia, repita a data inicial.");
    const dias = Math.round((Date.parse(fim) - Date.parse(inicio)) / 86400000) + 1;
    $("#ajuda_dias").text(dias < 1 ? "O período final é antes do inicial." : dias === 1 ? "1 dia." : `${dias.toLocaleString("pt-BR")} dias.`);
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = [];
    const marcar = (id, texto) => {
        $("#" + id).addClass("is-invalid");
        faltando.push(texto);
    };
    if (!$("#descricao").val().trim()) marcar("descricao", "Descrição");
    if (!$("#filial").val()) marcar("filial", "Empresa");
    if (!$("#data_inicial").val()) marcar("data_inicial", "Período inicial");
    if (!$("#data_final").val()) marcar("data_final", "Período final");
    else if ($("#data_inicial").val() && $("#data_final").val() < $("#data_inicial").val()) marcar("data_final", "Período final (não pode ser antes do inicial)");
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((f) => `<li>${f}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (somenteDesktop) return avisarSoDesktop();
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        filial: $("#filial").val(),
        descricao: $("#descricao").val().trim(),
        data_inicial: $("#data_inicial").val(),
        data_final: $("#data_final").val(),
        administrativo: $("#administrativo").is(":checked") ? "S" : "N",
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 do Pedagógico ou sem a tabela); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/feriado/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/feriado/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o feriado");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Feriado atualizado." : "Feriado cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

/** Empresas liberadas no select; a do registro entra mesmo se não estiver na lista (só para mostrar). */
async function montarEmpresas(atual) {
    const empresas = await carregarEmpresas();
    const $select = $("#filial");
    empresas.forEach((e) => $select.append(new Option(`${e.filial} - ${e.nome}${e.cidade ? ` / ${e.cidade}` : ""}`, e.filial)));
    if (atual && !empresas.some((e) => Number(e.filial) === Number(atual.filial))) {
        $select.append(new Option(`${atual.filial} - ${atual.empresa}${atual.cidade ? ` / ${atual.cidade}` : ""}`, atual.filial));
    }
    if (!atual && empresas.length === 1) $select.val(empresas[0].filial);
}

async function carregar(modo) {
    const f = await api_get_id("/feriado/", $("#id").val());
    if (!f || typeof f !== "object" || !f.descricao) {
        Swal.fire({ icon: "error", title: "Feriado não encontrado" }).then(voltar);
        return;
    }
    await montarEmpresas(f);
    $("#descricao").val(f.descricao);
    $("#filial").val(f.filial);
    $("#data_inicial").val(f.data_inicial);
    $("#data_final").val(f.data_final);
    $("#administrativo").prop("checked", f.administrativo === "S");
    $("#ativo").prop("checked", f.ativo !== "N");
    $("#pedagogico_texto").text(f.pedagogico === "S" ? "Sim" : "Não");
    $("#turma_texto").text(f.turma || (f.turma_id > 0 ? `Turma ${f.turma_id}` : "—"));
    $("#data_cadastro").text(dataBr(f.data_cadastro));
    $("#data_alteracao").text(dataBr(f.data_alteracao));
    atualizarDias();

    somenteDesktop = f.somente_desktop === "S";
    if (somenteDesktop) {
        $("#aviso_turma").text(f.turma ? ` (turma ${f.turma})` : "");
        $("#aviso_pedagogico").removeClass("d-none");
        // Aberto em edição pelo endereço: volta para a visualização
        if (modo === "edit") {
            $("#form-feriado :input").prop("disabled", true);
            avisarSoDesktop();
        }
    }
    alterado = false;
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo === "create") {
            montarEmpresas(null);
            // Como no menu Financeiro: o feriado vale para a cobrança (administrativo) e nasce ativo
            $("#administrativo, #ativo").prop("checked", true);
        } else {
            carregar(modo);
            iniciarHistorico({ tabela: "feriado", registroId: $("#id").val() });
        }

        // Visualização de feriado do Pedagógico: o botão Editar explica que só o desktop altera
        $("#btn_editar").on("click", (e) => {
            if (!somenteDesktop) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            avisarSoDesktop();
        });
        if (modo === "view") return;

        $("#form-feriado").on("input change", () => (alterado = true));
        $("#data_inicial").on("change", () => {
            // Período de um dia: a data final acompanha a inicial enquanto estiver vazia ou antes dela
            const inicio = $("#data_inicial").val();
            if (inicio && (!$("#data_final").val() || $("#data_final").val() < inicio)) $("#data_final").val(inicio);
            atualizarDias();
        });
        $("#data_final").on("change", atualizarDias);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-feriado").on("keydown", "input", (e) => {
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
