import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { rodapePrevia, escapar, moeda, qtd, dataBr, base } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { registros, seloSituacao } from "./listagem.js";

/* Prévia do bem na listagem (GET /contabil_ciap/:id): crédito, nota de compra e as parcelas mais próximas. */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const mesBr = (c) => (c ? c.split("-").reverse().join("/") : "");

/** Seis parcelas a partir da primeira ainda não usada do mês atual em diante (ou as últimas). */
function proximas(d) {
    const parcelas = d.parcelas.filter((p) => !p.baixa);
    const mes = new Date().toLocaleDateString("sv-SE").slice(0, 7);
    let i = parcelas.findIndex((p) => !p.usada && p.competencia >= mes);
    if (i < 0) i = Math.max(0, parcelas.length - 6);
    return parcelas.slice(Math.max(0, i - 1), Math.max(0, i - 1) + 6);
}

function desenhar(d) {
    registros.set(String(d.codigo), { ...(registros.get(String(d.codigo)) || {}), ...d });
    const parcelas = proximas(d);
    const url = `${base()}/accounting/ciap`;
    return {
        titulo: escapar(d.produto_nome),
        subtitulo: `${escapar(d.codigo_bem)} · ${seloSituacao(d)}`,
        corpo: [
            d.avisos.map((a) => `<div class="alert alert-warning py-2 small mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(a)}</div>`).join(""),
            bloco("Crédito do ICMS", [
                linha("ICMS da nota", moeda(d.valor_icms)),
                d.valor_difal ? linha("Diferencial de alíquota", moeda(d.valor_difal)) : "",
                linha("Total a creditar", `<b>${moeda(d.valor_total)}</b>`),
                linha("Parcelas usadas em SPED", `${d.usadas} de ${d.total_parcelas}`),
                linha("Saldo a apropriar", `<b>${moeda(d.saldo)}</b>`),
                d.baixa ? linha("Baixa", `${escapar(d.baixa.tipo_nome)} em ${dataBr(d.baixa.data)}${d.baixa.numero_nf ? `, NF ${d.baixa.numero_nf}` : ""}`) : "",
            ].join("")),
            bloco("Nota de compra", [
                linha("Empresa", escapar(d.empresa)),
                linha("Nota", `NF ${escapar(d.numero_nf)}, item ${escapar(d.item)}`),
                linha("Fornecedor", escapar(d.fornecedor_nome)),
                linha("Emissão", dataBr(d.data_emissao)),
                linha("Entrada", dataBr(d.data_entrada)),
                linha("Quantidade", `${qtd(d.quantidade)} ${escapar(d.unidade)}`),
            ].join("")),
            bloco("Classificação", [
                linha("Plano financeiro", d.plano ? escapar(`${d.plano} - ${d.plano_nome}`) : "Não informado"),
                linha("Centro de custo", d.centro ? escapar(`${d.centro} - ${d.centro_nome}`) : "Não informado"),
            ].join("")),
            bloco("Parcelas", parcelas.length
                ? parcelas.map((p) => linha(`${p.numero}ª · ${mesBr(p.competencia)}`, `${moeda(p.valor)}${p.usada ? ' <span class="badge badge-success">Usada</span>' : ""}`)).join("")
                    + `<p class="small text-muted mb-0 mt-1">Abra o cadastro para ver todas as ${d.parcelas.filter((p) => !p.baixa).length} parcelas.</p>`
                : '<p class="small text-muted mb-0">Parcelas ainda não geradas.</p>'),
        ].join(""),
        rodape: rodapePrevia({ abrir: `${url}/view/${encodeURIComponent(d.codigo)}`, editar: linkPermitido(`${url}/edit/${encodeURIComponent(d.codigo)}`, "alterar"), menu: itensMenu(d) }),
    };
}

export const criarPrevia = () => criarPainelDetalhe({
    chave: "contabil_ciap",
    carregar: async (codigo) => {
        const r = await api_requisicao("GET", `/contabil_ciap/${encodeURIComponent(codigo)}`);
        if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
        return r.dados;
    },
    desenhar,
});
