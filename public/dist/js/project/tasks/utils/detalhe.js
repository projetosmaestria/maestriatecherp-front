import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { escapar, textoValido, seloSituacao, seloPrioridade, barraPercentual, selosAlerta, itensMenuTarefa, horas, SITUACOES, TIPOS_DEPENDENCIA, donoDe } from "./comum.js";

/*
 * Prévia da tarefa na listagem (painel lateral, helpers/painel_detalhe.js), com GET /projeto_tarefa/:id/resumo:
 * situação e alertas, projeto/atividade/tarefa-mãe, pessoas, prazos e esforço, predecessoras e sucessoras,
 * subtarefas e os últimos eventos da linha do tempo. Rodapé: abrir, editar, Mais ações e as mudanças rápidas de
 * situação (iniciar, concluir).
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/projeto_tarefa/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const periodo = (a, b) => [dataBr(a), dataBr(b)].filter(Boolean).join(" a ");
const pessoa = (p, extra = "") => `<div class="pd-linha pd-linha-item"><span>${escapar(p.nome)}</span><span>${extra}${p.ativo === "N" ? ' <span class="badge badge-secondary">inativo</span>' : ""}</span></div>`;

function pessoas(t) {
    const resp = t.responsavel_id ? linha("Responsável", escapar(textoValido(t.nome_responsavel) || `Colaborador ${t.responsavel_id}`)) : linha("Responsável", '<span class="badge badge-warning">Sem responsável</span>');
    const aux = (t.auxiliares || []).length
        ? `<div class="grid-subtitulo mt-1">Auxiliares</div>${t.auxiliares.map((p) => pessoa(p, p.horas_alocadas ? `<span class="grid-numero">${horas(p.horas_alocadas)}</span>` : "")).join("")}` : "";
    const int = (t.interessados || []).length ? `<div class="grid-subtitulo mt-1">Interessados</div>${t.interessados.map((p) => pessoa(p)).join("")}` : "";
    return resp + aux + int;
}

function dependencias(t) {
    const item = (d, prefixo) => `<div class="pd-linha pd-linha-item"><span>${prefixo} ${escapar(`${d.codigo} - ${d.titulo}`)}</span><span>${seloSituacao(d.situacao)}</span></div>`;
    const pred = (t.predecessoras || []).map((d) => item(d, `<span class="text-muted" title="${escapar(TIPOS_DEPENDENCIA[d.tipo] || d.tipo)}">antes:</span>`)).join("");
    const suc = (t.sucessoras || []).map((d) => item(d, '<span class="text-muted">depois:</span>')).join("");
    return pred || suc ? `<section class="pd-secao"><h3>Dependências</h3>${pred}${suc}</section>` : "";
}

function subtarefas(t) {
    const lista = t.subtarefas || [];
    if (!lista.length) return "";
    const abertas = lista.filter((s) => !["C", "X"].includes(s.situacao)).length;
    return `<section class="pd-secao"><h3>Subtarefas <small class="text-muted">${lista.length - abertas} de ${lista.length} concluídas ou canceladas</small></h3>
        ${lista.slice(0, 8).map((s) => `<div class="pd-linha pd-linha-item"><span><a href="${base()}/project/tasks/view/${s.codigo}">${escapar(s.titulo)}</a>${s.atrasada === "S" ? ' <span class="badge badge-danger">atrasada</span>' : ""}</span><span>${seloSituacao(s.situacao)}</span></div>`).join("")}
        ${lista.length > 8 ? `<div class="grid-subtitulo">e mais ${lista.length - 8}…</div>` : ""}</section>`;
}

function eventos(t) {
    const lista = t.eventos || [];
    const qtdC = Number(t.qtd_comentarios) || 0;
    const qtdA = Number(t.qtd_anexos) || 0;
    const contagem = [qtdC ? `${qtdC} comentário${qtdC > 1 ? "s" : ""}` : "", qtdA ? `${qtdA} arquivo${qtdA > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · ");
    const comentar = `<a href="${base()}/project/tasks/view/${encodeURIComponent(t.id)}#secao_linha_tempo" class="small"><i class="far fa-comment mr-1"></i>Comentar</a>`;
    const semMarcas = (x) => String(x || "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/(^|[\s(])_(.+?)_(?=[\s).,!?:;]|$)/gm, "$1$2").replace(/\n\s*[-•]\s+/g, " · ");
    const item = (e) => {
        const anexos = (e.anexos || []).length ? ` <span class="text-muted small"><i class="fas fa-paperclip"></i> ${e.anexos.length}</span>` : "";
        const texto = e.tipo === "C" ? `<i class="far fa-comment text-muted mr-1"></i>${escapar(semMarcas(e.texto).slice(0, 200))}${semMarcas(e.texto).length > 200 ? "…" : ""}${anexos}` : escapar(e.texto);
        return `<div class="mb-2" style="overflow-wrap:anywhere">${texto}<div class="grid-subtitulo">${escapar(textoValido(e.nome_usuario) || "Sistema")} · ${dataBr(e.data_hora)}</div></div>`;
    };
    return `<section class="pd-secao"><h3>Linha do tempo${contagem ? ` <small class="text-muted">· ${contagem}</small>` : ""}</h3>
        ${lista.length ? lista.map(item).join("") : '<p class="text-muted mb-2">Nenhum registro ainda.</p>'}${comentar}</section>`;
}

/** Botões rápidos: Iniciar (a fazer/impedida) e Concluir (em andamento/revisão), quando o usuário pode. */
function botoesSituacao(t) {
    if (t.pode_situacao === undefined ? !t.pode_alterar : !t.pode_situacao) return "";
    const botoes = [];
    if (["A", "I"].includes(t.situacao)) botoes.push(`<button type="button" class="btn btn-light border" data-acao-tarefa="situacao-E" data-codigo="${t.id}"><i class="fas fa-play mr-1"></i>Iniciar</button>`);
    if (["E", "R"].includes(t.situacao) && t.pode_concluir && !(t.subtarefas || []).some((s) => !["C", "X"].includes(s.situacao))) {
        botoes.push(`<button type="button" class="btn btn-light border" data-acao-tarefa="situacao-C" data-codigo="${t.id}"><i class="fas fa-check mr-1"></i>Concluir</button>`);
    }
    return botoes.join("");
}

