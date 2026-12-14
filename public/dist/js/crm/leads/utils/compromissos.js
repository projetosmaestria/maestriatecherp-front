import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { textoValido } from "./comum.js";

/*
 * Compromissos da Agenda ligados ao lead (Etapa 5, decisão 8a de ../api/docs/crm/02_tarefas_levantamento.md):
 *   - botão/link "Novo compromisso" (191.06 — "compromisso"): abre a Agenda com o compromisso novo já com o lead;
 *   - bloco "Próximos compromissos" da prévia (os 3 primeiros do GET /crm_lead/:id/resumo);
 *   - cartão "Compromissos" do formulário (GET /crm_lead/:id/compromissos: próximos e os 10 anteriores).
 * O clique num compromisso abre a Agenda nele (as regras da Agenda valem: sem a 578.05, só os de que participa).
 */

const p2 = (n) => String(n).padStart(2, "0");

/** "seg., 14/12 às 09:30" (ano só quando não é o atual). */
export function quando(iso) {
    if (!iso) return "";
    const d = new Date(String(iso).replace(" ", "T"));
    if (Number.isNaN(d.getTime())) return "";
    const ano = d.getFullYear() !== new Date().getFullYear() ? `/${d.getFullYear()}` : "";
    const dia = d.toLocaleDateString("pt-BR", { weekday: "short" });
    return `${dia} ${p2(d.getDate())}/${p2(d.getMonth() + 1)}${ano} às ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

export const urlCompromisso = (id) => `${window.base_url || ""}/general/agenda?compromisso=${encodeURIComponent(id)}`;

export function urlNovoCompromisso(l) {
    const voltar = encodeURIComponent(`crm/leads/view/${l.codigo}`);
    return `${window.base_url || ""}/general/agenda?lead=${encodeURIComponent(l.codigo)}&lead_nome=${encodeURIComponent(textoValido(l.nome) || "")}&voltar=${voltar}`;
}

/** Botão "Novo compromisso" (com o aviso de Acesso Negado sem a 191.06). */
export function botaoNovo(l, classes = "btn btn-sm btn-outline-primary mb-2") {
    const aviso = avisoPermissao("compromisso");
    return `<a class="${classes}" ${aviso ? `href="#" data-sem-permissao="${escapar(aviso)}"` : `href="${urlNovoCompromisso(l)}"`}><i class="fas fa-calendar-plus mr-1"></i>Novo compromisso</a>`;
}

/** Linha de um compromisso: assunto (link para a Agenda), quando, responsável e local. */
export function itemCompromisso(c) {
    const detalhes = [quando(c.inicio), textoValido(c.responsavel_nome), textoValido(c.local)].filter(Boolean).map(escapar).join(" · ");
    return `<li class="mb-1"><a href="${urlCompromisso(c.id)}">${escapar(textoValido(c.assunto) || "Compromisso")}</a>
        <div class="small text-muted">${detalhes}</div></li>`;
}

/** Bloco da prévia (resumo do lead: compromissos = os 3 próximos, compromissos_proximos = quantos são). */
export function blocoPrevia(l) {
    const lista = Array.isArray(l.compromissos) ? l.compromissos : [];
    const mais = Number(l.compromissos_proximos) > lista.length
        ? `<p class="small text-muted mb-0">E mais ${Number(l.compromissos_proximos) - lista.length}. Veja todos no cadastro do lead.</p>` : "";
    const itens = lista.length ? `<ul class="list-unstyled mb-1">${lista.map(itemCompromisso).join("")}</ul>${mais}` : '<p class="text-muted mb-0">Nenhum compromisso agendado.</p>';
    return `<section class="pd-secao"><h3>Próximos compromissos</h3>${botaoNovo(l)}${itens}</section>`;
}

/** Cartão "Compromissos" do formulário do lead (só na visualização e na edição). */
export async function carregarCartao($alvo, l) {
    if (!$alvo.length || !l || !l.codigo) return;
    $alvo.html('<p class="text-muted small mb-0"><span class="spinner-border spinner-border-sm mr-1"></span>Carregando os compromissos…</p>');
    const r = await api_requisicao("GET", `/crm_lead/${encodeURIComponent(l.codigo)}/compromissos`);
    if (!r.ok) {
        $alvo.html('<p class="text-muted small mb-0">Não foi possível carregar os compromissos.</p>');
        if (r.status === 403) avisarErroApi(r, "Compromissos do lead");
        return;
    }
    const d = r.dados || {};
    const proximos = d.proximos || [];
    const anteriores = d.anteriores || [];
    const bloco = (titulo, lista, vazio) => `<h4 class="h6 mt-2">${titulo}</h4>${lista.length ? `<ul class="list-unstyled mb-2">${lista.map(itemCompromisso).join("")}</ul>` : `<p class="text-muted small">${vazio}</p>`}`;
    const maisAnteriores = Number(d.total_anteriores) > anteriores.length
        ? `<p class="small text-muted mb-0">Mostrando os ${anteriores.length} mais recentes de ${Number(d.total_anteriores)}. Os demais estão na Agenda.</p>` : "";
    $alvo.html(`${botaoNovo(l)}
        ${bloco("Próximos", proximos, "Nenhum compromisso agendado.")}
        ${bloco("Anteriores", anteriores, "Nenhum compromisso anterior.")}${maisAnteriores}`);
}
