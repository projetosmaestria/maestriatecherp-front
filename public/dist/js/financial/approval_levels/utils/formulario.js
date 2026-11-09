import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { ligarBuscas, textoVinculo } from "./buscas.js";

/*
 * Formulário em modal de um cadastro das alçadas, nos modos "novo", "editar" e "ver" (sem a permissão de alterar).
 * Validação básica aqui (todos os pendentes numa mensagem, foco no primeiro); a API confere de novo e devolve
 * 422 com a lista dos problemas, mostrada pelo avisarErroApi sem perder o que foi digitado.
 */

const ID_MODAL = "modal-alcada";

// Modal de busca (helpers/modal_busca.js) aberto por cima do formulário: fica na frente e devolve a rolagem ao fechar
$(document).on("show.bs.modal", "#modal-busca-padrao", function () {
    if (!$(`#${ID_MODAL}`).hasClass("show")) return;
    $(this).css("z-index", 1060);
    setTimeout(() => $(".modal-backdrop").last().css("z-index", 1055));
});
$(document).on("hidden.bs.modal", "#modal-busca-padrao", function () {
    $(this).css("z-index", "");
    if ($(`#${ID_MODAL}`).hasClass("show")) $("body").addClass("modal-open");
});

function campoHtml(c) {
    const id = `f_${c.id}`;
    const rotulo = `<label for="${c.tipo === "busca" ? `${id}_texto` : id}" class="${c.obrigatorio ? "obrigatorio" : ""}">${escapar(c.rotulo)}</label>`;
    const ajuda = c.ajuda ? `<div class="ajuda">${escapar(c.ajuda)}</div>` : "";
    let controle = "";
    switch (c.tipo) {
        case "sn":
            return `<div class="${c.col || "col-12"}"><div class="form-group">
                <div class="custom-control custom-switch mt-md-4">
                    <input type="checkbox" class="custom-control-input" id="${id}">
                    <label class="custom-control-label" for="${id}">${escapar(c.rotulo)}</label>
                </div>${ajuda}</div></div>`;
        case "select":
            controle = `<select id="${id}" class="form-control"><option value="">Carregando…</option></select>`;
            break;
        case "busca":
            controle = `<div class="input-group">
                <input type="text" id="${id}_texto" class="form-control" readonly placeholder="${escapar(c.vazio || "")}" data-buscar="${id}" data-busca="${c.busca}">
                <input type="hidden" id="${id}" value="0">
                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-buscar="${id}" data-busca="${c.busca}" title="Buscar"><i class="fas fa-search"></i></button></div>
            </div>`;
            break;
        case "textarea":
            controle = `<textarea id="${id}" class="form-control" rows="2" maxlength="${c.max || 200}"></textarea>`;
            break;
        case "data":
            controle = `<input type="date" id="${id}" class="form-control">`;
            break;
        case "numero":
            controle = `<input type="number" id="${id}" class="form-control" step="1" inputmode="numeric" min="${c.min ?? ""}" max="${c.maxNum ?? ""}">`;
            break;
        case "moeda":
            controle = `<input type="number" id="${id}" class="form-control" step="0.01" min="0" inputmode="decimal">`;
            break;
        default:
            controle = `<input type="text" id="${id}" class="form-control" maxlength="${c.max || 100}" autocomplete="off">`;
    }
    return `<div class="${c.col || "col-12"}"><div class="form-group">${rotulo}${controle}${ajuda}</div></div>`;
}

const padraoDe = (c) => (typeof c.padrao === "function" ? c.padrao() : c.padrao ?? "");

function preencher($m, cfg, r) {
    cfg.campos.forEach((c) => {
        const $c = $m.find(`#f_${c.id}`);
        const v = r ? r[c.id] : padraoDe(c);
        if (c.tipo === "sn") $c.prop("checked", (v || padraoDe(c)) === "S");
        else if (c.tipo === "busca") {
            $c.val(Number(v) || 0);
            $m.find(`#f_${c.id}_texto`).val(r ? textoVinculo(v, r[c.nome]) : "");
        } else $c.val(v === null || v === undefined ? "" : String(v));
    });
}