export function desenharResumo(t) {
    const subtitulo = `Cód. ${escapar(t.id)} · ${t.tipo === "M" ? '<span class="badge badge-primary"><i class="fas fa-flag mr-1"></i>Marco</span> ' : ""}${seloSituacao(t.situacao)} ${seloPrioridade(t.prioridade)} ${selosAlerta(t)}`;
    const descricao = textoValido(t.descricao) ? `<section class="pd-secao"><h3>Descrição</h3><p class="mb-0" style="white-space:pre-line">${escapar(String(t.descricao).slice(0, 600))}${String(t.descricao).length > 600 ? "…" : ""}</p></section>` : "";
    const corpo = `
        <section class="pd-secao">
            <h3>Onde fica</h3>
            ${t.crm_tipo
                ? linha(donoDe(t.crm_tipo).nome, t.crm_link ? `<a href="${base()}/${t.crm_link}">${escapar(t.crm_rotulo || "")}</a>` : escapar(t.crm_rotulo || ""))
                : linha("Projeto", escapar(`${t.projeto_id} - ${textoValido(t.nome_projeto)}`))}
            ${linha("Atividade", t.atividade_id ? escapar(`${t.atividade_id} - ${textoValido(t.nome_atividade)}`) : "")}
            ${linha("Tarefa-mãe", t.pai_id ? `<a href="${base()}/project/tasks/view/${t.pai_id}">${escapar(`${t.pai_id} - ${t.titulo_pai || ""}`)}</a>` : "")}
        </section>
        <section class="pd-secao"><h3>Pessoas</h3>${pessoas(t)}</section>
        <section class="pd-secao">
            <h3>Prazos e esforço</h3>
            ${linha(t.tipo === "M" ? "Data do marco" : "Previsto", t.tipo === "M" ? dataBr(t.fim_previsto) : periodo(t.inicio_previsto, t.fim_previsto) || '<span class="text-muted">sem prazo</span>')}
            ${linha("Real", periodo(t.inicio_real, t.fim_real))}
            ${t.crm_tipo ? "" : linha("Horas previstas", horas(t.horas_previstas))}
            ${t.tipo === "M" ? "" : linha("Concluído", barraPercentual(t.percentual))}
        </section>
        ${descricao}${dependencias(t)}${subtarefas(t)}${eventos(t)}`;

    const rodape = rodapePrevia({
        abrir: `${base()}/project/tasks/view/${encodeURIComponent(t.id)}`,
        rotuloAbrir: "Abrir tarefa",
        editar: t.crm_tipo ? `href="${base()}/project/tasks/edit/${encodeURIComponent(t.id)}"` : linkPermitido(`${base()}/project/tasks/edit/${encodeURIComponent(t.id)}`, "alterar"),
        menu: itensMenuTarefa(t),
    }) + botoesSituacao(t);
    return { titulo: escapar(t.titulo), subtitulo, corpo, rodape };
}

export { SITUACOES };
