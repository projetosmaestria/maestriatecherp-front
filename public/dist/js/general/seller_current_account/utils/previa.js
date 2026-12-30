import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, moeda, dataBr, tabela } from "../../../helpers/acoes_registro.js";
import { blocoHistorico } from "../../../helpers/historico.js";
import { seloSituacao, valorComSinal, saldoFormatado } from "./listagem.js";

/*
 * Prévia do lançamento (GET /conta_corrente_vendedor/:id), com as abas do desktop: produtos (com a diferença para a
 * tabela de preço), dados do frete, faturamento, notas referenciadas pelo frete e observação. No rodapé, as ações que
 * o lançamento e o usuário permitem (data-acao-lancamento, tratadas na tela).
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const n2 = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtd = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

function produtos(d) {
    if (!d.ver_itens) return '<p class="small text-muted mb-0">Os produtos do lançamento direto exigem a permissão 464.02 (Lançamento direto).</p>';
    if (!d.produtos.length) return "";
    return tabela([["Produto"], ["Qtd.", 1], ["Tabela", 1], ["Faturado", 1], ["Desc.", 1], ["Diferença", 1]], d.produtos.map((p) => `<tr>
        <td><b>${escapar(p.codigo)}</b> ${escapar(p.descricao)}${p.tabela_preco ? `<div class="text-muted">${escapar(p.tabela_preco)}</div>` : ""}</td>
        <td class="text-right">${qtd(p.quantidade)}</td><td class="text-right">${n2(p.valor_tabela)}</td><td class="text-right">${n2(p.valor_faturamento)}</td>
        <td class="text-right">${n2(p.valor_desconto)}</td><td class="text-right${p.diferenca < 0 ? " valor-debito" : ""}">${n2(p.diferenca)}</td></tr>`), "").replace("<table", '<table class="tabela-produtos"');
}

const nota = (n) => `<div class="border rounded p-2 mb-2 small">
    <div class="d-flex justify-content-between"><b>${escapar(n.numero)}</b><span>${dataBr(n.emissao)}</span></div>
    <div>${escapar(n.cliente_fornecedor)}</div><div class="text-muted">${escapar(n.transacao)}</div>
    <div class="d-flex justify-content-between"><span>Frete ${moeda(n.valor_frete)}</span><b>Total ${moeda(n.total)}</b></div>
    ${n.pedido ? `<div class="text-muted">Pedido ${escapar(n.pedido)}</div>` : ""}</div>`;

const BOTOES = [
    ["alterar", "alterar", "fa-pen", "Alterar"], ["excluir", "excluir", "fa-trash-alt", "Excluir"],
    ["aceitar", "aceitar", "fa-check", "Aceitar"], ["estornar_aceite", "aceitar", "fa-undo", "Estornar aceite"],
    ["verificar", "verificacao_financeira", "fa-clipboard-check", "Verificação financeira"], ["estornar_verificacao", "verificacao_financeira", "fa-undo", "Estornar verificação"],
];

function rodape(l, pode) {
    const botoes = BOTOES.filter(([acao, permissao]) => l.acoes[acao] && pode[permissao]);
    return botoes.map(([acao, , icone, texto], i) => `<button type="button" class="btn ${i === 0 ? "btn-primary" : "btn-light border"}" data-acao-lancamento="${acao}" data-codigo="${l.id}">
        <i class="fas ${icone} mr-1"></i>${texto}</button>`).join("");
}

/** pode() devolve as permissões da tela; consultar(endpoint) → { ok, status, dados, mensagem }. */
export function criarPrevia({ pode, consultar }) {
    return criarPainelDetalhe({
        chave: "conta_corrente_vendedor",
        carregar: async (id) => {
            const r = await consultar(`/conta_corrente_vendedor/${encodeURIComponent(id)}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (d) => {
            const l = d.lancamento;
            return {
                titulo: `${escapar(l.tipo_documento_nome)} ${seloSituacao(l)}`,
                subtitulo: `${escapar(l.vendedor_nome)} · ${escapar(l.movimento_nome)}`,
                corpo: [
                    bloco("Lançamento", [
                        linha("Valor", valorComSinal(l)), linha("Saldo após", l.saldo !== undefined ? saldoFormatado(l.saldo) : ""),
                        linha("Data do faturamento", dataBr(l.data_faturamento)), linha("Data do lançamento", dataBr(l.data_lancamento)),
                        linha("Empresa", escapar(l.empresa ? `${l.empresa} - ${l.empresa_nome || ""}` : "")), linha("Descrição", escapar(l.descricao)),
                        linha("Lançado por", escapar(l.usuario ? `${l.usuario} - ${l.usuario_nome || ""}` : "")), linha("Em", escapar(dataBr(l.data_hora))),
                        linha("Verificação financeira", l.verificacao_financeira === "S" ? "Sim" : "Não"), linha("Código", escapar(l.id)),
                    ].join("")),
                    bloco(`Produtos${d.produtos.length ? ` (${d.produtos.length})` : ""}`, produtos(d)),
                    bloco("Dados do frete", d.frete ? [linha("Valor do frete", moeda(d.frete.valor_frete)), linha("Transação", escapar(d.frete.transacao))].join("") : ""),
                    bloco("Faturamento", d.faturamento ? nota(d.faturamento) : ""),
                    bloco(`Faturamentos referenciados (${d.referenciados.length})`, d.referenciados.length ? d.referenciados.map(nota).join("") : ""),
                    bloco("Observação", l.observacao ? `<div class="small" style="white-space:pre-line">${escapar(l.observacao)}</div>` : ""),
                    blocoHistorico({ endpoint: "/log_alteracao/", parametros: { tabela: "lancamento_conta_corrente", registro_id: l.id } }),
                ].join(""),
                rodape: rodape(l, pode()),
            };
        },
    });
}
