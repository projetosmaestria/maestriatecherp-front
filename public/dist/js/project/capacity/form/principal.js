import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { configBuscaColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";

/*
 * Jornada de um colaborador (criar, editar e ver): horas de segunda a domingo, empresa cujos feriados valem e
 * observação, com o total da semana calculado ao digitar. Em editar e ver, as ausências (folga, atestado,
 * treinamento, outro) são gravadas direto na API por um modal, e as férias do Controle de férias aparecem só para
 * consulta. A API confere tudo de novo (422 com a lista; uma jornada por colaborador; ausências sem sobreposição).
 */

const DIAS = ["seg", "ter", "qua", "qui", "sex", "sab", "dom"];
const TIPOS = { F: "Folga", A: "Atestado", T: "Treinamento", O: "Outro" };
let modo = "create";
let alterado = false;
let registro = null;
const leitura = () => modo === "view";

/** Duração digitada (8, 8:30, 8h30, 8,5, 4h) → minutos; null vazio; NaN inválido (mesma regra da API). */
function minutos(v) {
    const t = String(v ?? "").trim().toLowerCase().replace(/\s/g, "");
    if (!t) return null;
    let m = t.match(/^(\d{1,2})(?::|h)(\d{1,2})?m?$/);
    if (m) return Number(m[1]) * 60 + Number(m[2] || 0);
    m = t.match(/^(\d{1,2})(?:[.,](\d+))?h?$/);
    if (m) return Math.round(Number(`${m[1]}.${m[2] || 0}`) * 60);
    return NaN;
}
/** Minutos → texto do campo ("8", "8:30", ""). */
const paraCampo = (m) => { m = Number(m) || 0; if (!m) return ""; const r = m % 60; return r ? `${Math.floor(m / 60)}:${String(r).padStart(2, "0")}` : String(m / 60); };
/** Minutos → "8h", "7h30". */
const horas = (m) => { m = Number(m) || 0; if (!m) return "0h"; const r = m % 60; return `${Math.floor(m / 60)}h${r ? String(r).padStart(2, "0") : ""}`; };
const periodo = (a) => (a.inicio === a.fim ? dataBr(a.inicio) : `${dataBr(a.inicio)} a ${dataBr(a.fim)}`);

function atualizarTotal() {
    const total = DIAS.reduce((s, d) => { const m = minutos($(`#dia_${d}`).val()); return s + (Number.isNaN(m) || m === null ? 0 : m); }, 0);
    $("#total_semana").text(horas(total));
}
function preencherDias(valores) {
    DIAS.forEach((d, i) => $(`#dia_${d}`).val(valores[i] === undefined || valores[i] === "" || Number(valores[i]) === 0 ? "" : String(valores[i])).removeClass("is-invalid"));
    atualizarTotal();
}

async function carregarEmpresas(selecionada) {
    const lista = await api_get("/colaborador_jornada/empresas").catch(() => null);
    const $s = $("#empresa_feriados");
    (Array.isArray(lista) ? lista : []).forEach((e) => {
        $s.append(`<option value="${Number(e.filial)}">${escapar(`${e.filial} - ${e.nome || ""}${e.cidade ? ` (${e.cidade})` : ""}`)}</option>`);
    });
    if (selecionada && !$s.find(`option[value="${Number(selecionada)}"]`).length) $s.append(`<option value="${Number(selecionada)}">${Number(selecionada)}</option>`);
    $s.val(selecionada ? String(Number(selecionada)) : "");
}

// ------------------------------------------------------------------------------------------------
// Ausências e férias
// ------------------------------------------------------------------------------------------------

/** Atributos de um botão que exige 1047.02: sem a permissão, o clique mostra o aviso (template). */
const atributosAlterar = () => { const aviso = avisoPermissao("alterar"); return aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""; };

function desenharAusencias(ausencias, ferias) {
    const lista = Array.isArray(ausencias) ? ausencias : [];
    const attr = atributosAlterar();
    $("#lista_ausencias").html(!lista.length ? '<span class="text-muted">Nenhuma ausência cadastrada.</span>' : `<div class="table-responsive"><table class="table table-sm mb-0">
        <thead><tr><th>Período</th><th>Tipo</th><th>Horas</th><th>Motivo</th><th></th></tr></thead>
        <tbody>${lista.map((a) => `<tr${a.passada === "S" ? ' class="text-muted"' : ""}>
            <td class="text-nowrap">${periodo(a)} <span class="grid-subtitulo">${a.dias} ${Number(a.dias) === 1 ? "dia" : "dias"}</span>${a.passada === "S" ? ' <span class="badge badge-light border">passada</span>' : ""}</td>
            <td>${escapar(a.tipo_nome || TIPOS[a.tipo] || a.tipo)}</td>
            <td class="text-nowrap">${a.minutos_dia === null ? "Dia inteiro" : `${horas(a.minutos_dia)} por dia`}</td>
            <td>${escapar(a.motivo || "")}</td>
            <td class="text-right text-nowrap">
                <button type="button" class="btn btn-sm btn-light border btn-alterar-ausencia" data-id="${Number(a.id)}" title="Alterar a ausência" ${attr}><i class="fas fa-pen"></i></button>
                <button type="button" class="btn btn-sm btn-light border ml-1 btn-excluir-ausencia" data-id="${Number(a.id)}" title="Excluir a ausência" ${attr}><i class="fas fa-trash-alt text-danger"></i></button>
            </td></tr>`).join("")}</tbody></table></div>`);
    const fer = Array.isArray(ferias) ? ferias : [];
    $("#lista_ferias").html(!fer.length ? '<span class="text-muted">Nenhuma férias no Controle de férias a partir do último ano.</span>'
        : `<ul class="list-unstyled mb-0">${fer.map((f) => `<li><i class="fas fa-umbrella-beach text-muted mr-2" aria-hidden="true"></i>${periodo(f)}</li>`).join("")}</ul>`);
}

async function recarregarAusencias() {
    const colaborador = registro && registro.colaborador_id;
    if (!colaborador) return;
    const r = await api_get(`/colaborador_jornada/colaborador/${colaborador}`).catch(() => null);
    if (!r) return toastr["error"]("Não foi possível atualizar as ausências. Recarregue a página.");
    registro.ausencias = r.ausencias || [];
    registro.ferias = r.ferias || [];
    desenharAusencias(registro.ausencias, registro.ferias);
    desenharSelos();
}

function abrirModalAusencia(aus) {
    const hoje = new Date().toLocaleDateString("sv-SE");
    const diaInteiro = !aus || aus.minutos_dia === null;
    $("#modal-ausencia").remove();
    $("body").append(`
        <div class="modal fade" id="modal-ausencia" tabindex="-1" role="dialog" aria-labelledby="titulo_ausencia" aria-hidden="true">
            <div class="modal-dialog" role="document">
                <div class="modal-content">
                    <form onsubmit="return false" novalidate>
                        <div class="modal-header">
                            <div><h5 class="modal-title" id="titulo_ausencia">${aus ? "Alterar ausência" : "Nova ausência"}</h5><div class="grid-subtitulo">${escapar(registro.nome_colaborador || "")}</div></div>
                            <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                        </div>
                        <div class="modal-body">
                            <div class="form-row">
                                <div class="form-group col-6"><label for="aus_inicio" class="obrigatorio">Início</label><input type="date" class="form-control" id="aus_inicio" value="${aus ? aus.inicio : hoje}"></div>
                                <div class="form-group col-6"><label for="aus_fim" class="obrigatorio">Fim</label><input type="date" class="form-control" id="aus_fim" value="${aus ? aus.fim : hoje}"></div>
                            </div>
                            <div class="form-group">
                                <label for="aus_tipo" class="obrigatorio">Tipo</label>
                                <select class="form-control" id="aus_tipo">${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}"${(aus ? aus.tipo : "F") === k ? " selected" : ""}>${v}</option>`).join("")}</select>
                            </div>
                            <div class="form-row align-items-end">
                                <div class="form-group col-6">
                                    <div class="custom-control custom-checkbox">
                                        <input type="checkbox" class="custom-control-input" id="aus_dia_inteiro"${diaInteiro ? " checked" : ""}>
                                        <label class="custom-control-label" for="aus_dia_inteiro">Dia inteiro</label>
                                    </div>
                                </div>
                                <div class="form-group col-6">
                                    <label for="aus_horas">Horas ausentes por dia</label>
                                    <input type="text" class="form-control text-right" id="aus_horas" inputmode="decimal" autocomplete="off" maxlength="6" placeholder="Ex.: 2 ou 2:30" value="${aus && aus.minutos_dia !== null ? paraCampo(aus.minutos_dia) : ""}"${diaInteiro ? " disabled" : ""}>
                                </div>
                            </div>
                            <div class="form-group mb-0">
                                <label for="aus_motivo">Motivo</label>
                                <input type="text" class="form-control" id="aus_motivo" maxlength="255" value="${escapar(aus ? aus.motivo || "" : "")}" placeholder="Ex.: consulta médica">
                            </div>
                            <div class="campo-alerta d-none mt-3" id="aus_erros" role="alert"></div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                            <button type="submit" class="btn btn-primary" id="aus_salvar"><i class="fas fa-save mr-1"></i> Salvar</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>`);
    const $m = $("#modal-ausencia");
    const mostrarErros = (lista) => {
        $m.find(".is-invalid").removeClass("is-invalid");
        if (!lista.length) return $("#aus_erros").addClass("d-none").empty();
        $("#aus_erros").removeClass("d-none").html(`<b>Corrija antes de gravar:</b><ul class="mb-0 pl-3">${lista.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>`);
        lista.forEach(([c]) => { if (c) $(c).addClass("is-invalid"); });
        const primeiro = lista.find(([c]) => c);
        if (primeiro) $(primeiro[0]).trigger("focus");
    };
    $("#aus_dia_inteiro").on("change", function () {
        const inteiro = $(this).is(":checked");
        $("#aus_horas").prop("disabled", inteiro);
        if (!inteiro) $("#aus_horas").trigger("focus");
    });
    $("#aus_inicio").on("change", () => {
        const ini = $("#aus_inicio").val();
        if (ini && (!$("#aus_fim").val() || $("#aus_fim").val() < ini)) $("#aus_fim").val(ini);
    });
    $m.find("form").on("submit", async () => {
        const inicio = $("#aus_inicio").val();
        const fim = $("#aus_fim").val() || inicio;
        const inteiro = $("#aus_dia_inteiro").is(":checked");
        const erros = [];
        if (!inicio) erros.push(["#aus_inicio", "Informe o início da ausência."]);
        else if (fim < inicio) erros.push(["#aus_fim", "O fim da ausência não pode ser antes do início."]);
        if (!inteiro) {
            const m = minutos($("#aus_horas").val());
            if (m === null || Number.isNaN(m) || m <= 0 || m > 24 * 60) erros.push(["#aus_horas", 'Informe as horas ausentes por dia (ex.: 2 ou 2:30), ou marque "Dia inteiro".']);
        }
        mostrarErros(erros);
        if (erros.length) return;
        const corpo = {
            colaborador_id: Number(registro.colaborador_id), inicio, fim, tipo: $("#aus_tipo").val(),
            dia_inteiro: inteiro ? "S" : "N", horas_dia: inteiro ? "" : $("#aus_horas").val(), motivo: $("#aus_motivo").val(),
        };
        const $b = $("#aus_salvar").prop("disabled", true);
        const r = await api_requisicao(aus ? "PUT" : "POST", aus ? `/colaborador_jornada/ausencia/${aus.id}` : "/colaborador_jornada/ausencia", corpo);
        $b.prop("disabled", false);
        if (!r.ok) {
            if (r.status === 422 && r.dados && Array.isArray(r.dados.erros)) return mostrarErros(r.dados.erros.map((t) => [null, t]));
            return avisarErroApi(r, "Não foi possível gravar a ausência");
        }
        $m.modal("hide");
        toastr["success"](r.mensagem || "Ausência gravada.");
        recarregarAusencias();
    });
    $m.on("shown.bs.modal", () => $("#aus_inicio").trigger("focus"));
    $m.on("hidden.bs.modal", () => $m.remove()).modal("show");
}

async function excluirAusencia(aus) {
    const confirma = await Swal.fire({
        icon: "warning", title: "Excluir a ausência?",
        text: `${aus.tipo_nome || TIPOS[aus.tipo] || ""} ${periodo(aus)}. As horas desses dias voltam a contar na capacidade do colaborador.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#dc3545",
    });
    if (!confirma.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/colaborador_jornada/ausencia/${aus.id}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível excluir a ausência");
    toastr["success"](r.mensagem || "Ausência excluída.");
    recarregarAusencias();
}

