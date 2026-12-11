import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";
import { registros, qtd, dataBr, seloTipo, seloSituacao, diferencaHtml } from "./listagem.js";

/*
 * Prévia da correção na listagem (GET /corretor_estoque/:codigo/resumo): tipo, setor, filtros, responsável, datas,
 * o resultado (produtos corrigidos, entradas e saídas) e as maiores diferenças. "Abrir correção" (duplo clique ou
 * Enter) abre a visualização.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

export async function carregarCorretor(codigo) {
    const r = await api_requisicao("GET", `/corretor_estoque/${codigo}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
    registros.set(String(r.dados.codigo), { ...(registros.get(String(r.dados.codigo)) || {}), ...r.dados });
    return r.dados;
}

function desenhar(d) {
    const difs = (d.diferencas || []).slice().sort((a, b) => Math.abs(b.diferenca) - Math.abs(a.diferenca)).slice(0, 8);
    const corpo = [
        `<div class="mb-2">${seloTipo(d.tipo)} ${seloSituacao(d.situacao)}</div>`,
        bloco("Correção", [
            linha("Data", `${dataBr(d.data)} ${escapar(d.hora || "")}`),
            linha("Encerramento", d.data_encerramento && d.situacao === "E" ? `${dataBr(d.data_encerramento)} ${escapar(d.hora_encerramento || "")}` : ""),
            linha("Setor", escapar(d.setor_nome)),
            linha("Filtros", escapar(d.filtros_texto || "Todos os produtos do setor")),
            linha("Responsável", escapar(d.responsavel_nome || "")),
            d.balanco_ligado ? linha("Balanço aberto com ela", escapar(d.balanco_ligado)) : "",
        ].join("")),
        bloco("Observação", d.observacao ? `<p class="mb-0" style="white-space:pre-wrap">${escapar(d.observacao)}</p>` : ""),
        bloco("Resultado", [
            linha("Produtos corrigidos", `<b>${qtd(d.produtos)}</b>`),
            linha(d.tipo === "M" ? "Saldo diminuído" : "Com entrada", qtd(d.entradas)),
            linha(d.tipo === "M" ? "Saldo aumentado" : "Com saída", qtd(d.saidas)),
        ].join("")),
        difs.length ? bloco(`Maiores diferenças${(d.diferencas || []).length > difs.length ? ` (${difs.length} de ${d.diferencas.length})` : ""}`,
            difs.map((l) => linha(`${escapar(l.produto)} - ${escapar(l.descricao || "")}`, `${diferencaHtml(l, d.tipo)} <small class="text-muted">${escapar(l.unidade || "")}</small>`)).join("")) : "",
    ].join("");
    return {
        titulo: `Correção ${escapar(d.codigo)}`,
        subtitulo: `${escapar(d.tipo_texto || "")} · ${escapar(d.setor_nome || "")}`,
        corpo,
        rodape: rodapePrevia({ abrir: `${base()}/purchase/stock_corrector/view/${encodeURIComponent(d.codigo)}`, rotuloAbrir: "Abrir correção", menu: menuAcoes(d) }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({ chave: "corretor_estoque", carregar: carregarCorretor, desenhar });
}
