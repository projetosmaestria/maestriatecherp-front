import { escapar } from "../../../helpers/acoes_registro.js";

/* Formatos comuns das telas do SPED PIS/COFINS (grid, prévia e janelas). */

export const API = "/contabil_sped_contribuicoes";
export const mesBr = (mes) => String(mes || "").slice(0, 7).split("-").reverse().join("/");
export const mesIso = (ano, mes) => `${ano}-${String(mes).padStart(2, "0")}`;

const SELOS = { PROCESSANDO: "warning", CONCLUIDA: "info", ERRO: "danger", TRANSMITIDA: "success" };
export const seloSituacao = (r) => `<span class="badge badge-${SELOS[r.situacao] || "secondary"}">${r.situacao === "PROCESSANDO" ? '<span class="spinner-border spinner-border-sm mr-1" style="width:.7rem;height:.7rem"></span>' : ""}${escapar(r.situacao_nome || "—")}</span>`;
export const seloFinalidade = (r) => (r.finalidade === "RETIFICADORA"
    ? '<span class="badge badge-light border" title="Troca o arquivo que já foi transmitido">Retificadora</span>'
    : '<span class="grid-subtitulo">Original</span>');

export function tamanho(bytes) {
    const b = Number(bytes) || 0;
    if (!b) return "";
    return b >= 1048576 ? `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024)).toLocaleString("pt-BR")} KB`;
}

/** Lista de bloqueios ou avisos da validação: [{ grupo, registro, mensagem, quantidade, exemplos }]. */
export function listaProblemas(itens, cor, limite = 100) {
    return `<ul class="list-unstyled mb-0">${itens.slice(0, limite).map((b) => `
        <li class="border-left border-${cor} pl-2 mb-2">
            <div class="small text-muted">${escapar(b.grupo || "Arquivo")}${b.quantidade > 1 ? ` · ${Number(b.quantidade).toLocaleString("pt-BR")} ocorrências` : ""}</div>
            <div>${escapar(b.mensagem)}</div>
            ${(b.exemplos || []).length ? `<div class="small text-muted text-break">Ex.: ${escapar(b.exemplos.slice(0, 5).join("; "))}</div>` : ""}
        </li>`).join("")}${itens.length > limite ? `<li class="small text-muted">e mais ${itens.length - limite}</li>` : ""}</ul>`;
}

const LINHAS_APURACAO = [
    ["contribuicaoNaoCumulativa", "Contribuição não cumulativa"], ["contribuicaoCumulativa", "Contribuição cumulativa"], ["creditosDoMes", "Créditos do mês"], ["creditosDescontados", "Créditos do mês descontados"],
    ["creditosAnteriores", "Créditos de meses anteriores descontados"], ["retencoes", "Retenções na fonte"], ["deducoes", "Deduções"], ["aPagar", "A pagar"], ["saldoCreditos", "Saldo de créditos para o mês seguinte"],
];
const valor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Quadro da apuração (resumo.apuracao): PIS e COFINS lado a lado, sem as linhas zeradas. */
export function quadroApuracao(apuracao) {
    const { PIS = {}, COFINS = {} } = apuracao || {};
    const linhas = LINHAS_APURACAO.filter(([c]) => c === "aPagar" || Number(PIS[c]) || Number(COFINS[c]));
    return `<table class="table table-sm mb-0"><thead><tr><th></th><th class="text-right">PIS</th><th class="text-right">COFINS</th></tr></thead><tbody>${linhas.map(([c, rotulo]) => `
        <tr${c === "aPagar" ? ' class="font-weight-bold"' : ""}><td>${rotulo}</td><td class="text-right grid-numero">${valor(PIS[c])}</td><td class="text-right grid-numero">${valor(COFINS[c])}</td></tr>`).join("")}</tbody></table>`;
}
