import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { temCnae } from "../utils/listagem.js";

let alterado = false;
// Empresas que usam o CNAE (ligadas pelo texto): o CNAE não pode ser alterado
let cnaeTravado = false;

function urlBase() {
    return window.base_url || "";
}

/** Dígitos do CNAE -> "0000-0/00" (enquanto digita, formata o que já houver). */
function mascaraCnae(valor) {
    const d = String(valor || "").replace(/\D/g, "").slice(0, 7);
    if (d.length <= 4) return d;
    if (d.length === 5) return `${d.slice(0, 4)}-${d.slice(4)}`;
    return `${d.slice(0, 4)}-${d.slice(4, 5)}/${d.slice(5)}`;
}

function coletar() {
    return {
        nome: $("#nome").val().trim(),
        cnae: $("#cnae").val().trim(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (!d.nome) pendentes.push({ campo: "#nome", texto: "Denominação" });
    const digitos = d.cnae.replace(/\D/g, "");
    if (digitos && !/^0+$/.test(digitos) && digitos.length !== 7) pendentes.push({ campo: "#cnae", texto: "CNAE incompleto: informe os 7 dígitos (ex.: 4744-0/99) ou deixe em branco" });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${p.texto}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/atividade/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/atividade/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a atividade/profissão");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Atividade/profissão atualizada." : `Atividade/profissão ${resultado.dados.codigo} cadastrada.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/activities/view/" + resultado.dados.codigo), 600);
}

const quantidade = (n, singular, plural) => {
    const q = Number(n) || 0;
    return q ? `${q.toLocaleString("pt-BR")} ${q === 1 ? singular : plural}` : "Nenhum";
};

async function carregar(modo) {
    const resultado = await api_requisicao("GET", "/atividade/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Atividade/profissão não encontrada." }, "Atividade/profissão não disponível");
        location.href = urlBase() + "/general/activities";
        return false;
    }
    const r = resultado.dados;
    $("#nome").val(r.nome || "");
    $("#cnae").val(temCnae(r.cnae) ? r.cnae : "");
    $("#ativo").prop("checked", r.ativo !== "N");

    $("#uso_clientes").text(quantidade(r.qtd_clientes, "cliente", "clientes"));
    $("#uso_fornecedores").text(quantidade(r.qtd_fornecedores, "fornecedor", "fornecedores"));
    $("#uso_regras").text(quantidade(r.qtd_regras, "regra", "regras"));
    $("#uso_empresas").text(Number(r.qtd_empresas) ? quantidade(r.qtd_empresas, "empresa", "empresas") : "Nenhuma");
    const emUso = ["qtd_clientes", "qtd_fornecedores", "qtd_regras", "qtd_empresas"].some((c) => Number(r[c]) > 0);
    $("#uso_aviso").text(emUso
        ? "Em uso: esta atividade não pode ser excluída. Se não for mais usada, desmarque \"Atividade ativa\" para que ela deixe de aparecer nas buscas."
        : "Sem uso: pode ser excluída pela listagem.");

    // CNAE de empresa: a API recusa a alteração; a tela já avisa e trava o campo
    cnaeTravado = Number(r.qtd_empresas) > 0;
    if (cnaeTravado && modo === "edit") {
        $("#cnae").prop("readonly", true);
        $("#cnae_alerta").removeClass("d-none").text("Este CNAE é o de uma empresa (Parâmetros > Empresas) e não pode ser alterado aqui.");
    }
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            if (!(await carregar(modo))) return;
            iniciarHistorico({ tabela: "cad_ativ", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#cnae").on("input", function () {
            if (cnaeTravado) return;
            const formatado = mascaraCnae($(this).val());
            if ($(this).val() !== formatado) $(this).val(formatado);
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-cadastro").on("input change", "input", function () {
            alterado = true;
            // Campo corrigido deixa de ficar vermelho
            $(this).removeClass("is-invalid");
        });
        $("#ativo").on("change", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#nome").trigger("focus");
    });
}
