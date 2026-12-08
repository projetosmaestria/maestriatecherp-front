import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { configBuscaColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";

/*
 * Custo/hora de um colaborador (criar, editar e ver): colaborador, data a partir da qual vale, custo e observação,
 * com o histórico das vigências do colaborador e a opção de refazer o custo das horas já lançadas no período (com a
 * prévia de quantos lançamentos mudam). A API confere tudo de novo (422 com a lista; vigência repetida).
 */

let modo = "create";
let alterado = false;
let registro = null;
const leitura = () => modo === "view";
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function lerNumero(texto) {
    const t = String(texto ?? "").trim().replace(/^R\$\s*/, "");
    if (!t) return null;
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
}
const formatarNumero = (n) => (n === null || n === undefined || n === "" ? "" : Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

async function desenharHistorico() {
    const colaborador = $("#colaborador_id").val();
    if (!colaborador) return $("#historico_custo").html('<span class="text-muted">Escolha o colaborador para ver as vigências.</span>');
    const r = await api_get(`/colaborador_custo_hora/colaborador/${colaborador}`).catch(() => null);
    const lista = (r && r.data) || [];
    if (!lista.length) return $("#historico_custo").html('<span class="text-muted">Nenhum custo/hora cadastrado para este colaborador.</span>');
    $("#historico_custo").html(`<div class="table-responsive"><table class="table table-sm mb-0">
        <thead><tr><th>Vigência</th><th class="text-right">Custo/hora</th><th>Situação</th><th>Observação</th></tr></thead>
        <tbody>${lista.map((c) => `<tr${registro && Number(registro.id) === Number(c.id) ? ' class="table-active"' : ""}>
            <td><a href="${base()}/project/hourly_cost/view/${c.id}">${dataBr(c.vigencia_inicio)} ${c.vigencia_fim ? `a ${dataBr(c.vigencia_fim)}` : "em diante"}</a></td>
            <td class="text-right grid-numero">${moeda(c.custo_hora)}</td>
            <td>${c.vigente === "S" ? '<span class="badge badge-success">Vigente</span>' : c.futura === "S" ? '<span class="badge badge-info">Futura</span>' : '<span class="badge badge-light border">Encerrada</span>'}</td>
            <td>${escapar(c.observacao || "")}</td></tr>`).join("")}</tbody></table></div>`);
}

let temporizador = null;
function atualizarPrevia() {
    clearTimeout(temporizador);
    if (leitura()) return;
    temporizador = setTimeout(async () => {
        const custo = lerNumero($("#custo_hora").val());
        const params = { colaborador_id: $("#colaborador_id").val(), vigencia_inicio: $("#vigencia_inicio").val(), custo_hora: custo, id: $("#id").val() || 0 };
        if (!params.colaborador_id || !params.vigencia_inicio || custo === null || Number.isNaN(custo)) return;
        const r = await api_get("/colaborador_custo_hora/previa", params).catch(() => null);
        if (!r) return;
        const texto = r.lancamentos
            ? `Ao salvar, ${r.lancamentos} lançamento(s) de horas (${String(r.horas).replace(".", ",")} h) do período passam a usar este custo${r.em_meses_fechados ? `; ${r.em_meses_fechados} deles em meses fechados não mudam` : ""}.`
            : "Nenhuma hora lançada no período desta vigência tem custo diferente deste.";
        $("#previa_atualizacao").text(texto);
    }, 400);
}

function pendencias() {
    const erros = [];
    if (!$("#colaborador_id").val()) erros.push(["#colaborador_id_texto", "Informe o colaborador."]);
    if (!$("#vigencia_inicio").val()) erros.push(["#vigencia_inicio", "Informe a data a partir da qual o custo vale."]);
    const custo = lerNumero($("#custo_hora").val());
    if (custo === null) erros.push(["#custo_hora", "Informe o custo/hora."]);
    else if (Number.isNaN(custo) || custo < 0) erros.push(["#custo_hora", "Custo/hora inválido."]);
    return erros;
}
function mostrarErros(lista, textos) {
    $(".is-invalid").removeClass("is-invalid");
    const itens = textos || lista.map(([, t]) => t);
    if (!itens.length) return $("#erros_form").addClass("d-none").empty();
    $("#erros_form").removeClass("d-none").html(`<b>Corrija antes de gravar:</b><ul class="mb-0 pl-3">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`);
    lista.forEach(([c]) => $(c).addClass("is-invalid"));
    if (lista.length) $(lista[0][0]).trigger("focus");
}

async function salvar() {
    const erros = pendencias();
    mostrarErros(erros);
    if (erros.length) return;
    const corpo = {
        colaborador_id: Number($("#colaborador_id").val()),
        vigencia_inicio: $("#vigencia_inicio").val(),
        custo_hora: lerNumero($("#custo_hora").val()),
        observacao: $("#observacao").val(),
        atualizar_apontamentos: $("#atualizar_apontamentos").is(":checked") ? 1 : 0,
    };
    const $b = $("#btn_salvar").prop("disabled", true);
    const r = await api_requisicao(modo === "edit" ? "PUT" : "POST", modo === "edit" ? `/colaborador_custo_hora/${$("#id").val()}` : "/colaborador_custo_hora", corpo);
    $b.prop("disabled", false);
    if (!r.ok) {
        if (r.status === 422 && r.dados && Array.isArray(r.dados.erros)) return mostrarErros([], r.dados.erros);
        return avisarErroApi(r, "Não foi possível gravar");
    }
    alterado = false;
    toastr["success"](r.mensagem || "Custo/hora gravado.");
    const id = r.dados && r.dados.data && r.dados.data.id;
    setTimeout(() => { location.href = id ? `${base()}/project/hourly_cost/view/${id}` : `${base()}/project/hourly_cost`; }, 600);
}

export async function iniciarFormulario(m) {
    modo = m;
    $(async function () {
        const id = $("#id").val();
        if (id) {
            registro = await api_get(`/colaborador_custo_hora/${encodeURIComponent(id)}`).catch(() => null);
            if (!registro || !registro.id) {
                await Swal.fire({ icon: "error", title: "Custo/hora não encontrado" });
                location.href = `${base()}/project/hourly_cost`;
                return;
            }
            $("#colaborador_id").val(registro.colaborador_id);
            $("#colaborador_id_texto").val(`${registro.colaborador_id} - ${registro.nome_colaborador || ""}`);
            $("#vigencia_inicio").val(registro.vigencia_inicio);
            $("#custo_hora").val(formatarNumero(registro.custo_hora));
            $("#observacao").val(registro.observacao || "");
            $("#selos_custo").html(`${registro.vigente === "S" ? '<span class="badge badge-success">Vigente</span>' : registro.futura === "S" ? '<span class="badge badge-info">Vigência futura</span>' : '<span class="badge badge-light border">Encerrada</span>'}${registro.colaborador_ativo === "N" ? ' <span class="badge badge-secondary">colaborador inativo</span>' : ""}`);
            if (registro.horas_afetadas && registro.horas_afetadas.lancamentos && !leitura()) {
                $("#previa_atualizacao").text(`Há ${registro.horas_afetadas.lancamentos} lançamento(s) no período com outro custo.`);
            }
            iniciarHistorico({ tabela: "colaborador_custo_hora", registroId: id });
        } else {
            $("#vigencia_inicio").val(new Date().toLocaleDateString("sv-SE"));
            const inicial = Number($("#colaborador_inicial").val()) || 0;
            if (inicial) {
                const c = await api_get(`/colaborador/${inicial}`).catch(() => null);
                if (c && c.codigo) { $("#colaborador_id").val(c.codigo); $("#colaborador_id_texto").val(textoColaborador(c)); }
            }
        }
        desenharHistorico();
        if (leitura()) return;

        $("#btnBuscarColaborador, #colaborador_id_texto").on("click", () => abrirBusca({
            ...configBuscaColaborador({ titulo: "Colaborador" }),
            aoSelecionar: (c) => {
                $("#colaborador_id").val(c.codigo);
                $("#colaborador_id_texto").val(textoColaborador(c)).removeClass("is-invalid");
                alterado = true;
                desenharHistorico();
                atualizarPrevia();
            },
        }));
        $("#form_custo").on("input change", "input", () => { alterado = true; });
        $("#vigencia_inicio, #custo_hora").on("input change", atualizarPrevia);
        $("#custo_hora").on("blur", function () {
            const n = lerNumero($(this).val());
            if (n !== null && !Number.isNaN(n)) $(this).val(formatarNumero(n));
        });
        $("#btn_salvar").on("click", salvar);
        $("#form_custo").on("keydown", "input", (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(); } });
        atualizarPrevia();
        $(id ? "#custo_hora" : "#btnBuscarColaborador").trigger("focus");
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
    });
}
