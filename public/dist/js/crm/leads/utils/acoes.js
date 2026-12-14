import { escapar, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, cartao } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { documento } from "../../../helpers/buscas/cliente.js";
import {
    seloCor, rota, convertido, codigoFase, faseEncerra, nomeOpcao, codigoOpcao, textoValido, telefoneValido, textoRetorno, hoje, dataValida,
} from "./comum.js";

/*
 * Menu "Mais ações" do lead (linha da listagem, prévia e formulário), com as ações do desktop que fazem sentido na web
 * (untLeads.pas e Detalhes u_dashboardcrmlead.pas; decisão 19 de ../api/docs/crm/01_leads_levantamento.md):
 *   Nova nota                 situação do lead, texto e contato telefônico (POST /crm_lead/:id/notas, 191.03 — "alterar")
 *   Mudar a fase              fases da estratégia (PUT /crm_lead/:id/fase, 191.03)
 *   Agendar retorno           responsável, data/hora e concluído (PUT /crm_lead/:id/retorno, 191.16 — "retorno")
 *   Nova tarefa               formulário de tarefas com o lead como dono (project/tasks/create?lead=N, 191.03)
 *   Novo compromisso          Agenda com o compromisso novo já ligado ao lead (general/agenda?lead=N, 191.06 — "compromisso"
 *                             e a 578.02 da Agenda; etapa 5, decisão 8a de ../api/docs/crm/02_tarefas_levantamento.md)
 *   Atribuir vendedor / operador e captador   PUT /crm_lead/atribuir (191.13 — "atribuir"); também em lote na grid
 *   Converter em cliente e oportunidade   clientes parecidos → usar um (POST /:id/converter) ou cadastrar novo (191.07)
 *   Indicações               leads novos indicados por este (POST /crm_lead/:id/indicacoes, 191.02 — "incluir"; etapa 4b)
 *   Notas e histórico, Ver cliente, Oportunidades do lead, Leads parecidos, Clientes com mesmo telefone/e-mail
 * A API confere as permissões de novo.
 */

const registros = new Map();
let aoMudar = () => {};

export function lembrar(l) {
    if (!l || l.codigo === undefined) return;
    registros.set(String(l.codigo), { ...(registros.get(String(l.codigo)) || {}), ...l });
}

const clienteDo = (l) => Number(l.cliente_id) || Number(l.cliente && l.cliente.id) || 0;

const GRUPOS = (l) => [
    ["Registrar", [
        ["nova-nota", "fa-comment-medical", "Nova nota", { permissao: "alterar" }],
        ["mudar-fase", "fa-forward", "Mudar a fase", { permissao: "alterar", indisponivel: convertido(l) ? "O lead já foi convertido em cliente: a fase não muda mais." : "" }],
        ["agendar-retorno", "fa-bell", "Agendar retorno", { permissao: "retorno" }],
        ["nova-tarefa", "fa-tasks", "Nova tarefa", { permissao: "tarefa" }],
        ["novo-compromisso", "fa-calendar-plus", "Novo compromisso", { permissao: "compromisso" }],
        ["indicacoes", "fa-user-friends", "Indicações", { permissao: "incluir" }],
    ]],
    ["Responsáveis", [
        ["atribuir-vendedor", "fa-user-tie", "Atribuir vendedor", { permissao: "atribuir" }],
        ["atribuir-operador", "fa-headset", "Atribuir operador/captador", { permissao: "atribuir" }],
    ]],
    ["Converter", [
        ["converter", "fa-user-check", "Converter em cliente e oportunidade", { permissao: "converter", indisponivel: convertido(l) ? "O lead já foi convertido em cliente." : "" }],
    ]],
    ["Consultar", [
        ["notas", "fa-sticky-note", "Notas e histórico"],
        ["cliente", "fa-user", "Ver cliente", { indisponivel: clienteDo(l) ? "" : "O lead ainda não foi convertido em cliente." }],
        ["oportunidades", "fa-handshake", "Oportunidades do lead"],
        ["parecidos", "fa-clone", "Leads parecidos"],
        ["clientes-parecidos", "fa-address-book", "Clientes com mesmo telefone/e-mail"],
    ]],
];

export function itensMenu(l) {
    lembrar(l);
    return montarItens(GRUPOS(registros.get(String(l.codigo))), { atributo: "acao-lead", codigo: l.codigo });
}

const subtitulo = (l) => [`Nº ${escapar(l.codigo)}`, escapar(textoValido(l.nome))].filter(Boolean).join(" · ");
const lista = (d) => (Array.isArray(d) ? d : d && Array.isArray(d.data) ? d.data : []);

/* ------------------------------------------------------------------ Opções (situações, estratégias, padrões) */

let opcoes = null;
export async function carregarOpcoes() {
    if (!opcoes) opcoes = consultar("/crm_lead/opcoes").catch((r) => { opcoes = null; throw r; });
    return opcoes;
}
export const definirOpcoes = (o) => { opcoes = Promise.resolve(o); };

