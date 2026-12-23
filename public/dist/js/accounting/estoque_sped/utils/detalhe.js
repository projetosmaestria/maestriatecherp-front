import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { itensMenu, mesBr } from "./acoes.js";
import { registros, seloSituacao } from "./listagem.js";

/* Prévia da apuração na listagem (GET /contabil_estoque_sped/:id). Os blocos também montam o resumo da página. */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
export const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const inteiro = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const quantidade = (g) => `${inteiro(g.itens)}${g.negativos ? ` <span class="text-danger">+ ${inteiro(g.negativos)} ${g.negativos === 1 ? "negativo" : "negativos"}</span>` : ""}`;

/** Blocos [título, html] do resumo de uma apuração. */
export function blocosResumo(d) {
    return [
        ["No arquivo", [
            linha("Saldos", `<b>${inteiro(d.itens)}</b>`),
            d.negativos ? linha("Negativos (ficam de fora)", `<span class="text-danger">${inteiro(d.negativos)}</span>`) : "",
            d.correcoes ? linha("Correções de meses transmitidos", `${inteiro(d.correcoes_incluidas)} de ${inteiro(d.correcoes)}`) : "",
        ].join("")],
        ["Produção do mês", d.leiaute === "SALDOS" ? "" : [
            linha("Ordens no arquivo", `<b>${inteiro(d.producoes)}</b>`),
            d.producoes_fora ? linha("Ordens que ficam de fora", `<span class="text-danger">${inteiro(d.producoes_fora)}</span>`) : "",
            linha("Reclassificações", inteiro(d.reclassificacoes)),
        ].join("")],
        ["Por tipo do item", d.tipos_item.map((g) => linha(`${escapar(g.valor)} ${escapar(g.nome)}`, quantidade(g))).join("")],
        ["Onde está o estoque", d.tipos_estoque.map((g) => linha(escapar(g.nome), quantidade(g))).join("")],
        ["Apuração", [
            linha("Leiaute do bloco K", escapar(d.leiaute_nome)),
            linha("Estoque do dia", dataBr(d.data_estoque)),
            linha("Origem", `${escapar(d.origem_nome)}${d.inventario ? ` (${d.inventario})` : ""}`),
            linha("Apurada", `${dataBr(d.data_apuracao)}${d.apurado_por ? `, ${escapar(d.apurado_por)}` : ""}`),
            d.data_fechamento ? linha("Fechada", `${dataBr(d.data_fechamento)}${d.fechado_por ? `, ${escapar(d.fechado_por)}` : ""}`) : "",
            d.transmitida ? linha("SPED Fiscal", '<span class="badge badge-dark">Transmitido</span>') : "",
        ].join("")],
    ].filter(([, html]) => html);
}

function desenhar(d) {
    registros.set(String(d.codigo), { ...(registros.get(String(d.codigo)) || {}), ...d });
    return {
        titulo: `Estoque do bloco K ${escapar(mesBr(d.periodo))}`,
        subtitulo: `${escapar(d.empresa)} · ${seloSituacao(d)}`,
        corpo: blocosResumo(d).map(([t, html]) => bloco(t, html)).join(""),
        rodape: rodapePrevia({ abrir: `${base()}/accounting/estoque_sped/view/${encodeURIComponent(d.codigo)}`, rotuloAbrir: "Abrir apuração", menu: itensMenu(d) }),
    };
}

export const criarPrevia = () => criarPainelDetalhe({
    chave: "contabil_estoque_sped",
    carregar: async (codigo) => {
        const r = await api_requisicao("GET", `/contabil_estoque_sped/${encodeURIComponent(codigo)}`);
        if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
        return r.dados;
    },
    desenhar,
});
