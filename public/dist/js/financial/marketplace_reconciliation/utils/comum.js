/* Conciliação marketplace: formatação e situações (as mesmas da API, services/marketplace/mercado_livre/conciliacao.js). */

export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const valor = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const moeda = (v) => `R$ ${valor(v)}`;
export const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
export const dataHoraBr = (v) => (v ? `${dataBr(v)} ${String(v).slice(11, 16)}`.trim() : "");

/*
 * O que muda de um marketplace para outro. arquivo: importa o relatório de liberações; dias: período máximo de cada busca
 * pela API (sem ele, não há busca); chave: ligada pela chave da API da própria empresa (services/marketplace/gateways da API).
 */
export const PLATAFORMAS = {
    MERCADO_LIVRE: { nome: "Mercado Livre", carteira: "Mercado Pago", no: "no Mercado Pago", do: "do Mercado Livre", arquivo: true },
    SHOPEE: { nome: "Shopee", carteira: "carteira da Shopee", no: "na carteira da Shopee", do: "da Shopee", em: "na Shopee", dias: 92 },
    "PAGAR.ME": { nome: "Pagar.me", carteira: "Pagar.me", no: "no Pagar.me", do: "do Pagar.me", em: "no Pagar.me", dias: 92, chave: true },
    MERCADO_PAGO: { nome: "Mercado Pago", carteira: "Mercado Pago", no: "no Mercado Pago", do: "do Mercado Pago", em: "no Mercado Pago", dias: 31, chave: true, arquivo: true },
};
export const plataforma = (conta) => PLATAFORMAS[conta && conta.plataforma] || PLATAFORMAS.MERCADO_LIVRE;
/** A conta busca os recebimentos pela API? A do Mercado Pago cadastrada à mão só importa o arquivo. */
export const temBusca = (conta) => !!conta && !!plataforma(conta).dias && conta.manual !== "S";
/** "parcela 2 de 6" / "parcelas 1 a 6 de 6", quando a venda foi recebida em partes. */
export const textoParcelas = (p) => (!p ? "" : p.inicio === p.fim ? `parcela ${p.inicio} de ${p.total}` : `parcelas ${p.inicio} a ${p.fim} de ${p.total}`);

export const SITUACOES = {
    CONCILIAVEL: { rotulo: "Conciliável", cor: "#16a34a" },
    DIFERENCA: { rotulo: "Diferença de valor", cor: "#d97706" },
    SEM_PEDIDO: { rotulo: "Sem pedido no Maestria ERP", cor: "#dc2626" },
    DEVOLVIDA: { rotulo: "Devolvida", cor: "#7c3aed" },
    DEVOLUCAO_PARCIAL: { rotulo: "Devolução parcial", cor: "#a855f7" },
    OUTROS: { rotulo: "Outros créditos/débitos", cor: "#0369a1" },
    VERIFICAR: { rotulo: "Verificar no Maestria ERP", cor: "#b45309" },
    JA_BAIXADA: { rotulo: "Já baixada", cor: "#6b7280" },
    CONCILIADA: { rotulo: "Conciliada", cor: "#1e1d3f" },
    IGNORADA: { rotulo: "Ignorada", cor: "#94a3b8" },
};

// Filtro à parte das situações: vendas com tarifa diferente da comissão do pedido (parâmetro REGRAS_COMISSAO_MARKETPLACE)
export const FILTRO_COMISSAO = "COMISSAO_DIFERE";
export const comissaoDifere = (v) => !!(v && v.comissoes && v.comissoes.difere);
export const rotuloSituacao = (s) => (s === FILTRO_COMISSAO ? "Comissão difere" : (SITUACOES[s] || { rotulo: s }).rotulo);

/** Selo da situação e, na grid, uma linha curta com o motivo. */
export function seloSituacao(v, comDetalhe = true) {
    const s = SITUACOES[v.situacao] || { rotulo: v.situacao, cor: "#6b7280" };
    let detalhe = "";
    if (comDetalhe) {
        if (v.situacao === "CONCILIAVEL" && (v.pendencias || []).length) detalhe = '<div class="grid-subtitulo text-warning"><i class="fas fa-exclamation-triangle mr-1"></i>Falta parâmetro para baixar</div>';
        else if (v.situacao === "CONCILIAVEL" && v.gerar_titulo) detalhe = '<div class="grid-subtitulo">Full: gera o título</div>';
        else if (v.situacao === "CONCILIAVEL" && v.aceitar_diferenca) detalhe = '<div class="grid-subtitulo">Diferença aceita</div>';
        else if (v.situacao === "DIFERENCA") detalhe = `<div class="grid-subtitulo">${v.diferenca > 0 ? "Liberado a mais" : "Faltam"} ${moeda(Math.abs(v.diferenca))}</div>`;
        else if (v.situacao === "CONCILIADA") detalhe = `<div class="grid-subtitulo">Lote ${(v.lotes || []).join(", ")}</div>`;
        else if (v.situacao === "OUTROS") detalhe = `<div class="grid-subtitulo">${escapar(v.tipo_texto)}</div>`;
        else if (v.vinculo_manual) detalhe = '<div class="grid-subtitulo"><i class="fas fa-link mr-1"></i>Vínculo manual</div>';
    }
    if (comDetalhe && comissaoDifere(v)) detalhe += '<div class="grid-subtitulo text-warning" title="As tarifas do relatório são diferentes da comissão calculada para o pedido. A baixa continua permitida."><i class="fas fa-percentage mr-1"></i>Comissão difere</div>';
    return `<span class="mkt-selo" style="background:${s.cor}">${s.rotulo}</span>${detalhe}`;
}

/** Mensagem de erro da API: 403 vem em HTML (caminho da permissão); 409/422 trazem a lista em detalhes.erros. */
export function avisarErro(r, titulo) {
    const erros = r && r.dados && r.dados.detalhes && Array.isArray(r.dados.detalhes.erros) ? r.dados.detalhes.erros : null;
    let html;
    if (r && r.status === 403) html = r.mensagem;
    else if (erros && erros.length) html = `<div class="text-left small">${escapar(String(r.mensagem || "").split("<br>")[0])}<ul class="mb-0 mt-2">${erros.slice(0, 30).map((e) => `<li>${escapar(e)}</li>`).join("")}</ul></div>`;
    else html = escapar(String((r && r.mensagem) || "Não foi possível concluir agora. Tente novamente.").replace(/<br>/g, " "));
    return Swal.fire({ icon: r && r.status === 403 ? "error" : "warning", title: r && r.status === 403 ? "Acesso Negado" : titulo, html, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
}