/* ------------------------------------------------------------------ Notas */

/** Cartão de uma nota (manual) ou registro automático (troca de fase, situação, atribuição, retorno). */
export function cartaoNota(n) {
    const automatica = n.automatico === "S" || n.automatico === true;
    const situacao = textoValido(n.situacao_nome || (typeof n.situacao === "string" ? n.situacao : ""));
    const tipo = automatica
        ? '<span class="badge badge-light border">Registro automático</span>'
        : `<span class="badge badge-info">${escapar(situacao || "Nota")}</span>`;
    const contato = n.contato_telefonico === "S" || n.contato_telefonico === true ? ' <span class="badge badge-success"><i class="fas fa-phone mr-1"></i>Contato telefônico</span>' : "";
    const quando = n.data_hora || n.data;
    return cartao(
        `<span>${tipo}${contato}</span><span class="grid-subtitulo">${dataBr(quando)} ${escapar(n.hora || "")}${textoValido(n.usuario_nome || n.usuario) ? ` · ${escapar(n.usuario_nome || n.usuario)}` : ""}</span>`,
        `<div style="white-space:pre-line">${escapar(n.mensagem ?? n.texto ?? "")}</div>`,
    );
}

async function notas(l) {
    const $m = janela("Notas e histórico", subtitulo(l), "modal-lg");
    try {
        const itens = lista(await consultar(`/crm_lead/${encodeURIComponent(l.codigo)}/notas`));
        $m.find(".modal-body").html(`
            <div class="tela-resumo mb-2">${itens.length} registro${itens.length === 1 ? "" : "s"}</div>
            ${itens.map(cartaoNota).join("") || '<p class="text-muted mb-0">Nenhuma nota registrada.</p>'}`);
    } catch (r) {
        falhou($m, r);
    }
}