function desenharSelos() {
    if (!registro) return;
    const selos = [];
    if (registro.colaborador_ativo === "N") selos.push('<span class="badge badge-secondary">colaborador inativo</span>');
    const hoje = new Date().toLocaleDateString("sv-SE");
    if ((registro.ausencias || []).some((a) => a.inicio <= hoje && a.fim >= hoje)) selos.push('<span class="badge badge-warning">ausente hoje</span>');
    if (registro.resumo) selos.push(`<span class="badge badge-light border">${escapar(registro.resumo)}</span>`);
    $("#selos_jornada").html(selos.join(" "));
}

// ------------------------------------------------------------------------------------------------
// Jornada
// ------------------------------------------------------------------------------------------------

function pendencias() {
    const erros = [];
    if (!$("#colaborador_id").val()) erros.push(["#colaborador_id_texto", "Informe o colaborador."]);
    let algum = false;
    DIAS.forEach((d) => {
        const m = minutos($(`#dia_${d}`).val());
        if (Number.isNaN(m) || (m !== null && (m < 0 || m > 24 * 60))) erros.push([`#dia_${d}`, `${$(`label[for="dia_${d}"]`).text()}: informe as horas (ex.: 8, 8:30 ou 4h) até 24 horas.`]);
        else if (m) algum = true;
    });
    if (!algum && !erros.some(([c]) => c.startsWith("#dia_"))) erros.push(["#dia_seg", "Informe as horas de pelo menos um dia da semana."]);
    return erros;
}
function mostrarErros(lista, textos) {
    $("#form_jornada .is-invalid").removeClass("is-invalid");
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
        dias: Object.fromEntries(DIAS.map((d) => [d, $(`#dia_${d}`).val().trim()])),
        empresa_feriados: $("#empresa_feriados").val() || "",
        observacao: $("#observacao").val(),
    };
    const $b = $("#btn_salvar").prop("disabled", true);
    const r = await api_requisicao(modo === "edit" ? "PUT" : "POST", modo === "edit" ? `/colaborador_jornada/${$("#id").val()}` : "/colaborador_jornada", corpo);
    $b.prop("disabled", false);
    if (!r.ok) {
        if (r.status === 422 && r.dados && Array.isArray(r.dados.erros)) return mostrarErros([], r.dados.erros);
        return avisarErroApi(r, "Não foi possível gravar");
    }
    alterado = false;
    toastr["success"](r.mensagem || "Jornada gravada.");
    const id = r.dados && r.dados.data && r.dados.data.id;
    setTimeout(() => { location.href = id ? `${base()}/project/capacity/view/${id}` : `${base()}/project/capacity`; }, 600);
}

