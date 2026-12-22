import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { linkPermitido, avisoPermissao } from "../../helpers/permissao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { abrirTelaFiltrada } from "../../helpers/acoes_registro.js";
import { abrirFormReposicao, rotaGuia, historicoObservacao } from "../reposicoes/modal.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { rotaChamada } from "./pauta.js";

/*
 * Reposições de aulas (Pedagogia > Agendamentos > Reposições; desktop u_consultareposicao): listagem pelo motor dos
 * cadastros (index.js com a definição de definicoes.js), colunas próprias, prévia (GET /reposicao/:id/resumo), menu
 * "Mais ações" e "Nova reposição" (escolhe a falta pendente e abre o mesmo formulário da chamada da aula).
 * Sem formulário próprio: agendar e alterar são a janela de ../reposicoes/modal.js. API: /reposicao (reposicao_acoes.js).
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const base = () => window.base_url || "";
const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const diaSemana = (d) => (d ? SEMANA[new Date(`${String(d).slice(0, 10)}T12:00:00`).getDay()] || "" : "");
const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const ONDE = { OUTRA_TURMA: "Outra turma", DIA_ESPECIAL: "Dia especial" };
const vazio = '<span class="grid-subtitulo">—</span>';
const soDigitos = (t) => String(t || "").replace(/\D/g, "");
const horario = (r) => [r.hora_inicio, r.hora_fim].filter(Boolean).join(" às ");

/** Selo da presença; reposição que já passou sem presença registrada fica em destaque. */
export function seloPresenca(r) {
    if (r.presenca === "COMPARECEU") return '<span class="badge badge-success">Compareceu</span>';
    if (r.presenca === "FALTOU") return '<span class="badge badge-danger">Faltou</span>';
    if (r.sem_presenca === "S" || (r.data && r.data < hoje())) return '<span class="badge badge-warning" title="A reposição já passou e a presença não foi registrada">Sem presença</span>';
    return '<span class="badge badge-light border">Aguardando</span>';
}

// Colunas próprias da grid
export const DESENHOS_REPOSICAO = {
    reposicao_quando: (c, r) => `<div class="grid-titulo text-nowrap">${diaSemana(r.data)} ${dataBr(r.data)}</div><div class="grid-subtitulo">${esc(horario(r))}</div>`,
    aula_perdida: (c, r) => r.data_aula
        ? `<div class="text-nowrap">${dataBr(r.data_aula)} ${esc(r.hora_aula || "")}</div><div class="grid-subtitulo">${[r.nome_disciplina, r.nome_turma].filter(Boolean).map(esc).join(" · ")}</div>`
        : vazio,
    reposicao_onde: (c, r) => `<span class="badge ${r.tipo === "DIA_ESPECIAL" ? "badge-info" : "badge-light border"}">${esc(ONDE[r.tipo] || "")}</span>${r.nome_turma_reposicao ? `<div class="grid-subtitulo">${esc(r.nome_turma_reposicao)}</div>` : ""}`,
    presenca_reposicao: (c, r) => seloPresenca(r),
};

/** Atributos do botão de uma ação; sem a permissão, o clique mostra o aviso (admin_template.php). */
const atributosAcao = (acao, codigo) => {
    const aviso = avisoPermissao(acao);
    return aviso ? `data-sem-permissao="${esc(aviso)}"` : `data-acao-cadastro="${acao}" data-codigo="${esc(codigo)}"`;
};

/** Botões da linha: Alterar e o menu Mais ações. */
export function colunaAcoesReposicao(r, menu) {
    return `<div class="btn-group">
        <button type="button" class="btn btn-sm btn-light border" ${atributosAcao("alterar", r.codigo)} title="Alterar a reposição"><i class="fas fa-pen"></i></button>
        ${menu}
    </div>`;
}

/* ===================== prévia ===================== */

