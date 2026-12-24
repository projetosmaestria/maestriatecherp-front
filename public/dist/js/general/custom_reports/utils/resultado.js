import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { htmlGrafico, desenharGrafico } from "./grafico.js";

/*
 * Resultado de um relatório do gerador (POST /relatorios_personalizados/executar) em tabela: usado na prévia da montagem
 * e na página do relatório. Com linhas, cada grupo é uma faixa com os totais dele; sem linhas, uma linha por grupo.
 * O PDF segue o mesmo desenho (app/Views/general/custom_reports/relatorio_pdf.php).
 */

const NUMERICOS = new Set(["numero", "quantidade", "moeda", "percentual"]);
const numero = (v, minimo, maximo) => Number(v).toLocaleString("pt-BR", { minimumFractionDigits: minimo, maximumFractionDigits: maximo });
const plural = (n) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? "registro" : "registros"}`;

/** Valor de uma célula. `total`: números com separador de milhar (código e número de nota ficam sem). */
export function formatar(valor, tipo, total = false) {
    if (valor === null || valor === undefined || valor === "") return "";
    if (tipo === "moeda") return numero(valor, 2, 2);
    if (tipo === "percentual") return `${numero(valor, 2, 2)}%`;
    if (tipo === "quantidade") return numero(valor, 0, 3);
    if (tipo === "numero") return total ? numero(valor, 0, 2) : String(valor);
    if (tipo === "data") return dataBr(valor);
    if (tipo === "sn") return valor === "S" ? "Sim" : "Não";
    return String(valor);
}

const classe = (tipo) => (NUMERICOS.has(tipo) ? ' class="text-right text-nowrap"' : tipo === "data" ? ' class="text-nowrap"' : "");
const totaisEmLinha = (r, totais) => r.totais.map((t, i) => `<span>${escapar(t.rotulo)}: <b>${formatar(totais[i], t.tipo, true) || "–"}</b></span>`).join("");

function comLinhas(r) {
    const largura = r.colunas.length;
    const linha = (l) => `<tr>${l.valores.map((v, i) => `<td${classe(r.colunas[i].tipo)}>${escapar(formatar(v, r.colunas[i].tipo))}</td>`).join("")}</tr>`;
    let corpo = "";
    if (r.grupos.length) {
        const porGrupo = new Map();
        r.linhas.forEach((l) => {
            const k = JSON.stringify(l.grupos);
            if (!porGrupo.has(k)) porGrupo.set(k, []);
            porGrupo.get(k).push(l);
        });
        corpo = r.subtotais.map((s) => `
            <tr class="cr-grupo cr-nivel-${s.nivel}"><td colspan="${largura}"><div class="cr-faixa">
                <span class="cr-faixa-nome"><small>${escapar(r.grupos[s.nivel - 1].rotulo)}</small> ${escapar(s.textos[s.nivel - 1])}</span>
                <span class="cr-faixa-totais">${totaisEmLinha(r, s.totais) || `<span>${plural(s.quantidade)}</span>`}</span></div></td></tr>
            ${s.nivel === r.grupos.length ? (porGrupo.get(JSON.stringify(s.chaves)) || []).map(linha).join("") : ""}`).join("");
    } else corpo = r.linhas.map(linha).join("");
    return `<table class="table table-sm cr-tabela">
        <thead><tr>${r.colunas.map((c) => `<th${classe(c.tipo)}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
        <tbody>${corpo}</tbody>
        <tfoot><tr class="cr-geral"><td colspan="${largura}"><div class="cr-faixa"><span class="cr-faixa-nome">Total geral · ${plural(r.geral.quantidade)}</span>
            <span class="cr-faixa-totais">${totaisEmLinha(r, r.geral.totais)}</span></div></td></tr></tfoot>
    </table>`;
}

function soTotais(r) {
    const celulas = (totais) => totais.map((v, i) => `<td class="text-right text-nowrap">${formatar(v, r.totais[i].tipo, true) || "–"}</td>`).join("");
    return `<table class="table table-sm cr-tabela">
        <thead><tr><th>${r.grupos.map((g) => escapar(g.rotulo)).join(" / ")}</th>${r.totais.map((t) => `<th class="text-right">${escapar(t.rotulo)}</th>`).join("")}</tr></thead>
        <tbody>${r.subtotais.map((s) => `<tr class="${s.nivel < r.grupos.length ? `cr-grupo cr-nivel-${s.nivel}` : ""}"><td class="cr-recuo-${s.nivel}">${escapar(s.textos[s.nivel - 1])}</td>${celulas(s.totais)}</tr>`).join("")}</tbody>
        <tfoot><tr class="cr-geral"><td>Total geral</td>${celulas(r.geral.totais)}</tr></tfoot>
    </table>`;
}

/** Quantas linhas o arquivo terá (define se a exportação vai para segundo plano). */
export const linhasDoArquivo = (r) => (r.detalhe ? r.geral.quantidade : r.subtotais.length);

function htmlResultado(r, { previa = false } = {}) {
    const aviso = r.aviso ? `<div class="alert alert-info py-2 mb-2"><i class="fas fa-info-circle mr-1"></i>${escapar(r.aviso)}</div>` : "";
    const periodo = r.periodo ? `${escapar(r.periodo.data)} de ${dataBr(r.periodo.inicio)} a ${dataBr(r.periodo.fim)}` : "Posição atual";
    const resumo = `<p class="cr-resumo">${periodo} · ${plural(r.geral.quantidade)}</p>`;
    if (!r.geral.quantidade) return `${aviso}${resumo}<p class="cr-vazio">Nenhum registro no período com estes filtros.</p>`;
    const parcial = r.parcial
        ? `<p class="ajuda mt-2 mb-0">Mostrando ${r.detalhe ? "as primeiras linhas" : "os primeiros grupos"}. Os totais são do relatório inteiro${previa ? "" : "; exporte para ver tudo"}.</p>` : "";
    return `${aviso}${resumo}${htmlGrafico(r.grafico)}<div class="table-responsive cr-rolagem">${r.detalhe ? comLinhas(r) : soTotais(r)}</div>${parcial}`;
}

/** Mostra o resultado em `$alvo`, com o gráfico quando o relatório tem um. */
export function mostrarResultado($alvo, r, opcoes) {
    $alvo.html(htmlResultado(r, opcoes));
    desenharGrafico($alvo, r.grafico, formatar);
}
