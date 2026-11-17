import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloSituacao, competenciaBr, dataBr } from "./listagem.js";

/*
 * Prévia da fatura na listagem (GET /cartao_corporativo/faturas/:id/resumo + a conferência pelo arquivo do banco):
 * período, vencimento, totais por tipo, título e pagamento, saldo levado e a situação da conferência, sem sair da grid.
 */

const linha = (rotulo, v) => (v === "" || v === null || v === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${v}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const APROVACAO = { A: "aguardando aprovação", P: "pendente na aprovação", R: "reprovado na aprovação", AP: "autorizado", X: "fora da aprovação" };

function desenhar({ f, conf }) {
    const t = f.totais || {};
    const cartao = f.cartao_dados || {};
    const nomeCartao = `${cartao.descricao || "Cartão"}${cartao.final ? ` • ${cartao.final}` : ""}`;
    const registro = { id: f.id, cartao: f.cartao, cartao_nome: nomeCartao, competencia: f.competencia, situacao: f.situacao, titulo: f.titulo };
    if (!registros.has(String(f.id))) registros.set(String(f.id), registro);
    const tit = f.titulo_dados;
    const valorSe = (v, cls = "") => (Number(v) ? `<span class="${cls}">${moeda(v)}</span>` : "");
    const r = conf && conf.resumo;
    const corpo = [
        `<div class="mb-2">${seloSituacao(f.situacao)}</div>`,
        bloco("Fatura", [
            linha("Cartão", `<a href="${base()}/financial/corporate_cards/view/${escapar(f.cartao)}">${escapar(nomeCartao)}</a>`),
            linha("Compras de", `${dataBr(f.inicio)} a ${dataBr(f.fechamento)}`),
            linha("Fechamento", dataBr(f.fechamento)),
            linha("Vencimento", `<b>${dataBr(f.vencimento)}</b>`),
            linha("Lançamentos", String(t.quantidade ?? (f.itens || []).length)),
        ].join("")),
        bloco("Valores", [
            linha("Compras e parcelas", valorSe(t.compras)),
            linha("Saldo anterior", valorSe(t.saldo_anterior)),
            linha("Encargos", valorSe(t.encargos)),
            linha("Tarifas e anuidade", valorSe(t.tarifas)),
            linha("Estornos e créditos", valorSe(t.creditos, "text-success")),
            linha("Total", `<b>${moeda(f.total)}</b>`),
        ].join("")),
        bloco("Pagamento", tit ? [
            linha("Título no contas a pagar", `${escapar(tit.codigo)}${tit.documento ? ` · ${escapar(tit.documento)}` : ""}`),
            tit.aprovacao ? linha("Alçada", escapar(APROVACAO[tit.aprovacao] || tit.aprovacao)) : "",
            linha("Pago", tit.valor_pago ? `<b class="text-success">${moeda(tit.valor_pago)}</b> em ${dataBr(tit.data_pagamento)}` : "Ainda não pago"),
            Number(f.saldo_levado) > 0 ? linha("Saldo levado", `<b class="text-danger">${moeda(f.saldo_levado)}</b>${f.seguinte ? ` para a fatura ${escapar(competenciaBr(f.seguinte.competencia))}` : ""}`) : "",
        ].join("") : `<p class="text-muted small mb-0">${f.situacao === "aberta" ? "O título único no contas a pagar é gerado ao fechar a fatura." : "Fatura sem valor a pagar."}</p>`),
        bloco("Conferência com o arquivo do banco", r
            ? [
                linha("Arquivo", escapar(conf.conferencia.arquivo || conf.conferencia.formato)),
                linha("Conferidos", String(r.conferidas)),
                linha("Só no arquivo", r.so_arquivo ? `<b class="text-warning">${r.so_arquivo}</b>` : "0"),
                linha("Só no sistema", r.so_sistema ? `<b class="text-warning">${r.so_sistema}</b>` : "0"),
                linha("Diferença", Math.abs(r.diferenca) >= 0.005 ? `<b class="text-danger">${moeda(r.diferenca)}</b>` : "nenhuma"),
            ].join("")
            : '<p class="text-muted small mb-0">Ainda não conferida: importe o OFX ou CSV da fatura do banco na tela da fatura.</p>'),
        f.itens_restritos ? '<div class="text-muted small mt-2"><i class="fas fa-lock mr-1"></i>Você vê só os seus lançamentos (1035.10 libera os de todos os portadores).</div>' : "",
    ].join("");
    return {
        titulo: `Fatura ${competenciaBr(f.competencia)}`,
        subtitulo: `${escapar(nomeCartao)} · vence ${dataBr(f.vencimento)}`,
        corpo,
        rodape: rodapePrevia({
            abrir: `${base()}/financial/corporate_card_invoices/view/${f.id}`,
            rotuloAbrir: "Abrir fatura",
            menu: menuAcoes(registro),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "cartoes_corporativos_faturas",
        carregar: async (id) => {
            const [r, c] = await Promise.all([
                api_requisicao("GET", `/cartao_corporativo/faturas/${id}/resumo`),
                api_requisicao("GET", `/cartao_corporativo/faturas/${id}/conferencia`),
            ]);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return { f: r.dados, conf: c.ok ? c.dados : null };
        },
        desenhar,
    });
}