/** Janela "Nova nota": situação do lead (opcional, muda a situação), texto e contato telefônico efetuado. */
export async function novaNota(l, depois = null) {
    const $m = janela("Nova nota", subtitulo(l), "modal-lg");
    let o;
    try { o = await carregarOpcoes(); } catch (r) { return falhou($m, r); }
    const situacoes = o.situacoes || [];
    $m.find(".modal-body").html(`
        <form id="nota_form" novalidate onsubmit="return false">
            <div class="form-row">
                <div class="form-group col-12 col-md-6">
                    <label for="nota_situacao">Situação do lead</label>
                    <select class="form-control" id="nota_situacao"><option value="">Manter a situação atual</option>${situacoes.map((s) => `<option value="${escapar(codigoOpcao(s))}">${escapar(nomeOpcao(s))}</option>`).join("")}</select>
                    <div class="ajuda">Escolhida, a situação do lead muda e fica registrada no histórico.</div>
                </div>
                <div class="form-group col-12 col-md-6 d-flex align-items-end">
                    <div class="custom-control custom-checkbox mb-2">
                        <input type="checkbox" class="custom-control-input" id="nota_contato">
                        <label class="custom-control-label" for="nota_contato">Contato telefônico efetuado</label>
                    </div>
                </div>
                <div class="form-group col-12">
                    <label for="nota_texto" class="obrigatorio">Nota</label>
                    <textarea class="form-control" id="nota_texto" rows="5" maxlength="20000" placeholder="O que foi conversado, combinado ou observado"></textarea>
                </div>
            </div>
        </form>`);
    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="nota_gravar"><i class="fas fa-check mr-1"></i>Incluir nota</button>`);
    setTimeout(() => $m.find("#nota_texto").trigger("focus"), 400);

    $m.on("click", "#nota_gravar", async () => {
        const mensagem = $m.find("#nota_texto").val().trim();
        $m.find(".is-invalid").removeClass("is-invalid");
        if (!mensagem) {
            $m.find("#nota_texto").addClass("is-invalid").trigger("focus");
            toastr["warning"]("Preencha: Nota.");
            return;
        }
        const $b = $m.find("#nota_gravar").prop("disabled", true);
        const situacao = Number($m.find("#nota_situacao").val()) || null;
        const r = await api_requisicao("POST", `/crm_lead/${encodeURIComponent(l.codigo)}/notas`, {
            ...(situacao ? { situacao } : {}), mensagem, contato_telefonico: $m.find("#nota_contato").is(":checked") ? "S" : "N",
        });
        $b.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível incluir a nota");
        $m.modal("hide");
        toastr["success"]("Nota incluída.");
        if (depois) depois(r.dados);
        else aoMudar(l.codigo);
    });
}

/* ------------------------------------------------------------------ Fase */

/** Grava a nova fase (PUT /:id/fase). Fase que encerra a estratégia grava o término e a situação de encerramento. */
export async function gravarFase(l, fase) {
    const r = await api_requisicao("PUT", `/crm_lead/${encodeURIComponent(l.codigo)}/fase`, { fase: Number(fase) });
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível mudar a fase");
        return null;
    }
    const d = r.dados || {};
    const nome = d.fase_nome || d.fase_descricao || (typeof d.fase === "string" ? d.fase : "");
    toastr["success"](nome ? `Fase alterada para "${nome}".` : "Fase alterada.");
    aoMudar(l.codigo);
    return d;
}

async function mudarFase(l) {
    const $m = janela("Mudar a fase", subtitulo(l), "modal-md");
    let r;
    let o;
    try { [r, o] = await Promise.all([consultar(`/crm_lead/${encodeURIComponent(l.codigo)}`), carregarOpcoes()]); } catch (e) { return falhou($m, e); }
    const estrategia = (o.estrategias || []).find((e) => Number(codigoOpcao(e)) === Number(r.estrategia));
    const fases = (estrategia && estrategia.fases) || r.fases || [];
    if (!fases.length) {
        $m.find(".modal-body").html('<div class="alert alert-info mb-0">A estratégia deste lead não tem fases (ou não está liberada para você).</div>');
        return;
    }
    const atual = Number(r.fase);
    $m.find(".modal-body").html(`
        <p class="grid-subtitulo">Estratégia ${escapar(estrategia ? nomeOpcao(estrategia) : r.estrategia_nome || "")}. Uma fase que encerra a estratégia grava o término e a situação de encerramento dos parâmetros do CRM.</p>
        <div class="list-group">${fases.map((f, i) => `
            <button type="button" class="list-group-item list-group-item-action d-flex align-items-center justify-content-between ${codigoFase(f) === atual ? "active" : ""}" data-fase="${codigoFase(f)}">
                <span><span class="text-muted mr-2">${i + 1}.</span>${seloCor(f.descricao, f.cor)}</span>
                <span>${faseEncerra(f) ? '<small><i class="fas fa-flag-checkered mr-1"></i>encerra</small>' : ""}${codigoFase(f) === atual ? '<small class="ml-2">atual</small>' : ""}</span>
            </button>`).join("")}</div>`);
    $m.on("click", "[data-fase]", async function () {
        const fase = Number($(this).data("fase"));
        if (fase === atual) return;
        $m.find("[data-fase]").prop("disabled", true);
        const d = await gravarFase(l, fase);
        if (d) $m.modal("hide");
        else $m.find("[data-fase]").prop("disabled", false);
    });
}

/* ------------------------------------------------------------------ Retorno agendado (191.16) */

async function agendarRetorno(l) {
    const $m = janela("Agendar retorno", subtitulo(l), "modal-md");
    let r;
    try { r = await consultar(`/crm_lead/${encodeURIComponent(l.codigo)}`); } catch (e) { return falhou($m, e); }
    const quando = dataValida(r.retorno_data_hora || r.proximo_retorno || r.data_retorno) ? String(r.retorno_data_hora || r.proximo_retorno || r.data_retorno).replace(" ", "T").slice(0, 16) : `${hoje()}T09:00`;
    const usuario = Number(r.retorno_usuario) || 0;
    const usuarioNome = r.retorno_usuario_nome || "";
    const concluido = r.retorno_concluido === "S" || r.retorno_concluido === true;
    $m.find(".modal-body").html(`
        <form novalidate onsubmit="return false">
            <div class="form-group">
                <label for="ret_usuario_texto" class="obrigatorio">Responsável pelo retorno</label>
                <input type="hidden" id="ret_usuario" value="${usuario || ""}">
                <div class="input-group">
                    <input type="text" class="form-control" id="ret_usuario_texto" readonly placeholder="Selecione o colaborador" value="${usuario ? escapar(`${usuario} - ${usuarioNome}`) : ""}">
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="ret_buscar" title="Buscar"><i class="fas fa-search"></i></button></div>
                </div>
            </div>
            <div class="form-group">
                <label for="ret_data" class="obrigatorio">Data e hora</label>
                <input type="datetime-local" class="form-control" id="ret_data" value="${escapar(quando)}">
            </div>
            <div class="custom-control custom-checkbox">
                <input type="checkbox" class="custom-control-input" id="ret_concluido" ${concluido ? "checked" : ""}>
                <label class="custom-control-label" for="ret_concluido">Retorno concluído</label>
            </div>
            ${textoRetorno(r.retorno_data_hora || r.proximo_retorno || r.data_retorno) ? `<div class="ajuda mt-2">Retorno atual: ${escapar(textoRetorno(r.retorno_data_hora || r.proximo_retorno || r.data_retorno))}${concluido ? " (concluído)" : ""}.</div>` : ""}
        </form>`);
    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="ret_gravar"><i class="fas fa-check mr-1"></i>Gravar retorno</button>`);
    const escolher = () => abrirBusca({
        ...configBuscaColaborador({ titulo: "Responsável pelo retorno" }),
        aoSelecionar: (c) => { $m.find("#ret_usuario").val(c.codigo); $m.find("#ret_usuario_texto").val(textoColaborador(c)).removeClass("is-invalid"); },
        temValor: () => !!$m.find("#ret_usuario").val(),
    });
    $m.on("click", "#ret_buscar, #ret_usuario_texto", escolher);
    $m.on("click", "#ret_gravar", async () => {
        const dados = { usuario: Number($m.find("#ret_usuario").val()) || 0, data_hora: String($m.find("#ret_data").val() || "").replace("T", " "), concluido: $m.find("#ret_concluido").is(":checked") ? "S" : "N" };
        const pendentes = [];
        $m.find(".is-invalid").removeClass("is-invalid");
        if (!dados.usuario) pendentes.push(["#ret_usuario_texto", "Responsável pelo retorno"]);
        if (!dados.data_hora) pendentes.push(["#ret_data", "Data e hora"]);
        if (pendentes.length) {
            pendentes.forEach(([c]) => $m.find(c).addClass("is-invalid"));
            toastr["warning"](`Preencha: ${pendentes.map(([, t]) => t).join(", ")}.`);
            return;
        }
        if (dados.data_hora.length === 16) dados.data_hora += ":00";
        const $b = $m.find("#ret_gravar").prop("disabled", true);
        const res = await api_requisicao("PUT", `/crm_lead/${encodeURIComponent(l.codigo)}/retorno`, dados);
        $b.prop("disabled", false);
        if (!res.ok) return avisarErroApi(res, "Não foi possível gravar o retorno");
        $m.modal("hide");
        toastr["success"](dados.concluido === "S" ? "Retorno concluído." : "Retorno agendado.");
        aoMudar(l.codigo);
    });
}

