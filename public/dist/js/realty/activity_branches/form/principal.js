import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de ramo de atividade (criar, editar e visualizar), como u_cadastroRamo.pas do desktop:
 *   - descrição obrigatória, até 200 caracteres, sem espaços nas pontas, como o usuário digitou (o desktop força
 *     maiúsculas; o Maestria ERP não);
 *   - sem repetir a descrição de outro ramo (sem diferenciar maiúsculas): a tela avisa ao digitar.
 * A API confere tudo de novo (422 com a lista dos problemas).
 */

let alterado = false;
let codigoAtual = "";
let repetido = null;

const urlBase = () => window.base_url || "";
const dataBr = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Confere na API se outro ramo já tem a descrição digitada e mostra o aviso com o link. */
async function conferirRepetido() {
    const descricao = $("#descricao").val().trim();
    const $alerta = $("#alerta_repetido");
    if (!descricao) {
        repetido = null;
        $alerta.addClass("d-none").empty();
        return;
    }
    const resposta = await api_get("/ramo/repetido", { descricao, codigo: codigoAtual }).catch(() => null);
    // Resposta de uma digitação anterior: ignora
    if ($("#descricao").val().trim() !== descricao) return;
    repetido = resposta && resposta.repetido ? resposta.repetido : null;
    if (!repetido) {
        $alerta.addClass("d-none").empty();
        return;
    }
    $alerta.removeClass("d-none").html(
        `Já existe o ramo <a href="${urlBase()}/realty/activity_branches/view/${encodeURIComponent(repetido.codigo)}">${escapar(repetido.descricao)} ` +
        `(código ${escapar(repetido.codigo)})</a> com essa descrição.`
    );
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const descricao = $("#descricao").val().trim();
    if (!descricao) {
        pendentes.push({ campo: "#descricao", texto: "Descrição" });
    } else if (descricao.length > 200) {
        pendentes.push({ campo: "#descricao", texto: "A descrição pode ter até 200 caracteres" });
    }
    if (repetido) {
        pendentes.push({ campo: "#descricao", texto: `Já existe o ramo "${repetido.descricao}" com essa descrição` });
    }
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
    await conferirRepetido();
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { descricao: $("#descricao").val().trim() };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/ramo/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/ramo/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o ramo de atividade");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Ramo de atividade atualizado." : "Ramo de atividade cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/realty/activity_branches"), 600);
}

async function carregar() {
    const r = await api_get_id("/ramo/", $("#id").val());
    if (!r || typeof r !== "object" || r.descricao === undefined) {
        Swal.fire({ icon: "error", title: "Ramo de atividade não encontrado" }).then(() => (location.href = urlBase() + "/realty/activity_branches"));
        return false;
    }
    codigoAtual = r.codigo;
    $("#descricao").val(r.descricao);
    $("#data_cadastro").text(dataBr(r.data_cadastro));
    $("#data_alteracao").text(dataBr(r.data_alteracao));
    const qtd = Number(r.qtd_clientes) || 0;
    $("#qtd_clientes").text(qtd ? `${qtd.toLocaleString("pt-BR")} cliente(s)` : "Nenhum cliente");
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            iniciarHistorico({ tabela: "ramos", registroId: $("#id").val() });
            if (!(await carregar())) return;
        }
        if (modo === "view") return;

        let temporizador = null;
        $("#descricao").on("input", () => {
            clearTimeout(temporizador);
            temporizador = setTimeout(conferirRepetido, 400);
        });
        // Enter no campo salva
        $("#descricao").on("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });

        $("#form-ramo").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $("#descricao").trigger("focus");
    });
}
