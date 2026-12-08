import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaProjeto, textoProjeto, configBuscaAtividade } from "../../helpers/buscas/financeiro.js";
import { configBuscaColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import {
    abrirLancamento, carregarContexto, avisoPermissao, configBuscaTarefaHoras, minutosTexto, minutosCampo, lerDuracao, escapar, hojeIso,
} from "./utils/comum.js";

/*
 * Projetos > Horas > Minhas horas: grade da semana (tarefa × dia) e o cronômetro do usuário.
 * Cada célula edita o lançamento "da semana" daquela tarefa e dia (origem Semana, sem horário); os lançamentos com
 * horário (cronômetro, início e fim) aparecem somados abaixo da célula. "Salvar semana" grava tudo de uma vez
 * (PUT /projeto_apontamento/semana, tudo ou nada). Com a permissão Lançar para outros (1046.02), vê e lança a semana
 * de outra pessoa; com 1046.03/.04, só vê.
 */

const NOMES_DIA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
let ctx = null;
let semana = null; // resposta de GET /semana
let linhas = []; // [{ chave, projeto_id, atividade_id, tarefa_id, nome_*, dias, nova }]
const edicoes = new Map(); // "chave|data" -> minutos
let inicio = null; // segunda-feira
let colaborador = null;
let relogio = null;

const somarDias = (data, n) => {
    const d = new Date(`${data}T12:00:00`);
    d.setDate(d.getDate() + n);
    return d.toLocaleDateString("sv-SE");
};
const segundaDe = (data) => {
    const d = new Date(`${data}T12:00:00`);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toLocaleDateString("sv-SE");
};
const dm = (data) => data.slice(8, 10) + "/" + data.slice(5, 7);
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const chaveDe = (l) => `${Number(l.projeto_id) || 0}-${Number(l.atividade_id) || 0}-${Number(l.tarefa_id) || 0}`;
const temAlteracao = () => edicoes.size > 0;

// ------------------------------------------------------------------------------------------------
// Semana
// ------------------------------------------------------------------------------------------------

async function carregar() {
    $("#semana_grade").html('<div class="text-muted p-3"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando a semana…</div>');
    const r = await api_get("/projeto_apontamento/semana", { inicio, colaborador_id: colaborador }).catch(() => null);
    if (!r || !Array.isArray(r.dias)) {
        $("#semana_grade").html('<div class="alert alert-warning m-0">Não foi possível carregar a semana. Tente de novo.</div>');
        return;
    }
    semana = r;
    inicio = r.inicio;
    edicoes.clear();
    linhas = r.linhas.map((l) => ({ ...l }));
    desenhar();
    atualizarBarra();
}

function valorCelula(l, data) {
    const k = `${l.chave}|${data}`;
    if (edicoes.has(k)) return edicoes.get(k);
    return Number((l.dias[data] || {}).semana) || 0;
}
function totalCelula(l, data) {
    const d = l.dias[data] || {};
    return valorCelula(l, data) + (Number(d.outros) || 0);
}

function desenhar() {
    const dias = semana.dias;
    const fechados = new Set(semana.dias_fechados || []);
    const fim = dias[6];
    $("#semana_titulo").text(`${dm(dias[0])} a ${dm(fim)}/${fim.slice(0, 4)}`);
    const podeGravar = !!semana.pode_gravar;
    const cab = dias.map((d, i) => `<th class="text-center${d === hojeIso() ? " semana-hoje" : ""}${fechados.has(d) ? " semana-fechado" : ""}" scope="col">${NOMES_DIA[i]}<small>${dm(d)}</small></th>`).join("");
    const corpo = linhas.map((l) => {
        const celulas = dias.map((d) => {
            const info = l.dias[d] || {};
            const bloqueado = !podeGravar || fechados.has(d) || info.semana_situacao === "A";
            const titulo = fechados.has(d) ? (d > hojeIso() ? "Dia futuro" : "Mês fechado") : info.semana_situacao === "A" ? "Aprovado: não muda" : info.semana_situacao === "R" ? "Rejeitado: corrija o valor e salve" : "";
            const outros = Number(info.outros) || 0;
            return `<td class="semana-celula${info.semana_situacao === "R" ? " semana-rejeitada" : ""}${info.semana_situacao === "A" ? " semana-aprovada" : ""}">
                <input type="text" inputmode="decimal" class="form-control form-control-sm text-center" data-chave="${l.chave}" data-data="${d}"
                    value="${minutosCampo(valorCelula(l, d))}" ${bloqueado ? "disabled" : ""} ${titulo ? `title="${titulo}"` : ""}
                    aria-label="${escapar(textoValido(l.nome_tarefa) || textoValido(l.nome_projeto))}, ${NOMES_DIA[dias.indexOf(d)]} ${dm(d)}" placeholder="—">
                ${outros ? `<small class="semana-outros" title="Lançamentos com horário ou de outras origens">+${minutosTexto(outros)}</small>` : ""}
            </td>`;
        }).join("");
        const total = dias.reduce((s, d) => s + totalCelula(l, d), 0);
        const vazia = dias.every((d) => !totalCelula(l, d) && !(l.dias[d] || {}).lancamentos);
        return `<tr data-chave="${l.chave}">
            <th scope="row" class="semana-tarefa">
                <div class="grid-titulo">${escapar(textoValido(l.nome_tarefa) || textoValido(l.nome_atividade) || "Direto no projeto")}</div>
                <div class="grid-subtitulo">${escapar([textoValido(l.nome_projeto), l.tarefa_id ? textoValido(l.nome_atividade) : ""].filter(Boolean).join(" › "))}</div>
                ${vazia && l.nova ? `<button type="button" class="btn btn-link btn-sm p-0 text-danger semana-remover" data-chave="${l.chave}">remover linha</button>` : ""}
            </th>
            ${celulas}
            <td class="text-right semana-total-linha" data-total-linha="${l.chave}"><b>${minutosTexto(total)}</b></td>
        </tr>`;
    }).join("");
    const rodape = `<tr class="semana-totais"><th scope="row">Total do dia</th>${dias.map((d) => `<td class="text-center" data-total-dia="${d}"></td>`).join("")}<td class="text-right" data-total-semana><b></b></td></tr>`;

    const sugestoes = (semana.sugestoes || []).filter((s) => !linhas.some((l) => l.chave === s.chave));
    $("#semana_grade").html(`
        ${linhas.length ? `<div class="table-responsive"><table class="table semana-tabela mb-0">
            <thead><tr><th scope="col">Tarefa</th>${cab}<th class="text-right" scope="col">Total</th></tr></thead>
            <tbody>${corpo}</tbody><tfoot>${rodape}</tfoot></table></div>`
            : '<div class="text-muted p-3 text-center">Nenhuma hora nesta semana. Adicione uma tarefa ou escolha uma das suas tarefas abaixo.</div>'}
        ${sugestoes.length && podeGravar ? `<div class="semana-sugestoes"><span class="text-muted small mr-1">Suas tarefas abertas:</span>${sugestoes.slice(0, 12).map((s) => `<button type="button" class="btn btn-sm btn-light border semana-sugestao" data-chave="${s.chave}" title="${escapar(textoValido(s.nome_projeto))}"><i class="fas fa-plus mr-1"></i>${escapar(s.nome_tarefa)}</button>`).join("")}</div>` : ""}
    `);
    $("#btnAdicionarLinha").prop("disabled", !podeGravar);
    atualizarTotais();
}

/** Totais por linha, por dia e da semana com o que foi digitado (sem redesenhar as células). */
function atualizarTotais() {
    if (!semana) return;
    const dias = semana.dias;
    const limite = Number(semana.limite_minutos_dia) || 0;
    linhas.forEach((l) => $(`[data-total-linha="${l.chave}"]`).html(`<b>${minutosTexto(dias.reduce((s, d) => s + totalCelula(l, d), 0))}</b>`));
    let soma = 0;
    dias.forEach((d) => {
        const t = linhas.reduce((s, l) => s + totalCelula(l, d), 0);
        soma += t;
        const passou = limite && t > limite;
        $(`[data-total-dia="${d}"]`).text(t ? minutosTexto(t) : "—").toggleClass("text-danger font-weight-bold", !!passou)
            .attr("title", passou ? `Passa do máximo de ${minutosTexto(limite)} por dia` : null);
    });
    $("[data-total-semana] b").text(minutosTexto(soma));
}

function atualizarBarra() {
    const n = edicoes.size;
    $("#btnSalvarSemana, #btnDescartarSemana").prop("disabled", !n);
    const p = [];
    if (n) p.push(`${n} ${n === 1 ? "alteração" : "alterações"} sem salvar`);
    if (semana && semana.aprovacao) p.push("as horas passam pela aprovação");
    if (semana && !semana.pode_gravar) p.push("só consulta");
    $("#semana_situacao").text(p.join(" · "));
}

function adicionarLinha(l) {
    const chave = chaveDe(l);
    if (linhas.some((x) => x.chave === chave)) {
        $(`#semana_grade input[data-chave="${chave}"]:enabled`).first().trigger("focus");
        return;
    }
    linhas.push({ ...l, chave, dias: {}, nova: true });
    desenhar();
    const hoje = hojeIso();
    const $alvo = $(`#semana_grade input[data-chave="${chave}"][data-data="${hoje}"]:enabled`);
    ($alvo.length ? $alvo : $(`#semana_grade input[data-chave="${chave}"]:enabled`).first()).trigger("focus");
}

async function salvar() {
    const celulas = [...edicoes.entries()].map(([k, minutos]) => {
        const [chave, data] = k.split("|");
        const l = linhas.find((x) => x.chave === chave);
        return { projeto_id: l.projeto_id, atividade_id: l.atividade_id || null, tarefa_id: l.tarefa_id || null, data, minutos };
    });
    if (!celulas.length) return;
    const $b = $("#btnSalvarSemana").prop("disabled", true);
    const r = await api_requisicao("PUT", "/projeto_apontamento/semana", { colaborador_id: colaborador, celulas });
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a semana");
    toastr["success"](r.mensagem || "Semana gravada.");
    await carregar();
}

const confirmarSaida = async () => {
    if (!temAlteracao()) return true;
    const r = await Swal.fire({ icon: "question", title: "Sair sem salvar?", text: "As horas digitadas nesta semana ainda não foram gravadas.", showCancelButton: true, confirmButtonText: "Sair sem salvar", cancelButtonText: "Voltar" });
    return r.isConfirmed;
};
async function irPara(novoInicio) {
    if (!(await confirmarSaida())) return;
    inicio = novoInicio;
    await carregar();
}

// ------------------------------------------------------------------------------------------------
// Cronômetro
// ------------------------------------------------------------------------------------------------

const hms = (s) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((x, i) => (i ? String(x).padStart(2, "0") : String(x))).join(":");

function desenharCronometro(c) {
    clearInterval(relogio);
    const $c = $("#cronometro");
    const p = (ctx && ctx.permissoes) || {};
    if (!c) {
        $c.html(`<div class="card-body cronometro-parado">
            <div class="cronometro-icone"><i class="fas fa-stopwatch"></i></div>
            <div class="cronometro-campos">
                <div class="input-group">
                    <input type="text" id="cr_tarefa_texto" class="form-control" readonly placeholder="Em que tarefa vai trabalhar agora?">
                    <input type="hidden" id="cr_tarefa">
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="cr_btn_tarefa" aria-label="Escolher a tarefa"><i class="fas fa-search"></i></button></div>
                </div>
                <input type="text" id="cr_descricao" class="form-control" maxlength="1000" placeholder="O que vai fazer (opcional)">
            </div>
            <button type="button" class="btn btn-success" id="cr_iniciar" ${p.proprias ? "" : 'data-sem-permissao="1"'}><i class="fas fa-play mr-1"></i> Iniciar cronômetro</button>
        </div>`);
        return;
    }
    const pausado = c.pausado;
    const base = Number(c.segundos) || 0;
    const t0 = Date.now();
    $c.html(`<div class="card-body cronometro-ativo${pausado ? " cronometro-pausado" : ""}">
        <div class="cronometro-tempo" id="cr_tempo">${hms(base)}</div>
        <div class="cronometro-info">
            <div class="grid-titulo">${escapar(textoValido(c.nome_tarefa) || textoValido(c.nome_atividade) || textoValido(c.nome_projeto))}</div>
            <div class="grid-subtitulo">${escapar([textoValido(c.nome_projeto), c.tarefa_id ? textoValido(c.nome_atividade) : ""].filter(Boolean).join(" › "))} · começou ${escapar(String(c.iniciado_em).slice(11, 16))}${Number(c.pausas) ? ` · ${c.pausas} ${Number(c.pausas) === 1 ? "pausa" : "pausas"}` : ""}${pausado ? " · <b>pausado</b>" : ""}</div>
            ${textoValido(c.descricao) ? `<div class="small">${escapar(c.descricao)}</div>` : ""}
        </div>
        <div class="cronometro-botoes">
            ${pausado
                ? '<button type="button" class="btn btn-outline-success" id="cr_retomar"><i class="fas fa-play mr-1"></i> Retomar</button>'
                : '<button type="button" class="btn btn-outline-secondary" id="cr_pausar"><i class="fas fa-pause mr-1"></i> Pausar</button>'}
            <button type="button" class="btn btn-primary" id="cr_parar"><i class="fas fa-stop mr-1"></i> Parar e lançar</button>
            <button type="button" class="btn btn-link text-danger" id="cr_descartar">Descartar</button>
        </div>
    </div>`);
    if (!pausado) relogio = setInterval(() => $("#cr_tempo").text(hms(base + Math.floor((Date.now() - t0) / 1000))), 1000);
}

async function acaoCronometro(metodo, rota, corpo) {
    const r = await api_requisicao(metodo, `/projeto_apontamento/cronometro${rota}`, corpo);
    if (!r.ok) {
        await avisarErroApi(r, "Cronômetro");
        return null;
    }
    return r;
}

function ligarCronometro() {
    $("#cronometro").on("click", "#cr_btn_tarefa, #cr_tarefa_texto", () => abrirBusca({
        ...configBuscaTarefaHoras({ titulo: "Tarefa do cronômetro" }),
        aoSelecionar: (t) => { $("#cr_tarefa").val(t.id); $("#cr_tarefa_texto").val(`${t.titulo}${textoValido(t.nome_projeto) ? ` (${t.nome_projeto})` : ""}`); },
    }));
    $("#cronometro").on("click", "#cr_iniciar:not([data-sem-permissao])", async () => {
        if (!$("#cr_tarefa").val()) {
            toastr["info"]("Escolha a tarefa antes de iniciar.");
            $("#cr_btn_tarefa").trigger("click");
            return;
        }
        const r = await acaoCronometro("POST", "", { tarefa_id: Number($("#cr_tarefa").val()), descricao: $("#cr_descricao").val() });
        if (r) desenharCronometro(r.dados.data);
    });
    $("#cronometro").on("click", "#cr_iniciar[data-sem-permissao]", () => avisoPermissao("proprias", "Usar o cronômetro exige a permissão Lançar as próprias (1046.01)."));
    $("#cronometro").on("click", "#cr_pausar", async () => { const r = await acaoCronometro("POST", "/pausar"); if (r) desenharCronometro(r.dados.data); });
    $("#cronometro").on("click", "#cr_retomar", async () => { const r = await acaoCronometro("POST", "/retomar"); if (r) desenharCronometro(r.dados.data); });
    $("#cronometro").on("click", "#cr_descartar", async () => {
        const ok = await Swal.fire({ icon: "question", title: "Descartar o cronômetro?", text: "O tempo marcado não vira lançamento de horas.", showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Voltar", confirmButtonColor: "#dc3545" });
        if (!ok.isConfirmed) return;
        if (await acaoCronometro("DELETE", "")) desenharCronometro(null);
    });
    $("#cronometro").on("click", "#cr_parar", async () => {
        const atual = await api_get("/projeto_apontamento/cronometro").catch(() => null);
        const c = atual && atual.data;
        if (!c) return desenharCronometro(null);
        const ok = await Swal.fire({
            title: `Lançar ${minutosTexto(Math.round(c.segundos / 60))}`,
            html: `<div class="text-left"><label for="cr_desc_final" class="small mb-1">O que foi feito</label>
                <textarea id="cr_desc_final" class="form-control" rows="3" maxlength="1000">${escapar(c.descricao || "")}</textarea>
                <div class="custom-control custom-checkbox mt-2"><input type="checkbox" class="custom-control-input" id="cr_faturavel" checked><label class="custom-control-label" for="cr_faturavel">Faturável</label></div></div>`,
            showCancelButton: true, confirmButtonText: "Lançar as horas", cancelButtonText: "Continuar contando",
            preConfirm: () => ({ descricao: $("#cr_desc_final").val(), faturavel: $("#cr_faturavel").is(":checked") ? "S" : "N" }),
        });
        if (!ok.isConfirmed) return;
        const r = await acaoCronometro("POST", "/parar", ok.value);
        if (!r) return;
        toastr["success"](r.mensagem || "Horas lançadas.");
        desenharCronometro(null);
        if (!temAlteracao()) carregar();
    });
}

// ------------------------------------------------------------------------------------------------

$(async function () {
    ctx = await carregarContexto();
    const p = ctx.permissoes || {};
    colaborador = ctx.eu;
    inicio = segundaDe(hojeIso());
    $("#semana_colaborador").val(colaborador);
    $("#semana_colaborador_texto").val("Você");
    const verOutros = p.outros || p.aprovar || p.custo;
    if (!verOutros) $("#btnSemanaColaborador").prop("disabled", true).attr("title", "Ver a semana de outra pessoa exige a permissão Lançar para outros (1046.02), Aprovar (1046.03) ou Ver custo (1046.04)");

    desenharCronometro(ctx.cronometro);
    ligarCronometro();
    await carregar();

    $("#btnSemanaAnterior").on("click", () => irPara(somarDias(inicio, -7)));
    $("#btnSemanaProxima").on("click", () => irPara(somarDias(inicio, 7)));
    $("#btnSemanaAtual").on("click", () => irPara(segundaDe(hojeIso())));
    $("#btnSemanaColaborador, #semana_colaborador_texto").on("click", () => {
        if (!verOutros) return;
        abrirBusca({
            ...configBuscaColaborador({ titulo: "Semana de qual colaborador?" }),
            aoSelecionar: async (c) => {
                if (!(await confirmarSaida())) return;
                colaborador = Number(c.codigo);
                $("#semana_colaborador").val(colaborador);
                $("#semana_colaborador_texto").val(colaborador === ctx.eu ? "Você" : textoColaborador(c));
                await carregar();
            },
        });
    });

    $("#semana_grade").on("input", "input[data-chave]", function () {
        const k = `${$(this).data("chave")}|${$(this).data("data")}`;
        const l = linhas.find((x) => x.chave === String($(this).data("chave")));
        const original = Number(((l && l.dias[$(this).data("data")]) || {}).semana) || 0;
        const v = lerDuracao($(this).val());
        $(this).toggleClass("is-invalid", Number.isNaN(v) || v > 1440);
        if (Number.isNaN(v) || v > 1440) return;
        if (v === original && !((l.dias[$(this).data("data")] || {}).semana_situacao === "R")) edicoes.delete(k);
        else edicoes.set(k, v);
        atualizarBarra();
    });
    // Ao sair da célula: formato 1:30 e totais (sem redesenhar, para o foco seguir para a próxima célula)
    $("#semana_grade").on("change", "input[data-chave]", function () {
        if ($(this).hasClass("is-invalid")) return;
        $(this).val(minutosCampo(lerDuracao($(this).val())));
        atualizarTotais();
    });
    $("#semana_grade").on("keydown", "input[data-chave]", function (e) {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const $todos = $("#semana_grade input[data-chave]:enabled");
        const i = $todos.index(this);
        $(this).trigger("change");
        $todos.eq(Math.min(i + 1, $todos.length - 1)).trigger("focus").trigger("select");
    });
    $("#semana_grade").on("click", ".semana-sugestao", function () {
        const s = (semana.sugestoes || []).find((x) => x.chave === String($(this).data("chave")));
        if (s) adicionarLinha(s);
    });
    $("#semana_grade").on("click", ".semana-remover", function () {
        const chave = String($(this).data("chave"));
        linhas = linhas.filter((l) => l.chave !== chave);
        [...edicoes.keys()].filter((k) => k.startsWith(`${chave}|`)).forEach((k) => edicoes.delete(k));
        desenhar();
        atualizarBarra();
    });

    $("#btnAdicionarLinha").on("click", async () => {
        const escolha = await Swal.fire({
            title: "Adicionar à semana", input: "radio", inputValue: "tarefa",
            inputOptions: { tarefa: "Uma tarefa", projeto: "Um projeto ou atividade (sem tarefa)" },
            showCancelButton: true, confirmButtonText: "Escolher", cancelButtonText: "Voltar",
        });
        if (!escolha.isConfirmed) return;
        if (escolha.value === "tarefa") {
            abrirBusca({
                ...configBuscaTarefaHoras({ titulo: "Tarefa" }),
                aoSelecionar: (t) => adicionarLinha({ projeto_id: t.projeto_id, atividade_id: t.atividade_id, tarefa_id: t.id, nome_tarefa: t.titulo, nome_projeto: t.nome_projeto, nome_atividade: t.nome_atividade }),
            });
        } else {
            abrirBusca({
                ...configBuscaProjeto({ titulo: "Projeto" }),
                aoSelecionar: (pr) => {
                    setTimeout(() => abrirBusca({
                        ...configBuscaAtividade(pr.id_projeto),
                        titulo: `Atividade de ${textoProjeto(pr)} (ou "Remover seleção" para nenhuma)`,
                        aoSelecionar: (a) => adicionarLinha({ projeto_id: pr.id_projeto, atividade_id: a.id_atividade, tarefa_id: null, nome_projeto: pr.descricao, nome_atividade: a.descricao }),
                        aoLimpar: () => adicionarLinha({ projeto_id: pr.id_projeto, atividade_id: null, tarefa_id: null, nome_projeto: pr.descricao }),
                        temValor: () => true,
                    }), 350);
                },
            });
        }
    });

    $("#btnSalvarSemana").on("click", salvar);
    $("#btnDescartarSemana").on("click", async () => { if (await confirmarSaida()) { edicoes.clear(); await carregar(); } });
    $("#btnLancar:not([data-sem-permissao])").on("click", () => abrirLancamento({
        padrao: colaborador !== ctx.eu ? { colaborador_id: colaborador, colaborador_texto: $("#semana_colaborador_texto").val() } : {},
        aoGravar: () => { if (!temAlteracao()) carregar(); else toastr["info"]("Salve a semana para ver o novo lançamento na grade."); },
    }));
    window.addEventListener("beforeunload", (e) => {
        if (!temAlteracao()) return;
        e.preventDefault();
        e.returnValue = "";
    });
});