/* ------------------------------------------------------------------ Atribuições (191.13) */

/**
 * Atribuir vendedor ou operador/captador a um ou vários leads (tudo ou nada). Estratégia, fase, probabilidade e
 * vencimento ficam "manter" salvo escolha; ao atribuir vendedor, a fase sugerida é a dos parâmetros do CRM e a
 * situação passa a ser a "situação padrão do vendedor" (a API aplica).
 */
export async function atribuir({ ids, tipo, depois = null }) {
    const vendedor = tipo === "vendedor";
    const titulo = vendedor ? "Atribuir vendedor" : "Atribuir operador/captador";
    const $m = janela(titulo, `${ids.length} lead${ids.length === 1 ? "" : "s"}${ids.length === 1 ? ` · nº ${escapar(ids[0])}` : " selecionados"}`, "modal-lg");
    let o;
    try { o = await carregarOpcoes(); } catch (r) { return falhou($m, r); }
    const padroes = o.padroes || {};
    const pessoa = (campo, rotulo) => `
        <div class="form-group col-12 col-md-6">
            <label for="atr_${campo}_texto">${rotulo}</label>
            <input type="hidden" id="atr_${campo}">
            <div class="input-group">
                <input type="text" class="form-control atr-busca" id="atr_${campo}_texto" data-campo="${campo}" readonly placeholder="Manter o atual">
                <div class="input-group-append">
                    <button type="button" class="btn btn-outline-secondary atr-busca" data-campo="${campo}" title="Buscar"><i class="fas fa-search"></i></button>
                    <button type="button" class="btn btn-outline-secondary atr-limpar" data-campo="${campo}" title="Manter o atual"><i class="fas fa-times"></i></button>
                </div>
            </div>
        </div>`;
    const estrategias = o.estrategias || [];
    $m.find(".modal-body").html(`
        <form novalidate onsubmit="return false">
            <div class="form-row">
                ${vendedor ? pessoa("vendedor", "Vendedor") : `${pessoa("operador", "Operador")}${pessoa("captador", "Captador")}`}
            </div>
            <p class="grid-subtitulo mb-2">Os campos abaixo ficam como estão em cada lead, a não ser que você escolha um valor.${vendedor ? " A situação passa a ser a situação padrão do vendedor dos parâmetros do CRM." : ""}</p>
            <div class="form-row">
                <div class="form-group col-12 col-md-6">
                    <label for="atr_estrategia">Estratégia</label>
                    <select class="form-control" id="atr_estrategia"><option value="">Manter</option>${estrategias.map((e) => `<option value="${escapar(codigoOpcao(e))}">${escapar(nomeOpcao(e))}</option>`).join("")}</select>
                </div>
                <div class="form-group col-12 col-md-6">
                    <label for="atr_fase">Fase</label>
                    <select class="form-control" id="atr_fase" disabled><option value="">Manter</option></select>
                    <div class="ajuda">Escolha a estratégia para mudar a fase${vendedor ? " (vem sugerida a fase do vendedor dos parâmetros do CRM)" : ""}.</div>
                </div>
                <div class="form-group col-12 col-md-6">
                    <label for="atr_probabilidade">Probabilidade</label>
                    <select class="form-control" id="atr_probabilidade"><option value="">Manter</option><option value="QUENTE">Quente</option><option value="MEDIA">Média</option><option value="FRIA">Fria</option></select>
                </div>
                <div class="form-group col-12 col-md-6">
                    <label for="atr_vencimento">Vencimento</label>
                    <input type="date" class="form-control" id="atr_vencimento">
                    <div class="ajuda">Vazio mantém o vencimento de cada lead.</div>
                </div>
            </div>
        </form>`);
    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="atr_gravar"><i class="fas fa-check mr-1"></i>Atribuir</button>`);

    const preencherFases = (sugerida = null) => {
        const e = estrategias.find((x) => String(codigoOpcao(x)) === String($m.find("#atr_estrategia").val()));
        const $f = $m.find("#atr_fase").empty().append(new Option(e ? "Primeira fase / sugerida" : "Manter", "")).prop("disabled", !e);
        (e ? e.fases || [] : []).forEach((f, i) => $f.append(new Option(`${i + 1}. ${f.descricao}${faseEncerra(f) ? " (encerra)" : ""}`, codigoFase(f))));
        if (e && sugerida && (e.fases || []).some((f) => codigoFase(f) === Number(sugerida))) $f.val(String(sugerida));
        else if (e && (e.fases || []).length) $f.val(String(codigoFase(e.fases[0])));
    };
    $m.on("change", "#atr_estrategia", () => preencherFases(vendedor ? padroes.fase_vendedor : null));
    $m.on("click", ".atr-busca", function () {
        const campo = $(this).data("campo");
        abrirBusca({
            ...configBuscaColaborador({ titulo: { vendedor: "Vendedor", operador: "Operador", captador: "Captador" }[campo] }),
            aoSelecionar: (c) => { $m.find(`#atr_${campo}`).val(c.codigo); $m.find(`#atr_${campo}_texto`).val(textoColaborador(c)).removeClass("is-invalid"); },
            temValor: () => !!$m.find(`#atr_${campo}`).val(),
        });
    });
    $m.on("click", ".atr-limpar", function () {
        const campo = $(this).data("campo");
        $m.find(`#atr_${campo}`).val("");
        $m.find(`#atr_${campo}_texto`).val("");
    });
    $m.on("click", "#atr_gravar", async () => {
        const v = (c) => Number($m.find(`#atr_${c}`).val()) || null;
        const dados = { ids: ids.map(Number), tipo: vendedor ? "vendedor" : "operador_captador" };
        if (vendedor) dados.vendedor = v("vendedor");
        else { dados.operador = v("operador"); dados.captador = v("captador"); }
        if (vendedor ? !dados.vendedor : !dados.operador && !dados.captador) {
            $m.find(vendedor ? "#atr_vendedor_texto" : "#atr_operador_texto").addClass("is-invalid");
            toastr["warning"](vendedor ? "Escolha o vendedor." : "Escolha o operador, o captador ou os dois.");
            return;
        }
        if (v("estrategia")) { dados.estrategia = v("estrategia"); if (v("fase")) dados.fase = v("fase"); }
        if ($m.find("#atr_probabilidade").val()) dados.probabilidade = $m.find("#atr_probabilidade").val();
        if ($m.find("#atr_vencimento").val()) dados.vencimento = $m.find("#atr_vencimento").val();
        const $b = $m.find("#atr_gravar").prop("disabled", true);
        const r = await api_requisicao("PUT", "/crm_lead/atribuir", dados);
        $b.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, `Não foi possível ${vendedor ? "atribuir o vendedor" : "atribuir o operador/captador"}`);
        $m.modal("hide");
        toastr["success"](r.mensagem || `${ids.length === 1 ? "Lead atualizado" : `${ids.length} leads atualizados`}.`);
        if (depois) depois();
        else aoMudar(ids.length === 1 ? ids[0] : null);
    });
}

