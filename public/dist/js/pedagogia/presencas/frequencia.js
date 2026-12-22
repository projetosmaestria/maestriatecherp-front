import { janela, consultar, falhou, tabela, escapar, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Frequência do contrato (desktop "Presenças e Avaliações", u_consultaPresencaAvaliacao, sem as avaliações, que vêm na
 * tela de Avaliações): por turma e disciplina, as aulas lançadas, presenças, faltas repostas, justificadas, faltas e o
 * percentual. Usada em Pedagogia > Turmas > Aluno x presença e em Vendas > Contratos (Mais ações).
 * API: GET /presenca/contrato/:contrato/frequencia (1059.01; contrato sem aula nas empresas liberadas responde 404).
 */

const corStatus = (cor) => {
    const n = Number(cor) || 0;
    return n > 0 && n !== 16777215 ? `#${[n & 255, (n >> 8) & 255, (n >> 16) & 255].map((x) => x.toString(16).padStart(2, "0")).join("")}` : "";
};
const perc = (v) => (v === null || v === undefined ? "—" : `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
const corPerc = (v) => (v === null || v === undefined ? "" : v >= 75 ? "text-success" : v >= 50 ? "text-warning" : "text-danger");

export async function frequenciaContrato(contrato, nome = "") {
    const $m = janela("Frequência do contrato", escapar(`Contrato ${contrato}${nome ? ` · ${nome}` : ""}`), "modal-lg");
    try {
        const d = await consultar(`/presenca/contrato/${encodeURIComponent(contrato)}/frequencia`);
        const cor = corStatus(d.cor_status);
        $m.find(".modal-header .grid-subtitulo").text(`Contrato ${d.contrato} · ${d.aluno}`);
        const linhas = d.disciplinas.map((x) => `<tr>
            <td><div class="grid-titulo">${escapar(x.nome_disciplina)}${x.finalizada === "S" ? ' <span class="badge badge-light border">Finalizada</span>' : ""}</div>
                <div class="grid-subtitulo">${escapar(x.nome_turma)} · ${dataBr(x.primeira)}${x.ultima !== x.primeira ? ` a ${dataBr(x.ultima)}` : ""}${x.previstas ? ` · ${x.previstas} prevista${x.previstas === 1 ? "" : "s"}` : ""}</div></td>
            <td class="text-right">${x.aulas}</td><td class="text-right">${x.presencas}</td><td class="text-right">${x.repostas || "—"}</td>
            <td class="text-right">${x.justificadas || "—"}</td><td class="text-right">${x.faltas}</td>
            <td class="text-right font-weight-bold ${corPerc(x.frequencia)}">${perc(x.frequencia)}</td></tr>`);
        const t = d.total;
        linhas.push(`<tr class="font-weight-bold"><td>Total</td><td class="text-right">${t.aulas}</td><td class="text-right">${t.presencas}</td><td class="text-right">${t.repostas || "—"}</td>
            <td class="text-right">${t.justificadas || "—"}</td><td class="text-right">${t.faltas}</td><td class="text-right ${corPerc(t.frequencia)}">${perc(t.frequencia)}</td></tr>`);
        $m.find(".modal-body").html(`
            ${d.status ? `<p class="mb-2">Status do contrato: <span class="badge badge-light border">${cor ? `<i class="fas fa-circle mr-1" style="color:${cor};font-size:.6em;vertical-align:middle"></i>` : ""}${escapar(d.status)}</span></p>` : ""}
            ${tabela([["Disciplina"], ["Aulas", true], ["Presenças", true], ["Repostas", true], ["Justificadas", true], ["Faltas", true], ["Frequência", true]], linhas, "Nenhuma aula lançada.")}
            <p class="ajuda mt-2 mb-0">Só as aulas com chamada lançada. A falta reposta (reposição com presença) conta como presença; a justificada continua sendo falta na frequência, mas não conta para as faltas seguidas nem para o status do contrato.</p>`);
    } catch (e) {
        falhou($m, e);
    }
}