/** Valores do formulário no formato da API (S/N, 0 para vínculo vazio). */
function coletar($m, cfg) {
    const d = {};
    cfg.campos.forEach((c) => {
        const $c = $m.find(`#f_${c.id}`);
        if (c.tipo === "sn") d[c.id] = $c.is(":checked") ? "S" : "N";
        else if (c.tipo === "busca") d[c.id] = Number($c.val()) || 0;
        else d[c.id] = String($c.val() ?? "").trim();
    });
    return d;
}

/** Campos obrigatórios, tamanhos e faixas; devolve [{ campo, texto }]. */
function pendencias(cfg, d) {
    const p = [];
    cfg.campos.forEach((c) => {
        const v = d[c.id];
        const vazio = c.tipo === "busca" ? !Number(v) : v === "" || v === null;
        if (c.obrigatorio && vazio) { p.push({ campo: c.id, texto: `${c.rotulo}: preencha` }); return; }
        if (vazio) return;
        if (c.max && String(v).length > c.max) p.push({ campo: c.id, texto: `${c.rotulo}: até ${c.max} caracteres` });
        if (c.tipo === "numero" && (!Number.isInteger(Number(v)) || (c.min !== undefined && Number(v) < c.min) || (c.maxNum !== undefined && Number(v) > c.maxNum))) {
            p.push({ campo: c.id, texto: `${c.rotulo}: número de ${c.min} a ${c.maxNum}` });
        }
        if (c.tipo === "moeda" && !(Number(v) >= 0)) p.push({ campo: c.id, texto: `${c.rotulo}: valor inválido` });
    });
    (cfg.validar(d) || []).forEach((texto) => p.push({ campo: null, texto }));
    return p;
}

function historicoHtml() {
    return `<div class="secoes-recolhiveis mt-2"><div class="card mb-0">
        <div class="card-header">
            <a data-toggle="collapse" href="#alcada_historico" role="button" aria-expanded="false" aria-controls="alcada_historico">
                <span>Histórico de alterações <small class="d-none d-md-inline">· quem alterou, quando e o que mudou <span class="historico-total"></span></small></span>
                <i class="fas fa-angle-down"></i>
            </a>
        </div>
        <div id="alcada_historico" class="collapse"><div class="card-body">
            <p class="historico-status text-muted mb-0">Carregando...</p>
            <ul class="historico-lista"></ul>
            <div class="text-center"><button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button></div>
        </div></div>
    </div></div>`;
}

/**
 * abrirFormulario({ entidade, cfg, id, modo, aoGravar })
 *   modo: "novo" | "editar" | "ver"; aoGravar(registro) depois de gravar.
 */
