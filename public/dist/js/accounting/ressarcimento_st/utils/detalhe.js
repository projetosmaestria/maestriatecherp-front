import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { itensMenu, mesBr } from "./acoes.js";
import { registros, seloSituacao } from "./listagem.js";

/* Prévia da apuração na listagem (GET /contabil_ressarcimento_st/:id). Os blocos também montam o resumo da página. */

export const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
export const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

/** Blocos [título, html] do resumo de uma apuração. */
export function blocosResumo(d) {
    const nc = d.nota_credito;
    const conferida = nc && nc.notas.length && Math.abs(nc.diferenca) < 0.01;
    return [
        ["Valor a recuperar", [
            linha("ICMS próprio", moeda(d.valor_icms)),
            linha("ICMS ST", moeda(d.valor_st)),
            linha("Total", `<b>${moeda(d.valor_total)}</b>`),
            d.valor_fcp_st ? linha("FCP ST (fora do total)", moeda(d.valor_fcp_st)) : "",
        ].join("")],
        ["Itens", [
            ...d.situacoes.map((s) => (s.itens ? linha(escapar(s.nome), s.itens) : "")),
            d.compras_pendentes ? linha("Compras a informar", `<b>${d.compras_pendentes}</b>`) : "",
        ].join("") || '<p class="small text-muted mb-0">Nenhuma saída com direito a ressarcimento.</p>'],
        ["Por motivo", d.motivos.map((m) => linha(`${escapar(m.nome)} (${m.itens})`, moeda(m.valor))).join("")],
        // Só empresas do RS: a API confere o valor da nota, a emissão é feita no faturamento
        ["Nota de crédito (CFOP 1.603)", !nc ? "" : (nc.notas.length
            ? linha(`NF ${nc.notas.map(escapar).join(", ")}`, moeda(nc.valor))
                + linha("Conferência", conferida ? '<span class="badge badge-success">Confere com o total</span>' : `<span class="badge badge-warning">Diferença de ${moeda(nc.diferenca)}</span>`)
            : `<p class="small text-muted mb-0">Ainda não emitida no mês. O valor deve ser ${moeda(d.valor_total)}.</p>`)],
        ["Apuração", [
            linha("Forma de cálculo", escapar(d.metodo_nome)),
            linha("Apurada", `${dataBr(d.data_apuracao)}${d.apurado_por ? `, ${escapar(d.apurado_por)}` : ""}`),
            d.data_fechamento ? linha("Fechada", `${dataBr(d.data_fechamento)}${d.fechado_por ? `, ${escapar(d.fechado_por)}` : ""}`) : "",
            linha("Protocolo", escapar(d.protocolo)),
        ].join("")],
    ].filter(([, html]) => html);
}

function desenhar(d) {
    registros.set(String(d.codigo), { ...(registros.get(String(d.codigo)) || {}), ...d });
    return {
        titulo: `Ressarcimento de ST ${escapar(mesBr(d.periodo))}`,
        subtitulo: `${escapar(d.empresa)} · ${seloSituacao(d)}`,
        corpo: blocosResumo(d).map(([t, html]) => bloco(t, html)).join(""),
        rodape: rodapePrevia({ abrir: `${base()}/accounting/ressarcimento_st/view/${encodeURIComponent(d.codigo)}`, rotuloAbrir: "Abrir apuração", menu: itensMenu(d) }),
    };
}

export const criarPrevia = () => criarPainelDetalhe({
    chave: "contabil_ressarcimento_st",
    carregar: async (codigo) => {
        const r = await api_requisicao("GET", `/contabil_ressarcimento_st/${encodeURIComponent(codigo)}`);
        if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
        return r.dados;
    },
    desenhar,
});
