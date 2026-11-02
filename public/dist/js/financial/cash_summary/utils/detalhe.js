import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";
import { seloSituacao, dataHora, htmlSaldos } from "./comum.js";

/*
 * Prévia da sessão de caixa no Resumo de caixa/balcão (painel lateral, helpers/painel_detalhe.js), com
 * GET /caixa_balcao/:id/resumo: saldos (cadeado sem permissão), movimento, transferências, encerramento e ações.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/caixa_balcao/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const qtd = (n, um, varios) => `${Number(n || 0).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;

export function desenharResumo(s) {
    lembrar({ codigo: s.codigo, caixa_nome: s.caixa_nome, operador_nome: s.operador_nome, situacao: s.situacao, saldos: s.saldos, operador: s.operador });
    const c = s.contagens || {};
    const t = s.transferencias || {};
    const e = s.encerramento;
    const titulo = escapar(s.caixa_nome || `Caixa ${s.caixa}`);
    const subtitulo = `Sessão ${escapar(s.codigo)} · ${escapar(s.operador_nome || "")} · ${seloSituacao(s.situacao)}`;
    const corpo = `
        <section class="pd-secao">
            <h3>Saldos</h3>
            ${htmlSaldos(s.saldos, s.saldo_total, { transferido: s.transferido_encerramento, antes: s.dinheiro_antes_encerramento })}
        </section>
        <section class="pd-secao">
            <h3>Período</h3>
            ${linha("Abertura", dataHora(s.data_abertura, s.hora_abertura))}
            ${linha("Fechamento", (s.situacao !== "A" && dataHora(s.data_fechamento, s.hora_fechamento)) || '<span class="text-muted">em aberto</span>')}
            ${linha("Encerramento", dataHora(s.data_encerramento, s.hora_encerramento))}
        </section>
        <section class="pd-secao">
            <h3>Movimento</h3>
            ${linha("Recebimentos", `${qtd(c.recebimentos, "título", "títulos")} · ${moeda(c.recebimentos_valor)}`)}
            ${linha("Pagamentos", `${qtd(c.pagamentos, "título", "títulos")} · ${moeda(c.pagamentos_valor)}`)}
            ${linha("Faturamentos", `${qtd(c.faturamentos, "nota", "notas")} · ${moeda(c.faturamentos_valor)}`)}
            ${linha("Lançamentos", qtd(c.lancamentos, "lançamento", "lançamentos"))}
            ${Number(c.saldo_a_prazo) ? linha("A prazo (em aberto)", moeda(c.saldo_a_prazo)) : ""}
            ${Number(t.entrada) || Number(t.saida) ? linha("Transferências", `entrada ${moeda(t.entrada)} · saída ${moeda(t.saida)}`) : ""}
        </section>
        ${e ? `<section class="pd-secao">
            <h3>Encerramento</h3>
            ${linha("Conta", escapar(e.conta_nome || e.conta))}
            ${linha("Valor transferido", moeda(e.valor))}
            ${linha("Data", dataBr(e.data))}
            ${e.historico ? `<div class="small text-muted" style="white-space:pre-line">${escapar(e.historico)}</div>` : ""}
        </section>` : ""}`;
    const rodape = rodapePrevia({
        abrir: `${base()}/financial/cash_summary/view/${encodeURIComponent(s.codigo)}`,
        rotuloAbrir: "Abrir caixa",
        menu: itensMenu(s, s.acoes || {}),
    });
    return { titulo, subtitulo, corpo, rodape };
}
