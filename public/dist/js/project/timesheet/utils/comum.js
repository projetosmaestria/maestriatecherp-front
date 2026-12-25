import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { blocoHistorico } from "../../../helpers/historico.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { configBuscaProjeto, textoProjeto, configBuscaAtividade, textoAtividade } from "../../../helpers/buscas/financeiro.js";
import { configBuscaColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";

/*
 * Peças comuns das telas de horas (Apontamentos, Minhas horas, seção Horas da tarefa e painel do projeto): formatos,
 * selos de situação e o modal "Lançar horas" (incluir, alterar, ver e excluir um lançamento). A API confere tudo de
 * novo (422 com a lista; 409 para aprovado e mês fechado).
 */

export const SITUACOES_HORA = {
    L: { texto: "Lançado", cor: "light border", titulo: "Lançado (aguardando aprovação, quando a aprovação está ligada)" },
    A: { texto: "Aprovado", cor: "success", titulo: "Aprovado" },
    R: { texto: "Rejeitado", cor: "warning", titulo: "Rejeitado: corrija e grave de novo" },
};
export const ORIGENS = { M: "Manual", C: "Cronômetro", S: "Semana", A: "Aplicativo" };
export { escapar, dataBr };

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const hojeIso = () => new Date().toLocaleDateString("sv-SE");

/** 90 → "1h30"; 120 → "2h"; vazio → "0h". */
export function minutosTexto(min) {
    const m = Math.round(Number(min) || 0);
    const h = Math.floor(m / 60);
    const r = m % 60;
    return r ? `${h}h${String(r).padStart(2, "0")}` : `${h}h`;
}
/** 90 → "1:30" (campo de horas). */
export const minutosCampo = (min) => (Number(min) > 0 ? `${Math.floor(min / 60)}:${String(Math.round(min) % 60).padStart(2, "0")}` : "");
/** "1:30", "1h30", "1,5", "90m" → minutos; vazio → 0; inválido → NaN. */
export function lerDuracao(texto) {
    const t = String(texto ?? "").trim().toLowerCase().replace(/\s+/g, "");
    if (!t) return 0;
    let m = t.match(/^(\d{1,2})(?::|h)(\d{1,2})?m?$/);
    if (m) return Number(m[1]) * 60 + Number(m[2] || 0);
    m = t.match(/^(\d{1,2})(?:[.,](\d+))?h?$/);
    if (m) return Math.round(Number(`${m[1]}.${m[2] || 0}`) * 60);
    m = t.match(/^(\d{1,4})m(?:in)?$/);
    if (m) return Number(m[1]);
    return NaN;
}
export const moeda = (v) => (v === null || v === undefined || v === "" ? "—" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
export const seloSituacaoHora = (s) => {
    const x = SITUACOES_HORA[s] || SITUACOES_HORA.L;
    return `<span class="badge badge-${x.cor}" title="${x.titulo}">${x.texto}</span>`;
};
export const ondeTexto = (r) => [textoValido(r.nome_projeto), textoValido(r.nome_atividade), textoValido(r.nome_tarefa)].filter(Boolean).join(" › ");

let contexto = null;
/** Permissões, parâmetros e o cronômetro do usuário (GET /projeto_apontamento/contexto), lido uma vez por página. */
export async function carregarContexto(novo = false) {
    if (!contexto || novo) contexto = await api_get("/projeto_apontamento/contexto").catch(() => null);
    return contexto || { eu: 0, aprovacao: false, permissoes: {}, meses_fechados: [], cronometro: null };
}

/** Aviso "Acesso Negado" de uma permissão (data-aviso-* da .tela; sem ele, a mensagem padrão). */
export function avisoPermissao(chave, padrao) {
    const html = $(".tela").attr(`data-aviso-${chave}`);
    Swal.fire({ icon: "warning", title: "Acesso Negado", html: html || padrao || "Você não tem permissão para esta ação." });
}

/** Busca de tarefas abertas (sem marcos) dos projetos visíveis, opcionalmente de um projeto. */
export function configBuscaTarefaHoras({ titulo = "Tarefa", projeto = null } = {}) {
    return {
        titulo,
        endpoint: "/projeto_tarefa/",
        params: () => ({ situacao: "abertas", tipo: "T", ...(projeto ? { projeto_id: projeto } : {}) }),
        placeholder: "Título, projeto ou código",
        ordem: { campo: "fim_previsto", ordem: "asc" },
        ordemBusca: { campo: "titulo", ordem: "asc" },
        item: (r) => ({
            codigo: r.id,
            titulo: `${"↳ ".repeat(Math.max(0, Number(r.nivel) - 1))}${r.titulo}`,
            subtitulo: [textoValido(r.nome_projeto), textoValido(r.nome_atividade)].filter(Boolean).join(" › "),
            detalhes: [
                { icone: "fa-user", texto: textoValido(r.nome_responsavel) },
                { icone: "fa-calendar", texto: r.fim_previsto ? `prazo ${dataBr(r.fim_previsto)}` : "" },
            ],
            selo: Number(r.qtd_subtarefas) > 0 ? { texto: "tem subtarefas", cor: "secondary" } : null,
        }),
    };
}
export const textoTarefa = (r) => `${r.id} - ${r.titulo}${textoValido(r.nome_projeto) ? ` (${textoValido(r.nome_projeto)})` : ""}`;

// ------------------------------------------------------------------------------------------------
// Modal "Lançar horas"
// ------------------------------------------------------------------------------------------------

function htmlModal() {
    return `
    <div class="modal fade modal-horas" id="modal-lancar-horas" tabindex="-1" role="dialog" aria-labelledby="titulo_lancar_horas" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <div><h5 class="modal-title" id="titulo_lancar_horas">Lançar horas</h5><div class="grid-subtitulo" id="lh_subtitulo"></div></div>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                </div>
                <div class="modal-body">
                    <div id="lh_aviso"></div>
                    <form id="form_lancar_horas" onsubmit="return false" novalidate>
                        <div class="form-row">
                            <div class="form-group col-md-6" id="lh_grupo_colaborador">
                                <label for="lh_colaborador_texto" class="obrigatorio">Colaborador</label>
                                <div class="input-group">
                                    <input type="text" id="lh_colaborador_texto" class="form-control" readonly>
                                    <input type="hidden" id="lh_colaborador">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="lh_btn_colaborador" aria-label="Escolher o colaborador"><i class="fas fa-search"></i></button></div>
                                </div>
                                <small class="ajuda">Para lançar para outra pessoa é preciso a permissão Lançar para outros (1046.02).</small>
                            </div>
                            <div class="form-group col-md-6">
                                <label for="lh_data" class="obrigatorio">Data</label>
                                <input type="date" id="lh_data" class="form-control">
                            </div>
                        </div>
                        <div class="form-group">
                            <div class="d-flex justify-content-between align-items-end">
                                <label for="lh_tarefa_texto" class="obrigatorio mb-1" id="lh_rotulo_onde">Tarefa</label>
                                <div class="custom-control custom-switch mb-1">
                                    <input type="checkbox" class="custom-control-input" id="lh_sem_tarefa">
                                    <label class="custom-control-label small" for="lh_sem_tarefa">Sem tarefa (direto no projeto ou na atividade)</label>
                                </div>
                            </div>
                            <div id="lh_bloco_tarefa">
                                <div class="input-group">
                                    <input type="text" id="lh_tarefa_texto" class="form-control" readonly placeholder="Escolha a tarefa em que trabalhou">
                                    <input type="hidden" id="lh_tarefa">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="lh_btn_tarefa" aria-label="Escolher a tarefa"><i class="fas fa-search"></i></button></div>
                                </div>
                                <small class="ajuda">O projeto e a atividade vêm da tarefa. Em tarefas com subtarefas, lance na subtarefa.</small>
                            </div>
                            <div id="lh_bloco_projeto" class="form-row d-none">
                                <div class="col-md-6 mb-2">
                                    <div class="input-group">
                                        <input type="text" id="lh_projeto_texto" class="form-control" readonly placeholder="Projeto">
                                        <input type="hidden" id="lh_projeto">
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="lh_btn_projeto" aria-label="Escolher o projeto"><i class="fas fa-search"></i></button></div>
                                    </div>
                                </div>
                                <div class="col-md-6 mb-2">
                                    <div class="input-group">
                                        <input type="text" id="lh_atividade_texto" class="form-control" readonly placeholder="Atividade (opcional)">
                                        <input type="hidden" id="lh_atividade">
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="lh_btn_atividade" aria-label="Escolher a atividade"><i class="fas fa-search"></i></button>
                                            <button type="button" class="btn btn-outline-secondary" id="lh_limpar_atividade" aria-label="Sem atividade" title="Sem atividade"><i class="fas fa-times"></i></button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="form-group">
                            <label class="d-block">Tempo</label>
                            <select id="lh_modo" class="form-control" data-segmentos>
                                <option value="duracao" data-rotulo="Duração">Só a duração</option>
                                <option value="horario" data-rotulo="Início e fim">Início e fim</option>
                            </select>
                        </div>
                        <div class="form-row">
                            <div class="form-group col-6 col-md-4" id="lh_grupo_duracao">
                                <label for="lh_duracao" class="obrigatorio">Duração</label>
                                <input type="text" id="lh_duracao" class="form-control" inputmode="decimal" placeholder="1:30" autocomplete="off">
                                <small class="ajuda">Ex.: 1:30, 1h30 ou 1,5</small>
                            </div>
                            <div class="form-group col-6 col-md-4 d-none lh-horario">
                                <label for="lh_inicio" class="obrigatorio">Início</label>
                                <input type="time" id="lh_inicio" class="form-control">
                            </div>
                            <div class="form-group col-6 col-md-4 d-none lh-horario">
                                <label for="lh_fim" class="obrigatorio">Fim</label>
                                <input type="time" id="lh_fim" class="form-control">
                            </div>
                            <div class="form-group col-6 col-md-4 d-none lh-horario">
                                <label>&nbsp;</label>
                                <div class="form-control-plaintext" id="lh_total_horario"></div>
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="lh_descricao">O que foi feito</label>
                            <textarea id="lh_descricao" class="form-control" rows="3" maxlength="1000" placeholder="Ex.: passagem dos cabos na loja de Maringá"></textarea>
                        </div>
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input" id="lh_faturavel" checked>
                            <label class="custom-control-label" for="lh_faturavel">Faturável (entra na cobrança do cliente)</label>
                        </div>
                        <div class="campo-alerta mt-3 d-none" id="lh_erros" role="alert"></div>
                    </form>
                    <div class="lh-rodape-info small text-muted mt-3" id="lh_info"></div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-outline-danger mr-auto d-none" id="lh_excluir"><i class="fas fa-trash-alt mr-1"></i> Excluir</button>
                    <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                    <button type="button" class="btn btn-primary" id="lh_salvar"><i class="fas fa-check mr-1"></i> Salvar</button>
                </div>
            </div>
        </div>
    </div>`;
}

const minutosDe = (h) => {
    const m = String(h || "").match(/^(\d{1,2}):(\d{2})/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/**
 * Abre o modal. id: lançamento a alterar/ver (ou vazio para incluir); padrao: { tarefa_id, tarefa_texto, projeto_id,
 * projeto_texto, atividade_id, atividade_texto, colaborador_id, colaborador_texto, data, minutos, descricao }.
 * aoGravar(): depois de incluir, alterar ou excluir.
 */
export async function abrirLancamento({ id = null, padrao = {}, aoGravar = () => {} } = {}) {
    const ctx = await carregarContexto();
    const p = ctx.permissoes || {};
    if (!id && !p.proprias && !p.outros) return avisoPermissao("proprias", "Você não tem permissão para lançar horas (1046.01).");
    let registro = null;
    if (id) {
        registro = await api_get(`/projeto_apontamento/${encodeURIComponent(id)}`).catch(() => null);
        if (!registro || !registro.id) {
            toastr["error"]("Lançamento não encontrado ou de um projeto de que você não participa.");
            return;
        }
    }
    $("#modal-lancar-horas").remove();
    $("body").append(htmlModal());
    const $m = $("#modal-lancar-horas");
    if (window.iniciarSegmentos) window.iniciarSegmentos($m[0]);
    const leitura = !!registro && !registro.pode_alterar;
    const r = registro || {};
    let alterado = false;

    // Valores iniciais
    const definir = (campo, valor, texto) => {
        $(`#lh_${campo}`).val(valor || "");
        $(`#lh_${campo}_texto`).val(valor ? texto : "");
    };
    const colaborador = r.colaborador_id || padrao.colaborador_id || ctx.eu;
    const colaboradorTexto = r.colaborador_id ? `${r.colaborador_id} - ${r.nome_colaborador || ""}` : padrao.colaborador_texto || (colaborador === ctx.eu ? "Você" : String(colaborador));
    definir("colaborador", colaborador, colaboradorTexto);
    $("#lh_data").val(r.data || padrao.data || hojeIso()).attr("max", hojeIso());
    if (r.tarefa_id || padrao.tarefa_id) {
        definir("tarefa", r.tarefa_id || padrao.tarefa_id, r.tarefa_id ? `${r.tarefa_id} - ${r.nome_tarefa || ""}${r.nome_projeto ? ` (${r.nome_projeto})` : ""}` : padrao.tarefa_texto);
    } else if (r.projeto_id || padrao.projeto_id) {
        $("#lh_sem_tarefa").prop("checked", true);
        definir("projeto", r.projeto_id || padrao.projeto_id, r.projeto_id ? `${r.projeto_id} - ${r.nome_projeto || ""}` : padrao.projeto_texto);
        if (r.atividade_id || padrao.atividade_id) definir("atividade", r.atividade_id || padrao.atividade_id, r.atividade_id ? `${r.atividade_id} - ${r.nome_atividade || ""}` : padrao.atividade_texto);
    }
    if (r.inicio) {
        $("#lh_modo").val("horario").trigger("change");
        $("#lh_inicio").val(r.inicio);
        $("#lh_fim").val(r.fim);
    } else {
        $("#lh_duracao").val(minutosCampo(r.minutos || padrao.minutos));
    }
    $("#lh_descricao").val(r.descricao ?? padrao.descricao ?? "");
    $("#lh_faturavel").prop("checked", (r.faturavel || "S") !== "N");

    // Título e avisos
    $("#titulo_lancar_horas").text(!registro ? "Lançar horas" : leitura ? `Lançamento ${r.id}` : `Alterar lançamento ${r.id}`);
    $("#lh_subtitulo").html(registro ? `${seloSituacaoHora(r.situacao)} ${ORIGENS[r.origem] ? `<span class="ml-1">${ORIGENS[r.origem]}</span>` : ""}` : "");
    const avisos = [];
    if (r.situacao === "R") avisos.push(`<div class="alert alert-warning py-2"><b>Rejeitado${r.nome_aprovador ? ` por ${escapar(r.nome_aprovador)}` : ""}:</b> ${escapar(r.motivo_rejeicao || "")}<div class="small">Corrija e grave: o lançamento volta para "lançado".</div></div>`);
    if (r.mes_fechado) avisos.push('<div class="alert alert-secondary py-2"><i class="fas fa-lock mr-1"></i> O mês deste lançamento está fechado: só quem tem a permissão Reabrir período (1046.05) reabre o mês em Apontamentos &gt; Períodos.</div>');
    else if (r.situacao === "A") avisos.push(`<div class="alert alert-success py-2"><i class="fas fa-check mr-1"></i> Aprovado${r.nome_aprovador ? ` por ${escapar(r.nome_aprovador)}` : ""}${r.data_aprovacao ? ` em ${dataBr(r.data_aprovacao)}` : ""}. Para mudar, quem aprova precisa voltá-lo para "lançado".</div>`);
    else if (leitura) avisos.push('<div class="alert alert-secondary py-2">Lançamento de outra pessoa: para alterar é preciso a permissão Lançar para outros (1046.02).</div>');
    $("#lh_aviso").html(avisos.join(""));
    if (registro) {
        const info = [`Lançado por ${escapar(r.nome_lancado_por || "")} em ${dataBr(r.data_cadastro)}`];
        if (p.custo && r.custo_hora !== undefined) info.push(r.custo_hora === null ? "sem custo/hora cadastrado na data" : `custo/hora ${moeda(r.custo_hora)} · custo ${moeda(r.custo)}`);
        $("#lh_info").html(info.join(" · ")).after(blocoHistorico({ endpoint: "/log_alteracao/", parametros: { tabela: "projeto_apontamento", registro_id: r.id } }));
    }

    // Colaborador: só com 1046.02 dá para trocar
    if (!p.outros) $("#lh_btn_colaborador").prop("disabled", true).attr("title", "Lançar para outra pessoa exige a permissão Lançar para outros (1046.02)");
    else $("#lh_grupo_colaborador .ajuda").addClass("d-none");

    const alternarOnde = () => {
        const sem = $("#lh_sem_tarefa").is(":checked");
        $("#lh_bloco_tarefa").toggleClass("d-none", sem);
        $("#lh_bloco_projeto").toggleClass("d-none", !sem);
        $("#lh_rotulo_onde").text(sem ? "Projeto e atividade" : "Tarefa").attr("for", sem ? "lh_projeto_texto" : "lh_tarefa_texto");
    };
    const alternarModo = () => {
        const horario = $("#lh_modo").val() === "horario";
        $m.find(".lh-horario").toggleClass("d-none", !horario);
        $("#lh_grupo_duracao").toggleClass("d-none", horario);
        atualizarTotal();
    };
    const atualizarTotal = () => {
        const i = minutosDe($("#lh_inicio").val());
        const f = minutosDe($("#lh_fim").val());
        $("#lh_total_horario").html(i !== null && f !== null && f > i ? `<b>${minutosTexto(f - i)}</b>` : "");
    };
    alternarOnde();
    alternarModo();

    if (leitura) {
        $m.find("input, textarea, select").prop("disabled", true);
        $m.find("#lh_btn_colaborador, #lh_btn_tarefa, #lh_btn_projeto, #lh_btn_atividade, #lh_limpar_atividade").prop("disabled", true);
        $m.find(".tn-segmentos button").prop("disabled", true);
        $("#lh_salvar").addClass("d-none");
        $m.find("[data-dismiss=modal].btn").text("Fechar");
    } else if (registro && registro.pode_excluir) {
        $("#lh_excluir").removeClass("d-none");
    }

    // Eventos
    $m.on("input change", "input, textarea, select", () => { alterado = true; });
    $("#lh_sem_tarefa").on("change", alternarOnde);
    $("#lh_modo").on("change", alternarModo);
    $("#lh_inicio, #lh_fim").on("input change", atualizarTotal);
    $("#lh_btn_colaborador, #lh_colaborador_texto").on("click", () => {
        if (!p.outros || leitura) return;
        abrirBusca({
            ...configBuscaColaborador({ titulo: "Colaborador das horas" }),
            aoSelecionar: (c) => { definir("colaborador", c.codigo, textoColaborador(c)); alterado = true; },
        });
    });
    $("#lh_btn_tarefa, #lh_tarefa_texto").on("click", () => {
        if (leitura) return;
        abrirBusca({
            ...configBuscaTarefaHoras({ titulo: "Tarefa em que trabalhou", projeto: padrao.projeto_restrito || null }),
            aoSelecionar: (t) => { definir("tarefa", t.id, textoTarefa(t)); alterado = true; },
            aoLimpar: () => definir("tarefa", "", ""),
            temValor: () => !!$("#lh_tarefa").val(),
        });
    });
    $("#lh_btn_projeto, #lh_projeto_texto").on("click", () => {
        if (leitura) return;
        abrirBusca({
            ...configBuscaProjeto({ titulo: "Projeto das horas" }),
            aoSelecionar: (x) => { definir("projeto", x.id_projeto, textoProjeto(x)); definir("atividade", "", ""); alterado = true; },
        });
    });
    $("#lh_btn_atividade, #lh_atividade_texto").on("click", () => {
        if (leitura) return;
        const projeto = $("#lh_projeto").val();
        if (!projeto) { toastr["info"]("Escolha antes o projeto."); return; }
        abrirBusca({
            ...configBuscaAtividade(projeto),
            aoSelecionar: (x) => { definir("atividade", x.id_atividade, textoAtividade(x)); alterado = true; },
            aoLimpar: () => definir("atividade", "", ""),
            temValor: () => !!$("#lh_atividade").val(),
        });
    });
    $("#lh_limpar_atividade").on("click", () => definir("atividade", "", ""));

    const pendencias = () => {
        const erros = [];
        const sem = $("#lh_sem_tarefa").is(":checked");
        if (!$("#lh_colaborador").val()) erros.push(["#lh_colaborador_texto", "Informe o colaborador."]);
        if (!$("#lh_data").val()) erros.push(["#lh_data", "Informe a data."]);
        else if ($("#lh_data").val() > hojeIso()) erros.push(["#lh_data", "A data não pode ser futura."]);
        if (!sem && !$("#lh_tarefa").val()) erros.push(["#lh_tarefa_texto", "Escolha a tarefa (ou marque \"Sem tarefa\")."]);
        if (sem && !$("#lh_projeto").val()) erros.push(["#lh_projeto_texto", "Escolha o projeto."]);
        if ($("#lh_modo").val() === "horario") {
            const i = minutosDe($("#lh_inicio").val());
            const f = minutosDe($("#lh_fim").val());
            if (i === null) erros.push(["#lh_inicio", "Informe o início."]);
            if (f === null) erros.push(["#lh_fim", "Informe o fim."]);
            if (i !== null && f !== null && f <= i) erros.push(["#lh_fim", "O fim precisa ser depois do início."]);
        } else {
            const d = lerDuracao($("#lh_duracao").val());
            if (!d) erros.push(["#lh_duracao", "Informe a duração."]);
            else if (Number.isNaN(d)) erros.push(["#lh_duracao", "Duração inválida: use 1:30, 1h30 ou 1,5."]);
            else if (d > 1440) erros.push(["#lh_duracao", "A duração não pode passar de 24 horas."]);
        }
        return erros;
    };
    const mostrarErros = (lista) => {
        $m.find(".is-invalid").removeClass("is-invalid");
        if (!lista.length) { $("#lh_erros").addClass("d-none").empty(); return; }
        $("#lh_erros").removeClass("d-none").html(`<b>Corrija antes de gravar:</b><ul class="mb-0 pl-3">${lista.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>`);
        lista.forEach(([campo]) => $(campo).addClass("is-invalid"));
        $(lista[0][0]).trigger("focus");
    };

    $("#lh_salvar").on("click", async () => {
        const erros = pendencias();
        mostrarErros(erros);
        if (erros.length) return;
        const sem = $("#lh_sem_tarefa").is(":checked");
        const horario = $("#lh_modo").val() === "horario";
        const corpo = {
            colaborador_id: Number($("#lh_colaborador").val()),
            data: $("#lh_data").val(),
            tarefa_id: sem ? null : Number($("#lh_tarefa").val()),
            projeto_id: sem ? Number($("#lh_projeto").val()) : null,
            atividade_id: sem ? Number($("#lh_atividade").val()) || null : null,
            inicio: horario ? $("#lh_inicio").val() : "",
            fim: horario ? $("#lh_fim").val() : "",
            ...(horario ? {} : { minutos: lerDuracao($("#lh_duracao").val()) }),
            descricao: $("#lh_descricao").val(),
            faturavel: $("#lh_faturavel").is(":checked") ? "S" : "N",
        };
        if (!sem) delete corpo.projeto_id;
        const $b = $("#lh_salvar").prop("disabled", true);
        const resp = await api_requisicao(registro ? "PUT" : "POST", registro ? `/projeto_apontamento/${r.id}` : "/projeto_apontamento", corpo);
        $b.prop("disabled", false);
        if (!resp.ok) {
            const lista = resp.dados && Array.isArray(resp.dados.erros) ? resp.dados.erros : null;
            if (resp.status === 422 && lista) {
                $("#lh_erros").removeClass("d-none").html(`<b>Corrija antes de gravar:</b><ul class="mb-0 pl-3">${lista.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`);
                return;
            }
            avisarErroApi(resp, "Não foi possível gravar as horas");
            return;
        }
        toastr["success"](resp.mensagem || "Horas gravadas.");
        alterado = false;
        $m.modal("hide");
        aoGravar(resp.dados && resp.dados.data);
    });

    $("#lh_excluir").on("click", async () => {
        const ok = await Swal.fire({ icon: "question", title: "Excluir este lançamento?", text: `${minutosTexto(r.minutos)} em ${dataBr(r.data)}. A exclusão não pode ser desfeita.`, showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#dc3545" });
        if (!ok.isConfirmed) return;
        const resp = await api_requisicao("DELETE", `/projeto_apontamento/${r.id}`);
        if (!resp.ok) return avisarErroApi(resp, "Não foi possível excluir");
        toastr["success"]("Lançamento excluído.");
        alterado = false;
        $m.modal("hide");
        aoGravar(null);
    });

    $m.on("hide.bs.modal", (e) => {
        if (!alterado || leitura || e.target !== $m[0]) return;
        if (!window.confirm("Sair sem gravar as horas?")) e.preventDefault();
    });
    $m.on("hidden.bs.modal", (e) => { if (e.target === $m[0]) $m.remove(); });
    $m.on("shown.bs.modal", (e) => {
        if (e.target !== $m[0] || leitura) return;
        if (!$("#lh_sem_tarefa").is(":checked") && !$("#lh_tarefa").val()) $("#lh_btn_tarefa").trigger("focus");
        else if ($("#lh_modo").val() === "duracao") $("#lh_duracao").trigger("focus");
        else $("#lh_inicio").trigger("focus");
    });
    $m.modal("show");
}
