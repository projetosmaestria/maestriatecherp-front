import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { API, mesBr } from "../../sped_contributions/utils/formato.js";
import { itensMenu, ROTA } from "./acoes.js";
import { registros } from "./listagem.js";

/* Prévia do lançamento na listagem (GET /contabil_sped_contribuicoes/lancamentos/:id). */

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const secao = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const taxa = (v) => (Number(v) ? `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%` : "");

let tabelas = {};
const nome = (lista, valor) => { const o = (tabelas[lista] || []).find((x) => x.valor === valor); return o ? escapar(o.texto) : ""; };

function desenhar(d) {
    registros.set(String(d.codigo), d);
    return {
        titulo: escapar(d.descricao), subtitulo: escapar(d.tipo_nome),
        corpo: [
            secao("Valores", [linha("Valor", d.valor ? moeda(d.valor) : ""), linha("Parte fora da base", d.valor_excluido ? moeda(d.valor_excluido) : ""), linha(`PIS${taxa(d.aliquota_pis) && ` (${taxa(d.aliquota_pis)})`}`, `<b>${moeda(d.valor_pis)}</b>`), linha(`COFINS${taxa(d.aliquota_cofins) && ` (${taxa(d.aliquota_cofins)})`}`, `<b>${moeda(d.valor_cofins)}</b>`)].join("")),
            secao("Período", [linha("Mês", mesBr(d.competencia)), linha("Repete até", mesBr(d.competencia_fim)), linha("Data", dataBr(d.data_operacao)), linha("Mês do crédito", mesBr(d.competencia_credito)), linha("Mês da aquisição", mesBr(d.mes_aquisicao)), linha("Parcelas", d.parcelas)].join("")),
            secao("Classificação", [linha("CST", escapar(d.cst || "")), linha("Natureza do crédito", escapar(d.natureza_credito_nome)), linha("Natureza da receita", escapar(d.natureza_receita || "")), linha("Acréscimo ou redução", nome("sinais", d.sinal)), linha("Motivo", nome("ajustes", d.codigo_ajuste)), linha("Quem reteve", nome("retencoes", d.natureza_retencao)), linha("Código da receita", escapar(d.codigo_receita || "")),
                linha("Origem da dedução", nome("deducoes", d.origem_deducao)), linha("Forma de uso", nome("formas_uso", d.forma_uso)), linha(d.tipo === "AJUSTE_CONTRIBUICAO" ? "Tipo da contribuição" : "Tipo do crédito", nome(d.tipo === "AJUSTE_CONTRIBUICAO" ? "contribuicoes" : "codigos_credito", d.codigo_apuracao)),
                linha("Tipo do bem", nome("bens", d.bem)), linha("Onde o bem é usado", nome("utilizacoes", d.utilizacao)), linha("Regime cumulativo", d.cumulativo === "S" ? "Sim" : "")].join("")),
            secao("Origem", [linha("Empresa", escapar(d.empresa)), linha(d.participante_tipo === "CLIENTE" ? "Cliente" : "Fornecedor", escapar(d.participante_nome || "")), linha("CNPJ", escapar(d.cnpj || "")), linha("Documento", escapar(d.documento || "")), linha("Conta contábil", escapar(d.conta_nome || "")), linha("Gravado por", `${escapar(d.gravado_por || "")} em ${dataBr(d.gravado_em)}`)].join("")),
        ].join(""),
        rodape: rodapePrevia({ abrir: `${base()}/${ROTA}/view/${encodeURIComponent(d.codigo)}`, rotuloAbrir: "Abrir lançamento", editar: `href="${base()}/${ROTA}/edit/${encodeURIComponent(d.codigo)}"`, menu: itensMenu(d) }),
    };
}

/** listas = GET /contabil_sped_contribuicoes/tabelas, para o nome dos códigos. */
export const criarPrevia = (listas) => { tabelas = listas; return criarPainelDetalhe({
    chave: "contabil_sped_contribuicoes_lancamentos",
    carregar: async (codigo) => {
        const r = await api_requisicao("GET", `${API}/lancamentos/${encodeURIComponent(codigo)}`);
        if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
        return r.dados;
    },
    desenhar,
}); };
