import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, base, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia do par proprietário × locatário na listagem da Consulta Dimob (painel lateral, helpers/painel_detalhe.js), com
 * GET /dimob/:id/resumo: o par, os totais do ano (Dimob e informe) e os meses do movimento. Os blocos também são usados
 * pela visualização (view.js).
 */

export async function carregarResumo(id) {
    const r = await api_requisicao("GET", `/dimob/${encodeURIComponent(id)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor !== "" && valor !== null && valor !== undefined ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");
const MESES = ["", "Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
export const mesCurto = (m) => MESES[Number(m)] || String(m);

/** Selos do par: meses em que a empresa assume o I.R. e meses de outro locatário. */
export function selos(r) {
    return [
        Number(r.empresa_assume) ? `<span class="badge badge-warning" title="Meses em que a empresa assumiu o I.R.">Empresa assume (${escapar(r.empresa_assume)})</span>` : "",
        Number(r.outro_locatario) ? `<span class="badge badge-info" title="Meses de outro locatário da locação, sem par próprio">Outro locatário (${escapar(r.outro_locatario)})</span>` : "",
    ].filter(Boolean).join(" ");
}

/** Proprietário, locatário, imóvel, locação, empresa e ano. */
export function blocoPar(r) {
    const pessoa = (codigo, nome, doc) => `${escapar(codigo)} - ${escapar(nome)}${doc ? `<div class="grid-subtitulo">${escapar(doc)}</div>` : ""}`;
    return `
        ${linha("Proprietário", pessoa(r.proprietario, r.proprietario_nome, r.proprietario_documento))}
        ${linha("Locatário", pessoa(r.locatario, r.locatario_nome, r.locatario_documento))}
        ${linha("Imóvel", escapar(r.imovel_nome || r.imovel))}
        ${linha("Locação", escapar(r.locacao))}
        ${linha("Empresa", escapar(`${r.filial} - ${r.empresa_nome}`))}
        ${linha("Ano-calendário", `<b>${escapar(r.ano)}</b> <span class="grid-subtitulo">exercício ${escapar(r.exercicio_ir)}</span>`)}`;
}

/** Totais do ano: Dimob e informe de rendimentos. */
export function blocoTotais(r) {
    return `
        <div class="small text-muted mt-1">Dimob (recebimentos dos locatários)</div>
        ${linha("Aluguel", moeda(r.total_aluguel_dimob))}
        ${linha("Taxa de administração", moeda(r.total_taxa_dimob))}
        ${linha("I.R.", moeda(r.total_ir_dimob))}
        <div class="small text-muted mt-2">Informe de rendimentos (pagamentos ao proprietário)</div>
        ${linha("Rendimento bruto", `<b>${moeda(r.total_base_informe)}</b>`)}
        ${linha("Taxa de administração", moeda(r.total_taxa_informe))}
        ${linha("I.R. retido", `<b>${moeda(r.total_ir_informe)}</b>`)}
        ${linha("Meses no movimento", escapar(r.meses))}`;
}

/** Tabela compacta dos meses (prévia). */
export function tabelaMesesCompacta(meses) {
    if (!meses || !meses.length) return '<p class="text-muted small mb-0">Nenhum mês no movimento deste par.</p>';
    const v = (x) => `<td class="text-right text-nowrap grid-numero">${Number(x) ? moeda(x).replace("R$", "").trim() : "—"}</td>`;
    return `<div class="table-responsive"><table class="table table-sm mb-0 small">
        <thead><tr><th>Mês</th><th class="text-right">Aluguel</th><th class="text-right">Rendimento</th><th class="text-right">I.R.</th></tr></thead>
        <tbody>${meses.map((m) => `<tr${m.outro_locatario ? ' class="table-info"' : ""}>
            <td class="text-nowrap">${escapar(mesCurto(m.competencia))}${m.empresa_assume === "S" ? ' <span class="badge badge-warning" title="Empresa assume o I.R.">EA</span>' : ""}${m.outro_locatario ? ' <span class="badge badge-info" title="Outro locatário">OL</span>' : ""}</td>
            ${v(m.aluguel_dimob)}${v(m.base_informe)}${v(m.ir_informe)}</tr>`).join("")}</tbody></table></div>`;
}

export function desenharResumo(r) {
    lembrar(r);
    const corpo = `
        <section class="pd-secao"><h3>Par</h3>${blocoPar(r)}${selos(r) ? `<div class="mt-2">${selos(r)}</div>` : ""}</section>
        <section class="pd-secao"><h3>Totais do ano</h3>${blocoTotais(r)}</section>
        <section class="pd-secao"><h3>Meses</h3>${tabelaMesesCompacta(r.meses_lista)}
            <div class="small text-muted mt-1"><span class="badge badge-warning">EA</span> empresa assume o I.R. · <span class="badge badge-info">OL</span> outro locatário</div></section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/realty/dimob/view/${encodeURIComponent(r.id)}`,
        rotuloAbrir: "Abrir",
        menu: itensMenu(r),
    });
    return { titulo: `${escapar(r.proprietario_nome)}`, subtitulo: `${escapar(r.locatario_nome)} · ${escapar(r.imovel_nome || `locação ${r.locacao}`)} · ${escapar(r.ano)}`, corpo, rodape };
}
