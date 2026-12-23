import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { rodapePrevia, escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { itensMenu, mesBr } from "./acoes.js";
import { registros, seloSituacao } from "./listagem.js";

/* Prévia do lançamento na listagem (GET /contabil_icms_rs/:id). */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function desenhar(d) {
    registros.set(String(d.codigo), { ...(registros.get(String(d.codigo)) || {}), ...d });
    const importacao = d.tipo === "IMPORTACAO";
    return {
        titulo: `NF ${escapar(d.numero || d.nota)}`,
        subtitulo: `${escapar(d.tipo_nome)} · ${seloSituacao(d)}`,
        corpo: [
            d.transmitidos.length ? `<div class="alert alert-warning py-2">SPED Fiscal já transmitido: ${escapar(d.transmitidos.map(mesBr).join(", "))}. Mudar o lançamento pede o arquivo substituto.</div>` : "",
            bloco("Imposto", [
                linha(`Débito em ${escapar(mesBr(d.mes_debito))}`, `<b>${moeda(d.debito)}</b>`),
                linha(d.mes_credito ? `Crédito em ${escapar(mesBr(d.mes_credito))}` : "Crédito", d.mes_credito ? `<b>${moeda(d.credito)}</b>` : "Sem crédito"),
            ].join("")),
            importacao ? bloco("Importação", [
                linha("Desembaraço", dataBr(d.desembaraco)), linha("Pagamento", escapar(d.forma_nome)),
                d.guia_numero ? linha(escapar(d.guia_tipo_nome), escapar(d.guia_numero)) + linha("Guia paga", `${moeda(d.guia_valor)} em ${dataBr(d.guia_pagamento)}`) : "",
                linha("Autorização", escapar(d.autorizacao || "")),
            ].join("")) : "",
            bloco("Nota", [
                linha("Fornecedor", `${escapar(d.participante)}${d.uf ? ` (${escapar(d.uf)})` : ""}`), linha("Entrada", dataBr(d.entrada)), linha("Emissão", dataBr(d.emissao)), linha("Total", moeda(d.total_nota)), linha("Empresa", escapar(d.empresa)),
            ].join("")),
            bloco(`Itens (${d.itens.length})`, d.itens.slice(0, 8).map((i) => linha(escapar(i.produto_nome), moeda(i.valor_debito))).join("") + (d.itens.length > 8 ? `<div class="grid-subtitulo">e mais ${d.itens.length - 8}</div>` : "")),
            bloco("Observação", escapar(d.observacao)),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/accounting/icms_rs/view/${encodeURIComponent(d.codigo)}`, rotuloAbrir: "Abrir lançamento",
            editar: linkPermitido(`${base()}/accounting/icms_rs/edit/${encodeURIComponent(d.codigo)}`, "alterar"), menu: itensMenu(d),
        }),
    };
}

export const criarPrevia = () => criarPainelDetalhe({
    chave: "contabil_icms_rs",
    carregar: async (codigo) => {
        const r = await api_requisicao("GET", `/contabil_icms_rs/${encodeURIComponent(codigo)}`);
        if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
        return r.dados;
    },
    desenhar,
});
