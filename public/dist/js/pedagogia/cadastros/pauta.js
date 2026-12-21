import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { linkPermitido } from "../../helpers/permissao.js";
import { consultar, abrirTelaFiltrada } from "../../helpers/acoes_registro.js";

/*
 * Pautas de chamada (1059 do Maestria ERP; desktop u_consultapauta): listagem das aulas (index.js com a definição de
 * definicoes.js), prévia (GET /pauta/:id/resumo), menu "Mais ações" e os relatórios do cabeçalho. A chamada de cada aula
 * é lançada, alterada e excluída na tela da aula (app/Views/pedagogia/pautas/chamada.php + ../pautas/chamada.js).
 * API: /pauta (controllers/pedagogia/cadastros/pautas.js e pauta_acoes.js).
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const base = () => window.base_url || "";
const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const diaSemana = (d) => (d ? SEMANA[new Date(`${String(d).slice(0, 10)}T12:00:00`).getDay()] || "" : "");
const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Duração "HH:MM" -> "2h", "30 min", "1h30". */
export function duracao(tempo) {
    const [h, m] = String(tempo || "").split(":").map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m) || (!h && !m)) return "";
    return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m} min`;
}

export const rotaChamada = (codigo, alterar = false) => `${base()}/pedagogia/pautas/chamada/${encodeURIComponent(codigo)}${alterar ? "?alterar=1" : ""}`;

/** Selo da situação da aula; prevista já passada fica em destaque (chamada atrasada). */
export function seloSituacao(r) {
    if (r.situacao === "LANCADA") return `<span class="badge badge-success">Lançada</span>${r.disciplina_finalizada === "S" ? ' <i class="fas fa-flag-checkered text-muted" title="Disciplina finalizada na turma"></i>' : ""}`;
    if (r.data && r.data <= hoje()) return '<span class="badge badge-warning" title="A aula já aconteceu e a chamada não foi lançada">Sem chamada</span>';
    return '<span class="badge badge-light border">Prevista</span>';
}

// Colunas próprias da grid
export const DESENHOS_PAUTA = {
    aula: (c, r) => `<div class="grid-titulo text-nowrap">${diaSemana(r.data)} ${dataBr(r.data)}</div><div class="grid-subtitulo">${esc(r.hora || "")}${duracao(r.tempo) ? ` · ${duracao(r.tempo)}` : ""}</div>`,
    disciplina: (c, r) => `${esc(r.nome_disciplina || "—")}${r.manual === "S" ? ' <span class="badge badge-light border" title="Aula incluída à mão na pré-pauta">Manual</span>' : ""}`,
    presenca: (c, r) => {
        if (r.situacao !== "LANCADA") return '<span class="grid-subtitulo">—</span>';
        const perc = r.perc_presenca === null || r.perc_presenca === undefined ? null : Number(r.perc_presenca);
        const cor = perc === null ? "" : perc >= 75 ? "text-success" : perc >= 50 ? "text-warning" : "text-danger";
        return `<span class="grid-numero">${Number(r.presentes) || 0}/${Number(r.qtd_alunos) || 0}</span>${perc !== null ? ` <small class="${cor}">${perc.toLocaleString("pt-BR")}%</small>` : ""}`;
    },
    evasao: (c, r) => {
        const v = Number(r[c.dado]) || 0;
        if (r.situacao !== "LANCADA" || !v) return '<span class="grid-subtitulo">0</span>';
        return v < 0 ? `<span class="text-danger grid-numero" title="Alunos frequentes a menos que na aula anterior">${v}</span>` : `<span class="text-success grid-numero">+${v}</span>`;
    },
    situacao_pauta: (c, r) => seloSituacao(r),
};

/** Botões da linha: Lançar (aula prevista) ou Ver/Alterar (lançada), e o menu Mais ações. */
export function colunaAcoesPauta(r, menu) {
    const lancada = r.situacao === "LANCADA";
    const principal = lancada
        ? `<a href="${rotaChamada(r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
           <a ${linkPermitido(rotaChamada(r.codigo, true), "alterar")} class="btn btn-sm btn-light border" title="Alterar a chamada"><i class="fas fa-pen"></i></a>`
        : `<a ${linkPermitido(rotaChamada(r.codigo), "lancar")} class="btn btn-sm btn-light border text-nowrap"><i class="fas fa-clipboard-check mr-1"></i>Lançar</a>`;
    return `<div class="btn-group">${principal}${menu}</div>`;
}

/* ===================== prévia ===================== */

export async function carregarResumoPauta(codigo) {
    const r = await api_requisicao("GET", `/pauta/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;

