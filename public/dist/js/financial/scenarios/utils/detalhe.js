import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { selosCenario } from "./listagem.js";

/*
 * Prévia do cenário na listagem (GET /cenario/:id/resumo): dados do cenário, totais previstos no ano, resultado de
 * cada mês e as maiores receitas e despesas, sem sair da grid.
 */

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const sinal = (v) => `<span class="${Number(v) < 0 ? "text-danger" : ""}">${moeda(v)}</span>`;

function desenhar(c) {
    const t = c.totais || { meses: [], receita: 0, despesa: 0, resultado: 0 };
    const vazio = !c.preenchidas;
    const maiores = (lista) => lista.map((x) => linha(`${escapar(x.cod_contabil)} ${escapar(x.nome)}`, moeda(x.total))).join("");
    return {
        titulo: escapar(c.nome),
        subtitulo: [`Cód. ${escapar(c.codigo)}`, `Ano ${escapar(c.ano)}`, selosCenario(c)].filter(Boolean).join(" · "),
        corpo: [
            bloco("Cenário", [
                linha("Empresa", Number(c.filial) === 0 ? "Todas as empresas" : escapar(c.empresa)),
                linha("Centro de custo", escapar(c.centro_texto) || "—"),
                c.projeto ? linha("Projeto", escapar(c.projeto_texto)) : "",
                c.atividade ? linha("Atividade", escapar(c.atividade_texto)) : "",
                linha("Teto de gastos", c.teto_gastos === "S" ? "Sim" : "Não"),
                linha("Criado em", dataBr(c.data_geracao)),
                c.data_alteracao ? linha("Alterado em", dataBr(c.data_alteracao)) : "",
            ].join("")),
            bloco("Previsto no ano", vazio
                ? `<p class="grid-subtitulo mb-0">Nenhum valor lançado ainda (${escapar(c.contas)} contas no cenário).</p>`
                : [
                    linha("Receitas", moeda(t.receita)),
                    linha("Despesas", moeda(t.despesa)),
                    linha("<b>Resultado</b>", `<b>${sinal(t.resultado)}</b>`),
                    linha("Contas com valor", `${escapar(c.preenchidas)} de ${escapar(c.contas)}`),
                ].join("")),
            vazio ? "" : bloco("Resultado por mês", t.meses.map((m) => linha(MESES[m.mes - 1], sinal(m.resultado))).join("")),
            c.maiores_receitas && c.maiores_receitas.length ? bloco("Maiores receitas", maiores(c.maiores_receitas)) : "",
            c.maiores_despesas && c.maiores_despesas.length ? bloco("Maiores despesas", maiores(c.maiores_despesas)) : "",
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/financial/scenarios/view/${c.codigo}`,
            rotuloAbrir: "Abrir cenário",
            editar: linkPermitido(`${base()}/financial/scenarios/edit/${c.codigo}`, "alterar"),
            menu: menuAcoes(c),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "cenarios",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/cenario/${id}/resumo`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
