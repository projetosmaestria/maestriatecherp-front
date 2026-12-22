import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { abrirMensagemXkeychat } from "../../helpers/xkeychat_mensagem.js";
import { abrirFormReposicao, historicoObservacao } from "../reposicoes/modal.js";
import { frequenciaContrato } from "../presencas/frequencia.js";
import { rotaChamada } from "./pauta.js";
import { alterarReposicao } from "./reposicao.js";

/*
 * Aluno x presença (Pedagogia > Turmas > Aluno x presença; desktop u_consultaAlunoPresenca): cada aluno em cada aula
 * lançada, pela listagem do motor dos cadastros (index.js com a definição de definicoes.js), colunas próprias, prévia
 * com os contatos (GET /presenca/:id/resumo), menu "Mais ações" e as ações em lote dos selecionados (contato efetuado e
 * mensagem pelo MaestriaTech Chat). Justificar e agendar reposição usam as rotas da pauta, com as regras da chamada.
 * API: /presenca (presenca_acoes.js) e /pauta/:pauta/chamada/:controle/... (pauta_acoes.js).
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const base = () => window.base_url || "";
const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const diaSemana = (d) => (d ? SEMANA[new Date(`${String(d).slice(0, 10)}T12:00:00`).getDay()] || "" : "");
const vazio = '<span class="grid-subtitulo">—</span>';
const soDigitos = (t) => String(t || "").replace(/\D/g, "");
const corStatus = (cor) => {
    const n = Number(cor) || 0;
    return n > 0 && n !== 16777215 ? `#${[n & 255, (n >> 8) & 255, (n >> 16) & 255].map((x) => x.toString(16).padStart(2, "0")).join("")}` : "";
};
const seloStatus = (texto, cor) => (texto
    ? `<span class="badge badge-light border">${corStatus(cor) ? `<i class="fas fa-circle mr-1" style="color:${corStatus(cor)};font-size:.6em;vertical-align:middle"></i>` : ""}${esc(texto)}</span>`
    : vazio);

// Linhas da grid já desenhadas (código -> registro): ações em lote dos selecionados
const linhas = new Map();
// Prévia da listagem: depois de uma ação, ela é recarregada junto com a grid
let painelAberto = null;
const lembrar = (r) => { linhas.set(String(r.codigo), r); return r; };

export const SITUACOES = {
    FALTA: ["Falta", "badge-danger", "Falta sem justificativa e sem reposição"],
    JUSTIFICADA: ["Justificada", "badge-info", "Falta justificada"],
    REPOSICAO_AGENDADA: ["Reposição agendada", "badge-warning", "Falta com reposição agendada"],
    REPOSTA: ["Reposta", "badge-success", "O aluno compareceu à reposição: vale presença"],
    FALTOU_REPOSICAO: ["Faltou à reposição", "badge-danger", "O aluno faltou também à reposição"],
    PRESENTE: ["Presente", "badge-light border", "Presente na aula"],
};
const ehFalta = (r) => r.situacao !== "PRESENTE";

export function seloSituacao(r) {
    const [texto, classe, titulo] = SITUACOES[r.situacao] || ["", "badge-light", ""];
    return `<span class="badge ${classe}" title="${esc(titulo)}">${esc(texto)}</span>`;
}
const seloContato = (r) => (!ehFalta(r) ? vazio
    : r.contato === "S" ? '<span class="badge badge-success"><i class="fas fa-phone-alt mr-1"></i>Efetuado</span>'
        : '<span class="badge badge-light border text-muted">Pendente</span>');

// Colunas próprias da grid
export const DESENHOS_PRESENCA = {
    aula_quando: (c, r) => `<div class="grid-titulo text-nowrap">${diaSemana(r.data)} ${dataBr(r.data)}</div><div class="grid-subtitulo">${esc(r.hora || "")}</div>`,
    aluno_contrato: (c, r) => {
        lembrar(r);
        const evasao = r.evasao === "S" ? ' <span class="badge badge-danger align-middle" title="Faltas seguidas no limite do parâmetro do Pedagógico">Evasão</span>' : "";
        return `<div class="grid-titulo">${esc(r.nome_aluno || "—")}${evasao}</div><div class="grid-subtitulo">Contrato ${esc(r.contrato)}</div>`;
    },
    turma_curso: (c, r) => `<div>${esc(r.nome_turma || "")}</div><div class="grid-subtitulo">${esc(r.nome_curso || "")}</div>`,
    situacao_presenca: (c, r) => `${seloSituacao(r)}${r.situacao === "JUSTIFICADA" && r.justificativa ? `<div class="grid-subtitulo">${esc(r.justificativa)}</div>` : ""}${r.data_reposicao ? `<div class="grid-subtitulo">Reposição ${dataBr(r.data_reposicao)}</div>` : ""}`,
    faltas_seguidas: (c, r) => (Number(r.faltas_consecutivas) > 0
        ? `<span class="grid-numero ${Number(r.faltas_consecutivas) >= 3 ? "text-danger font-weight-bold" : ""}">${Number(r.faltas_consecutivas)}</span>` : vazio),
    status_cor: (c, r) => seloStatus(r.status_contrato, r.cor_status),
    status_na_aula: (c, r) => seloStatus(r.status_na_aula, r.cor_status_na_aula),
    contato_efetuado: (c, r) => seloContato(r),
    responsavel: (c, r) => (r.nome_responsavel ? `<div>${esc(r.nome_responsavel)}</div><div class="grid-subtitulo">${esc(r.telefone_responsavel || "")}</div>` : vazio),
};

/** Atributos do botão de uma ação; sem a permissão, o clique mostra o aviso (admin_template.php). */
const atributosAcao = (acao, codigo) => {
    const aviso = avisoPermissao(acao);
    return aviso ? `data-sem-permissao="${esc(aviso)}"` : `data-acao-cadastro="${acao}" data-codigo="${esc(codigo)}"`;
};

