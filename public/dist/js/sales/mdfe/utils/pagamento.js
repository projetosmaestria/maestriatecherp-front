import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Pagamento do frete do MDF-e: nomes das opções, documento (CPF/CNPJ, inclusive o CNPJ com letras), a origem do pagamento que
 * vai para a SEFAZ e o cartão da tela do MDF-e. O cadastro fica em form/pagamento.js.
 */

const NOMES = {
    A_VISTA: "À vista", A_PRAZO: "A prazo",
    CONTA_BANCARIA: "Conta bancária", PIX: "PIX", INSTITUICAO_PAGAMENTO: "Instituição de pagamento",
    FRETE: "Frete", VALE_PEDAGIO: "Vale-pedágio", IMPOSTOS: "Impostos, taxas e contribuições", DESPESAS: "Despesas", OUTROS: "Outros",
    NAO_PERMITE: "Não permite", PERMITE: "Permite", PERMITE_COM_CONFIRMACAO: "Permite com confirmação",
};
const nome = (valor) => NOMES[valor] || valor || "";

export const limparDocumento = (v) => String(v ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");

/** CPF/CNPJ com a pontuação; o que não tem o tamanho de nenhum dos dois volta como foi digitado. */
export function documentoFormatado(v) {
    const d = limparDocumento(v);
    if (/^\d{11}$/.test(d)) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    if (/^[0-9A-Z]{12}\d{2}$/.test(d)) return d.replace(/(.{2})(.{3})(.{3})(.{4})(.{2})/, "$1.$2.$3/$4-$5");
    return String(v ?? "").trim();
}

/** De onde sai o pagamento enviado para a SEFAZ (`pagamento_origem` da API). */
export const textoOrigem = (origem) => ({ MDFE: "Informado no MDF-e", CTE: "Das parcelas do CT-e" }[origem] || "Não informado");

const linha = (rotulo, valor) => (valor ? `<dt class="col-sm-5 text-muted font-weight-normal">${rotulo}</dt><dd class="col-sm-7 text-break">${escapar(valor)}</dd>` : "");

function recebimento(p) {
    if (p.recebimento === "CONTA_BANCARIA") return `Banco ${p.banco || ""}, agência ${p.agencia || ""}`;
    if (p.recebimento === "PIX") return `PIX ${p.chave_pix || ""}`;
    return `${nome(p.recebimento)} ${documentoFormatado(p.cnpj_instituicao)}`.trim();
}

function pagamentoHtml(p, i, total) {
    const prazo = p.forma === "A_PRAZO";
    const parcelas = p.parcelas || [];
    return `<div class="${i ? "border-top pt-3 mt-2" : ""}">
        ${total > 1 ? `<div class="font-weight-bold mb-1">Pagamento ${i + 1}</div>` : ""}
        <dl class="row mb-0">
            ${linha("Responsável", [p.responsavel_nome, documentoFormatado(p.responsavel_documento)].filter(Boolean).join(" - "))}
            ${linha("Valor do contrato", moeda(p.valor_contrato))}
            ${linha("Forma de pagamento", nome(p.forma))}
            ${linha("Recebimento", recebimento(p))}
            ${linha("Composição", (p.componentes || []).map((c) => `${nome(c.tipo)}${c.descricao ? ` (${c.descricao})` : ""}: ${moeda(c.valor)}`).join("; "))}
            ${prazo && p.valor_adiantamento !== null && p.valor_adiantamento !== undefined ? linha("Adiantamento", `${moeda(p.valor_adiantamento)}${p.antecipa_adiantamento ? " (concorda em antecipar)" : ""}`) : ""}
            ${prazo ? linha("Antecipação das parcelas", nome(p.antecipacao_parcelas)) : ""}
            ${linha("Alto desempenho", p.alto_desempenho ? "Sim" : "")}
        </dl>
        ${prazo && parcelas.length ? `<table class="table table-sm mb-0"><thead><tr><th>Parcela</th><th>Vencimento</th><th class="text-right">Valor</th></tr></thead>
            <tbody>${parcelas.map((x) => `<tr><td>${escapar(x.numero)}</td><td>${escapar(dataBr(x.vencimento))}</td><td class="text-right text-nowrap">${moeda(x.valor)}</td></tr>`).join("")}</tbody></table>` : ""}
    </div>`;
}

/** Conteúdo do cartão da tela do MDF-e; vazio quando a API não informa o pagamento (o cartão não aparece). */
export function cartaoPagamento(m) {
    if (m.pagamento_origem === undefined) return "";
    const pagamentos = Array.isArray(m.pagamentos) ? m.pagamentos : [];
    if (pagamentos.length) return `<p class="text-muted small mb-2">Informado no MDF-e: as parcelas do CT-e não são usadas.</p>${pagamentos.map((p, i) => pagamentoHtml(p, i, pagamentos.length)).join("")}`;
    return `<p class="text-muted mb-0">${m.pagamento_origem === "CTE" ? "Nenhum pagamento informado no MDF-e: vale o das parcelas do CT-e." : "Nenhum pagamento informado."}</p>`;
}
