import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { API, ROTA, itensMenu, mesBr, selo, prazo, corPrazo } from "./acoes.js";
import { registros } from "./listagem.js";

/* Prévia da guia na listagem (GET /contador_guia/:id). */

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const secao = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const linkGuia = (codigo) => (codigo ? `<a href="${base()}/${ROTA}/view/${encodeURIComponent(codigo)}">Guia ${escapar(codigo)}</a>` : "");

function desenhar(g) {
    registros.set(String(g.codigo), g);
    return {
        titulo: escapar(g.nome), subtitulo: escapar(g.empresa),
        corpo: [
            secao("Guia", [linha("Mês", mesBr(g.competencia)), linha("Vencimento", `${dataBr(g.vencimento)}${prazo(g) ? `<br><span class="${corPrazo(g)}">${prazo(g)}</span>` : ""}`), linha("Valor", `<b>${moeda(g.valor)}</b>`), linha("Situação", selo(g))].join("")),
            secao("Pagamento", [linha("Conta a pagar", g.titulo ? `<a href="${base()}/financial/payments/view/${encodeURIComponent(g.titulo.codigo)}">${escapar(g.titulo.codigo)}</a>` : ""), linha("Paga em", dataBr(g.data_pagamento)), linha("Código de barras", g.linha_digitavel ? `<span style="word-break:break-word">${escapar(g.linha_digitavel)}</span>` : "")].join("")),
            secao("Envio", [linha("Enviada por", escapar(g.enviada_por)), linha("Em", dataBr(g.enviada_em)), linha("Arquivo", g.arquivo ? `<span style="word-break:break-word">${escapar(g.arquivo.nome)}</span>` : ""), linha("Corrige", linkGuia(g.substitui)), linha("Corrigida por", linkGuia(g.substituida_por)), linha("Motivo do cancelamento", escapar(g.motivo)), linha("Observação", escapar(g.observacao))].join("")),
        ].join(""),
        rodape: rodapePrevia({ abrir: `${base()}/${ROTA}/view/${encodeURIComponent(g.codigo)}`, rotuloAbrir: "Abrir guia", menu: itensMenu(g) }),
    };
}

export const criarPrevia = () => criarPainelDetalhe({
    chave: "contador_guia",
    carregar: async (codigo) => {
        const r = await api_requisicao("GET", `${API}/${encodeURIComponent(codigo)}`);
        if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
        return r.dados;
    },
    desenhar,
});
