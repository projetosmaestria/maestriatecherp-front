import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";
import { iniciarCampoProjuris, preencherProjuris, valorProjuris, problemaProjuris } from "../../../helpers/projuris_campo.js";

let alterado = false;

// Campos de texto gravados pela tela; os marcados como obrigatórios entram na validação
const CAMPOS = { nome: { rotulo: "Descrição", obrigatorio: true } };

function urlBase() {
    return window.base_url || "";
}

function coletar() {
    const dados = {};
    Object.keys(CAMPOS).forEach((campo) => {
        // Gravado como foi digitado (maiúsculas e minúsculas)
        dados[campo] = String($("#" + campo).val() ?? "").trim();
    });
    dados.ativo = $("#ativo").is(":checked") ? "S" : "N";
    // Só com a integração com o ProJuris ligada (campo visível)
    const projuris = valorProjuris();
    if (projuris !== undefined) dados.projuris_id = projuris;
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = Object.entries(CAMPOS).filter(([campo, c]) => c.obrigatorio && !d[campo]).map(([campo, c]) => ({ campo: "#" + campo, texto: c.rotulo }));
    if (problemaProjuris()) pendentes.push({ campo: "#projuris_id", texto: problemaProjuris() });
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
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/centro_custo/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/centro_custo/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar o centro de custo");
        return;
    }
    alterado = false;
    const id = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Centro de custo atualizado." : `Centro de custo ${id} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/financial/costs_center/view/" + id), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/centro_custo/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Centro de custo não encontrado." }, "Centro de custo não disponível");
        location.href = urlBase() + "/financial/costs_center";
        return false;
    }
    const r = resultado.dados;
    Object.keys(CAMPOS).forEach((campo) => $("#" + campo).val(r[campo] ?? ""));
    $("#ativo").prop("checked", r.ativo !== "N");
    preencherProjuris(r.projuris_id);
    const usos = Array.isArray(r.usos) ? r.usos : [];
    $("#uso").text(usos.length ? usos.join(", ") : "Não está em uso");
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "centro_custo", registroId: $("#id").val() });
        }
        iniciarCampoProjuris({ lista: "unidades", nivel: 1, modo });
        if (modo === "view") return;

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-cadastro").on("input change", "input, select", () => (alterado = true));
        $("#ativo").on("change", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#nome").trigger("focus");
    });
}
