import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { itensMenu, ligarAcoes } from "../utils/acoes.js";

/*
 * Cadastro de competência (criar, editar e visualizar), como u_cadastroCompetencia.pas do desktop, com as correções
 * do commit 38666a228 do desktop:
 *   - empresa (só as liberadas ao usuário), mês e ano (com 4 dígitos) obrigatórios;
 *   - uma competência por empresa, mês e ano;
 *   - competência encerrada não é alterada (estorne o encerramento antes) e, com lotes ou saldos, não muda de período
 *     nem de empresa.
 * A API confere tudo de novo (422 com a lista dos problemas, 409 para encerrada ou com movimento).
 */

let alterado = false;
let registro = null;

const urlBase = () => window.base_url || "";
const LISTAGEM = () => urlBase() + "/accounting/competences";
const dataBr = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const contagem = (n, vazio = "Nenhum") => ((Number(n) || 0) ? Number(n).toLocaleString("pt-BR") : vazio);

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function carregarEmpresas() {
    const r = await api_get("/competencia/empresas").catch(() => null);
    const empresas = r && Array.isArray(r.data) ? r.data : [];
    $("#filial").append(empresas.map((e) => $("<option>").val(e.valor).text(e.texto)));
    return empresas;
}

function lerDados() {
    return { filial: $("#filial").val(), mes: $("#mes").val(), exercicio: $("#exercicio").val().trim() };
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const d = lerDados();
    if (!d.filial || d.filial === "0") pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!d.mes) pendentes.push({ campo: "#mes", texto: "Mês" });
    if (!/^\d{4}$/.test(d.exercicio)) pendentes.push({ campo: "#exercicio", texto: "Ano com 4 dígitos" });
    else if (Number(d.exercicio) < 1900 || Number(d.exercicio) > 2100) pendentes.push({ campo: "#exercicio", texto: "Ano entre 1900 e 2100" });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = lerDados();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 encerrada ou com movimento); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/competencia/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/competencia/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a competência");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Competência atualizada." : `Competência ${resultado.dados.competencia} cadastrada.`, "Sucesso");
    setTimeout(() => (location.href = LISTAGEM()), 600);
}

function mostrar(r, modo) {
    registro = r;
    // Competência sem empresa (gravada pelas rotinas antigas do desktop): a empresa fica em branco para escolher
    if (r.filial && !$(`#filial option[value="${r.filial}"]`).length) {
        $("#filial").append($("<option>").val(r.filial).text(`${r.filial}${r.empresa_nome ? " - " + r.empresa_nome : ""}`));
    }
    $("#filial").val(r.filial ? String(r.filial) : "");
    $("#mes").val(String(r.mes || ""));
    $("#exercicio").val(r.exercicio || "");
    $("#titulo_periodo").text(`${r.mes_nome} de ${r.exercicio}`);
    $("#situacao").html(r.situacao === "E" ? '<span class="badge badge-success">Encerrada</span>' : '<span class="badge badge-light border">Aberta</span>');
    $("#data_apuracao").text(r.data_apuracao ? dataBr(r.data_apuracao) : "Não apurado");
    $("#data_encerramento").text(r.data_encerramento ? dataBr(r.data_encerramento) : "—");
    $("#data_cadastro").text(dataBr(r.data_cadastro));
    const mov = r.movimento || {};
    $("#mov_lotes").text(contagem(mov.lotes));
    $("#mov_lancamentos").text(contagem(mov.lancamentos));
    $("#mov_encerramento").text(contagem(mov.lotes_encerramento));
    $("#mov_saldos").text(contagem(mov.saldos));

    const $alerta = $("#alerta_periodo");
    if (!r.filial) {
        $alerta.removeClass("d-none").text("Esta competência foi gravada sem empresa. Escolha a empresa e salve.");
    }
    if (modo === "view") {
        $("#menu_mais_acoes").html(itensMenu(r));
        if (r.situacao === "E") {
            $("#btn_editar").attr({ href: "#", "data-indisponivel": "Competência encerrada não pode ser alterada. Estorne o encerramento antes (Mais ações)." });
        }
        return;
    }
    // Com lotes ou saldos o período e a empresa não mudam (o movimento ficaria sem competência)
    if (modo === "edit" && r.filial && ((Number(mov.lotes) || 0) || (Number(mov.saldos) || 0))) {
        $("#filial, #mes, #exercicio").prop("disabled", true);
        $("#btn_salvar").prop("disabled", true);
        $alerta.removeClass("d-none").text(
            `Esta competência já tem ${contagem(mov.lotes, "0")} lote(s) contábil(eis) e ${contagem(mov.saldos, "0")} saldo(s) apurado(s): `
            + "a empresa, o mês e o ano não podem mudar, porque o movimento ficaria sem competência.",
        );
    }
}

async function carregar(modo) {
    const r = await api_get_id("/competencia/", $("#id").val());
    if (!r || typeof r !== "object" || r.competencia === undefined) {
        Swal.fire({ icon: "error", title: "Competência não encontrada", text: "Ela pode ter sido excluída ou ser de uma empresa não liberada para você." })
            .then(() => (location.href = LISTAGEM()));
        return false;
    }
    // Encerrada: a edição volta para a visualização com a explicação
    if (modo === "edit" && r.situacao === "E") {
        Swal.fire({ icon: "info", title: "Competência encerrada", text: `A competência ${r.competencia} está encerrada e não pode ser alterada. Estorne o encerramento antes (Mais ações).` })
            .then(() => (location.href = `${LISTAGEM()}/view/${encodeURIComponent($("#id").val())}`));
        return false;
    }
    mostrar(r, modo);
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        const empresas = await carregarEmpresas();
        if (modo !== "create") {
            iniciarHistorico({ tabela: "contabil_competencia", registroId: $("#id").val() });
            if (!(await carregar(modo))) return;
        } else {
            // Nova: mês e ano atuais; a empresa já vem escolhida quando só uma é liberada
            const hoje = new Date();
            $("#mes").val(String(hoje.getMonth() + 1));
            $("#exercicio").val(hoje.getFullYear());
            if (empresas.length === 1) $("#filial").val(String(empresas[0].valor));
        }
        if (modo === "view") {
            // Estorno pela tela do registro: recarrega os dados depois
            ligarAcoes("#menu_mais_acoes", () => location.reload());
            return;
        }

        $("#exercicio").on("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-competencia").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        (modo === "create" && !$("#filial").val() ? $("#filial") : $("#mes")).trigger("focus");
    });
}