function marcaAluno(a) {
    if (a.presente === "S") return '<span class="badge badge-success" title="Presente">P</span>';
    if (a.justificada === "S") return `<span class="badge badge-info" title="Falta justificada: ${esc(a.justificativa)}">J</span>`;
    if (a.reposicao) return `<span class="badge badge-warning" title="Falta com reposição">R</span>`;
    return '<span class="badge badge-danger" title="Falta">F</span>';
}

export function desenharResumoPauta(d) {
    const titulo = `${diaSemana(d.data)} ${dataBr(d.data)} ${esc(d.hora || "")} ${seloSituacao(d)}`;
    const subtitulo = [d.nome_turma, d.nome_disciplina, d.nome_professor, `Pauta ${d.codigo}`].filter(Boolean).map(esc).join(" · ");
    const lancada = d.situacao === "LANCADA";
    const alunos = d.alunos || [];
    const listaAlunos = alunos.length
        ? alunos.map((a) => `<div class="d-flex align-items-start mb-1" style="gap:.5rem">${marcaAluno(a)}<span>${esc(a.nome)}
            <div class="grid-subtitulo">Contrato ${esc(a.contrato)}${a.status_contrato ? ` · ${esc(a.status_contrato)}` : ""}${Number(a.faltas_consecutivas) > 1 ? ` · ${a.faltas_consecutivas} faltas seguidas` : ""}${a.reposicao ? ` · reposição ${dataBr(a.data_reposicao)} ${esc(a.hora_reposicao || "")}` : ""}</div></span></div>`).join("")
        : `<p class="text-muted mb-0">${lancada ? "Sem alunos na chamada." : "A chamada ainda não foi lançada."}</p>`;
    const conteudos = (d.conteudos || []).length
        ? d.conteudos.map((c) => `<div>${esc(c.descricao)}<span class="grid-subtitulo"> · ${esc(c.aula)}</span></div>`).join("")
        : '<p class="text-muted mb-0">Nenhum conteúdo marcado.</p>';
    const diario = String(d.diario || "").trim() ? `<p class="mb-0" style="white-space:pre-line">${esc(d.diario)}</p>` : '<p class="text-muted mb-0">Sem diário de classe.</p>';
    const corpo = `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Presença</small><strong>${lancada ? `${Number(d.presentes) || 0}/${Number(d.qtd_alunos) || 0}` : "—"}</strong><small>${lancada && d.perc_presenca !== null ? `${Number(d.perc_presenca).toLocaleString("pt-BR")}%` : "sem chamada"}</small></div>
            <div class="pd-indicador"><small>Evasão</small><strong>${lancada ? (Number(d.evasao) > 0 ? `+${d.evasao}` : Number(d.evasao) || 0) : "—"}</strong><small>${lancada ? `${Number(d.frequente) || 0} frequentes` : ""}</small></div>
        </div>
        <section class="pd-secao">
            <h3>Aula</h3>
            ${linha("Curso", esc(d.nome_curso) || "—")}
            ${linha("Duração", duracao(d.tempo) || "—")}
            ${linha("Empresa", esc(d.nome_empresa) || "—")}
            ${d.justificativa_professor ? linha("Troca de professor", esc(d.justificativa_professor)) : ""}
            ${d.disciplina_finalizada === "S" ? linha("Disciplina", "Finalizada na turma") : ""}
        </section>
        <section class="pd-secao"><h3>Alunos</h3>${listaAlunos}</section>
        ${lancada ? `<section class="pd-secao"><h3>Conteúdos dados</h3>${conteudos}</section><section class="pd-secao"><h3>Diário de classe</h3>${diario}</section>` : ""}`;
    return { titulo, subtitulo, corpo };
}

export function rodapePreviaPauta(d, menu) {
    const lancada = d.situacao === "LANCADA";
    return `
        <a ${lancada ? `href="${rotaChamada(d.codigo)}"` : linkPermitido(rotaChamada(d.codigo), "lancar")} class="btn btn-primary"><i class="fas ${lancada ? "fa-external-link-alt" : "fa-clipboard-check"} mr-1"></i>${lancada ? "Abrir chamada" : "Lançar chamada"}</a>
        ${lancada ? `<a ${linkPermitido(rotaChamada(d.codigo, true), "alterar")} class="btn btn-light border"><i class="fas fa-pen mr-1"></i>Alterar</a>` : ""}
        ${menu ? `<div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${menu}</div>
        </div>` : ""}`;
}

