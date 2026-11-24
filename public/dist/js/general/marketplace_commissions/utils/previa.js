import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { consultarApi } from "../../../helpers/api/consulta.js";
import { seloOrigem, textoPedido, n2 } from "./listagem.js";

/*
 * Prévia do lançamento de comissão (GET /gestao_comissao_marketplace/:id): o lançamento, o pedido, as datas e, nos
 * calculados pela regra, cada item com a regra (o "Detalhes..." do desktop). Os botões Alterar e Excluir só aparecem
 * no lançamento manual ainda não conciliado.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const data = (v) => (v ? escapar(dataBr(v)) : "");

function itens(l) {
    if (!l.itens.length) return "";
    return l.itens.map((i) => `<div class="pd-linha small"><span>${i.origem === "frete" ? "Frete" : `Item ${i.item} · ${escapar(i.produto)} - ${escapar(i.produto_nome)}`}
        <br><span class="text-muted">Regra ${escapar(i.regra)} - ${escapar(i.regra_nome)}</span></span>
        <span class="text-right">${n2(i.comissao)}<br><span class="text-muted">${n2(i.base)} × ${i.percentual === null ? "" : `${n2(i.percentual)}%`}</span></span></div>`).join("");
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "gestao_comissao_marketplace",
        carregar: async (id) => {
            const r = await consultarApi(`/gestao_comissao_marketplace/${encodeURIComponent(id)}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (l) => ({
            titulo: `${escapar(l.tipo_nome)} ${moeda(l.comissao)} ${seloOrigem(l)}`,
            subtitulo: `Lançamento ${l.id} · pedido ${escapar(textoPedido(l))}`,
            corpo: [
                bloco("Comissão", [
                    linha("Tipo", escapar(l.tipo_nome)), linha("Tipo de lançamento", l.tipo_lancamento ? escapar(`${l.tipo_lancamento} - ${l.tipo_lancamento_nome}`) : ""),
                    linha("Débito/crédito", escapar(l.tipo_valor === "DEBITO" ? "Débito" : l.tipo_valor === "CREDITO" ? "Crédito" : "")),
                    linha("Vendedor/marketplace", escapar(`${l.vendedor} - ${l.vendedor_nome}`)), linha("Integração", escapar(l.api_nome)), linha("Parcela", String(l.parcela)),
                    linha("Base de cálculo", moeda(l.base)), linha("Comissão", `<b>${moeda(l.comissao)}</b>`), linha("Percentual", l.percentual === null ? "" : `${n2(l.percentual)}%`),
                ].join("")),
                bloco("Pedido", [linha("Pedido", escapar(textoPedido(l))), linha("Empresa", escapar(l.empresa_nome)), linha("Cadastro do pedido", data(l.pedido_cadastro))].join("")),
                bloco("Datas", [
                    linha("Cadastro", data(l.cadastro)), linha("Liberação", data(l.liberacao)), linha("Pagamento", data(l.pagamento)), linha("Cancelamento", data(l.cancelamento)),
                    linha("Conciliação", l.conciliacao ? `nº ${l.conciliacao}` : ""), linha("Identificado na conciliação", l.identificado_conciliacao ? "Sim" : ""),
                ].join("")),
                bloco(`Itens calculados (${l.itens.length})`, itens(l)),
                l.bloqueio ? `<p class="small text-muted mt-2 mb-0">${escapar(l.bloqueio)}</p>` : "",
            ].join(""),
            rodape: l.bloqueio ? "" : [
                `<a ${linkPermitido("#", "alterar")} class="btn btn-primary" data-acao-gcm="alterar" data-id="${l.id}"><i class="fas fa-pen mr-1"></i>Alterar</a>`,
                `<a ${linkPermitido("#", "excluir")} class="btn btn-light border text-danger" data-acao-gcm="excluir" data-id="${l.id}"><i class="fas fa-trash-alt mr-1"></i>Excluir</a>`,
            ].join(""),
        }),
    });
}