/** Em "Nova jornada": se o colaborador já tem jornada, oferece abrir a dele (uma por colaborador). */
async function conferirJornadaExistente(colaborador) {
    if (modo !== "create" || !colaborador) return;
    const r = await api_get(`/colaborador_jornada/colaborador/${colaborador}`).catch(() => null);
    if (!r || !r.jornada || !r.jornada.id) return;
    const escolha = await Swal.fire({
        icon: "info", title: "Este colaborador já tem jornada",
        text: `${r.jornada.nome_colaborador || ""}: ${r.jornada.resumo || ""}. Cada colaborador tem uma jornada só; altere a que já existe.`,
        showCancelButton: true, confirmButtonText: "Abrir a jornada", cancelButtonText: "Escolher outro colaborador",
    });
    if (escolha.isConfirmed) {
        alterado = false;
        location.href = `${base()}/project/capacity/edit/${r.jornada.id}`;
    }
}

export async function iniciarFormulario(m) {
    modo = m;
    $(async function () {
        const id = $("#id").val();
        if (id) {
            registro = await api_get(`/colaborador_jornada/${encodeURIComponent(id)}`).catch(() => null);
            if (!registro || !registro.id) {
                await Swal.fire({ icon: "error", title: "Jornada não encontrada" });
                location.href = `${base()}/project/capacity`;
                return;
            }
            $("#colaborador_id").val(registro.colaborador_id);
            $("#colaborador_id_texto").val(`${registro.colaborador_id} - ${registro.nome_colaborador || ""}`);
            const porDia = Object.fromEntries((registro.dias || []).map((d) => [d.chave, d.minutos]));
            preencherDias(DIAS.map((d) => paraCampo(porDia[d])));
            $("#observacao").val(registro.observacao || "");
            await carregarEmpresas(registro.empresa_feriados);
            desenharAusencias(registro.ausencias, registro.ferias);
            desenharSelos();
            iniciarHistorico({ tabela: "colaborador_jornada", registroId: id });
            $("#btnNovaAusencia").on("click", () => abrirModalAusencia(null));
            $("#lista_ausencias").on("click", ".btn-alterar-ausencia", function () {
                const aus = (registro.ausencias || []).find((a) => Number(a.id) === Number($(this).data("id")));
                if (aus) abrirModalAusencia(aus);
            });
            $("#lista_ausencias").on("click", ".btn-excluir-ausencia", function () {
                const aus = (registro.ausencias || []).find((a) => Number(a.id) === Number($(this).data("id")));
                if (aus) excluirAusencia(aus);
            });
            if (location.hash === "#ausencias") {
                const alvo = document.getElementById("ausencias");
                if (alvo) alvo.scrollIntoView({ behavior: "smooth", block: "start" });
                $("#btnNovaAusencia").trigger("focus");
            }
        } else {
            await carregarEmpresas(null);
            const inicial = Number($("#colaborador_inicial").val()) || 0;
            if (inicial) {
                const c = await api_get(`/colaborador/${inicial}`).catch(() => null);
                if (c && c.codigo) { $("#colaborador_id").val(c.codigo); $("#colaborador_id_texto").val(textoColaborador(c)); conferirJornadaExistente(c.codigo); }
            }
        }
        atualizarTotal();
        if (leitura()) return;

        $("#btnBuscarColaborador, #colaborador_id_texto").on("click", () => abrirBusca({
            ...configBuscaColaborador({ titulo: "Colaborador" }),
            aoSelecionar: (c) => {
                $("#colaborador_id").val(c.codigo);
                $("#colaborador_id_texto").val(textoColaborador(c)).removeClass("is-invalid");
                alterado = true;
                conferirJornadaExistente(c.codigo);
            },
        }));
        $(".btn-atalho-jornada").on("click", function () {
            const valores = String($(this).data("dias") ?? "").split(",").map((v) => v.trim());
            preencherDias(DIAS.map((d, i) => valores[i] || ""));
            alterado = true;
        });
        $(".campo-horas").on("input", function () { $(this).removeClass("is-invalid"); atualizarTotal(); });
        $(".campo-horas").on("blur", function () {
            const v = minutos($(this).val());
            if (v === 0) $(this).val("");
            else if (v !== null && !Number.isNaN(v)) $(this).val(paraCampo(v));
            atualizarTotal();
        });
        $("#form_jornada").on("input change", "input, select", () => { alterado = true; });
        $("#btn_salvar").on("click", salvar);
        $("#form_jornada").on("keydown", "input", (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(); } });
        if (location.hash !== "#ausencias") $(id ? "#dia_seg" : "#btnBuscarColaborador").trigger("focus");
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
    });
}