/* ===================== Mais ações ===================== */

export const MAIS_ACOES_PAUTA = (r) => [
    ["Chamada", r.situacao === "LANCADA"
        ? [["excluir-chamada", "fa-eraser", "Excluir chamada (volta a prevista)"]]
        : [["lancar", "fa-clipboard-check", "Lançar chamada"]]],
    ["Disciplina", r.situacao === "LANCADA" || r.disciplina_finalizada === "S"
        ? [["finalizar", r.disciplina_finalizada === "S" ? "fa-undo" : "fa-flag-checkered", r.disciplina_finalizada === "S" ? "Estornar finalização da disciplina" : "Finalizar disciplina na turma"]]
        : []],
    ["Relatórios", [["pauta-turma", "fa-table", "Pauta da turma (para imprimir)"]]],
    ["Ir para", [["turma", "fa-users", "Turma da aula"], ["aulas-turma", "fa-list", "Aulas desta turma"]]],
];

/** Pergunta a confirmação e chama a API; devolve o resultado ou null (cancelado). */
async function confirmarEChamar({ titulo, html, botao, metodo, url, corpo, perigo = false }) {
    const { isConfirmed, value } = await Swal.fire({
        icon: perigo ? "warning" : "question", title: titulo, html, showCancelButton: true,
        confirmButtonText: botao, cancelButtonText: "Cancelar", confirmButtonColor: perigo ? "#c0392b" : undefined,
        preConfirm: () => (typeof corpo === "function" ? corpo() : corpo),
    });
    if (!isConfirmed) return null;
    const r = await api_requisicao(metodo, url, value || {});
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível concluir");
        return null;
    }
    return r;
}

export async function excluirChamada(r, aoConcluir) {
    const res = await confirmarEChamar({
        titulo: "Excluir a chamada?", perigo: true, botao: "Excluir chamada", metodo: "DELETE", url: `/pauta/${r.codigo}/chamada`,
        html: `A chamada de <b>${esc(r.nome_turma)}</b> em <b>${dataBr(r.data)}</b> (${esc(r.nome_disciplina)}) é apagada: presenças, conteúdos e as reposições das faltas desta aula. A aula volta a prevista e o status dos contratos é refeito.`,
    });
    if (!res) return;
    toastr.success(res.mensagem || "Chamada excluída.");
    if (aoConcluir) aoConcluir(res);
}

export async function finalizarDisciplina(r, aoConcluir) {
    const estornar = r.disciplina_finalizada === "S";
    if (estornar) {
        const res = await confirmarEChamar({
            titulo: "Estornar a finalização?", botao: "Estornar", metodo: "POST", url: `/pauta/${r.codigo}/disciplina/estornar`,
            html: `A disciplina <b>${esc(r.nome_disciplina)}</b> volta a ficar aberta na turma <b>${esc(r.nome_turma)}</b> e a pré-pauta é recalculada (as aulas previstas da disciplina voltam).`,
        });
        if (res) { toastr.success(res.mensagem); if (aoConcluir) aoConcluir(res); }
        return;
    }
    const res = await confirmarEChamar({
        titulo: "Finalizar a disciplina?", botao: "Finalizar", metodo: "POST", url: `/pauta/${r.codigo}/disciplina/finalizar`,
        html: `<p>A disciplina <b>${esc(r.nome_disciplina)}</b> fica finalizada na turma <b>${esc(r.nome_turma)}</b>: as chamadas dela não podem mais ser alteradas, até estornar.</p>
            <div class="custom-control custom-checkbox text-left"><input type="checkbox" class="custom-control-input" id="sw_apagar_previstas">
            <label class="custom-control-label" for="sw_apagar_previstas">Tirar da pré-pauta as aulas previstas que sobraram desta disciplina</label></div>`,
        corpo: () => ({ apagar_previstas: $("#sw_apagar_previstas").is(":checked") }),
    });
    if (!res) return;
    const pre = res.dados && res.dados.pre_pauta;
    toastr.success(`${res.mensagem}${pre ? ` Pré-pauta recalculada: término em ${dataBr(pre.termino)}.` : ""}`);
    if (aoConcluir) aoConcluir(res);
}