/** Botões da linha: contato efetuado (nas faltas) e o menu Mais ações. */
export function colunaAcoesPresenca(r, menu) {
    const contato = ehFalta(r)
        ? `<button type="button" class="btn btn-sm btn-light border" ${atributosAcao("contato", r.codigo)} title="${r.contato === "S" ? "Contato efetuado: clique para desmarcar" : "Marcar o contato efetuado"}">
            <i class="fas fa-phone-alt ${r.contato === "S" ? "text-success" : ""}"></i></button>` : "";
    return `<div class="btn-group">${contato}${menu}</div>`;
}

/* ===================== prévia ===================== */

export async function carregarResumoPresenca(codigo) {
    const r = await api_requisicao("GET", `/presenca/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return lembrar(r.dados);
}

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;

function botoesContato(c) {
    const itens = [];
    (c.telefones || []).forEach((t, i) => {
        const n = soDigitos(t);
        itens.push(`<a class="btn btn-sm btn-light border" href="tel:${n}"><i class="fas fa-phone mr-1"></i>${esc(t)}</a>`);
        // WhatsApp no primeiro celular (11 dígitos com DDD)
        if (n.length === 11 && !itens.some((x) => x.includes("wa.me"))) {
            itens.push(`<a class="btn btn-sm btn-light border" href="https://wa.me/55${n}" target="_blank" rel="noopener"><i class="fab fa-whatsapp mr-1 text-success"></i>WhatsApp</a>`);
        }
        return i;
    });
    if (String(c.email || "").includes("@")) itens.push(`<a class="btn btn-sm btn-light border" href="mailto:${esc(c.email)}"><i class="fas fa-envelope mr-1"></i>E-mail</a>`);
    return itens.length ? `<div class="d-flex flex-wrap mt-1" style="gap:.4rem">${itens.join("")}</div>` : '<div class="grid-subtitulo">Sem telefone ou e-mail no cadastro.</div>';
}

const ONDE = { OUTRA_TURMA: "Em outra turma", DIA_ESPECIAL: "Em um dia especial" };

export function desenharResumoPresenca(d) {
    const titulo = `${esc(d.nome_aluno)} ${seloSituacao(d)}`;
    const subtitulo = [`Contrato ${d.contrato}`, `${diaSemana(d.data)} ${dataBr(d.data)} ${d.hora || ""}`, d.nome_disciplina].filter(Boolean).map(esc).join(" · ");
    const contatos = (d.contatos || []).map((c) => `<div class="mb-2"><div><strong>${esc(c.quem)}</strong>${c.nome && c.quem !== "Aluno" ? ` · ${esc(c.nome)}` : ""}</div>${botoesContato(c)}</div>`).join("");
    const rep = d.reposicao_detalhe;
    const reposicao = rep ? `
        <section class="pd-secao">
            <h3>Reposição</h3>
            ${linha("Quando", `${diaSemana(rep.data)} ${dataBr(rep.data)} ${esc(rep.hora)}`)}
            ${linha("Onde", `${esc(ONDE[rep.tipo] || "")}${rep.turma ? ` · ${esc(rep.turma)}` : ""}`)}
            ${rep.observacao ? linha("Observação", `<span style="white-space:pre-line">${esc(rep.observacao)}</span>`) : ""}
        </section>` : "";
    const faltas = (d.ultimas_faltas || []).length
        ? d.ultimas_faltas.map((f) => `<div class="d-flex justify-content-between" style="gap:.5rem"><span>${dataBr(f.data)} · ${esc(f.disciplina)}</span>${seloSituacao(f)}</div>`).join("")
        : '<p class="text-muted mb-0">Nenhuma outra falta neste contrato.</p>';
    const conteudos = (d.conteudos || []).length
        ? d.conteudos.map((c) => `<div>${esc(c.descricao)}<span class="grid-subtitulo"> · ${esc(c.aula)}</span></div>`).join("")
        : '<p class="text-muted mb-0">Nenhum conteúdo marcado na aula.</p>';
    const historico = !avisoPermissao("historico");
    const corpo = `
        <section class="pd-secao">
            <h3>Presença</h3>
            ${linha("Situação", seloSituacao(d))}
            ${d.situacao === "JUSTIFICADA" ? linha("Justificativa", esc(d.justificativa) || "—") : ""}
            ${ehFalta(d) ? linha("Contato", seloContato(d)) : ""}
            ${linha("Faltas seguidas", `${Number(d.faltas_consecutivas) || 0}${d.evasao === "S" ? ' <span class="badge badge-danger">Evasão</span>' : ""}`)}
            ${linha("Status na data", seloStatus(d.status_na_aula, d.cor_status_na_aula))}
            ${linha("Status atual", seloStatus(d.status_contrato, d.cor_status))}
        </section>
        <section class="pd-secao"><h3>Contatos</h3>${contatos}</section>
        ${reposicao}
        <section class="pd-secao">
            <h3>Aula</h3>
            ${linha("Turma", esc(d.nome_turma) || "—")}
            ${linha("Disciplina", esc(d.nome_disciplina) || "—")}
            ${linha("Professor", esc(d.nome_professor) || "—")}
            ${linha("Empresa", esc(d.nome_empresa) || "—")}
        </section>
        <section class="pd-secao"><h3>Outras faltas do contrato</h3>${faltas}</section>
        <section class="pd-secao"><h3>Conteúdos da aula</h3>${conteudos}</section>
        ${historico ? `<div class="card mt-2 mb-0"><div class="card-header"><a data-toggle="collapse" href="#secao_historico_presenca" role="button" aria-expanded="false" aria-controls="secao_historico_presenca">
            <span>Histórico de alterações <span class="historico-total"></span></span><i class="fas fa-angle-down"></i></a></div>
            <div id="secao_historico_presenca" class="collapse"><div class="card-body"><p class="historico-status text-muted mb-0">Carregando...</p><ul class="historico-lista"></ul>
            <div class="text-center"><button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button></div></div></div></div>` : ""}`;
    // Quem marcou o contato, justificou ou retirou (só com o Log de usuário, 065.01); o painel põe o HTML depois de desenhar
    if (historico) setTimeout(() => iniciarHistorico({ tabela: "pauta_aula", registroId: d.codigo, secao: "#secao_historico_presenca" }), 0);
    return { titulo, subtitulo, corpo };
}

export function rodapePreviaPresenca(d, menu) {
    const falta = ehFalta(d);
    return `
        ${falta ? `<button type="button" class="btn btn-primary" ${atributosAcao("contato", d.codigo)}><i class="fas fa-phone-alt mr-1"></i>${d.contato === "S" ? "Desmarcar contato" : "Contato efetuado"}</button>` : ""}
        <button type="button" class="btn btn-light border" ${atributosAcao("pauta", d.codigo)}><i class="fas fa-clipboard-list mr-1"></i>Chamada da aula</button>
        ${menu ? `<div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${menu}</div>
        </div>` : ""}`;
}

/* ===================== Mais ações ===================== */

export const MAIS_ACOES_PRESENCA = (r) => {
    const falta = ehFalta(r);
    const temReposicao = !!r.reposicao;
    return [
        ...(falta ? [["Falta", [
            ["contato", "fa-phone-alt", r.contato === "S" ? "Desmarcar contato efetuado" : "Marcar contato efetuado"],
            ["mensagem", "fa-comment", "Mensagem pelo WhatsApp (MaestriaTech Chat)"],
            ...(!temReposicao ? [r.situacao === "JUSTIFICADA" ? ["retirar-justificativa", "fa-undo", "Retirar a justificativa"] : ["justificar", "fa-file-medical", "Justificar a falta"]] : []),
            ...(r.situacao !== "JUSTIFICADA" ? [temReposicao ? ["reposicao", "fa-redo", "Alterar a reposição"] : ["reposicao", "fa-redo", "Agendar reposição"]] : []),
        ]]] : []),
        ["Aluno", [
            ["frequencia", "fa-percentage", "Frequência e notas do contrato"],
            ["obs-ver", "fa-comment-dots", "Histórico de observação"],
            ["obs-nova", "fa-comment-medical", "Nova observação"],
            ["aluno", "fa-user", "Cadastro do aluno"],
        ]],
        ["Ir para", [
            ["pauta", "fa-clipboard-list", "Chamada da aula"],
            ["faltas-aluno", "fa-list", "Todas as faltas deste contrato"],
        ]],
    ];
};

/** Sem a permissão da ação (data-aviso-* da .tela), mostra o aviso e devolve false. */
function permitido(acao) {
    const aviso = avisoPermissao(acao);
    if (!aviso) return true;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return false;
}

const faltaDe = (r) => `${esc(r.nome_aluno)} · ${diaSemana(r.data)} ${dataBr(r.data)} · ${esc(r.nome_disciplina || "")}`;

/** Contato efetuado de uma ou várias faltas: marca (com observação opcional no histórico do aluno) ou desmarca. */
async function contato(lista, recarregar) {
    const faltas = lista.filter(ehFalta);
    if (!faltas.length) {
        Swal.fire({ icon: "info", title: "Escolha faltas", text: "O contato é marcado só nas faltas: os alunos presentes ficam de fora." });
        return;
    }
    const um = faltas.length === 1;
    const marcado = um && faltas[0].contato === "S";
    const alunos = new Set(faltas.map((r) => r.aluno)).size;
    const ignorados = lista.length - faltas.length;
    const { isConfirmed, isDenied, value } = await Swal.fire({
        title: um ? (marcado ? "Desmarcar o contato efetuado?" : "Contato efetuado") : `Contato efetuado em ${faltas.length} faltas`,
        width: 560, showCancelButton: true, showDenyButton: !marcado && !um, focusConfirm: false,
        confirmButtonText: marcado ? "Desmarcar" : "Marcar contato efetuado", denyButtonText: "Desmarcar", cancelButtonText: "Cancelar",
        confirmButtonColor: marcado ? "#c0392b" : undefined, denyButtonColor: "#6c757d",
        html: `<div class="text-left">
            <p class="mb-2">${um ? faltaDe(faltas[0]) : `${faltas.length} faltas de ${alunos} ${alunos === 1 ? "aluno" : "alunos"}${ignorados ? ` (${ignorados} ${ignorados === 1 ? "presença ficou" : "presenças ficaram"} de fora)` : ""}.`}</p>
            ${marcado ? '<p class="small text-muted mb-0">A falta volta a aparecer como contato pendente. Fica registrado no histórico da falta.</p>' : `
            <div class="form-group mb-0"><label for="obs_contato">O que foi conversado (opcional)</label>
                <textarea id="obs_contato" class="form-control" rows="3" maxlength="5000" placeholder="Ex.: conversei com a mãe; o aluno volta na próxima aula"></textarea>
                <p class="ajuda mb-0">Com texto, ele entra no histórico de observação ${alunos === 1 ? "do aluno" : "de cada aluno"}.</p></div>`}
        </div>`,
        preConfirm: () => ({ observacao: String($("#obs_contato").val() || "").trim() }),
    });
    if (!isConfirmed && !isDenied) return;
    const efetuado = isDenied || marcado ? "N" : "S";
    const res = await api_requisicao("PUT", "/presenca/contato", { controles: faltas.map((r) => r.codigo), efetuado, observacao: efetuado === "S" ? (value && value.observacao) || "" : "" });
    if (!res.ok) { avisarErroApi(res, "Não foi possível gravar o contato"); return; }
    toastr.success(res.mensagem || "Contato gravado.");
    if (recarregar) recarregar();
}

async function mensagem(lista) {
    const alunos = [...new Set(lista.filter(ehFalta).map((r) => String(r.aluno)).filter((a) => a && a !== "0"))];
    if (!alunos.length) {
        Swal.fire({ icon: "info", title: "Escolha faltas", text: "Marque na grid as faltas dos alunos que vão receber a mensagem." });
        return;
    }
    await abrirMensagemXkeychat({
        clientes: alunos, origem: "pedagogico_faltas", titulo: "Mensagem sobre as faltas (MaestriaTech Chat)",
        textoPadrao: "Olá, {primeiro_nome}! Sentimos sua falta na aula. Está tudo bem? Fale com a gente para combinar a reposição.",
    });
}

async function justificar(r, recarregar) {
    const { isConfirmed, value } = await Swal.fire({
        title: "Justificar falta", input: "text", inputLabel: `${r.nome_aluno} — a falta justificada não conta para as faltas seguidas nem para o status do contrato`,
        inputAttributes: { maxlength: 100 }, inputPlaceholder: "Ex.: atestado médico", showCancelButton: true, confirmButtonText: "Justificar", cancelButtonText: "Cancelar",
        inputValidator: (v) => (!String(v || "").trim() ? "Escreva a justificativa" : undefined),
    });
    if (!isConfirmed) return;
    const res = await api_requisicao("PUT", `/pauta/${encodeURIComponent(r.pauta)}/chamada/${encodeURIComponent(r.codigo)}/justificativa`, { justificativa: value.trim() });
    if (!res.ok) { avisarErroApi(res, "Não foi possível justificar a falta"); return; }
    toastr.success(res.mensagem || "Falta justificada.");
    if (recarregar) recarregar();
}

async function retirarJustificativa(r, recarregar) {
    const { isConfirmed } = await Swal.fire({
        icon: "warning", title: "Retirar a justificativa?", html: `${faltaDe(r)}<p class="small text-muted mt-2 mb-0">A falta volta a contar para as faltas seguidas e o status do contrato é refeito.</p>`,
        showCancelButton: true, confirmButtonText: "Retirar", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b",
    });
    if (!isConfirmed) return;
    const res = await api_requisicao("DELETE", `/pauta/${encodeURIComponent(r.pauta)}/chamada/${encodeURIComponent(r.codigo)}/justificativa`);
    if (!res.ok) { avisarErroApi(res, "Não foi possível retirar a justificativa"); return; }
    toastr.success(res.mensagem || "Justificativa retirada.");
    if (recarregar) recarregar();
}

async function novaObservacao(r) {
    const { isConfirmed, value } = await Swal.fire({
        title: "Observação no histórico do aluno", input: "textarea", inputLabel: r.nome_aluno, inputPlaceholder: "Ex.: conversa com a família sobre as faltas",
        inputAttributes: { maxlength: 5000 }, showCancelButton: true, confirmButtonText: "Registrar", cancelButtonText: "Cancelar",
        inputValidator: (v) => (!String(v || "").trim() ? "Escreva a observação" : undefined),
    });
    if (!isConfirmed) return;
    const res = await api_requisicao("POST", `/pauta/aluno/${encodeURIComponent(r.aluno)}/observacoes`, { mensagem: value.trim() });
    if (!res.ok) { avisarErroApi(res, "Não foi possível registrar a observação"); return; }
    toastr.success(res.mensagem || "Observação registrada.");
}

export function acaoPresenca(acao, r, { recarregar: recarregarGrid } = {}) {
    if (!permitido(acao)) return;
    const recarregar = () => {
        if (recarregarGrid) recarregarGrid();
        if (painelAberto && painelAberto.aberto()) painelAberto.abrir(painelAberto.atual());
    };
    if (acao === "contato") contato([r], recarregar);
    else if (acao === "mensagem") mensagem([r]);
    else if (acao === "justificar") justificar(r, recarregar);
    else if (acao === "retirar-justificativa") retirarJustificativa(r, recarregar);
    else if (acao === "reposicao") {
        if (r.reposicao) alterarReposicao(r.reposicao, recarregar);
        else abrirFormReposicao({ pauta: r.pauta, controle: r.codigo, aluno: r.nome_aluno, aula: { data: r.data, nome_disciplina: r.nome_disciplina }, aoGravar: () => recarregar && recarregar() });
    }
    else if (acao === "frequencia") frequenciaContrato(r.contrato, r.nome_aluno);
    else if (acao === "obs-ver") historicoObservacao({ aluno: r.aluno, nome: r.nome_aluno });
    else if (acao === "obs-nova") novaObservacao(r);
    else if (acao === "aluno") location.href = `${base()}/general/clients/view/${encodeURIComponent(r.aluno)}`;
    else if (acao === "pauta") location.href = rotaChamada(r.pauta);
    else if (acao === "faltas-aluno") {
        $("#filtro_texto").val(String(r.contrato));
        ["situacao", "contato", "faltas_min", "empresa", "curso", "turma", "disciplina", "professor", "status", "data_de"].forEach((c) => $(`#filtro_${c}`).val(""));
        $("#filtro_presenca").val("FALTAS").trigger("change");
    }
}

