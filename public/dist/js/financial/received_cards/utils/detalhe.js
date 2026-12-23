import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { blocoHistorico } from "../../../helpers/historico.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";
import { seloSituacao } from "./situacao.js";

/*
 * Prévia do lançamento de cartão (GET /cartoes_recebidos/:codigo): situação, valores, datas, identificação, conciliação
 * (lançamento na conta e título da taxa), títulos a receber de origem e histórico. No rodapé, o menu "Mais ações".
 */

const secao = (titulo, corpo) => `<div class="pd-secao"><h3>${titulo}</h3>${corpo}</div>`;
const linha = (rotulo, texto) => `<div class="pd-linha"><span>${rotulo}</span><span>${texto || "—"}</span></div>`;
const percentual = (v) => `${(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}%`;

function titulosOrigem(c) {
    const lista = c.lista_titulos || [];
    if (!lista.length) return `<p class="pd-bloqueado mb-0">${c.manual ? "Lançamento feito à mão: não tem título a receber." : "Nenhum título encontrado."}</p>`;
    return lista.map((t) => `<div class="pd-linha pd-linha-item">
        <span><a ${linkPermitido(`${base()}/financial/receipts/view/${encodeURIComponent(t.titulo)}`, "receber")} title="Abrir o título ${t.titulo}">${escapar(t.documento) || `Título ${t.titulo}`}</a>
            <span class="d-block small text-muted">${[t.cliente ? `${t.cliente} - ${escapar(t.cliente_nome)}` : "", t.filial ? `empresa ${t.filial}` : "", t.vencimento ? `vence ${dataBr(t.vencimento)}` : "", t.data_pgto ? `pago ${dataBr(t.data_pgto)}` : ""].filter(Boolean).join(" · ")}</span></span>
        <span>${moeda(t.valor)}</span></div>`).join("");
}

function desenhar(c) {
    const conciliacao = c.conciliacao ? secao("Conciliação", [
        linha("Conciliado em", dataBr(c.conciliacao)),
        linha("Lançamento na conta", c.mvto_din ? String(c.mvto_din) : ""),
        c.mvto_jur ? linha("Título a pagar da taxa", String(c.mvto_jur)) : "",
        c.conciliado_xkey ? linha("Feita por", "MaestriaTech Conciliação") : "",
    ].join("")) : "";
    return {
        titulo: escapar(c.cartao_nome || `Cartão ${c.cartao}`),
        subtitulo: `Lançamento ${c.codigo} · conta ${c.conta} - ${escapar(c.conta_nome)}`,
        corpo: `
            ${secao("Situação", `${seloSituacao(c)}${c.manual ? ' <span class="badge badge-light border">Lançado à mão</span>' : ""}${c.antecipacao ? ` <span class="badge badge-light border">Antecipação nº ${c.antecipacao}</span>` : ""}`)}
            ${secao("Valores", `<div class="pd-indicadores">
                <div class="pd-indicador"><small>Valor bruto</small><strong>${moeda(c.bruto)}</strong></div>
                <div class="pd-indicador"><small>Valor líquido</small><strong>${moeda(c.liquido)}</strong></div></div>
                <div class="mt-2">${linha("Taxa", `${percentual(c.taxa)} = ${moeda(c.valor_taxa)}`)}</div>`)}
            ${secao("Lançamento", [
        linha("Lançado em", dataBr(c.lancamento)), linha("Crédito em", dataBr(c.credito)),
        linha("Tipo", `${escapar(c.tipo_cartao_texto)}${c.parcela ? ` · parcela ${c.parcela}` : ""}`),
        linha("NSU", escapar(c.nsu)), linha("Autorização", escapar(c.autorizacao)),
        c.controle ? linha("Controle", escapar(c.controle)) : "", c.historico ? linha("Histórico", escapar(c.historico)) : "",
    ].join(""))}
            ${conciliacao}
            ${secao("Títulos a receber de origem", titulosOrigem(c))}
            ${blocoHistorico({ endpoint: `/cartoes_recebidos/${c.codigo}/historico` })}`,
        rodape: `<div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${menuAcoes(c, { previa: true })}</div></div>`,
    };
}

/** Cria o painel da prévia. modo: "movimento" ou "conciliar" (cada tela lembra o seu último registro). */
export function criarPrevia(modo) {
    return criarPainelDetalhe({
        chave: `cartoes_recebidos_${modo}`,
        carregar: async (codigo) => {
            const r = await api_requisicao("GET", `/cartoes_recebidos/${codigo}`);
            if (!r.ok) throw r;
            return r.dados;
        },
        desenhar,
    });
}