/** Pauta da turma em PDF: pergunta o período e se inclui as aulas previstas (colunas em branco para a chamada em papel). */
export async function pautaDaTurma({ turma, nomeTurma, disciplina = "", turmas = null } = {}) {
    const opcoesTurma = turmas ? turmas.map((t) => `<option value="${esc(t.valor)}"${String(t.valor) === String(turma || "") ? " selected" : ""}>${esc(t.texto)}</option>`).join("") : "";
    const { isConfirmed, value } = await Swal.fire({
        title: "Pauta da turma", confirmButtonText: "Gerar PDF", showCancelButton: true, cancelButtonText: "Cancelar",
        html: `<div class="text-left">
            ${turmas ? `<div class="form-group"><label for="rp_turma" class="obrigatorio">Turma</label><select id="rp_turma" class="form-control"><option value="">Escolha</option>${opcoesTurma}</select></div>`
        : `<p class="mb-2">Turma <b>${esc(nomeTurma)}</b></p>`}
            <div class="form-row"><div class="form-group col-6"><label for="rp_de">Aulas de</label><input type="date" id="rp_de" class="form-control"></div>
            <div class="form-group col-6"><label for="rp_ate">Até</label><input type="date" id="rp_ate" class="form-control"></div></div>
            <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="rp_previstas">
            <label class="custom-control-label" for="rp_previstas">Incluir as aulas previstas (colunas em branco para a chamada no papel)</label></div></div>`,
        preConfirm: () => {
            const t = turmas ? $("#rp_turma").val() : turma;
            if (!t) { Swal.showValidationMessage("Escolha a turma"); return false; }
            return { turma: t, data_de: $("#rp_de").val(), data_ate: $("#rp_ate").val(), previstas: $("#rp_previstas").is(":checked") ? "S" : "N" };
        },
    });
    if (!isConfirmed) return;
    const params = new URLSearchParams({ data_de: value.data_de, data_ate: value.data_ate, previstas: value.previstas, disciplina });
    window.open(`${base()}/pedagogia/pautas/relatorio/pauta/${encodeURIComponent(value.turma)}?${params}`, "_blank");
}

export function acaoPauta(acao, r, { recarregar } = {}) {
    if (acao === "lancar") location.href = rotaChamada(r.codigo);
    else if (acao === "excluir-chamada") excluirChamada(r, recarregar);
    else if (acao === "finalizar") finalizarDisciplina(r, recarregar);
    else if (acao === "pauta-turma") pautaDaTurma({ turma: r.turma, nomeTurma: r.nome_turma });
    else if (acao === "turma") location.href = `${base()}/pedagogia/cadastros/turmas/view/${encodeURIComponent(r.turma)}`;
    else if (acao === "aulas-turma") {
        // Filtro rápido da turma (sem filtro avançado), todas as situações e períodos
        abrirTelaFiltrada({
            chave: "pedagogia_pautas", rota: "pedagogia/cadastros/pautas", condicao: null,
            filtros: { texto: "", situacao: "", empresa: "", curso: "", turma: String(r.turma), disciplina: "", professor: "", data_de: "", data_ate: "" },
        });
    }
}

/** Relatórios do cabeçalho da listagem (Pauta da turma e Evasão por turma), com os filtros atuais. */
export function iniciarRelatoriosPauta({ lerFiltros }) {
    let opcoes = null;
    const carregarOpcoes = async () => {
        if (!opcoes) opcoes = await consultar("/pauta/opcoes").catch(() => ({ turmas: [] }));
        return opcoes;
    };
    $("#btnRelatorioPauta").on("click", async (e) => {
        e.preventDefault();
        const f = lerFiltros();
        const o = await carregarOpcoes();
        pautaDaTurma({ turma: f.turma, turmas: o.turmas || [], disciplina: f.disciplina || "" });
    });
    $("#btnRelatorioEvasao").on("click", (e) => {
        e.preventDefault();
        const f = lerFiltros();
        const params = new URLSearchParams();
        ["empresa", "curso", "turma", "disciplina", "professor", "data_de", "data_ate"].forEach((k) => { if (f[k]) params.set(k, f[k]); });
        window.open(`${base()}/pedagogia/pautas/relatorio/evasao?${params}`, "_blank");
    });
}
