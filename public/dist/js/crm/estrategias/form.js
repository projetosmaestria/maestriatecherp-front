import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { api_get } from "../../helpers/api/get.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { corParaHex } from "../../general/status/utils/cores.js";

/*
 * Cadastro de CRM e BI > Cadastros > Estratégias (194; um módulo para os três modos). Regras (a API confere de novo):
 * descrição e empresa obrigatórias, descrição única na empresa, pelo menos uma fase, sem fase repetida, fases só entre
 * os Status marcados como "CRM: fase" (os inativos só continuam se já estavam); a fase com lead ou oportunidade parada
 * nela não sai (409); ativar/inativar exige a 194.05.
 */

const API = "/crm_estrategia";
const ROTA = "crm/estrategias";
const base = () => window.base_url || "";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let modo = "create";
let alterado = false;
let fasesDisponiveis = [];
// Fases da estratégia na ordem: { fase, descricao, cor, ativo, encerra, oportunidades, leads }
let fases = [];

const leitura = () => modo === "view";

function desenharFases() {
    const $lista = $("#lista_fases");
    $("#qtd_fases").text(fases.length ? `· ${fases.length}` : "");
    $("#sem_fases").toggleClass("d-none", fases.length > 0 || leitura());
    if (!fases.length) {
        $lista.html('<li class="list-group-item px-0 text-muted">Nenhuma fase incluída.</li>');
        atualizarOpcoesFase();
        return;
    }
    $lista.html(fases.map((f, i) => {
        const emUso = (Number(f.oportunidades) || 0) + (Number(f.leads) || 0);
        const usos = [];
        if (Number(f.oportunidades)) usos.push(`${Number(f.oportunidades).toLocaleString("pt-BR")} oportunidade(s)`);
        if (Number(f.leads)) usos.push(`${Number(f.leads).toLocaleString("pt-BR")} lead(s)`);
        const selos = [
            f.encerra === "S" ? '<span class="badge badge-dark ml-1">Encerra a estratégia</span>' : "",
            f.ativo === "N" ? '<span class="badge badge-secondary ml-1">Status inativo</span>' : "",
        ].join("");
        const botoes = leitura() ? "" : `
            <div class="btn-group btn-group-sm ml-2" role="group" aria-label="Mover ou retirar a fase">
                <button type="button" class="btn btn-light border" data-mover="${i}" data-direcao="-1" ${i === 0 ? "disabled" : ""} title="Subir"><i class="fas fa-arrow-up"></i></button>
                <button type="button" class="btn btn-light border" data-mover="${i}" data-direcao="1" ${i === fases.length - 1 ? "disabled" : ""} title="Descer"><i class="fas fa-arrow-down"></i></button>
                <button type="button" class="btn btn-light border text-danger" data-retirar="${i}"
                    title="${emUso ? `Em uso: ${escapar(usos.join(" e "))}. Mude-os de fase antes de retirar.` : "Retirar da estratégia"}"><i class="fas ${emUso ? "fa-lock" : "fa-times"}"></i></button>
            </div>`;
        return `
            <li class="list-group-item px-0 d-flex align-items-center">
                <span class="grid-numero mr-2 text-muted" style="min-width:1.6rem">${i + 1}.</span>
                <span class="d-inline-block rounded border mr-2" style="width:.9rem;height:.9rem;background:${corParaHex(f.cor)}"></span>
                <div class="flex-grow-1">
                    <div class="grid-titulo">${escapar(f.descricao || `Status ${f.fase}`)}${selos}</div>
                    ${usos.length ? `<div class="grid-subtitulo">Nesta fase: ${escapar(usos.join(" e "))}</div>` : ""}
                </div>
                ${botoes}
            </li>`;
    }).join(""));
    atualizarOpcoesFase();
}

// Status marcados como fase que ainda não estão na estratégia (só os ativos)
function atualizarOpcoesFase() {
    const $sel = $("#nova_fase");
    if (!$sel.length) return;
    const usadas = new Set(fases.map((f) => Number(f.fase)));
    $sel.find("option:not(:first)").remove();
    fasesDisponiveis.filter((f) => f.ativo === "S" && !usadas.has(Number(f.codigo)))
        .forEach((f) => $sel.append(new Option(`${f.descricao}${f.encerra === "S" ? " (encerra a estratégia)" : ""}`, f.codigo)));
}

function incluirFase() {
    const codigo = Number($("#nova_fase").val());
    if (!codigo) return $("#nova_fase").trigger("focus");
    const f = fasesDisponiveis.find((x) => Number(x.codigo) === codigo);
    if (!f) return;
    fases.push({ fase: codigo, descricao: f.descricao, cor: f.cor, ativo: f.ativo, encerra: f.encerra, oportunidades: 0, leads: 0 });
    alterado = true;
    $("#nova_fase").removeClass("is-invalid");
    desenharFases();
    $("#nova_fase").val("").trigger("focus");
}

