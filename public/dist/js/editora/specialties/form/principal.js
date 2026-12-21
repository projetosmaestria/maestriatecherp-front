import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de especialidade (criar, editar e visualizar), como untEspecialidades.pas do desktop:
 *   - descrição e especificação obrigatórias, até 50 caracteres cada, sem espaços nas pontas, como o usuário digitou;
 *   - a mesma descrição com a mesma especificação não se repete (sem diferenciar maiúsculas): a tela avisa ao digitar.
 * A API confere tudo de novo (422 com a lista dos problemas).
 */

const TAMANHO = 50;
let alterado = false;
let codigoAtual = "";
let repetida = null;

const urlBase = () => window.base_url || "";
const lerCampos = () => ({ descricao: $("#descricao").val().trim(), especificacao: $("#especificacao").val().trim() });

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const nomeEspecialidade = (e) => `${e.descricao}${e.especificacao ? ` - ${e.especificacao}` : ""}`;

/** Confere na API se outra especialidade já tem a descrição e a especificação digitadas e mostra o aviso com o link. */
async function conferirRepetida() {
    const campos = lerCampos();
    const $alerta = $("#alerta_repetida");
    if (!campos.descricao || !campos.especificacao) {
        repetida = null;
        $alerta.addClass("d-none").empty();
        return;
    }
    const resposta = await api_get("/especialidade/repetida", { ...campos, codigo: codigoAtual }).catch(() => null);
    // Resposta de uma digitação anterior: ignora
    const agora = lerCampos();
    if (agora.descricao !== campos.descricao || agora.especificacao !== campos.especificacao) return;
    repetida = resposta && resposta.repetida ? resposta.repetida : null;
    if (!repetida) {
        $alerta.addClass("d-none").empty();
        return;
    }
    $alerta.removeClass("d-none").html(
        `Já existe a especialidade <a href="${urlBase()}/editora/specialties/view/${encodeURIComponent(repetida.codigo)}">${escapar(nomeEspecialidade(repetida))} ` +
        `(código ${escapar(repetida.codigo)})</a> com essa descrição e especificação.`
    );
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const { descricao, especificacao } = lerCampos();
    if (!descricao) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    else if (descricao.length > TAMANHO) pendentes.push({ campo: "#descricao", texto: `A descrição pode ter até ${TAMANHO} caracteres` });
    if (!especificacao) pendentes.push({ campo: "#especificacao", texto: "Especificação" });
    else if (especificacao.length > TAMANHO) pendentes.push({ campo: "#especificacao", texto: `A especificação pode ter até ${TAMANHO} caracteres` });
    if (repetida) {
        pendentes.push({ campo: "#descricao", texto: `Já existe a especialidade "${nomeEspecialidade(repetida)}" com essa descrição e especificação` });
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
    await conferirRepetida();
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = lerCampos();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/especialidade/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/especialidade/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a especialidade");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Especialidade atualizada." : "Especialidade cadastrada.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/editora/specialties"), 600);
}

const contagem = (qtd, um, varios) => {
    const n = Number(qtd) || 0;
    return n ? `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}` : `Nenhum ${um}`;
};

async function carregar() {
    const r = await api_get_id("/especialidade/", $("#id").val());
    if (!r || typeof r !== "object" || r.descricao === undefined) {
        Swal.fire({ icon: "error", title: "Especialidade não encontrada" }).then(() => (location.href = urlBase() + "/editora/specialties"));
        return false;
    }
    codigoAtual = r.codigo;
    $("#descricao").val(r.descricao);
    $("#especificacao").val(r.especificacao);
    $("#qtd_clientes").text(contagem(r.qtd_clientes, "cliente", "clientes"));
    $("#qtd_produtos").text(contagem(r.qtd_produtos, "produto", "produtos"));
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            iniciarHistorico({ tabela: "especialidades", registroId: $("#id").val() });
            if (!(await carregar())) return;
        }
        if (modo === "view") return;

        let temporizador = null;
        $("#descricao, #especificacao").on("input", () => {
            clearTimeout(temporizador);
            temporizador = setTimeout(conferirRepetida, 400);
        });
        // Enter num campo salva
        $("#descricao, #especificacao").on("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });

        $("#form-especialidade").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $("#descricao").trigger("focus");
    });
}