/* ------------------------------------------------------------------ Conversão (191.07) */

const cartaoCliente = (c, botao = "") => {
    const nome = textoValido(c.apelido) || textoValido(c.nome) || `Cliente ${c.codigo}`;
    const razao = textoValido(c.nome);
    const detalhes = [documento(c.doc || c.cpf_cnpj), [textoValido(c.cidade), textoValido(c.estado || c.uf)].filter(Boolean).join(" - "), telefoneValido(c.celular) || telefoneValido(c.telefone), textoValido(c.email)].filter(Boolean);
    return cartao(
        `<span><span class="grid-titulo">${escapar(nome)}</span> <span class="grid-subtitulo">cód. ${escapar(c.codigo)}${razao && razao !== nome ? ` · ${escapar(razao)}` : ""}</span></span>${botao}`,
        `<div class="grid-subtitulo">${detalhes.map(escapar).join(" · ")}${c.motivo ? ` <span class="badge badge-light border ml-1">${escapar(c.motivo)}</span>` : ""}</div>`,
    );
};

/** Depois de converter: oferece abrir a oportunidade já pré-preenchida com o lead. */
export async function perguntarOportunidade(codigo) {
    const r = await Swal.fire({
        icon: "success",
        title: "Lead convertido em cliente",
        text: "Quer criar agora a oportunidade deste cliente, com o evento, a estratégia e o vendedor do lead?",
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-handshake mr-1"></i> Criar a oportunidade',
        cancelButtonText: "Agora não",
        reverseButtons: true,
    });
    if (r.isConfirmed) location.href = `${base()}/crm/oportunidades/create?lead=${encodeURIComponent(codigo)}`;
    return r.isConfirmed;
}

