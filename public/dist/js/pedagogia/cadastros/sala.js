import { api_requisicao } from "../../helpers/api/requisicao.js";
import { horasMinutos } from "../../helpers/buscas/disciplina.js";

/*
 * Cadastro de salas de aula (app/Views/pedagogia/cadastros/campos/salas.php), como no desktop (u_cadastrosala.pas), e a
 * prévia da listagem (GET /sala/:id/resumo) com a ocupação da semana pelas turmas em andamento.
 *
 *   A empresa é obrigatória e só as liberadas ao usuário aparecem; com uma só, ela já vem escolhida na sala nova.
 *   Duplicar começa com o nome em branco (o nome não se repete na mesma empresa).
 * A API confere tudo de novo (422 com a lista dos problemas).
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");

// Nome do dia como gravado pelo desktop (SEGUNDA-FEIRA...) -> texto da tela
const DIAS = {
    DOMINGO: "Domingo", "SEGUNDA-FEIRA": "Segunda-feira", "TERCA-FEIRA": "Terça-feira", "QUARTA-FEIRA": "Quarta-feira",
    "QUINTA-FEIRA": "Quinta-feira", "SEXTA-FEIRA": "Sexta-feira", SABADO: "Sábado",
};
const nomeDia = (d) => DIAS[String(d || "").toUpperCase()] || esc(d);

export const extrasSala = {
    coletar: () => ({ empresa: String($("#empresa").val() || "") }),
    preencher(r) {
        // Sala nova com uma só empresa liberada: ela já vem escolhida
        const $empresa = $("#empresa");
        $empresa.val(r.empresa ? String(r.empresa) : "");
        if (!r.codigo && !$empresa.val() && $empresa.find("option[value!='']").length === 1) $empresa.val($empresa.find("option[value!='']").val());
        // Sala de empresa que não está mais na lista (não deveria acontecer: a API só devolve as liberadas)
        if (r.empresa && $empresa.val() !== String(r.empresa)) $empresa.append(new Option(`${r.empresa} - ${r.nome_empresa || "empresa"}`, r.empresa)).val(String(r.empresa));
    },
    aoDuplicar() {
        $("#descricao").val("");
    },
    validar: () => [],
};

export async function carregarResumoSala(codigo) {
    const r = await api_requisicao("GET", `/sala/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;

export function desenharResumoSala(d) {
    const selo = d.ativo === "N" ? '<span class="badge badge-secondary ml-1">Inativa</span>' : '<span class="badge badge-success ml-1">Ativa</span>';
    const titulo = `${esc(d.descricao)} ${selo}`;
    const subtitulo = `${esc(d.nome_empresa)}${d.cidade_empresa ? ` · ${esc(d.cidade_empresa)}` : ""} · Cód. ${esc(d.codigo)}`;

    // Ocupação da semana agrupada por dia
    const porDia = [];
    (d.horarios || []).forEach((h) => {
        const ultimo = porDia[porDia.length - 1];
        if (ultimo && ultimo.dia === h.dia) ultimo.itens.push(h);
        else porDia.push({ dia: h.dia, itens: [h] });
    });
    const semana = porDia.length
        ? porDia.map((g) => `<div class="mb-2"><div class="font-weight-bold">${nomeDia(g.dia)}</div>
            ${g.itens.map((h) => `<div class="d-flex" style="gap:.5rem"><span class="grid-numero text-nowrap">${esc(h.inicio)}–${esc(h.fim)}</span>
                <span>${esc(h.nome_turma)}${h.professor ? `<div class="grid-subtitulo">${esc(h.professor)}</div>` : ""}</span></div>`).join("")}</div>`).join("")
        : '<p class="text-muted mb-0">Nenhuma turma em andamento usa esta sala.</p>';
    const proximos = (lista, texto) => lista.map((x) => `<div class="mb-1"><span class="grid-numero">${dataBr(x.data)} ${esc(x.inicio)}–${esc(x.fim)}</span>
        <div class="grid-subtitulo">${esc(texto(x))}</div></div>`).join("");
    const extras = (d.extras || []).length ? `<section class="pd-secao"><h3>Próximas atividades extra classe</h3>${proximos(d.extras, (x) => x.atividade)}</section>` : "";
    const reposicoes = (d.reposicoes || []).length
        ? `<section class="pd-secao"><h3>Próximas reposições de aula</h3>${proximos(d.reposicoes, (x) => [x.nome_turma, x.professor].filter(Boolean).join(" · "))}</section>` : "";
    const obs = String(d.obs || "").trim() ? `<section class="pd-secao"><h3>Observações</h3><p class="mb-0" style="white-space:pre-line">${esc(d.obs)}</p></section>` : "";

    const corpo = `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Ocupação semanal</small><strong>${Number(d.minutos_semana) ? horasMinutos(d.minutos_semana) : "—"}</strong><small>${(d.horarios || []).length} horário(s)</small></div>
            <div class="pd-indicador"><small>Turmas</small><strong>${Number(d.qtd_turmas) || 0}</strong><small>em andamento</small></div>
        </div>
        <section class="pd-secao"><h3>Ocupação da semana</h3>${semana}</section>
        ${extras}${reposicoes}${obs}
        <section class="pd-secao">
            <h3>Uso</h3>
            ${linha("Horários de turma (inclusive encerradas)", String(Number(d.qtd_horarios_total) || 0))}
            ${linha("Horários de atividade extra classe", String(Number(d.qtd_extra) || 0))}
            ${linha("Reposições de aula", String(Number(d.qtd_reposicoes) || 0))}
        </section>`;
    return { titulo, subtitulo, corpo };
}
