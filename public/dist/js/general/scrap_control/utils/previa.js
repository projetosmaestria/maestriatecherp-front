import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, moeda, dataBr, tabela } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { blocoHistorico } from "../../../helpers/historico.js";
import { seloAceite, quantidadeComSinal, valorComSinal, saldoFormatado, qtd } from "./listagem.js";

/*
 * Prévia do lançamento de sucata (GET /controle_sucata/:id), com as abas do desktop: itens (produto e sucata),
 * faturamento, notas referenciadas, parcelas no financeiro e observação. No rodapé, as ações que o lançamento permite
 * (data-acao-lancamento, tratadas na tela); sem a permissão o botão continua lá e o clique mostra o aviso
 * (data-aviso-* da .tela, gravado pela view).
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

const itens = (d) => (d.itens.length ? tabela([["Produto"], ["Sucata"], ["Qtd.", 1], ["Valor", 1]], d.itens.map((i) => `<tr>
    <td><b>${escapar(i.produto)}</b> ${escapar(i.produto_nome || "")}</td><td><b>${escapar(i.sucata)}</b> ${escapar(i.sucata_nome || "")}</td>
    <td class="text-right">${qtd(i.quantidade)}</td><td class="text-right">${qtd(i.valor)}</td></tr>`), "").replace("<table", '<table class="tabela-itens"') : "");

const nota = (n) => `<div class="border rounded p-2 mb-2 small">
    <div class="d-flex justify-content-between"><b>${escapar(n.numero)}</b><span>${dataBr(n.emissao)}</span></div>
    <div class="nota-cliente">${escapar(n.cliente_fornecedor)}</div><div class="text-muted">${escapar(n.transacao)}</div>
    <div class="d-flex justify-content-between"><span>Frete ${moeda(n.valor_frete)}</span><b>Total ${moeda(n.total)}</b></div></div>`;

const titulos = (d) => (d.titulos.length ? tabela([["Conta"], ["Parcela"], ["Vencimento"], ["Valor", 1], ["Situação"]], d.titulos.map((x) => `<tr>
    <td>${x.tipo === "pagar" ? "A pagar" : "A receber"} ${escapar(x.codigo)}<div class="text-muted">${escapar(x.documento || "")}</div></td>
    <td>${escapar(x.parcela || "")}</td><td>${dataBr(x.vencimento)}</td><td class="text-right">${moeda(x.valor)}</td>
    <td>${x.baixado ? `Baixado em ${dataBr(x.data_pagamento)}` : "Em aberto"}</td></tr>`), "").replace("<table", '<table class="tabela-itens"') : "");

// [ação, aviso da permissão (data-aviso-<aviso> da .tela), ícone, texto]
const BOTOES = [
    ["alterar", "alterar", "fa-pen", "Alterar"], ["excluir", "excluir", "fa-trash-alt", "Excluir"],
    ["alterar_vencimento", "vencimento", "fa-calendar-alt", "Alterar vencimento"],
    ["aceitar", "aceitar", "fa-check", "Aceitar"], ["estornar_aceite", "aceitar", "fa-undo", "Estornar aceite"],
];

const rodape = (l) => BOTOES.filter(([acao]) => l.acoes[acao])
    .map(([acao, aviso, icone, texto], i) => {
        const bloqueio = avisoPermissao(aviso);
        return `<button type="button" class="btn ${i === 0 ? "btn-primary" : "btn-light border"}" data-acao-lancamento="${acao}" data-codigo="${l.id}"
            ${bloqueio ? `data-sem-permissao="${escapar(bloqueio)}"` : ""}><i class="fas ${icone} mr-1"></i>${texto}</button>`;
    }).join("");

/** consultar(endpoint) → { ok, status, dados, mensagem }. */
export function criarPrevia({ consultar }) {
    return criarPainelDetalhe({
        chave: "controle_sucata",
        carregar: async (id) => {
            const r = await consultar(`/controle_sucata/${encodeURIComponent(id)}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (d) => {
            const l = d.lancamento;
            const vencimentoAlterado = l.vencimento_alterado && l.vencimento_original && l.vencimento_alterado !== l.vencimento_original;
            return {
                titulo: `${escapar(l.tipo_documento_nome)} ${seloAceite(l)}`,
                subtitulo: `${escapar(l.cliente_nome || "")} · ${escapar(l.movimento_nome)}`,
                corpo: [
                    bloco("Lançamento", [
                        linha("Quantidade", quantidadeComSinal(l)), linha("Valor", valorComSinal(l)),
                        linha("Cotação", l.valor_cotacao ? `${moeda(l.valor_cotacao)}${l.utilizar_cotacao ? "" : " (não usada no valor)"}` : ""),
                        linha("Saldo após (qtd.)", l.saldo !== undefined ? saldoFormatado(l.saldo) : ""),
                        linha("Vencimento", dataBr(l.vencimento)), linha("Vencimento original", vencimentoAlterado ? dataBr(l.vencimento_original) : ""),
                        linha("Data do lançamento", dataBr(l.data_lancamento)), linha("Data do faturamento", dataBr(l.data_faturamento)),
                        linha("Cliente", escapar(l.cliente_texto)), linha("Vendedor", escapar(l.vendedor ? `${l.vendedor} - ${l.vendedor_nome || ""}` : "")),
                        linha("Empresa", escapar(l.empresa ? `${l.empresa} - ${l.empresa_nome || ""}` : "")), linha("Descrição", escapar(l.descricao)),
                        linha("Lançado por", escapar(l.usuario ? `${l.usuario} - ${l.usuario_nome || ""}` : "")), linha("Em", escapar(dataBr(l.data_hora))),
                        linha("Código", escapar(l.id)),
                    ].join("")),
                    bloco(`Itens (${d.itens.length})`, itens(d)),
                    bloco("Faturamento", d.faturamento ? nota(d.faturamento) : ""),
                    bloco(`Faturamentos referenciados (${d.referenciados.length})`, d.referenciados.length ? d.referenciados.map(nota).join("") : ""),
                    bloco("Financeiro (contas a pagar/receber)", titulos(d)),
                    bloco("Observação", l.observacao ? `<div class="small" style="white-space:pre-line">${escapar(l.observacao)}</div>` : ""),
                    blocoHistorico({ endpoint: "/log_alteracao/", parametros: { tabela: "lancamento_sucata", registro_id: l.id } }),
                ].join(""),
                rodape: rodape(l),
            };
        },
    });
}