export async function abrirFormulario({ entidade, cfg, id = null, modo = "novo", aoGravar = () => {} }) {
    let registro = null;
    if (id) {
        const r = await api_requisicao("GET", `/alcadas/${entidade}/${id}`);
        if (!r.ok) { avisarErroApi(r, "Não foi possível abrir o registro"); return; }
        registro = r.dados;
    }
    const ver = modo === "ver";
    const titulo = modo === "novo" ? cfg.novo : `${ver ? "" : "Editar "}${cfg.singular}: ${cfg.rotulo(registro)}`;
    const historico = id && $(".tela").data("historico") === 1;

    $(`#${ID_MODAL}`).remove();
    $("body").append(`
        <div class="modal fade" id="${ID_MODAL}" tabindex="-1" role="dialog" aria-labelledby="${ID_MODAL}_titulo" aria-hidden="true" data-backdrop="static">
            <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title" id="${ID_MODAL}_titulo">${escapar(titulo.charAt(0).toUpperCase() + titulo.slice(1))}</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        ${ver ? '<div class="alert alert-light border small mb-3"><i class="fas fa-lock mr-1"></i>Somente consulta: alterar exige a permissão 1021.03.</div>' : ""}
                        <form onsubmit="return false" novalidate><div class="row">${cfg.campos.map(campoHtml).join("")}</div></form>
                        ${historico ? historicoHtml() : ""}
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-light border" data-dismiss="modal">${ver ? "Fechar" : "Cancelar"}</button>
                        ${ver ? "" : `<button type="button" class="btn btn-primary btn-salvar"><i class="fas fa-check mr-1"></i> Salvar</button>`}
                    </div>
                </div>
            </div>
        </div>`);
    const $m = $(`#${ID_MODAL}`);

    // Selects que dependem de outros cadastros (níveis, aprovadores)
    await Promise.all(cfg.campos.filter((c) => c.tipo === "select").map(async (c) => {
        const opcoes = await c.opcoes().catch(() => []);
        $m.find(`#f_${c.id}`).html(opcoes.map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join(""));
    }));
    preencher($m, cfg, registro);
    // Registro salvo com vínculo que não está mais na lista (ex.: aprovador inativado): mostra o código
    cfg.campos.filter((c) => c.tipo === "select" && registro).forEach((c) => {
        const $s = $m.find(`#f_${c.id}`);
        const v = String(registro[c.id] ?? "");
        if (v && !$s.find(`option[value="${v}"]`).length) $s.append(`<option value="${escapar(v)}">${escapar(v)}</option>`).val(v);
    });
    if (ver) $m.find("input, select, textarea, [data-buscar]").prop("disabled", true);
    ligarBuscas($m);
    if (historico) iniciarHistorico({ tabela: cfg.tabela, registroId: id, secao: "#alcada_historico" });

    const inicial = JSON.stringify(coletar($m, cfg));
    let gravado = false;

    $m.on("hide.bs.modal", function (e) {
        if (e.target !== this || ver || gravado || JSON.stringify(coletar($m, cfg)) === inicial) return;
        e.preventDefault();
        Swal.fire({
            icon: "warning", title: "Descartar as alterações?", text: "Há dados alterados que ainda não foram salvos.",
            showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Continuar editando", confirmButtonColor: "#b42318",
        }).then((r) => { if (r.isConfirmed) { gravado = true; $m.modal("hide"); } });
    });
    $m.on("hidden.bs.modal", (e) => { if (e.target === $m[0]) $m.remove(); });
    $m.on("shown.bs.modal", () => { if (!ver) $m.find("input:not([type=hidden]):not([readonly]), select, textarea").first().trigger("focus"); });

    $m.on("click", ".btn-salvar", async () => {
        const dados = coletar($m, cfg);
        const pendentes = pendencias(cfg, dados);
        if (pendentes.length) {
            await Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` });
            const primeiro = pendentes.find((p) => p.campo);
            if (primeiro) ($m.find(`#f_${primeiro.campo}_texto`).length ? $m.find(`#f_${primeiro.campo}_texto`) : $m.find(`#f_${primeiro.campo}`)).trigger("focus");
            return;
        }
        const r = await api_requisicao(id ? "PUT" : "POST", `/alcadas/${entidade}${id ? `/${id}` : ""}`, dados);
        if (!r.ok) { avisarErroApi(r, "Não foi possível salvar"); return; }
        gravado = true;
        toastr["success"]("Registro salvo.", "Alçadas de aprovação");
        $m.modal("hide");
        aoGravar(r.dados);
    });

    $m.modal("show");
}

/** Abre no modo certo: editar com a permissão 1021.03, senão só consulta. */
export const modoAbrir = () => (avisoPermissao("alterar") ? "ver" : "editar");

/**
 * Inativa um registro (caminho quando a exclusão é recusada por uso): relê o registro e grava com ativo = N,
 * pois a API valida o cadastro inteiro.
 */
export async function inativar({ entidade, cfg, id }) {
    const lido = await api_requisicao("GET", `/alcadas/${entidade}/${id}`);
    if (!lido.ok) return lido;
    const corpo = Object.fromEntries(cfg.campos.map((c) => [c.id, lido.dados[c.id] ?? ""]));
    corpo.ativo = "N";
    return api_requisicao("PUT", `/alcadas/${entidade}/${id}`, corpo);
}
