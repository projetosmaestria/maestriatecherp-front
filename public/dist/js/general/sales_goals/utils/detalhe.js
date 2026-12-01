import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, moeda } from "./listagem.js";

/*
 * Prévia da meta de vendas na listagem (GET /meta_venda/:id): período, empresa, cálculo, vendedores e departamentos
 * com o valor e as transações, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const MAX_ITENS = 12;

function itens(lista, comValor) {
    if (!lista.length) return "";
    const linhas = lista.slice(0, MAX_ITENS).map((x) => linha(`<span class="pd-itens">${escapar(`${x.codigo} - ${x.nome}`)}</span>`, comValor ? escapar(moeda(x.valor)) : escapar(x.detalhe || ""))).join("");
    return linhas + (lista.length > MAX_ITENS ? `<div class="small text-muted">e mais ${lista.length - MAX_ITENS}</div>` : "");
}

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const sn = (v) => (v === "S" ? "Sim" : "Não");
    return {
        titulo: escapar(d.descricao || "(sem descrição)"),
        subtitulo: `Meta ${d.codigo} · ${escapar(d.periodo.texto)} · ${d.ativo === "N" ? "Inativa" : "Ativa"}`,
        corpo: [
            bloco("Meta", [
                linha("Empresa", escapar(d.texto_empresa)), linha("Total dos vendedores", escapar(moeda(d.total_vendedores))),
                d.departamentos.length ? linha("Total dos departamentos", escapar(moeda(d.total_departamentos))) : "",
                linha("Considera impostos", sn(d.considerar_impostos)), linha("Considera devoluções", sn(d.considerar_devolucoes)), linha("Considera fretes", sn(d.considerar_fretes)),
            ].join("")),
            bloco(`Vendedores (${d.vendedores.length})`, itens(d.vendedores, true)),
            bloco(`Departamentos (${d.departamentos.length})`, itens(d.departamentos, true)),
            bloco("Transações", d.transacoes.length ? itens(d.transacoes, false) : '<p class="small mb-0">Todas as transações contam.</p>'),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/sales_goals/view/${d.codigo}`, rotuloAbrir: "Abrir meta",
            editar: linkPermitido(`${base()}/general/sales_goals/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "metas_vendas",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/meta_venda/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