/**
 * Ações em lote (botões do cabeçalho com a quantidade de selecionados) e a linha pedida no endereço
 * (?presenca=ID, vindo do Log de usuário; ?contrato=N filtra as faltas de um contrato).
 */
export function iniciarPresencas({ tabela, painel, recarregar }) {
    painelAberto = painel;
    const selecionados = () => (tabela() ? tabela().column(0).checkboxes.selected().toArray().map((c) => linhas.get(String(c))).filter(Boolean) : []);
    const atualizar = () => {
        const n = tabela() ? tabela().column(0).checkboxes.selected().count() : 0;
        $("#btnContatoLote:not([data-sem-permissao])").prop("disabled", !n);
        $("#btnMensagemLote:not([data-sem-permissao])").prop("disabled", !n);
        $("#btnContatoLote .qtd-lote, #btnMensagemLote .qtd-lote").text(n ? ` (${n})` : "");
    };
    $(document).on("draw.dt select.dt deselect.dt", "#datatable-cadastro-pedagogia", () => setTimeout(atualizar));
    $("#grid-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizar));
    const depois = () => {
        if (tabela()) tabela().column(0).checkboxes.deselectAll();
        recarregar();
        if (painel && painel.aberto()) painel.abrir(painel.atual());
    };
    $("#btnContatoLote").on("click", function () { if (!$(this).is("[data-sem-permissao]")) contato(selecionados(), depois); });
    $("#btnMensagemLote").on("click", function () { if (!$(this).is("[data-sem-permissao]")) mensagem(selecionados()); });
    atualizar();

    const params = new URLSearchParams(location.search);
    const codigo = parseInt(params.get("presenca"), 10);
    const contrato = parseInt(params.get("contrato"), 10);
    if (codigo || contrato) history.replaceState(null, "", location.pathname);
    if (codigo && painel) painel.abrir(codigo);
    else if (contrato) acaoPresenca("faltas-aluno", { contrato });
}
