import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { botaoMaisAcoes, escapar, moeda, dataBr, qtd } from "../../../helpers/acoes_registro.js";
import { itensMenu, urlNota } from "./acoes.js";
import { registros, seloSituacao } from "./listagem.js";

/* Prévia da nota (GET /contabil_faturamento_detalhado/:id): valores, impostos (itens e nota lado a lado) e itens. */

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const valor = (rotulo, v) => (Number(v) ? linha(rotulo, moeda(v)) : "");

function tabelaImpostos(d) {
    const linhas = d.impostos.filter((i) => i.nota || i.itens);
    if (!linhas.length) return '<p class="text-muted mb-0">Sem impostos.</p>';
    const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `<table class="table table-sm mb-1"><thead><tr><th></th><th class="text-right">Itens</th><th class="text-right">Nota</th></tr></thead><tbody>${linhas.map((i) => `
        <tr${i.diverge ? ' class="table-warning"' : ""}><td>${escapar(i.rotulo)}</td>
            <td class="text-right grid-numero">${i.itens ? `<strong>${numero(i.itens)}</strong>` : "—"}</td>
            <td class="text-right grid-numero">${i.itens ? numero(i.nota) : `<strong>${numero(i.nota)}</strong>`}</td></tr>`).join("")}</tbody></table>
        <p class="ajuda mb-0">Em negrito, o valor usado no relatório.${d.diverge === "S" ? " As linhas destacadas têm valores diferentes nos itens e na nota." : ""}</p>`;
}

function desenhar(d) {
    registros.set(String(d.codigo), { ...(registros.get(String(d.codigo)) || {}), ...d });
    const itens = d.itens.map((i) => `<div class="pd-linha pd-linha-item"><span>${escapar(i.descricao || `Código ${i.codigo}`)}<br><small class="text-muted">${qtd(i.quantidade)} ${escapar(i.unidade)}${i.cfop ? ` · CFOP ${escapar(i.cfop)}` : ""}</small></span><span>${moeda(i.total)}</span></div>`).join("");
    return {
        titulo: `Nota ${d.numero}${d.serie ? `-${escapar(d.serie)}` : ""}`,
        subtitulo: `${d.operacao === "E" ? "Entrada" : "Saída"} · ${escapar(d.tipo_nome)} · ${seloSituacao(d)}`,
        corpo: bloco("Nota", linha("Data", dataBr(d.data)) + linha("Emissão", dataBr(d.data_emissao)) + linha("Transação", escapar(d.transacao_nome)) + linha("CFOP", escapar(d.cfop))
                + linha("Empresa", escapar(d.empresa_texto)) + linha("Vendedor / comprador", escapar(d.vendedor)) + linha("Chave", d.chave ? `<span class="text-break">${escapar(d.chave)}</span>` : ""))
            + bloco(d.cli_for === "F" ? "Fornecedor" : "Cliente", linha("Nome", escapar(d.nome)) + linha("CPF/CNPJ", escapar(d.documento)) + linha("UF", escapar(d.uf)))
            + bloco("Valores", valor("Produtos", d.produtos) + valor("Serviços", d.servicos) + valor("Desconto", d.desconto) + valor("Frete", d.frete) + valor("Seguro", d.seguro) + valor("Outras despesas", d.outras) + linha("Total da nota", `<b>${moeda(d.total)}</b>`))
            + bloco("Impostos", tabelaImpostos(d) + (d.ibs !== null ? linha("IBS", moeda(d.ibs)) + linha("CBS", moeda(d.cbs)) : ""))
            + bloco("Itens", itens + (d.mais_itens ? '<p class="ajuda mb-0">Há mais itens: abra a nota para ver todos.</p>' : "") || '<p class="text-muted mb-0">Sem itens.</p>'),
        rodape: `<a ${linkPermitido(urlNota(d.codigo), "abrir")} class="btn btn-primary"><i class="fas fa-file-invoice mr-1"></i>Abrir a nota</a>
            <div class="btn-group dropup">${botaoMaisAcoes(itensMenu(d)).replace('btn btn-sm btn-light border dropdown-toggle dropdown-toggle-split', "btn btn-light border dropdown-toggle").replace('<span class="sr-only">Mais ações</span>', "Mais ações")}</div>`,
    };
}

export const criarPrevia = () => criarPainelDetalhe({
    chave: "contabil_faturamento_detalhado",
    carregar: async (codigo) => {
        const r = await api_requisicao("GET", `/contabil_faturamento_detalhado/${encodeURIComponent(codigo)}`);
        if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
        return r.dados;
    },
    desenhar,
});