function preencher(r) {
    $("#descricao").val(r.descricao || "");
    $("#empresa").val(String(r.empresa || ""));
    // Empresa não liberada para escolha (ex.: inativa) continua aparecendo
    if (r.empresa && !$("#empresa").val()) {
        $("#empresa").append(new Option(`${r.empresa} - ${r.empresa_nome || ""}`, r.empresa)).val(String(r.empresa));
    }
    $("#ativo").prop("checked", r.ativo !== "N");
    $("#aviso_inativa").toggleClass("d-none", r.ativo !== "N");
    fases = (r.fases || []).map((f) => ({ ...f }));
    desenharFases();
}

function coletar() {
    return {
        descricao: $("#descricao").val().trim(),
        empresa: $("#empresa").val(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        fases: fases.map((f) => Number(f.fase)),
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    if (!$("#descricao").val().trim()) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (!$("#empresa").val()) pendentes.push({ campo: "#empresa", texto: "Empresa" });
    if (!fases.length) pendentes.push({ campo: "#nova_fase", texto: "Pelo menos uma fase" });
    $("#sem_fases").toggleClass("d-none", fases.length > 0);
    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${p.texto}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", `${API}/${$("#id").val()}`, dados)
        : await api_requisicao("POST", `${API}/`, dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    // 403 com o caminho da permissão; 409 com as fases em uso; 422 com os campos (mensagens da API)
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar a estratégia");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Estratégia atualizada." : "Estratégia cadastrada.", "Sucesso");
    setTimeout(() => (location.href = `${base()}/${ROTA}`), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", `${API}/${$("#id").val()}`);
    if (!resultado.ok || !resultado.dados || resultado.dados.codigo === undefined) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Estratégia não encontrada." }, "Estratégia não disponível");
        location.href = `${base()}/${ROTA}`;
        return false;
    }
    preencher(resultado.dados);
    return true;
}

function ligarEventos() {
    $("#btn_incluir_fase").on("click", incluirFase);
    $("#nova_fase").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); incluirFase(); } });
    $("#lista_fases").on("click", "[data-mover]", function () {
        const i = Number($(this).data("mover"));
        const j = i + Number($(this).data("direcao"));
        if (j < 0 || j >= fases.length) return;
        [fases[i], fases[j]] = [fases[j], fases[i]];
        alterado = true;
        desenharFases();
        $(`#lista_fases [data-mover="${j}"][data-direcao="${$(this).data("direcao")}"]`).trigger("focus");
    });
    $("#lista_fases").on("click", "[data-retirar]", function () {
        const i = Number($(this).data("retirar"));
        const f = fases[i];
        if ((Number(f.oportunidades) || 0) + (Number(f.leads) || 0)) {
            Swal.fire({
                icon: "info",
                title: "Fase em uso",
                html: `A fase <b>${escapar(f.descricao)}</b> tem leads ou oportunidades parados nela e não pode sair da estratégia.<br>Mude-os de fase antes ou mantenha a fase (a ordem pode mudar).`,
            });
            return;
        }
        fases.splice(i, 1);
        alterado = true;
        desenharFases();
    });
    $("#ativo").on("change", () => $("#aviso_inativa").toggleClass("d-none", $("#ativo").is(":checked")));
    $("#form-cadastro, #ativo").on("input change", () => (alterado = true));
    $("#btn_salvar").on("click", salvar);
    $("#descricao").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(); } });
    $(window).on("beforeunload", (e) => {
        if (!alterado) return undefined;
        e.preventDefault();
        return "";
    });
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        const opcoes = (await api_get(`${API}/opcoes`)) || {};
        fasesDisponiveis = Array.isArray(opcoes.fases) ? opcoes.fases : [];
        // Empresas ativas primeiro; as inativas vêm marcadas pela API
        (Array.isArray(opcoes.empresas) ? opcoes.empresas : []).forEach((e) => $("#empresa").append(new Option(e.texto, e.codigo)));

        // Ativar/inativar exige a 194.05: sem ela o clique na chave mostra o aviso
        const aviso = avisoPermissao("inativar");
        if (aviso && modo === "edit") $("#ativo").closest(".custom-switch").attr("data-sem-permissao", aviso);

        if (modo === "create") {
            if ($("#empresa option").length === 2) $("#empresa").val($("#empresa option").eq(1).val());
            desenharFases();
        } else {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "crm_estrategia", registroId: $("#id").val() });
        }
        if (modo === "view") return;
        ligarEventos();
        if (modo === "create") $("#descricao").trigger("focus");
    });
}
