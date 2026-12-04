import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";
import { itensMenu, ligarAcoes } from "../utils/acoes.js";

/*
 * Cadastro de unidade de medida (criar, editar e visualizar). Sigla em maiúsculas (código padronizado), descrição
 * diferente da sigla, tipo de medida opcional. Ao mudar a sigla ou a descrição de uma unidade em uso, a API responde
 * 409 com `confirmar`: a tela pergunta e, confirmado, grava levando a sigla/descrição para os produtos e as grades.
 * A unidade do MaestriaTech PDV só aparece e só é enviada com a integração ligada (GET /unidade_medida/contexto).
 */

let alterado = false;
let integracoes = {};

// Campos de texto gravados pela tela; os marcados como obrigatórios entram na validação
const CAMPOS = {
    sigla: { rotulo: "Sigla", obrigatorio: true },
    descricao: { rotulo: "Descrição", obrigatorio: true },
    sigla_unidade_tributaria: { rotulo: "Sigla tributária" },
    descricao_unidade_tributaria: { rotulo: "Descrição tributária" },
};

function urlBase() {
    return window.base_url || "";
}

function coletar() {
    const dados = {};
    Object.keys(CAMPOS).forEach((campo) => {
        const valor = String($("#" + campo).val() ?? "").trim();
        dados[campo] = valor;
    });
    dados.ativo = $("#ativo").is(":checked") ? "S" : "N";
    dados.utiliza_balanca = $("#utiliza_balanca").is(":checked") ? "S" : "N";
    dados.sigla = dados.sigla.toUpperCase();
    dados.tipo_medida = $("#tipo_medida").val() || "";
    dados.unidade_balanca = $("#unidade_balanca").val();
    if (integracoes.poscontrole) {
        dados.poscontrole_id = String($("#poscontrole_id").val() ?? "").trim();
        dados.poscontrole_name = String($("#poscontrole_name").val() ?? "").trim();
    }
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = Object.entries(CAMPOS).filter(([campo, c]) => c.obrigatorio && !d[campo]).map(([campo, c]) => ({ campo: "#" + campo, texto: c.rotulo }));
    const mudou = !original || original.sigla !== d.sigla || original.descricao !== d.descricao;
    if (d.sigla && d.descricao && mudou && d.sigla.toUpperCase() === d.descricao.toUpperCase()) pendentes.push({ campo: "#descricao", texto: "Descrição diferente da sigla" });
    if (!!d.sigla_unidade_tributaria !== !!d.descricao_unidade_tributaria) {
        pendentes.push({ campo: d.sigla_unidade_tributaria ? "#descricao_unidade_tributaria" : "#sigla_unidade_tributaria", texto: "Sigla e descrição tributárias juntas (ou as duas em branco)" });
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
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    let resultado = modo === "edit"
        ? await api_requisicao("PUT", "/unidade_medida/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/unidade_medida/", dados);
    // Unidade em uso com sigla/descrição nova: confirma antes de levar para os produtos e as grades
    if (!resultado.ok && resultado.status === 409 && resultado.dados && resultado.dados.confirmar) {
        const r = resultado.dados;
        const partes = [r.produtos && `${Number(r.produtos).toLocaleString("pt-BR")} produto(s)`, r.grades && `${Number(r.grades).toLocaleString("pt-BR")} grade(s)`].filter(Boolean).join(" e ");
        const escolha = await Swal.fire({
            icon: "question",
            title: "Atualizar também nos produtos e grades?",
            html: `A unidade é usada em <b>${escapar(partes)}</b>. Ao salvar, a sigla <b>${escapar(dados.sigla)}</b> e a descrição <b>${escapar(dados.descricao)}</b> também serão gravadas nas unidades desses cadastros.`,
            showCancelButton: true,
            confirmButtonText: "Atualizar e salvar",
            cancelButtonText: "Voltar sem salvar",
        });
        if (escolha.isConfirmed) resultado = await api_requisicao("PUT", "/unidade_medida/" + $("#id").val(), { ...dados, confirmar: true });
        else resultado = { ok: false, cancelado: true };
    }
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (resultado.cancelado) return;

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a unidade de medida");
        return;
    }
    alterado = false;
    const id = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Unidade de medida atualizada." : `Unidade de medida ${id} cadastrada.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/unit_measurement/view/" + id), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/unidade_medida/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Unidade de medida não encontrada." }, "Unidade de medida não disponível");
        location.href = urlBase() + "/general/unit_measurement";
        return false;
    }
    const r = resultado.dados;
    Object.keys(CAMPOS).forEach((campo) => $("#" + campo).val(String(r[campo] ?? "").trim()));
    $("#ativo").prop("checked", r.ativo !== "N");
    const n = (v) => (Number(v) || 0).toLocaleString("pt-BR");
    $("#uso").text(`${n(r.qtd_produtos)} produto(s) · ${n(r.qtd_grades)} grade(s)`);
    original = { sigla: String(r.sigla || "").trim().toUpperCase(), descricao: String(r.descricao || "").trim() };
    opcaoTipo(String(r.tipo_medida || "").trim());
    $("#poscontrole_id").val(r.poscontrole_id || "");
    $("#poscontrole_name").val(r.poscontrole_name || "");
    $("#menu_mais_acoes").html(itensMenu(r));
    $("#utiliza_balanca").prop("checked", r.utiliza_balanca === "S");
    $("#unidade_balanca").val(r.unidade_balanca || "tpvPeso");
    return true;
}

let original = null;

/** Seleciona o tipo de medida, acrescentando o valor gravado quando ele não está na lista do CT-e. */
function opcaoTipo(valor) {
    if (valor && !$("#tipo_medida option").filter((_, o) => o.value === valor).length) {
        $("#tipo_medida").append(`<option value="${escapar(valor)}">${escapar(valor)}</option>`);
    }
    $("#tipo_medida").val(valor);
}

/** Tipos de medida do CT-e e integrações ligadas (unidade do MaestriaTech PDV). */
async function carregarContexto() {
    const r = await api_requisicao("GET", "/unidade_medida/contexto");
    const d = (r.ok && r.dados) || {};
    integracoes = d.integracoes || {};
    (d.tipos_medida || []).forEach((t) => $("#tipo_medida").append(`<option value="${escapar(t)}">${escapar(t)}</option>`));
    $("#card_integracoes").toggleClass("d-none", !integracoes.poscontrole);
}

export function iniciarFormulario(modo) {
    $(async function () {
        await carregarContexto();
        if (modo !== "create") {
            if (!(await carregar())) return;
            ligarAcoes();
            iniciarHistorico({ tabela: "cad_unid", registroId: $("#id").val() });
        }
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
        // Sigla é código padronizado: maiúsculas ao digitar
        $("#sigla, #sigla_unidade_tributaria").on("input", function () {
            const pos = this.selectionStart;
            this.value = this.value.toUpperCase();
            this.setSelectionRange(pos, pos);
        });
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#sigla").trigger("focus");
    });
}
