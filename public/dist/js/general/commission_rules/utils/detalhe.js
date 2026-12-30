import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { linhaItensOcultos } from "../../../helpers/itens_ocultos.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloPrioridade, textoComissao } from "./listagem.js";

/*
 * Prévia da regra de comissão na listagem (GET /regra_comissao/:id): comissão, cálculo, faixas, cada lista de
 * aplicação com os itens e as condições, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MAX_ITENS = 8;

/** Texto de uma dimensão: "Geral", "Condicional" ou a lista ("Clientes" + os primeiros itens). */
export function textoDimensao(dim, a, aplicacoes) {
    if (a.tipo !== "E") return escapar(aplicacoes[a.tipo] || a.tipo);
    const lista = dim.listas[a.lista] || Object.values(dim.listas)[0];
    const nomes = a.itens.slice(0, MAX_ITENS).map((x) => escapar(`${x.codigo} - ${x.nome}`)).join("<br>");
    const resto = a.itens.length > MAX_ITENS ? `<br><small class="text-muted">e mais ${a.itens.length - MAX_ITENS}</small>` : "";
    return `<b>${escapar(lista.rotulo)}</b><br><span class="pd-itens">${nomes}</span>${resto}${linhaItensOcultos(Number(a.ocultas) || 0, dim.chave)}`;
}

function desenhar(d, meta) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const sn = (v) => (v === "S" ? "Sim" : "Não");
    const dims = meta.dimensoes.map((dim) => linha(escapar(dim.rotulo), textoDimensao(dim, d.aplicacao[dim.chave], meta.aplicacoes))).join("");
    return {
        titulo: `${seloPrioridade(d.prioridade)} ${escapar(d.descricao || "(sem descrição)")}`,
        subtitulo: `Regra ${d.codigo} · ${escapar(textoComissao(d))}`,
        corpo: [
            bloco("Cálculo", [
                linha("Comissão", escapar(textoComissao(d))), linha("Incidência na base", `${num(d.incidencia)}%`),
                d.usar_lbv === "S" ? linha("LBV base p/ a variação", `${num(d.lbv_base)}%`) : "", linha("Limita o teto", sn(d.limitar_teto)),
                linha("Venda compartilhada", d.venda_compartilhada === "C" ? (d.base_compartilhada === "R" ? "Sim, replica a base" : "Sim, divide a base") : "Não"),
                linha("Com indicação", sn(d.indicacao)), linha("Gera crédito ao cliente", sn(d.gerar_credito)), linha("Desconta o ICMS da base", sn(d.descontar_icms_base)),
            ].join("")),
            d.faixa_valor === "S" ? bloco("Faixas de valor", d.faixas.map((f) => linha(`Até R$ ${num(f.ate)}`, `${num(f.percentual)}%`)).join("")) : "",
            bloco("Aplicação", dims),
            bloco("Condições", d.texto_condicoes.length ? d.texto_condicoes.map((t) => `<div class="small">${escapar(t)}</div>`).join("") : '<p class="small mb-0">Sem condições de rentabilidade, desconto, ICMS ou prazo.</p>'),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/commission_rules/view/${d.codigo}`, rotuloAbrir: "Abrir regra",
            editar: linkPermitido(`${base()}/general/commission_rules/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

/** meta() devolve o GET /regra_comissao/filtros (dimensões e rótulos das aplicações). */
export function criarPrevia(meta) {
    return criarPainelDetalhe({
        chave: "regras_comissao",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/regra_comissao/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (d) => desenhar(d, meta()),
    });
}
