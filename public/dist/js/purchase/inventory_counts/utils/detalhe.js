import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";
import { registros } from "./listagem.js";
import { escapar, qtd, moeda, dataHoraBr, seloSituacao, barraProgresso, textoAlcance, urlBalanco } from "./comum.js";

/*
 * Prévia do balanço na listagem (GET /balanco/:id/resumo): setor e alcance, datas, progresso da contagem, divergências,
 * colaboradores, valores (com 009.11) e o motivo que impede o estorno. "Abrir balanço" (duplo clique ou Enter) abre a tela.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

export async function carregarBalanco(codigo) {
    const r = await api_requisicao("GET", `/balanco/${codigo}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
    registros.set(String(r.dados.codigo), { ...(registros.get(String(r.dados.codigo)) || {}), ...r.dados });
    return r.dados;
}

function desenhar(d) {
    const corpo = [
        `<div class="mb-2">${seloSituacao(d)} ${Number(d.divergentes) ? `<span class="badge badge-warning">${qtd(d.divergentes, 0)} divergência(s)</span>` : ""}</div>`,
        bloco("Balanço", [
            linha("Setor", escapar(d.setor_nome || d.setor)),
            linha("Empresa", escapar(d.empresa_nome ? `${d.filial} - ${d.empresa_nome}` : d.filial)),
            linha("Produtos", escapar(textoAlcance(d))),
            linha("Abertura", dataHoraBr(d.abertura)),
            linha("Previsão", d.previsao ? dataHoraBr(d.previsao) : ""),
            linha("Encerramento", d.encerramento ? dataHoraBr(d.encerramento) : ""),
            linha("Colaboradores", (d.colaboradores || []).map((c) => escapar(c.nome)).join(", ")),
        ].join("")),
        bloco("Contagem", [
            `<div class="mb-2">${barraProgresso(d)}</div>`,
            linha("Recontados", qtd(d.recontados, 0)),
            linha("Divergências", qtd(d.divergentes, 0)),
        ].join("")),
        d.ver_custos ? bloco("Valores (custo médio)", [
            linha("Estoque na abertura", moeda(d.valor_foto)),
            linha("Contado até agora", moeda(d.valor_contado)),
        ].join("")) : "",
        d.situacao === "E" && d.estorno_impedido ? bloco("Estorno", `<p class="small text-muted mb-0">${escapar(d.estorno_impedido)}</p>`) : "",
    ].join("");
    return {
        titulo: `Balanço ${escapar(d.codigo)}`,
        subtitulo: escapar(d.setor_nome || ""),
        corpo,
        rodape: rodapePrevia({ abrir: urlBalanco(d.codigo), rotuloAbrir: "Abrir balanço", menu: menuAcoes(d, { semAbrir: true }) }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({ chave: "balancos", carregar: carregarBalanco, desenhar });
}
