import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";

let alterado = false;

// Campos de texto gravados pela tela; os marcados como obrigatórios entram na validação
const CAMPOS = { descricao: { rotulo: "Descrição", obrigatorio: true } };

function urlBase() {
    return window.base_url || "";
}

function coletar() {
    const dados = {};
    Object.keys(CAMPOS).forEach((campo) => {
        const valor = String($("#" + campo).val() ?? "").trim();
        dados[campo] = valor.toUpperCase();
    });
    dados.ativo = $("#ativo").is(":checked") ? "S" : "N";
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = Object.entries(CAMPOS).filter(([campo, c]) => c.obrigatorio && !d[campo]).map(([campo, c]) => ({ campo: "#" + campo, texto: c.rotulo }));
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
        ? await api_requisicao("PUT", "/categoria/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/categoria/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a categoria");
        return;
    }
    alterado = false;
    const id = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Categoria atualizada." : `Categoria ${id} cadastrada.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/categories/view/" + id), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/categoria/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Categoria não encontrada." }, "Categoria não disponível");
        location.href = urlBase() + "/general/categories";
        return false;
    }
    const r = resultado.dados;
    Object.keys(CAMPOS).forEach((campo) => $("#" + campo).val(r[campo] ?? ""));
    $("#ativo").prop("checked", r.ativo !== "N");
    const qtd = Number(r.qtd_produtos) || 0;
    $("#uso").text(qtd ? `${qtd.toLocaleString("pt-BR")} produto(s)` : "Nenhum produto");
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "cad_categ", registroId: $("#id").val() });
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
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#descricao").trigger("focus");
    });
}
