import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, competenciaBr, seloOrigem, textoParcelas } from "./listagem.js";

/*
 * Prévia da compra no cartão corporativo (GET /cartao_corporativo/compras/:id/resumo): valor, parcelas com a fatura,
 * o vencimento e a situação de cada uma, loja, portador, classificação e os comprovantes (prestação de contas), sem sair
 * da grid. Os nomes de plano e centro vêm do catálogo do filtro avançado (opções `plano` e `centro`).
 */

export const nomes = { plano: new Map(), centro: new Map() };
const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

/** Situação de uma parcela (fatura aberta, fechada ou paga). */
export function situacaoParcela(p) {
    if (Number(p.valor_pago) > 0) return '<span class="badge badge-success">Paga</span>';
    if (p.situacao_fatura === "F" || Number(p.agrupado) > 0) return '<span class="badge badge-warning">Fatura fechada</span>';
    return '<span class="badge badge-info">Fatura aberta</span>';
}

/** Lista dos comprovantes com o link para abrir (pelo front, que repassa o arquivo da API). */
export function linksComprovantes(compra, anexos) {
    return (anexos || []).map((a) => `<a href="${base()}/financial/corporate_card_purchases/comprovante/${compra}/${a.id}" target="_blank" rel="noopener"><i class="fas fa-paperclip mr-1"></i>${escapar(a.nome)}</a>`).join("<br>");
}

function desenhar(d) {
    const grid = registros.get(String(d.id)) || {};
    const cartao = d.cartao_dados || {};
    const cartaoNome = grid.cartao_nome || `${cartao.descricao || `Cartão ${d.cartao}`}${cartao.final ? ` • ${cartao.final}` : ""}`;
    if (!registros.has(String(d.id))) registros.set(String(d.id), { id: d.id, cartao: d.cartao, cartao_nome: cartaoNome, descricao: d.descricao, origem: d.origem });
    const r = registros.get(String(d.id));
    const parcelas = (d.parcelas || []).map((p) => `<div class="pd-linha"><span>${p.parcelas > 1 ? `${p.parcela}/${p.parcelas}` : "Única"} · fatura <a href="${base()}/financial/corporate_card_invoices/view/${escapar(p.fatura)}">${competenciaBr(p.competencia)}</a> · vence ${dataBr(p.vencimento)}</span><span>${moeda(p.valor)} ${situacaoParcela(p)}</span></div>`).join("");
    const exige = cartao.comprovante_obrigatorio === "S";
    const semComprovante = !(d.anexos || []).length;
    const corpo = [
        bloco("Compra", [
            linha("Valor", `<b>${moeda(d.valor)}</b> · ${textoParcelas(d.qtd_parcelas)}`),
            linha("Data", dataBr(d.data)),
            linha("Loja", escapar(grid.loja || (d.fornecedor ? `Fornecedor ${d.fornecedor}` : ""))),
            linha("Documento", escapar(d.documento)),
            linha("Origem", seloOrigem(d.origem)),
        ].join("")),
        bloco("Cartão", [
            linha("Cartão", `<a href="${base()}/financial/corporate_cards/view/${escapar(d.cartao)}">${escapar(cartaoNome)}</a>`),
            linha("Portador", escapar(grid.portador_nome || (d.portador ? `Portador ${d.portador}` : "Sem portador"))),
        ].join("")),
        bloco("Parcelas e faturas", parcelas || '<p class="text-muted small mb-0">Sem parcela em fatura.</p>'),
        bloco("Classificação", [
            linha("Plano financeiro", escapar(nomes.plano.get(String(d.plano)) || d.plano || "—")),
            linha("Centro de custo", escapar(nomes.centro.get(String(d.centro)) || d.centro || "")),
            d.projeto ? linha("Projeto", escapar(d.projeto)) : "",
        ].join("")),
        bloco("Comprovantes", semComprovante
            ? `<p class="small mb-0 ${exige ? "text-danger" : "text-muted"}"><i class="fas fa-${exige ? "exclamation-triangle" : "info-circle"} mr-1"></i>${exige ? "O cartão exige comprovante: a fatura não fecha sem ele." : "Nenhum comprovante anexado."}</p>`
            : linksComprovantes(d.id, d.anexos)),
        d.observacao ? bloco("Observação", `<p class="small mb-0">${escapar(d.observacao)}</p>`) : "",
    ].join("");
    return {
        titulo: escapar(d.descricao || `Compra ${d.id}`),
        subtitulo: `Compra ${escapar(d.id)} · ${dataBr(d.data)} · ${moeda(d.valor)}${semComprovante && exige ? ' <span class="badge badge-danger">Sem comprovante</span>' : ""}`,
        corpo,
        rodape: rodapePrevia({
            abrir: `${base()}/financial/corporate_card_purchases/view/${d.id}`,
            rotuloAbrir: "Abrir compra",
            editar: linkPermitido(`${base()}/financial/corporate_card_purchases/edit/${d.id}`, "alterar"),
            menu: menuAcoes(r),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "cartoes_corporativos_compras",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/cartao_corporativo/compras/${id}/resumo`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
