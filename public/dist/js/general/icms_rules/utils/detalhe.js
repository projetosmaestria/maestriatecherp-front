import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { linhaOcultas } from "../../../helpers/transacoes_ocultas.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloPrioridade } from "./listagem.js";

/*
 * Prévia da regra de ICMS na listagem (GET /regra_icms/:id): ICMS, ICMS/ST, DIFAL e a aplicação (emitente,
 * destinatário, UFs e cidades, transações, produtos e CNAEs), sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const MAX_ITENS = 8;

/** Lista de itens: os primeiros e "e mais N". */
export function textoItens(itens) {
    const nomes = itens.slice(0, MAX_ITENS).map((x) => escapar(`${x.codigo} - ${x.nome}${x.detalhe ? ` (${x.detalhe})` : ""}`)).join("<br>");
    const resto = itens.length > MAX_ITENS ? `<br><small class="text-muted">e mais ${itens.length - MAX_ITENS}</small>` : "";
    return `<span class="pd-itens">${nomes}</span>${resto}`;
}

/** Produtos da regra em HTML: aplicação + lista ou condições. */
function textoProdutos(p, tela) {
    if (p.tipo === "E") return `<b>Específica por ${escapar(((tela.listas_produto || {})[p.lista] || "").toLowerCase())}</b><br>${textoItens(p.itens)}`;
    if (p.tipo !== "C") return "Todos";
    const c = p.condicional;
    const n = c.nomes || {};
    const filtros = [["grupo", "Grupo"], ["subgrupo", "Subgrupo"], ["marca", "Marca"], ["classificacao_fiscal", "Classif. fiscal"]]
        .filter(([k]) => c[k]).map(([k, r]) => `${r}: ${escapar(`${c[k]} - ${n[k] || ""}`)}`);
    const tipos = (tela.tipos_produto || []).filter((_, i) => c.tipos[i]).map(escapar);
    return `<b>Condicional</b><br>${filtros.join("<br>") || "Todos os grupos e marcas"}<br><small>Tipos: ${tipos.join(", ")}</small>`;
}

function desenhar(d, tela) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const tx = d.textos;
    const i = d.icms;
    const st = d.st;
    const sn = (v) => (v === "S" ? "Sim" : "Não");
    const comSt = Number(st.aliquota) > 0 || Number(st.mva) > 0;
    return {
        titulo: `${seloPrioridade(d.prioridade)} ${escapar(d.descricao || "(sem descrição)")}`,
        subtitulo: `Regra ${d.codigo} · ${escapar(tx.operacao)} · CST ${escapar(i.tratamento)}`,
        corpo: [
            d.sem_uf ? '<p class="small text-warning mb-2"><b>Sem UF gravada:</b> esta regra não entra no cálculo. Abra e salve com as UFs para ela valer.</p>' : "",
            bloco("ICMS", [
                linha("Tratamento", escapar(`${i.tratamento} - ${tx.icms.rotulo}`)),
                linha("Alíquota", i.mensal === "S" ? "ICMS mensal do Simples" : `${num(i.aliquota)}%`), linha("Incidência", `${num(i.incidencia)}%`),
                Number(i.recolhido) ? linha("Recolhido", `${num(i.recolhido)}%`) : "", Number(i.diferimento) ? linha("Diferimento", `${num(i.diferimento)}%`) : "",
                Number(i.monofasico) ? linha("Monofásico", `R$ ${num(i.monofasico, 4)} por unidade`) : "",
                linha("Credita o ICMS", sn(i.creditar)), i.desoneracao === "S" ? linha("Desoneração", "Sim") : "",
            ].join("")),
            comSt ? bloco("ICMS/ST", [
                linha("Alíquota / incidência", `${num(st.aliquota)}% sobre ${num(st.incidencia)}%`),
                linha("M.V.A.", `${num(st.mva)}% (${escapar(((tela.aplicacoes_mva || {})[st.aplicacao_mva] || "").toLowerCase())})`),
                linha("Cálculo", escapar((tela.calculos_st || {})[st.calculo] || "")), linha("Base", escapar((tela.bases_st || {})[st.base] || st.base)),
                Number(d.presumido.aliquota) ? linha("Presumido", `${num(d.presumido.aliquota)}% sobre ${num(d.presumido.incidencia)}%`) : "",
            ].join("")) : "",
            d.credito_presumido?.codigo ? bloco("Crédito presumido", linha("Benefício fiscal", `${escapar(d.credito_presumido.codigo)} · ${num(d.credito_presumido.percentual)}%`)) : "",
            d.difal.calcular === "S" ? bloco("DIFAL", linha("Pela alíquota da regra", `${num(d.difal.aliquota)}% · incidência ${num(d.difal.incidencia)}% · ${escapar(((tela.bases_difal || {})[d.difal.base] || "").toLowerCase())}`)) : "",
            bloco("Aplicação", [
                linha("Empresa", escapar(tx.empresa)), linha("Emitente", escapar(tx.emitente)), linha("Destinatário", escapar(tx.destinatario)),
                linha("Origens", d.origens.length ? escapar(d.origens.join(", ")) : "Todas"),
                linha("UFs e cidades", escapar(tx.destino) + (d.localidades.tipo === "E" ? `<br>${textoItens(d.localidades.itens)}` : "")),
                linha("Transações", d.transacoes.tipo === "E" ? textoItens(d.transacoes.itens) + linhaOcultas(Number(d.transacoes.ocultas) || 0, d.transacoes.itens.length > 0) : escapar(tx.transacoes)),
                linha("Produtos", textoProdutos(d.produtos, tela)),
                linha("Atividades (CNAE)", d.atividades.tipo === "E" ? textoItens(d.atividades.itens) : escapar(tx.atividades)),
            ].join("")),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/icms_rules/view/${d.codigo}`, rotuloAbrir: "Abrir regra",
            editar: linkPermitido(`${base()}/general/icms_rules/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

/** meta() devolve o GET /regra_icms/filtros (usa o "tela": listas, MVA, bases e tipos de produto). */
export function criarPrevia(meta) {
    return criarPainelDetalhe({
        chave: "regras_icms",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/regra_icms/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (d) => desenhar(d, (meta() || {}).tela || {}),
    });
}
