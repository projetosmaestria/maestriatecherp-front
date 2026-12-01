import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { TIPOS } from "../utils/listagem.js";

let alterado = false;
// Descrição digitada no tipo "Outro", para voltar a ela se o usuário trocar o tipo e desistir
let descricaoOutro = "";

function urlBase() {
    return window.base_url || "";
}

/** "1.234,5" ou "12.5" -> número; vazio = 0; inválido = NaN. */
function lerPercentual(texto) {
    const t = String(texto || "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
}
const formatar = (n) => Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3, useGrouping: false });

function coletar() {
    return {
        tipo: $("#tipo").val(),
        despesa: $("#despesa").val(),
        descricao: $("#descricao").val().trim(),
        perc: $("#tipo").val() === "O" ? lerPercentual($("#perc").val()) : 0,
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
}

/** Comissões, impostos e taxas: descrição = nome do tipo e percentual 0, travados (como no desktop). */
function aplicarTipo() {
    const tipo = $("#tipo").val();
    const outro = tipo === "O";
    if (!outro) {
        if (!$("#descricao").prop("readonly")) descricaoOutro = $("#descricao").val();
        $("#descricao").val(TIPOS[tipo]);
        $("#perc").val(formatar(0));
    } else if ($("#descricao").prop("readonly")) {
        $("#descricao").val(descricaoOutro);
    }
    $("#descricao, #perc").prop("readonly", !outro);
    $("#descricao_alerta").toggleClass("d-none", outro)
        .text(outro ? "" : `Margens do tipo ${TIPOS[tipo]} usam o nome do tipo e não têm percentual próprio: o valor vem de cada venda.`);
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (!d.descricao) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (Number.isNaN(d.perc)) pendentes.push({ campo: "#perc", texto: "Percentual: informe um número (ex.: 2,5)" });
    else if (d.perc < 0 || d.perc > 99.999) pendentes.push({ campo: "#perc", texto: "Percentual: deve ficar entre 0 e 99,999%" });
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
        ? await api_requisicao("PUT", "/margem_adicional/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/margem_adicional/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a margem adicional");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Margem adicional atualizada." : `Margem adicional ${resultado.dados.codigo} cadastrada.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/purchase/additional_margins/view/" + resultado.dados.codigo), 600);
}

const quantidade = (n, singular, plural) => {
    const q = Number(n) || 0;
    return q ? `${q.toLocaleString("pt-BR")} ${q === 1 ? singular : plural}` : "Nenhum";
};

async function carregar() {
    const resultado = await api_requisicao("GET", "/margem_adicional/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Margem adicional não encontrada." }, "Margem adicional não disponível");
        location.href = urlBase() + "/purchase/additional_margins";
        return false;
    }
    const r = resultado.dados;
    $("#tipo").val(r.tipo || "O");
    $("#despesa").val(r.despesa || "V");
    $("#descricao").val(r.descricao || "");
    descricaoOutro = r.tipo === "O" ? r.descricao || "" : "";
    $("#perc").val(formatar(r.perc));
    $("#ativo").prop("checked", r.ativo !== "N");

    $("#uso_produtos").text(quantidade(r.qtd_produtos, "produto", "produtos"));
    $("#uso_grades").text(Number(r.qtd_grades) ? quantidade(r.qtd_grades, "grade", "grades") : "Nenhuma");
    $("#uso_movimentos").text(quantidade(r.qtd_movimentos, "item", "itens"));
    const emUso = ["qtd_produtos", "qtd_grades", "qtd_movimentos"].some((c) => Number(r[c]) > 0);
    $("#uso_aviso").text(emUso
        ? "Em uso: esta margem não pode ser excluída. Se não for mais usada, desmarque \"Margem ativa\"."
        : "Sem uso: pode ser excluída pela listagem.");
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "comp_margem", registroId: $("#id").val() });
        }
        if (modo === "view") {
            $("#descricao_alerta").addClass("d-none");
            return;
        }
        aplicarTipo();

        $("#tipo").on("change", aplicarTipo);
        $("#perc").on("blur", function () {
            const n = lerPercentual($(this).val());
            if (!Number.isNaN(n)) $(this).val(formatar(n));
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-cadastro").on("input change", "input, select", function () {
            alterado = true;
            // Campo corrigido deixa de ficar vermelho
            $(this).removeClass("is-invalid");
        });
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $($("#tipo").val() === "O" ? "#descricao" : "#tipo").trigger("focus");
    });
}