export async function carregarResumoReposicao(codigo) {
    const r = await api_requisicao("GET", `/reposicao/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;

function contatos(d) {
    const itens = [];
    const cel = soDigitos(d.celular);
    const tel = soDigitos(d.telefone);
    if (cel.length >= 10) {
        itens.push(`<a class="btn btn-sm btn-light border" href="tel:${cel}"><i class="fas fa-mobile-alt mr-1"></i>${esc(d.celular)}</a>`);
        itens.push(`<a class="btn btn-sm btn-light border" href="https://wa.me/55${cel}" target="_blank" rel="noopener"><i class="fab fa-whatsapp mr-1 text-success"></i>WhatsApp</a>`);
    }
    if (tel.length >= 10 && tel !== cel) itens.push(`<a class="btn btn-sm btn-light border" href="tel:${tel}"><i class="fas fa-phone mr-1"></i>${esc(d.telefone)}</a>`);
    if (String(d.email || "").includes("@")) itens.push(`<a class="btn btn-sm btn-light border" href="mailto:${esc(d.email)}"><i class="fas fa-envelope mr-1"></i>E-mail</a>`);
    return itens.length ? `<div class="d-flex flex-wrap mt-2" style="gap:.4rem">${itens.join("")}</div>` : "";
}

export function desenharResumoReposicao(d) {
    const titulo = `${esc(d.nome_aluno)} ${seloPresenca(d)}`;
    const subtitulo = [`Contrato ${d.contrato}`, d.status_contrato, `Reposição ${d.codigo}`].filter(Boolean).map(esc).join(" · ");
    const conteudos = (d.conteudos || []).length
        ? d.conteudos.map((c) => `<div>${esc(c.descricao)}<span class="grid-subtitulo"> · ${esc(c.aula)}</span></div>`).join("")
        : '<p class="text-muted mb-0">Nenhum conteúdo marcado na aula.</p>';
    const obs = String(d.justificativa || "").trim();
    const historico = !avisoPermissao("historico");
    const corpo = `
        <section class="pd-secao">
            <h3>Reposição</h3>
            ${linha("Quando", `${diaSemana(d.data)} ${dataBr(d.data)} · ${esc(horario(d))}`)}
            ${linha("Onde", `${esc(ONDE[d.tipo] || "")}${d.nome_turma_reposicao ? ` · ${esc(d.nome_turma_reposicao)}` : ""}`)}
            ${linha("Professor", esc(d.nome_professor) || "—")}
            ${linha("Sala", esc(d.nome_sala) || "—")}
            ${linha("Presença", seloPresenca(d))}
            ${obs ? linha("Observação", `<span style="white-space:pre-line">${esc(obs)}</span>`) : ""}
        </section>
        <section class="pd-secao">
            <h3>Aula perdida</h3>
            ${linha("Data", `${diaSemana(d.data_aula)} ${dataBr(d.data_aula)} ${esc(d.hora_aula || "")}`)}
            ${linha("Turma", esc(d.nome_turma) || "—")}
            ${linha("Disciplina", esc(d.nome_disciplina) || "—")}
            ${linha("Curso", esc(d.nome_curso) || "—")}
            ${linha("Empresa", esc(d.nome_empresa) || "—")}
            ${Number(d.faltas_consecutivas) > 1 ? linha("Faltas seguidas", String(Number(d.faltas_consecutivas))) : ""}
        </section>
        <section class="pd-secao"><h3>Conteúdos da aula perdida</h3>${conteudos}</section>
        <section class="pd-secao"><h3>Contato do aluno</h3>${contatos(d) || '<p class="text-muted mb-0">Sem telefone ou e-mail no cadastro.</p>'}</section>
        ${historico ? `<div class="card mt-2 mb-0"><div class="card-header"><a data-toggle="collapse" href="#secao_historico_reposicao" role="button" aria-expanded="false" aria-controls="secao_historico_reposicao">
            <span>Histórico de alterações <span class="historico-total"></span></span><i class="fas fa-angle-down"></i></a></div>
            <div id="secao_historico_reposicao" class="collapse"><div class="card-body"><p class="historico-status text-muted mb-0">Carregando...</p><ul class="historico-lista"></ul>
            <div class="text-center"><button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button></div></div></div></div>` : ""}`;
    // Quem agendou, alterou, registrou a presença (só com o Log de usuário, 065.01); o painel põe o HTML depois de desenhar
    if (historico) setTimeout(() => iniciarHistorico({ tabela: "pauta_aula_reposicao", registroId: d.codigo, secao: "#secao_historico_reposicao" }), 0);
    return { titulo, subtitulo, corpo };
}

export function rodapePreviaReposicao(d, menu) {
    return `
        <a ${linkPermitido(rotaGuia(d.codigo), "guia")} target="_blank" rel="noopener" class="btn btn-primary"><i class="fas fa-print mr-1"></i>Imprimir guia</a>
        <button type="button" class="btn btn-light border" ${atributosAcao("alterar", d.codigo)}><i class="fas fa-pen mr-1"></i>Alterar</button>
        ${menu ? `<div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${menu}</div>
        </div>` : ""}`;
}

/* ===================== Mais ações ===================== */

export const MAIS_ACOES_REPOSICAO = (r) => [
    ["Reposição", [
        ["alterar", "fa-pen", "Alterar"],
        ...(r.data && r.data <= hoje() ? [["presenca", "fa-user-check", "Registrar presença"]] : []),
        ["excluir", "fa-trash-alt", "Excluir"],
    ]],
    ["Relatórios", [["guia", "fa-print", "Imprimir guia de reposição"]]],
    ["Ir para", [
        ["pauta", "fa-clipboard-list", "Chamada da aula perdida"],
        ...(r.tipo === "OUTRA_TURMA" && r.turma_reposicao ? [["pauta-destino", "fa-calendar-day", "Aulas da turma da reposição no dia"]] : []),
        ["obs-ver", "fa-comment-dots", "Histórico de observação do aluno"],
        ["aluno", "fa-user", "Cadastro do aluno"],
    ]],
];

/** Sem a permissão da ação (data-aviso-* da .tela), mostra o aviso e devolve false. */
function permitido(acao) {
    const aviso = avisoPermissao(acao);
    if (!aviso) return true;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return false;
}

async function presenca(r, recarregar) {
    const { isConfirmed, isDenied, dismiss } = await Swal.fire({
        title: "Presença na reposição", html: `${esc(r.nome_aluno)} · ${diaSemana(r.data)} ${dataBr(r.data)} ${esc(horario(r))}<p class="small text-muted mt-2 mb-0">A reposição com presença vale como presença na aula perdida; o status do contrato é refeito.</p>`,
        showDenyButton: true, showCancelButton: true, confirmButtonText: "Compareceu", denyButtonText: "Faltou", cancelButtonText: "Retirar presença",
        confirmButtonColor: "#28a745", denyButtonColor: "#dc3545",
    });
    if (dismiss && dismiss !== Swal.DismissReason.cancel) return;
    const presente = isConfirmed ? "S" : isDenied ? "N" : "";
    const res = await api_requisicao("PUT", `/reposicao/${encodeURIComponent(r.codigo)}/presenca`, { presente });
    if (!res.ok) { avisarErroApi(res, "Não foi possível gravar a presença"); return; }
    toastr.success(res.mensagem || "Presença gravada.");
    if (recarregar) recarregar();
}

async function excluir(r, recarregar) {
    const { isConfirmed } = await Swal.fire({
        icon: "warning", title: "Excluir a reposição?", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b",
        html: `${esc(r.nome_aluno)} · ${dataBr(r.data)} ${esc(horario(r))}<p class="small text-muted mt-2 mb-0">A falta da aula de ${dataBr(r.data_aula)} volta a ficar sem reposição, fica registrado no histórico de observação do aluno e o status do contrato é refeito.</p>`,
    });
    if (!isConfirmed) return;
    const res = await api_requisicao("DELETE", `/reposicao/${encodeURIComponent(r.codigo)}`);
    if (!res.ok) { avisarErroApi(res, "Não foi possível excluir a reposição"); return; }
    toastr.success(res.mensagem || "Reposição excluída.");
    if (recarregar) recarregar();
}

/** Abre a reposição para alterar (janela da própria listagem). */
export function alterarReposicao(codigo, recarregar) {
    if (!permitido("alterar")) return;
    abrirFormReposicao({ reposicao: codigo, aoGravar: () => recarregar && recarregar() });
}

export function acaoReposicao(acao, r, { recarregar } = {}) {
    if (acao === "alterar") alterarReposicao(r.codigo, recarregar);
    else if (acao === "presenca") { if (permitido("presenca")) presenca(r, recarregar); }
    else if (acao === "excluir") { if (permitido("excluir")) excluir(r, recarregar); }
    else if (acao === "guia") { if (permitido("guia")) window.open(rotaGuia(r.codigo), "_blank"); }
    else if (acao === "pauta") { if (permitido("pauta")) location.href = rotaChamada(r.pauta); }
    else if (acao === "pauta-destino") {
        if (!permitido("pauta")) return;
        // Aulas da turma da reposição naquele dia, na listagem das Pautas
        abrirTelaFiltrada({
            chave: "pedagogia_pautas", rota: "pedagogia/cadastros/pautas", condicao: null,
            filtros: { texto: "", situacao: "", empresa: "", curso: "", turma: String(r.turma_reposicao), disciplina: "", professor: "", data_de: r.data, data_ate: r.data },
        });
    }
    else if (acao === "obs-ver") { if (permitido("obs-ver")) historicoObservacao({ aluno: r.aluno, nome: r.nome_aluno }); }
    else if (acao === "aluno") { if (permitido("aluno")) location.href = `${base()}/general/clients/view/${encodeURIComponent(r.aluno)}`; }
}

/** "Nova reposição": escolhe a falta (aula lançada, sem justificativa e sem reposição) e abre o formulário de agendar. */
function novaReposicao(recarregar) {
    abrirBusca({
        titulo: "Nova reposição: escolha a falta",
        endpoint: "/reposicao/faltas",
        placeholder: "Aluno, turma, disciplina ou número do contrato",
        item: (f) => ({
            titulo: f.nome || `Contrato ${f.contrato}`,
            subtitulo: `Faltou em ${diaSemana(f.data)} ${dataBr(f.data)} ${f.hora || ""}`,
            detalhes: [
                { icone: "fa-book", texto: [f.disciplina, f.turma].filter(Boolean).join(" · ") },
                { icone: "fa-file-contract", texto: `Contrato ${f.contrato}${f.curso ? ` · ${f.curso}` : ""}` },
            ],
            selo: Number(f.faltas_consecutivas) > 1 ? { texto: `${f.faltas_consecutivas} faltas seguidas`, cor: "warning" } : null,
        }),
        aoSelecionar: (f) => abrirFormReposicao({
            pauta: f.pauta, controle: f.controle, aluno: f.nome,
            aula: { data: f.data, nome_disciplina: f.disciplina },
            aoGravar: () => recarregar && recarregar(),
        }),
    });
}

/** Botão "Nova reposição" e a reposição pedida no endereço (?reposicao=ID[&alterar=1], vindo de outras telas). */
export function iniciarReposicoes({ painel, recarregar }) {
    // Sem a permissão, o botão tem data-sem-permissao e o clique só mostra o aviso (admin_template.php)
    $("#btnNovoRegistro").on("click", () => novaReposicao(recarregar));
    const params = new URLSearchParams(location.search);
    const codigo = parseInt(params.get("reposicao"), 10);
    if (!codigo) return;
    history.replaceState(null, "", location.pathname);
    if (params.get("alterar")) alterarReposicao(codigo, recarregar);
    else if (painel) painel.abrir(codigo);
}
