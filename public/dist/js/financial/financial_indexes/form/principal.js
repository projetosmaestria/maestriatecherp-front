import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";

/*
 * Cadastro de índice financeiro (criar, editar e visualizar), como o SAX desktop (FINANCEIRO/view/uFrmIndiceFinanceiro.pas):
 * descrição, ativo e os índices mensais (mês mm/aaaa e percentual). No Maestria ERP os meses são editados na própria tabela e
 * tudo é gravado junto; a API confere de novo a descrição e os meses repetidos (422 com a lista).
 */

let alterado = false;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/financial/financial_indexes");
const dataBr = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** "2026-11" -> "11/2026" */
const mesBr = (mes) => (/^\d{4}-\d{2}$/.test(mes || "") ? `${mes.slice(5, 7)}/${mes.slice(0, 4)}` : "");
/** "11/2026" -> "2026-11" (null se inválido) */
function mesIso(texto) {
    const m = String(texto || "").trim().match(/^(\d{1,2})\/(\d{4})$/);
    if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return null;
    return `${m[2]}-${m[1].padStart(2, "0")}`;
}
/** Percentual digitado ("0,45", "-1", "1.234,5") -> número (NaN se vazio ou inválido). */
function lerPercentual(texto) {
    const t = String(texto ?? "").trim().replace("%", "");
    if (!t) return NaN;
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
}
const formatarPercentual = (n) => Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Mês seguinte ao mais recente da tabela (ou o mês atual), para a linha nova. */
function proximoMes() {
    const meses = $("#tabela_meses tbody .mes").map((_, el) => mesIso(el.value)).get().filter(Boolean).sort();
    const base = meses.length ? meses[meses.length - 1] : null;
    const d = base ? new Date(Number(base.slice(0, 4)), Number(base.slice(5, 7)), 1) : new Date();
    return `${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

function atualizarVazio() {
    $("#meses_vazio").toggleClass("d-none", $("#tabela_meses tbody tr").length > 0);
}

function linhaLeitura(m) {
    const n = Number(m.valor);
    return `<tr>
        <td class="grid-numero">${escapar(mesBr(m.mes))}</td>
        <td class="text-right grid-numero${n < 0 ? " text-danger" : ""}">${formatarPercentual(n)}%</td>
        <td></td>
    </tr>`;
}

function linhaEdicao(m = {}) {
    return `<tr data-codigo="${escapar(m.codigo || "")}">
        <td><input type="text" class="form-control form-control-sm mes" inputmode="numeric" maxlength="7" placeholder="mm/aaaa"
            aria-label="Mês (mm/aaaa)" value="${escapar(m.mes ? mesBr(m.mes) : m.texto || "")}"></td>
        <td><input type="text" class="form-control form-control-sm text-right valor" inputmode="decimal" maxlength="9" placeholder="0,00"
            aria-label="Percentual do mês" value="${m.valor !== undefined && m.valor !== "" ? formatarPercentual(m.valor) : ""}"></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover-mes" title="Remover o mês"><i class="fas fa-trash-alt text-danger"></i></button></td>
    </tr>`;
}

function desenharMeses(meses, leitura) {
    const ordenados = [...meses].sort((a, b) => String(b.mes).localeCompare(String(a.mes)));
    $("#tabela_meses tbody").html(ordenados.map((m) => (leitura ? linhaLeitura(m) : linhaEdicao(m))).join(""));
    atualizarVazio();
}

function lerMeses() {
    return $("#tabela_meses tbody tr").map((_, tr) => {
        const $tr = $(tr);
        return {
            $tr,
            codigo: $tr.data("codigo") || "",
            texto: $tr.find(".mes").val().trim(),
            mes: mesIso($tr.find(".mes").val()),
            valor: lerPercentual($tr.find(".valor").val()),
        };
    }).get();
}

/** Lista todos os problemas numa única mensagem e foca o primeiro campo. */
function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const problemas = [];
    if (!$("#descricao").val().trim()) {
        $("#descricao").addClass("is-invalid");
        problemas.push("Descrição");
    }
    const meses = lerMeses();
    const semMes = [];
    const semValor = [];
    const vistos = new Map();
    meses.forEach((m, i) => {
        if (!m.mes) {
            m.$tr.find(".mes").addClass("is-invalid");
            semMes.push(i + 1);
        } else {
            vistos.set(m.mes, [...(vistos.get(m.mes) || []), m]);
        }
        if (!Number.isFinite(m.valor) || m.valor < -100 || m.valor > 100) {
            m.$tr.find(".valor").addClass("is-invalid");
            semValor.push(m.mes ? mesBr(m.mes) : `linha ${i + 1}`);
        }
    });
    if (semMes.length) problemas.push(`Mês no formato mm/aaaa (linha${semMes.length > 1 ? "s" : ""} ${semMes.join(", ")})`);
    if (semValor.length) problemas.push(`Percentual entre -100 e 100 (${semValor.join(", ")})`);
    const repetidos = [...vistos].filter(([, lista]) => lista.length > 1);
    repetidos.forEach(([, lista]) => lista.forEach((m) => m.$tr.find(".mes").addClass("is-invalid")));
    if (repetidos.length) problemas.push(`Mês repetido: ${repetidos.map(([mes]) => mesBr(mes)).join(", ")} (cada mês aparece uma vez)`);

    if (!problemas.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        descricao: $("#descricao").val().trim(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        meses: lerMeses().map((m) => ({ codigo: m.codigo || undefined, mes: m.mes, valor: m.valor })),
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 sem as tabelas); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/indice_financeiro/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/indice_financeiro/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o índice");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Índice atualizado." : "Índice cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar(leitura) {
    const indice = await api_get_id("/indice_financeiro/", $("#id").val());
    if (!indice || typeof indice !== "object" || !indice.descricao) {
        Swal.fire({ icon: "error", title: "Índice não encontrado" }).then(voltar);
        return;
    }
    $("#descricao").val(indice.descricao);
    $("#ativo").prop("checked", indice.ativo !== "N");
    $("#data_cadastro").text(dataBr(indice.data_cadastro));
    desenharMeses(indice.meses || [], leitura);
}

/** Máscara mm/aaaa enquanto digita. */
function mascaraMes(input) {
    const digitos = input.value.replace(/\D/g, "").slice(0, 6);
    input.value = digitos.length > 2 ? `${digitos.slice(0, 2)}/${digitos.slice(2)}` : digitos;
}

export function iniciarFormulario(modo) {
    $(function () {
        const leitura = modo === "view";
        if (modo !== "create") {
            carregar(leitura);
            iniciarHistorico({ tabela: "indice_financeiro", registroId: $("#id").val() });
        } else {
            atualizarVazio();
        }
        if (leitura) return;

        $("#form-indice, #ativo").on("input change", () => (alterado = true));
        $("#btn_adicionar_mes").on("click", () => {
            $("#tabela_meses tbody").prepend(linhaEdicao({ texto: proximoMes() }));
            atualizarVazio();
            alterado = true;
            $("#tabela_meses tbody tr:first .valor").trigger("focus");
        });
        $("#tabela_meses").on("click", ".btn-remover-mes", function () {
            $(this).closest("tr").remove();
            atualizarVazio();
            alterado = true;
        });
        $("#tabela_meses").on("input", ".mes", function () { mascaraMes(this); });
        $("#tabela_meses").on("blur", ".valor", function () {
            const n = lerPercentual(this.value);
            if (Number.isFinite(n)) this.value = formatarPercentual(n);
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-indice").on("keydown", "input", (e) => {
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
