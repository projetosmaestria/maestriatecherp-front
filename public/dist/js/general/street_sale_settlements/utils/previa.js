import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";
import { blocoHistorico } from "../../../helpers/historico.js";
import { seloSituacao } from "./listagem.js";
import { botoesAcoes } from "./acoes.js";

/*
 * Prévia do acerto (GET /acerto_ambulante/:id): totais, produtos vendidos, despesas lançadas e as ações da situação.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const nq = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "acerto_ambulante",
        carregar: async (codigo) => {
            const r = await consultarApi(`/acerto_ambulante/${encodeURIComponent(codigo)}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (a) => {
            const vendidos = a.produtos.filter((p) => p.total > 0);
            const lancadas = a.despesas.filter((d) => d.valor > 0);
            return {
                titulo: `Acerto ${escapar(a.codigo)} ${seloSituacao(a)}`,
                subtitulo: `${escapar(a.vendedor_nome || "")} · ${escapar(a.setor_nome || "")}`,
                corpo: [
                    bloco("Acerto", [
                        linha("Data", dataBr(a.data)), linha("Finalizado em", a.finalizado_em ? dataBr(a.finalizado_em) : ""), linha("Faturado em", a.faturado_em ? dataBr(a.faturado_em) : ""),
                        linha("Total de produtos", moeda(a.total_produtos)), linha("Descontos", moeda(a.total_descontos)), linha("Total líquido", moeda(a.total_liquido)),
                        linha("Outros dados", moeda(a.total_outros)), linha("<b>Saldo final</b>", `<b>${moeda(a.saldo_final)}</b>`),
                    ].join("")),
                    bloco(`Produtos vendidos (${vendidos.length})`, vendidos.slice(0, 15).map((p) => `<div class="pd-linha small"><span>${escapar(p.produto)} ${escapar(p.descricao)} <span class="text-muted">× ${nq(p.quantidade)}</span></span><span>${moeda(p.total)}</span></div>`).join("")
                        + (vendidos.length > 15 ? `<div class="small text-muted">e mais ${vendidos.length - 15}</div>` : "")),
                    bloco("Outros dados", lancadas.map((d) => linha(`${escapar(d.descricao)} (${d.sinal === "N" ? "−" : "+"})`, moeda(d.valor))).join("")),
                    bloco("Observações", a.observacao ? `<div class="small" style="white-space:pre-line">${escapar(a.observacao)}</div>` : ""),
                    blocoHistorico({ endpoint: "/log_alteracao/", parametros: { tabela: "acerto_venda_ambulante", registro_id: a.codigo } }),
                ].join(""),
                rodape: `<a href="${base()}/general/street_sale_settlements/edit/${a.codigo}" class="btn btn-primary"><i class="fas fa-pen mr-1"></i>${a.acoes.alterar ? "Alterar" : "Abrir"}</a>${botoesAcoes(a)}`,
            };
        },
    });
}