async function converter(l) {
    const $m = janela("Converter em cliente e oportunidade", subtitulo(l), "modal-lg");
    let d;
    try { d = lista(await consultar(`/crm_lead/${encodeURIComponent(l.codigo)}/clientes_parecidos`)); } catch (r) { return falhou($m, r); }
    const novo = `${base()}/general/clients/create?lead=${encodeURIComponent(l.codigo)}`;
    $m.find(".modal-body").html(`
        <p class="mb-2">${d.length
            ? `Encontramos ${d.length} cliente${d.length === 1 ? "" : "s"} com o mesmo CPF/CNPJ, e-mail ou telefone do lead. Se for a mesma pessoa ou empresa, use o cadastro existente; senão, cadastre um cliente novo.`
            : "Nenhum cliente com o mesmo CPF/CNPJ, e-mail ou telefone do lead. Cadastre o cliente a partir dos dados do lead."}</p>
        ${d.map((c) => cartaoCliente(c, `<button type="button" class="btn btn-sm btn-outline-primary" data-usar-cliente="${escapar(c.codigo)}"><i class="fas fa-check mr-1"></i>Usar este cliente</button>`)).join("")}
        <div class="ajuda mt-2">Ao converter, o cliente fica ligado ao lead e o lead é marcado como convertido; em seguida você pode criar a oportunidade.</div>`);
    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <a href="${novo}" class="btn btn-primary"><i class="fas fa-user-plus mr-1"></i>Cadastrar novo cliente</a>`);
    $m.on("click", "[data-usar-cliente]", async function () {
        const cliente = Number($(this).data("usar-cliente"));
        $m.find("[data-usar-cliente]").prop("disabled", true);
        const r = await api_requisicao("POST", `/crm_lead/${encodeURIComponent(l.codigo)}/converter`, { cliente });
        if (!r.ok) {
            $m.find("[data-usar-cliente]").prop("disabled", false);
            return avisarErroApi(r, "Não foi possível converter o lead");
        }
        $m.modal("hide");
        aoMudar(l.codigo);
        await perguntarOportunidade(l.codigo);
        return null;
    });
}

/* ------------------------------------------------------------------ Consultas */

async function oportunidades(l) {
    const $m = janela("Oportunidades do lead", subtitulo(l), "modal-lg");
    let r;
    try { r = await consultar(`/crm_lead/${encodeURIComponent(l.codigo)}`); } catch (e) { return falhou($m, e); }
    const itens = r.oportunidades || [];
    const pode = convertido(r) && clienteDo(r);
    $m.find(".modal-body").html(`${itens.map((o) => cartao(
        `<a href="${base()}/crm/oportunidades/view/${encodeURIComponent(o.id ?? o.codigo)}" class="grid-titulo">Oportunidade nº ${escapar(o.id ?? o.codigo)}</a>`,
        `<div class="grid-subtitulo">${escapar(textoValido(o.descricao)).slice(0, 300)}</div>`,
    )).join("") || '<p class="text-muted mb-0">Nenhuma oportunidade originada deste lead.</p>'}
        ${pode ? "" : '<div class="ajuda mt-2">A oportunidade é criada depois de converter o lead em cliente.</div>'}`);
    if (pode) {
        $m.find(".modal-footer").prepend(`<a href="${base()}/crm/oportunidades/create?lead=${encodeURIComponent(l.codigo)}" class="btn btn-primary"><i class="fas fa-plus mr-1"></i>Nova oportunidade</a>`);
    }
}

async function parecidos(l) {
    const $m = janela("Leads parecidos", subtitulo(l), "modal-lg");
    let d;
    try { d = lista(await consultar(`/crm_lead/${encodeURIComponent(l.codigo)}/parecidos`)); } catch (r) { return falhou($m, r); }
    $m.find(".modal-body").html(`
        <p class="grid-subtitulo">Mesmo e-mail, CPF/CNPJ ou telefone (sem diferenciar maiúsculas e pontuação).</p>
        ${d.map((p) => cartao(
            `<a href="${rota(`/view/${encodeURIComponent(p.codigo)}`)}" class="grid-titulo">${escapar(textoValido(p.nome) || `Lead ${p.codigo}`)}</a><span class="grid-subtitulo">nº ${escapar(p.codigo)}</span>`,
            `<div class="grid-subtitulo">${[textoValido(p.email), telefoneValido(p.telefone)].filter(Boolean).map(escapar).join(" · ")}${p.motivo ? ` <span class="badge badge-light border ml-1">${escapar(p.motivo)}</span>` : ""}</div>`,
        )).join("") || '<p class="text-muted mb-0">Nenhum lead parecido.</p>'}`);
}

async function clientesParecidos(l) {
    const $m = janela("Clientes com mesmo telefone/e-mail", subtitulo(l), "modal-lg");
    let d;
    try { d = lista(await consultar(`/crm_lead/${encodeURIComponent(l.codigo)}/clientes_parecidos`)); } catch (r) { return falhou($m, r); }
    $m.find(".modal-body").html(`
        <p class="grid-subtitulo">Clientes com o mesmo CPF/CNPJ, e-mail ou telefone do lead.</p>
        ${d.map((c) => cartaoCliente(c, `<a class="btn btn-sm btn-light border" href="${base()}/general/clients/view/${encodeURIComponent(c.codigo)}" target="_blank" rel="noopener">Abrir</a>`)).join("") || '<p class="text-muted mb-0">Nenhum cliente encontrado.</p>'}`);
}

/* ------------------------------------------------------------------ Ligação com os cliques */

/* ------------------------------------------------------------------ Indicações */

/**
 * Indicações do lead (u_cadastroCrmIndicacoes.pas): várias pessoas indicadas de uma vez, cada uma vira um lead novo
 * "indicado por" este, com o usuário como operador e captador. Evento, estratégia e fase vêm dos parâmetros do CRM
 * (evento padrão das indicações, estratégia padrão dos leads e fase sugerida ao atribuir vendedor). Quem já existe
 * (mesmo e-mail ou telefone) é cadastrado marcado como possível duplicado.
 */
async function indicacoes(l) {
    const $m = janela("Indicações", subtitulo(l), "modal-xl");
    let o;
    try { o = await carregarOpcoes(); } catch (r) { return falhou($m, r); }
    const p = o.padroes || {};
    const opcao = (lista, atual, rotulo) => `<option value="">${rotulo}</option>` + lista.map((x) => `<option value="${escapar(codigoOpcao(x))}" ${Number(codigoOpcao(x)) === Number(atual) ? "selected" : ""}>${escapar(nomeOpcao(x))}</option>`).join("");
    const linha = () => `<tr>
        <td><input type="text" class="form-control form-control-sm ind-nome" maxlength="100" placeholder="Nome"></td>
        <td><input type="email" class="form-control form-control-sm ind-email" maxlength="100" placeholder="E-mail"></td>
        <td><input type="text" class="form-control form-control-sm ind-telefone" maxlength="20" placeholder="(00) 00000-0000"></td>
        <td><input type="text" class="form-control form-control-sm ind-obs" maxlength="500" placeholder="Observação"></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-outline-danger ind-remover" title="Remover"><i class="fas fa-times"></i></button></td></tr>`;
    $m.find(".modal-body").html(`
        <form id="ind_form" novalidate onsubmit="return false">
            <div class="form-row">
                <div class="form-group col-12 col-md-4">
                    <label for="ind_evento" class="obrigatorio">Evento</label>
                    <select class="form-control" id="ind_evento">${opcao(o.eventos || [], p.evento, "Selecione")}</select>
                </div>
                <div class="form-group col-12 col-md-4">
                    <label for="ind_estrategia" class="obrigatorio">Estratégia</label>
                    <select class="form-control" id="ind_estrategia">${opcao(o.estrategias || [], p.estrategia || l.estrategia, "Selecione")}</select>
                </div>
                <div class="form-group col-12 col-md-4">
                    <label for="ind_fase" class="obrigatorio">Fase</label>
                    <select class="form-control" id="ind_fase"></select>
                </div>
            </div>
            <p class="ajuda mb-2">Cada pessoa vira um lead novo indicado por <b>${escapar(textoValido(l.nome))}</b>, com você como operador e captador. Informe o nome e o e-mail ou o telefone (com DDD; sem DDD vale o DDD padrão da importação da empresa).</p>
            <div class="table-responsive"><table class="table table-sm tabela-itens mb-2" id="ind_tabela">
                <thead><tr><th class="obrigatorio">Nome</th><th>E-mail</th><th>Telefone</th><th>Observação</th><th></th></tr></thead>
                <tbody>${linha()}</tbody>
            </table></div>
            <button type="button" class="btn btn-sm btn-outline-primary" id="ind_mais"><i class="fas fa-plus mr-1"></i>Mais uma indicação</button>
        </form>`);
    const fases = () => {
        const e = (o.estrategias || []).find((x) => Number(codigoOpcao(x)) === Number($m.find("#ind_estrategia").val()));
        const lista = e ? e.fases || [] : [];
        const $f = $m.find("#ind_fase").empty();
        if (!lista.length) $f.append(new Option(e ? "A estratégia não tem fases" : "Escolha a estratégia", ""));
        lista.forEach((f, i) => $f.append(new Option(`${i + 1}. ${f.descricao}`, codigoFase(f))));
        $f.val(lista.some((f) => codigoFase(f) === Number(p.fase_vendedor)) ? String(p.fase_vendedor) : lista.length ? String(codigoFase(lista[0])) : "");
    };
    fases();
    $m.on("change", "#ind_estrategia", fases);
    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="ind_gravar"><i class="fas fa-check mr-1"></i>Cadastrar indicações</button>`);
    setTimeout(() => $m.find(".ind-nome").first().trigger("focus"), 400);
    $m.on("click", "#ind_mais", () => { $m.find("#ind_tabela tbody").append(linha()); $m.find(".ind-nome").last().trigger("focus"); });
    $m.on("click", ".ind-remover", function () {
        if ($m.find("#ind_tabela tbody tr").length > 1) $(this).closest("tr").remove();
        else $(this).closest("tr").find("input").val("");
    });
    $m.on("click", "#ind_gravar", async () => {
        $m.find(".is-invalid").removeClass("is-invalid");
        const pendentes = [];
        const lista = [];
        $m.find("#ind_tabela tbody tr").each(function (i) {
            const $t = $(this);
            const x = { nome: $t.find(".ind-nome").val().trim(), email: $t.find(".ind-email").val().trim(), telefone: $t.find(".ind-telefone").val().trim(), observacao: $t.find(".ind-obs").val().trim() };
            if (!x.nome && !x.email && !x.telefone && !x.observacao) return;
            if (!x.nome) { pendentes.push(`Indicação ${i + 1}: nome`); $t.find(".ind-nome").addClass("is-invalid"); }
            if (!x.email && !x.telefone) { pendentes.push(`Indicação ${i + 1}: e-mail ou telefone`); $t.find(".ind-email, .ind-telefone").addClass("is-invalid"); }
            lista.push(x);
        });
        ["evento", "estrategia", "fase"].forEach((c) => { if (!$m.find(`#ind_${c}`).val()) { pendentes.unshift({ evento: "Evento", estrategia: "Estratégia", fase: "Fase" }[c]); $m.find(`#ind_${c}`).addClass("is-invalid"); } });
        if (!lista.length) pendentes.push("Ao menos uma indicação");
        if (pendentes.length) {
            Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` })
                .then(() => $m.find(".is-invalid").first().trigger("focus"));
            return;
        }
        const $b = $m.find("#ind_gravar").prop("disabled", true);
        const r = await api_requisicao("POST", `/crm_lead/${encodeURIComponent(l.codigo)}/indicacoes`, {
            evento: Number($m.find("#ind_evento").val()), estrategia: Number($m.find("#ind_estrategia").val()), fase: Number($m.find("#ind_fase").val()), indicacoes: lista,
        });
        $b.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível cadastrar as indicações");
        $m.modal("hide");
        const criados = (r.dados && r.dados.criados) || [];
        const duplicados = criados.filter((c) => c.duplicado_de).length;
        toastr["success"](`${criados.length} indicação(ões) cadastrada(s)${duplicados ? `; ${duplicados} marcada(s) como possível duplicado` : ""}.`);
        aoMudar(l.codigo);
    });
}

const ACOES = {
    notas,
    indicacoes,
    "nova-nota": (l) => novaNota(l),
    "mudar-fase": mudarFase,
    "agendar-retorno": agendarRetorno,
    "nova-tarefa": (l) => {
        const voltar = encodeURIComponent(`crm/leads/view/${l.codigo}`);
        location.href = `${base()}/project/tasks/create?lead=${encodeURIComponent(l.codigo)}&voltar=${voltar}`;
    },
    "novo-compromisso": (l) => {
        const voltar = encodeURIComponent(`crm/leads/view/${l.codigo}`);
        const nome = encodeURIComponent(textoValido(l.nome) || "");
        location.href = `${base()}/general/agenda?lead=${encodeURIComponent(l.codigo)}&lead_nome=${nome}&voltar=${voltar}`;
    },
    "atribuir-vendedor": (l) => atribuir({ ids: [l.codigo], tipo: "vendedor" }),
    "atribuir-operador": (l) => atribuir({ ids: [l.codigo], tipo: "operador_captador" }),
    converter,
    cliente: (l) => { if (clienteDo(l)) location.href = `${base()}/general/clients/view/${encodeURIComponent(clienteDo(l))}`; },
    oportunidades,
    parecidos,
    "clientes-parecidos": clientesParecidos,
};

/** Liga os cliques do menu. aoAtualizar(codigo): chamado depois de uma ação que muda o registro (recarregar a grid). */
export function ligarAcoesLead({ aoAtualizar } = {}) {
    if (aoAtualizar) aoMudar = aoAtualizar;
    if (window.__acoesLead) return;
    window.__acoesLead = true;
    $(document).on("click", "[data-acao-lead]", function (e) {
        e.preventDefault();
        const l = registros.get(String($(this).data("codigo")));
        const acao = ACOES[$(this).data("acao-lead")];
        if (l && acao) acao(l);
    });
}

export { dataBr };
