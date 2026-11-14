import { iniciarCamposXkeychat, preencherXkeychat, valoresXkeychat } from "../../../helpers/xkeychat_campos.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { corDoTexto } from "../../../general/status/utils/cores.js";
import { escapar } from "../utils/listagem.js";

/*
 * Formulário de Compras > Cadastros > Departamentos (criar, editar e visualizar).
 * A cor vai e volta da API em #RRGGBB (o model converte para o inteiro do SAX desktop).
 */

let alterado = false;

function urlBase() {
    return window.base_url || "";
}

// Selo de prévia com a descrição e a cor escolhidas (o mesmo da listagem)
function atualizarPrevia() {
    const fundo = $("#cor").val() || "#000000";
    const texto = String($("#descricao").val() || "").trim() || "Departamento";
    $("#previa").text(texto).css({ background: fundo, color: corDoTexto(fundo), border: "1px solid rgba(0,0,0,.15)" });
}

function coletar() {
    return {
        descricao: String($("#descricao").val() ?? "").trim(),
        cor: $("#cor").val(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        ...valoresXkeychat(),
    };
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    if (!coletar().descricao) pendentes.push({ campo: "#descricao", texto: "Descrição" });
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
        ? await api_requisicao("PUT", "/departamento/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/departamento/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // 403 com o caminho da permissão; 422 com a descrição repetida ou inválida (mensagens da API); os dados ficam na tela
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar o departamento");
        return;
    }
    alterado = false;
    const id = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Departamento atualizado." : `Departamento ${id} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/purchase/departaments/view/" + id), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/departamento/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Departamento não encontrado." }, "Departamento não disponível");
        location.href = urlBase() + "/purchase/departaments";
        return false;
    }
    const d = resultado.dados;
    $("#descricao").val(d.descricao ?? "");
    $("#cor").val(/^#[0-9a-f]{6}$/i.test(d.cor || "") ? d.cor.toLowerCase() : "#000000");
    $("#ativo").prop("checked", d.ativo !== "N");
    departamentoXkeychat = d;
    preencherXkeychat(d);
    const usos = Array.isArray(d.usos) ? d.usos : [];
    $("#uso").text(usos.length ? usos.join(", ") : "Não está em uso");
    atualizarPrevia();
    return true;
}

let departamentoXkeychat = null;

export function iniciarFormulario(modo) {
    $(async function () {
        iniciarCamposXkeychat().then((ok) => { if (ok) preencherXkeychat(departamentoXkeychat); });
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "departamento", registroId: $("#id").val() });
        } else {
            atualizarPrevia();
        }
        if (modo === "view") return;

        $("#descricao, #cor").on("input change", atualizarPrevia);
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
        $("#descricao").trigger("focus");
    });
}
