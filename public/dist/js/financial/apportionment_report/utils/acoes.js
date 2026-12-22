import { avisoPermissao } from "../../../helpers/permissao.js";
import { base, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";

/*
 * Ações de cada linha do Relatório de rateios: abrir o título (102.01 recebimentos, 115.01 pagamentos) e o cadastro do
 * cliente (001.01) ou do fornecedor (002.01); no sintético, só o cadastro quando agrupado por cliente/fornecedor.
 * Sem a permissão do item (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a tela de destino
 * confere de novo.
 */

const ROTAS = {
    "ver-recebimento": "financial/receipts/view", "ver-pagamento": "financial/payments/view",
    "ver-cliente": "general/clients/view", "ver-fornecedor": "general/providers/view",
};

const ehRecebimento = (l) => l.natureza === "recebimentos";
/** Ação que abre o título da linha do analítico. */
export const acaoTitulo = (l) => (ehRecebimento(l) ? "ver-recebimento" : "ver-pagamento");

/** Itens do menu da linha (vazio quando não há ação). */
export function itensMenu(l, tipo, agrupar) {
    const menu = (grupos, codigo) => montarItens(grupos, { atributo: "acao-relatorio", codigo });
    const pessoa = tipo === "analitico" ? Number(l.pessoa) : agrupar === "pessoa" ? Number(l.chave) : 0;
    const titulo = tipo === "analitico" ? menu([["Título", [[acaoTitulo(l), ehRecebimento(l) ? "fa-file-invoice-dollar" : "fa-file-invoice", "Abrir o título"]]]], l.codigo) : "";
    const cadastro = pessoa ? menu([ehRecebimento(l)
        ? ["Cliente", [["ver-cliente", "fa-user", "Abrir o cadastro do cliente"]]]
        : ["Fornecedor", [["ver-fornecedor", "fa-truck", "Abrir o cadastro do fornecedor"]]]], pessoa) : "";
    return [titulo, cadastro].filter(Boolean).join('<div class="dropdown-divider"></div>');
}

/** Abre a tela da ação com o código do registro. */
export function executar(acao, codigo) {
    if (!ROTAS[acao]) return;
    const aviso = avisoPermissao(acao);
    if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    location.href = `${base()}/${ROTAS[acao]}/${encodeURIComponent(codigo)}`;
}
