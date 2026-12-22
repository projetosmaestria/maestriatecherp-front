import { janela, consultar, falhou, tabela, escapar, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Frequência e notas do contrato (desktop "Presenças e Avaliações", u_consultaPresencaAvaliacao): por turma e
 * disciplina, as aulas lançadas, presenças, faltas repostas, justificadas, faltas e o percentual contra a frequência
 * mínima do curso, e as notas das avaliações com a média ponderada contra a média mínima e a situação (em andamento até
 * a disciplina ser encerrada nas Pautas). Usada em Pedagogia > Turmas > Aluno x presença e Avaliações e em
 * Vendas > Contratos (Mais ações).
 * API: GET /presenca/contrato/:contrato/frequencia (1059.01; contrato sem aula nas empresas liberadas responde 404). As
 * notas vêm só com a 1061.01 (Avaliações); sem ela, a janela mostra o aviso com o caminho da permissão.
 */

const corStatus = (cor) => {
    const n = Number(cor) || 0;
    return n > 0 && n !== 16777215 ? `#${[n & 255, (n >> 8) & 255, (n >> 16) & 255].map((x) => x.toString(16).padStart(2, "0")).join("")}` : "";
};
const perc = (v) => (v === null || v === undefined ? "—" : `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
const nota = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const peso = (v) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
// Abaixo do mínimo do curso em vermelho; sem mínimo, a régua de 75% (frequência) e 6 (média)
const corPerc = (v, min) => (v === null || v === undefined ? "" : v >= (min || 75) ? "text-success" : v >= (min || 75) * 0.67 ? "text-warning" : "text-danger");
const corMedia = (v, min) => (v === null || v === undefined ? "" : v >= (min || 6) ? "text-success" : "text-danger");
const SITUACAO_COR = { APROVADO: "badge-success", REPROVADO_NOTA: "badge-danger", REPROVADO_FREQUENCIA: "badge-danger", NOTAS_PENDENTES: "badge-warning", EM_ANDAMENTO: "badge-light border", TRANSFERIDO: "badge-info" };

export async function frequenciaContrato(contrato, nome = "") {
    const $m = janela("Frequência e notas", escapar(`Contrato ${contrato}${nome ? ` · ${nome}` : ""}`), "modal-xl");
    try {
        const d = await consultar(`/presenca/contrato/${encodeURIComponent(contrato)}/frequencia`);
        const cor = corStatus(d.cor_status);
        const comNotas = !d.notas_bloqueado;
        const situacoes = d.situacoes || {};
        $m.find(".modal-header .grid-subtitulo").text(`Contrato ${d.contrato} · ${d.aluno}`);
        const linhas = d.disciplinas.map((x) => {
            const min = x.minimos || {};
            const notas = comNotas && (x.avaliacoes || []).length
                ? `<div class="grid-subtitulo">${x.avaliacoes.map((a) => `${escapar(a.nome_tipo)} ${a.nota === null || a.nota === undefined ? '<span class="text-warning">sem nota</span>' : `<b>${nota(a.nota)}</b>`} <small>(peso ${peso(a.peso)})</small>`).join(" · ")}</div>`
                : comNotas ? '<div class="grid-subtitulo">Nenhuma avaliação lançada.</div>' : "";
            return `<tr>
            <td><div class="grid-titulo">${escapar(x.nome_disciplina)}${x.finalizada === "S" ? ' <span class="badge badge-light border">Encerrada</span>' : ""}${x.transferido_em !== undefined
        ? ` <span class="badge badge-info">Transferido${x.transferido_em ? ` em ${dataBr(x.transferido_em).slice(0, 5)}` : ""}</span>` : ""}</div>
                <div class="grid-subtitulo">${escapar(x.nome_turma)} · ${dataBr(x.primeira)}${x.ultima !== x.primeira ? ` a ${dataBr(x.ultima)}` : ""}${x.previstas ? ` · ${x.previstas} prevista${x.previstas === 1 ? "" : "s"}` : ""}</div>${x.transferido_em !== undefined && x.nome_turma_destino
        ? `<div class="grid-subtitulo">Passou para a turma ${escapar(x.nome_turma_destino)}${x.transferido_em ? ` em ${dataBr(x.transferido_em)}` : ""}</div>` : ""}${(x.frequencia_somada || []).length
        ? `<div class="grid-subtitulo">Frequência somada com ${x.frequencia_somada.map((f) => `${escapar(f.nome_turma)} (${f.aulas} aula${Number(f.aulas) === 1 ? "" : "s"})`).join(", ")}; só nesta turma: ${perc(x.frequencia_turma)}</div>` : ""}${notas}</td>
            <td class="text-right">${x.aulas}</td><td class="text-right">${x.presencas}</td><td class="text-right">${x.repostas || "—"}</td>
            <td class="text-right">${x.justificadas || "—"}</td><td class="text-right">${x.faltas}</td>
            <td class="text-right"><span class="font-weight-bold ${corPerc(x.frequencia, min.frequencia)}">${perc(x.frequencia)}</span>${min.frequencia ? `<div class="grid-subtitulo">mín. ${perc(min.frequencia)}</div>` : ""}</td>
            ${comNotas ? `<td class="text-right"><span class="font-weight-bold ${corMedia(x.media, min.media)}">${nota(x.media)}</span>${min.media ? `<div class="grid-subtitulo">mín. ${nota(min.media)}</div>` : ""}</td>
            <td>${x.situacao ? `<span class="badge ${SITUACAO_COR[x.situacao] || "badge-light border"}">${escapar(situacoes[x.situacao] || x.situacao)}</span>` : ""}${Number(x.pendentes) ? `<div class="grid-subtitulo">${x.pendentes} sem nota</div>` : ""}</td>` : ""}</tr>`;
        });
        const t = d.total;
        linhas.push(`<tr class="font-weight-bold"><td>Total</td><td class="text-right">${t.aulas}</td><td class="text-right">${t.presencas}</td><td class="text-right">${t.repostas || "—"}</td>
            <td class="text-right">${t.justificadas || "—"}</td><td class="text-right">${t.faltas}</td><td class="text-right ${corPerc(t.frequencia)}">${perc(t.frequencia)}</td>${comNotas ? "<td></td><td></td>" : ""}</tr>`);
        const colunas = [["Disciplina"], ["Aulas", true], ["Presenças", true], ["Repostas", true], ["Justificadas", true], ["Faltas", true], ["Frequência", true]]
            .concat(comNotas ? [["Média", true], ["Situação"]] : []);
        $m.find(".modal-body").html(`
            ${d.status ? `<p class="mb-2">Status do contrato: <span class="badge badge-light border">${cor ? `<i class="fas fa-circle mr-1" style="color:${cor};font-size:.6em;vertical-align:middle"></i>` : ""}${escapar(d.status)}</span></p>` : ""}
            ${comNotas ? "" : `<div class="alert alert-light border small"><i class="fas fa-lock mr-1"></i> As notas não aparecem: ${d.notas_bloqueado}</div>`}
            ${tabela(colunas, linhas, "Nenhuma aula lançada.")}
            <p class="ajuda mt-2 mb-0">Só as aulas com chamada lançada. A falta reposta (reposição com presença) conta como presença; a justificada continua sendo falta na frequência, mas não conta para as faltas seguidas nem para o status do contrato.${comNotas
        ? " Média ponderada pelos pesos das avaliações em que o aluno tem nota; avaliação sem nota não entra na média. Mínimos do cadastro do curso; a situação final sai quando a disciplina é encerrada nas Pautas de chamada." : ""}${d.disciplinas.some((x) => x.transferido_em !== undefined)
        ? " Aluno transferido: na disciplina que existe nas duas turmas, a frequência da turma nova soma as aulas da turma anterior, e a situação segue as notas da turma nova." : ""}</p>`);
    } catch (e) {
        falhou($m, e);
    }
}
