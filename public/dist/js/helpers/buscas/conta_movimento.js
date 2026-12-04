/*
 * Busca de conta movimento compartilhada (regra "Buscas de registros reutilizadas" do CLAUDE.md): o mesmo cartão
 * (nome, código, empresa, tipo, banco/agência/conta e, quando a API manda, os saldos) em todas as telas.
 *
 *   abrirBusca({ ...configBuscaContaMovimento(), aoSelecionar: (r) => ..., aoLimpar, temValor })
 *   abrirBusca({ ...configBuscaContaMovimento({ titulo: "Conta de origem", endpoint: "/transferencia_contas/contas" }), ... })
 *   textoContaMovimento(r) -> "12 - Banco do Brasil"
 *
 * O endpoint padrão é a listagem de contas movimento (/contas_movimento/, só ativas); telas com regra própria de
 * quais contas podem entrar usam o endpoint delas, que responde no mesmo formato ({ total, data }).
 * Usado em Transferência entre contas (as demais telas trocam quando forem refeitas).
 */

export const TIPOS_CONTA = { B: "Bancária", C: "Caixa", F: "Financeiro", T: "Transição" };

const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function itemContaMovimento(r) {
    const detalhes = [];
    if (r.banco) detalhes.push({ icone: "fa-university", texto: `Banco ${r.banco}` });
    if (r.agencia || r.numero || r.conta) detalhes.push({ icone: "fa-hashtag", texto: `Ag. ${r.agencia || "-"} · Cc. ${r.numero || r.conta || "-"}` });
    if (r.saldo_sistema !== undefined) detalhes.push({ icone: "fa-wallet", texto: `Saldo ${moeda(r.saldo_sistema)}` });
    return {
        codigo: r.codigo,
        titulo: r.nome,
        subtitulo: `Cód. ${r.codigo}${r.filial ? ` · Empresa ${r.filial}` : ""}`,
        detalhes,
        selo: TIPOS_CONTA[r.tipo_conta] ? { texto: TIPOS_CONTA[r.tipo_conta], cor: "info" } : null,
    };
}

export const configBuscaContaMovimento = ({ titulo = "Conta movimento", endpoint = "/contas_movimento/", params = { ativa: "S" } } = {}) => ({
    titulo,
    endpoint,
    params,
    placeholder: "Nome, banco, agência, conta ou código",
    ordem: { campo: "nome", ordem: "asc" },
    item: itemContaMovimento,
});

export const textoContaMovimento = (r) => `${r.codigo} - ${r.nome}`;
