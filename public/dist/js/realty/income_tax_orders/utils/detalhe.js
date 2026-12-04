import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, base, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia da ordem IRPF na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /imposto_renda/:id/resumo: empresa, ano-calendário, exercício, totais do movimento do ano (Dimob e informe) e a
 * última geração. Os blocos de totais também são usados pela visualização (form/principal.js).
 */

export async function carregarResumo(id) {
    const r = await api_requisicao("GET", `/imposto_renda/${encodeURIComponent(id)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor !== "" && valor !== null && valor !== undefined ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");

/** Quantidades do movimento do ano. */
export function blocoMovimento(r) {
    if (!Number(r.qtd_linhas)) {
        return '<p class="text-muted small mb-0">Nenhum movimento gerado para este ano e empresa. Use "Gerar movimento".</p>';
    }
    return `
        ${linha("Linhas (proprietário/locação/mês)", numero(r.qtd_linhas))}
        ${linha("Proprietários", numero(r.qtd_proprietarios))}
        ${linha("Locações", numero(r.qtd_locacoes))}
        ${r.qtd_pares !== undefined ? linha("Pares proprietário × locatário", numero(r.qtd_pares)) : ""}
        ${Number(r.qtd_empresa_assume) ? linha("Meses em que a empresa assume o I.R.", numero(r.qtd_empresa_assume)) : ""}`;
}

/** Totais da Dimob e do informe de rendimentos. */
export function blocoTotais(r) {
    return `
        <div class="small text-muted mt-1">Dimob (recebimentos dos locatários)</div>
        ${linha("Aluguel", moeda(r.total_aluguel_dimob))}
        ${linha("Taxa de administração", moeda(r.total_taxa_dimob))}
        ${linha("I.R.", moeda(r.total_ir_dimob))}
        <div class="small text-muted mt-2">Informe de rendimentos (pagamentos aos proprietários)</div>
        ${linha("Rendimento bruto", `<b>${moeda(r.total_base_informe)}</b>`)}
        ${linha("Taxa de administração", moeda(r.total_taxa_informe))}
        ${linha("I.R. retido", `<b>${moeda(r.total_ir_informe)}</b>`)}`;
}

/** Quem gerou e quando (Maestria ERP) ou a data do movimento gravado (desktop). */
export function blocoGeracao(r) {
    const web = r.ultima_geracao_web;
    const andamento = r.em_andamento ? '<div class="mb-2"><span class="badge badge-info"><i class="fas fa-spinner fa-spin mr-1"></i>Gerando...</span> o sino avisa quando terminar.</div>' : "";
    if (web) {
        return `${andamento}${linha("Por", escapar(web.usuario || "—"))}${linha("Em", escapar(web.data_hora ? dataBr(web.data_hora.replace(" ", "T")) : ""))}
            ${web.descricao ? `<div class="small text-muted mt-1">${escapar(web.descricao)}</div>` : ""}`;
    }
    if (Number(r.qtd_linhas)) return `${andamento}${linha("Movimento gravado em", dataBr(r.ultima_geracao) || "—")}<div class="small text-muted">Gerado pelo SAX desktop (sem o usuário).</div>`;
    return andamento || '<p class="text-muted small mb-0">Ainda não gerado.</p>';
}

export function desenharResumo(r) {
    lembrar(r);
    const recente = Number(r.ano) >= new Date().getFullYear() - 1;
    const corpo = `
        <section class="pd-secao">
            <h3>Ordem</h3>
            ${linha("Empresa", escapar(`${r.filial} - ${r.empresa_nome}`))}
            ${r.empresa_cnpj ? linha("CNPJ", escapar(r.empresa_cnpj)) : ""}
            ${linha("Ano-calendário", `<b class="${recente ? "text-danger" : ""}">${escapar(r.ano)}</b>`)}
            ${linha("Exercício", escapar(r.exercicio_ir))}
            ${linha("Cadastro", dataBr(r.data_cadastro))}
        </section>
        <section class="pd-secao"><h3>Movimento do ano</h3>${blocoMovimento(r)}</section>
        ${Number(r.qtd_linhas) ? `<section class="pd-secao"><h3>Totais</h3>${blocoTotais(r)}</section>` : ""}
        <section class="pd-secao"><h3>Última geração</h3>${blocoGeracao(r)}</section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/realty/income_tax_orders/view/${encodeURIComponent(r.id)}`,
        rotuloAbrir: "Abrir ordem",
        editar: linkPermitido(`${base()}/realty/income_tax_orders/edit/${encodeURIComponent(r.id)}`, "alterar"),
        menu: itensMenu(r),
    });
    const selo = r.em_andamento ? ' <span class="badge badge-info">Gerando...</span>' : "";
    return { titulo: `Ordem ${escapar(r.id)} · ${escapar(r.ano)}${selo}`, subtitulo: `${escapar(r.empresa_nome)} · exercício ${escapar(r.exercicio_ir)}`, corpo, rodape };
}
