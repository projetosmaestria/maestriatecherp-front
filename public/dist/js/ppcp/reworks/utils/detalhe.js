import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, qtd, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { seloSituacao, seloTermo, nomeCliente, cidadeUf, htmlAnexos, carregarMiniaturas, estilosAnexos, SITUACOES } from "./comum.js";
import { menuAcoes, textoDespesas } from "./acoes.js";

/*
 * Prévia do retrabalho na listagem (GET /retrabalho/:id/resumo): pedido, cliente, dealer, cidade/UF, produto,
 * classificação, situação, descrição, fotos em miniatura, custos e os outros retrabalhos do mesmo pedido.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function desenhar(r) {
    const c = r.custos || {};
    const outros = r.outros_do_pedido || [];
    return {
        titulo: `Retrabalho ${escapar(r.codigo)} ${seloSituacao(r.situacao)}`,
        subtitulo: [r.classificacao_nome ? escapar(r.classificacao_nome) : "Sem classificação", r.data_ocorrencia ? `ocorrência em ${dataBr(r.data_ocorrencia)}` : `aberto em ${dataBr(r.data_abertura)}`,
            r.id_origem ? `planilha ${escapar(r.id_origem)}` : ""].filter(Boolean).join(" · "),
        corpo: [
            bloco("Pedido e cliente", [
                linha("Pedido", r.pedido ? `${escapar(r.pedido_numero)}${r.data_pedido ? ` <span class="grid-subtitulo">de ${dataBr(r.data_pedido)}</span>` : ""}` : "—"),
                r.op ? linha("OP original", escapar(r.op)) : "",
                linha("Cliente", escapar(nomeCliente(r)) || "—"),
                linha("Dealer", escapar(r.dealer) || "—"),
                linha("Cidade/UF", escapar(cidadeUf(r)) || "—"),
                r.cliente_resumo && r.cliente_resumo.retrabalhos > 1 ? linha("Do cliente", `${r.cliente_resumo.retrabalhos} retrabalhos (${r.cliente_resumo.em_aberto} em aberto)`) : "",
            ].join("")),
            bloco("Retrabalho", [
                linha("Produto", r.produto ? escapar(`${r.produto} - ${r.produto_descricao || ""}`) : "—"),
                linha("Situação", seloSituacao(r.situacao)),
                linha("Aberto em", dataBr(r.data_abertura)),
                r.data_resolucao ? linha("Resolvido em", dataBr(r.data_resolucao)) : "",
                ["E", "R"].includes(r.situacao) || (r.termo_situacao && r.termo_situacao !== "N")
                    ? linha("Termo de entrega", `<a href="#" data-acao-retrabalho="termo" data-codigo="${escapar(r.codigo)}">${seloTermo(r.termo_situacao)}</a>`) : "",
                linha("Registrado por", escapar(r.criado_por_nome || "") + (r.origem_nome ? ` <span class="grid-subtitulo">(${escapar(r.origem_nome)})</span>` : "")),
                `<p class="mt-2 mb-0" style="white-space:pre-line">${escapar(r.descricao)}</p>`,
            ].join("")),
            r.anexos && r.anexos.length ? bloco(`Fotos e arquivos (${r.anexos.length})`, htmlAnexos(r.anexos)) : "",
            bloco("Custos", [
                linha("OP de retrabalho", r.op_retrabalho ? `${escapar(r.op_retrabalho)}${c.op_retrabalho ? ` <span class="grid-subtitulo">${escapar(c.op_retrabalho.situacao_nome)}</span>` : ""}` : "Não gerada"),
                linha("Material", moeda(c.material)),
                linha("Mão de obra", `${moeda(c.mao_obra)} <span class="grid-subtitulo">(${qtd(c.horas, 2)} h)</span>`),
                linha("Despesas", `${moeda(c.despesas ?? c.outros)}${textoDespesas(c) ? `<div class="grid-subtitulo">${textoDespesas(c)}</div>` : ""}`),
                linha("<b>Total</b>", `<b>${moeda(c.total)}</b>`),
                c.sem_custo_hora && c.horas ? '<p class="grid-subtitulo mb-0 mt-1">Custo da hora de retrabalho zerado em Parâmetros da empresa.</p>' : "",
            ].join("")),
            outros.length ? bloco("Outros retrabalhos do pedido", outros.map((o) => linha(`<a href="${base()}/ppcp/reworks/view/${o.codigo}">Nº ${escapar(o.codigo)}</a> ${dataBr(o.data)}`,
                `${escapar(o.classificacao_nome || "")} ${seloSituacao(o.situacao)}`)).join("")) : "",
            r.bloqueio_exclusao ? `<p class="grid-subtitulo mt-2 mb-0"><i class="fas fa-lock mr-1"></i>Não pode ser excluído: ${escapar(r.bloqueio_exclusao)}. Marque como ${SITUACOES.R.toLowerCase()}.</p>` : "",
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/ppcp/reworks/view/${r.codigo}`,
            rotuloAbrir: "Abrir retrabalho",
            editar: linkPermitido(`${base()}/ppcp/reworks/edit/${r.codigo}`, "alterar"),
            menu: menuAcoes(r),
        }),
    };
}

export function criarPrevia() {
    estilosAnexos();
    const painel = criarPainelDetalhe({
        chave: "retrabalhos",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/retrabalho/${id}/resumo`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (r) => {
            setTimeout(() => carregarMiniaturas(".painel-detalhe"), 0);
            return desenhar(r);
        },
    });
    return painel;
}
