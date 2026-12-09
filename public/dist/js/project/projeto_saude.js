/*
 * Saúde dos projetos (gestão de projetos, etapa 6, decisões 3 a 5): rótulos e selos iguais no Painel do projeto, no
 * Resumo dos projetos (portfólio), na prévia do projeto e na tela inicial. A situação e o motivo vêm prontos da API;
 * aqui só o desenho (CSS em dist/css/projeto_saude.css).
 */

export const SAUDE = {
    atrasado: { rotulo: "Atrasado", curto: "Atrasado", icone: "fa-exclamation-circle", dica: "Fim estimado vencido sem fim real, marco vencido em aberto ou avanço físico mais de 20 p.p. abaixo do tempo" },
    atencao: { rotulo: "Atenção", curto: "Atenção", icone: "fa-exclamation-triangle", dica: "Tarefa vencida, avanço físico 10 a 20 p.p. abaixo do tempo, horas apontadas acima das previstas ou custo realizado acima do estimado" },
    no_prazo: { rotulo: "No prazo", curto: "No prazo", icone: "fa-check-circle", dica: "Dentro do prazo e no ritmo previsto" },
    sem_cronograma: { rotulo: "Sem cronograma", curto: "Sem cron.", icone: "fa-calendar-times", dica: "Sem fim estimado e sem tarefas para acompanhar" },
    concluido: { rotulo: "Concluído", curto: "Concluído", icone: "fa-flag-checkered", dica: "Projeto com fim real" },
};
export const ORDEM_SAUDE = ["atrasado", "atencao", "no_prazo", "sem_cronograma", "concluido"];

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Selo colorido da saúde; a dica (title) leva o motivo (ou todos os motivos). Situação desconhecida: vazio. */
export function seloSaude(situacao, motivo = "", motivos = []) {
    const s = SAUDE[situacao];
    if (!s) return "";
    const lista = (Array.isArray(motivos) && motivos.length ? motivos : [motivo]).filter(Boolean);
    const dica = lista.length ? lista.join(" · ") : s.dica;
    return `<span class="saude-selo saude-${situacao}" title="${escapar(dica)}">${s.rotulo}</span>`;
}

/** Percentual com barra fina (grid): acima de 100% a barra fica vermelha quando `alertaAcima`. */
export function percentualComBarra(valor, alertaAcima = false) {
    if (valor === null || valor === undefined || valor === "" || Number.isNaN(Number(valor))) return "";
    const n = Number(valor);
    const largura = Math.max(0, Math.min(100, n));
    return `<span class="saude-pct"><span class="grid-numero">${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</span>`
        + `<span class="saude-pct-barra${alertaAcima && n > 100 ? " saude-pct-acima" : ""}"><span style="width:${largura}%"></span></span></span>`;
}

/** Desvio em dias com sinal: positivo = depois do previsto (vermelho), negativo = antes (verde). */
export function diasComSinal(dias) {
    if (dias === null || dias === undefined || dias === "" || Number.isNaN(Number(dias))) return "";
    const n = Math.round(Number(dias));
    if (n === 0) return '<span class="grid-numero">no dia</span>';
    const texto = `${n > 0 ? "+" : "−"}${Math.abs(n).toLocaleString("pt-BR")} ${Math.abs(n) === 1 ? "dia" : "dias"}`;
    return `<span class="grid-numero ${n > 0 ? "saude-dias-mais" : "saude-dias-menos"}" title="${n > 0 ? "Depois" : "Antes"} da linha de base">${texto}</span>`;
}
