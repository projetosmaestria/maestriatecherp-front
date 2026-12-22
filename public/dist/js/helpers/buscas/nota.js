import { abrirBusca } from "../modal_busca.js";

/*
 * Busca de nota fiscal (faturamento) compartilhada do Maestria ERP (modal criado na hora, helpers/modal_busca.js), pela
 * listagem do Gerenciador de faturamentos (GET /faturamentos, com a visibilidade de lá: empresas liberadas e notas de
 * outros vendedores conforme a permissão). Começou em Vendas > Ocorrências de entrega ("Vincular à nota"); toda tela
 * que escolhe uma nota usa este módulo, para o modal ser igual em todo lugar.
 *
 *   buscarNota({ titulo, params, aoSelecionar, aoLimpar, temValor })   abre o modal (notas de saída para cliente por padrão)
 *   configBuscaNota({ titulo, params })   só a configuração, para telas com "campo de busca" próprio
 *   itemNota(r) / textoNota(r)            cartão do resultado e o texto "NF 1234/1 - Cliente" gravado no campo
 * params: filtros do /faturamentos ({ cli_for: "C", ent_sai: "S" } por padrão; ex.: { filial: 1 } só a empresa 1).
 */

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
// Situação da NF-e gravada pelo Maestria ERP (cad_nf.SITUACAO_NFE)
const SITUACOES = { A: ["Autorizada", "success"], C: ["Cancelada", "danger"], D: ["Denegada", "danger"], R: ["Rejeitada", "warning"], P: ["Em processamento", "info"], T: ["Transmitida", "info"] };

export const serieNota = (r) => textoValido(r && r.serie && typeof r.serie === "object" ? (r.serie.serie ?? r.serie.nome) : r && r.serie);
export const textoNota = (r) => `NF ${r.numero_nf}${serieNota(r) ? `/${serieNota(r)}` : ""}${textoValido(r.cli_for_nome) ? ` - ${textoValido(r.cli_for_nome)}` : ""}`;

export function itemNota(r, entrada = false) {
    const situacao = SITUACOES[r.situacao_nfe];
    return {
        codigo: r.codigo,
        titulo: `NF ${r.numero_nf}${serieNota(r) ? ` · série ${serieNota(r)}` : ""}`,
        subtitulo: textoValido(r.cli_for_nome) || "",
        detalhes: [
            { icone: "fa-calendar-alt", texto: dataBr(r.dt_saida_entrada) ? `${entrada ? "entrada" : "saída"} em ${dataBr(r.dt_saida_entrada)}` : "" },
            { icone: "fa-dollar-sign", texto: Number(r.total_nf) ? moeda(r.total_nf) : "" },
            { icone: "fa-shopping-cart", texto: Number(r.pedido) ? `pedido ${r.pedido}` : "" },
            { icone: "fa-building", texto: r.filial ? `empresa ${r.filial}` : "" },
        ],
        selo: situacao ? { texto: situacao[0], cor: situacao[1] } : null,
    };
}

export function configBuscaNota({ titulo = "Selecionar nota fiscal", params = {} } = {}) {
    return {
        titulo,
        endpoint: "/faturamentos",
        params: { cli_for: "C", ent_sai: "S", ...params },
        placeholder: `Número da nota, ${params.cli_for === "F" ? "fornecedor" : "cliente"} ou data (AAAA-MM-DD)`,
        ordem: { campo: "codigo", ordem: "desc" },
        item: (r) => itemNota(r, params.ent_sai === "E"),
    };
}

export function buscarNota({ titulo, params, aoSelecionar, aoLimpar, temValor } = {}) {
    return abrirBusca({ ...configBuscaNota({ titulo, params }), aoSelecionar, aoLimpar, temValor });
}
