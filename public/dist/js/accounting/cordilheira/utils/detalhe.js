import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { API, itensMenu, periodo, lancamentos, motivoSemArquivo } from "./acoes.js";
import { registros, seloSituacao } from "./listagem.js";

/* Prévia do lote na listagem (GET /contabil_cordilheira/:id). Os blocos e os avisos também montam a página do lote. */

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
export const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const quem = (data, nome) => (data ? `${dataBr(data)}${nome ? `, ${escapar(nome)}` : ""}` : "");

/** Blocos [título, html] do resumo de um lote. */
export const blocosResumo = (d) => [
    ["Lançamentos", linha("Período", periodo(d)) + linha("Quantidade", d.qtd_lancamentos.toLocaleString("pt-BR")) + linha("Total", `<b>${moeda(d.total)}</b>`)],
    ["Arquivo", linha("Nome", `<span class="text-break">${escapar(d.arquivo)}</span>`) + linha("Gerado", quem(d.data_geracao, d.responsavel)) + linha("Encerrado", quem(d.data_encerramento, d.encerrado_por))],
];

/** O que o usuário precisa saber antes de usar o lote. */
export function avisosDoLote(d) {
    const avisos = [];
    if (d.alterados_depois) {
        avisos.push(["warning", "fa-exclamation-triangle", `${lancamentos(d.alterados_depois)} ${d.alterados_depois === 1 ? "foi alterado ou excluído" : "foram alterados ou excluídos"} depois do envio. O arquivo e o total mostram o que foi enviado; ajuste no Cordilheira o que mudou.`]);
    }
    if (!d.tem_arquivo) avisos.push(["info", "fa-info-circle", motivoSemArquivo(d)]);
    return avisos.map(([cor, icone, texto]) => `<div class="alert alert-${cor} py-2"><i class="fas ${icone} mr-1"></i>${texto}</div>`).join("");
}

function desenhar(d) {
    registros.set(String(d.codigo), { ...(registros.get(String(d.codigo)) || {}), ...d });
    return {
        titulo: `Lote ${d.codigo}`,
        subtitulo: `${escapar(d.empresa_texto)} · ${seloSituacao(d)}`,
        corpo: avisosDoLote(d) + blocosResumo(d).map(([t, html]) => bloco(t, html)).join(""),
        rodape: rodapePrevia({ abrir: `${base()}/accounting/cordilheira/view/${encodeURIComponent(d.codigo)}`, rotuloAbrir: "Abrir lote", menu: itensMenu(d) }),
    };
}

export const criarPrevia = () => criarPainelDetalhe({
    chave: "contabil_cordilheira",
    carregar: async (codigo) => {
        const r = await api_requisicao("GET", `${API}/${encodeURIComponent(codigo)}`);
        if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
        return r.dados;
    },
    desenhar,
});
