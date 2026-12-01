import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloSituacao } from "./listagem.js";

/*
 * Prévia do lote na listagem (GET /lote_pedido/:id): entrega, totais e os pedidos com a confirmação, sem sair da grid
 * (a grade de detalhes do desktop, abaixo da lista de lotes).
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
export const moeda = (v) => `R$ ${(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const dataBr = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 10).split("-").reverse().join("/") + (String(v).length > 10 ? ` ${String(v).slice(11, 16)}` : "") : "");
const MAX_PEDIDOS = 12;

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const pedidos = d.pedidos.slice(0, MAX_PEDIDOS).map((p) => `<div><b>${escapar(p.codigo)}</b> ${escapar(p.cliente)} · ${moeda(p.total)}${p.confirmacao.confirmado ? ' <i class="fas fa-check-circle text-success" title="Confirmado"></i>' : ""}</div>`).join("");
    const resto = d.pedidos.length > MAX_PEDIDOS ? `<small class="text-muted">e mais ${d.pedidos.length - MAX_PEDIDOS}</small>` : "";
    return {
        titulo: `Lote ${escapar(d.codigo)} ${seloSituacao(d)}`,
        subtitulo: escapar(d.descricao),
        corpo: [
            bloco("Entrega", [
                linha("Entregador", escapar(d.texto_entregador)), linha("Veículo", escapar(d.texto_veiculo)), linha("Motorista", escapar(d.texto_motorista)),
                linha("Responsável", escapar(d.texto_responsavel)), linha("Cadastro", dataBr(d.cadastro)), linha("Fechamento", dataBr(d.fechamento)),
            ].join("")),
            bloco("Totais", [
                linha("Pedidos", `${d.qtd_pedidos}${d.qtd_pedidos ? ` (${d.confirmados} confirmado${d.confirmados === 1 ? "" : "s"})` : ""}`), linha("Total", moeda(d.total)),
                linha("Peso líquido", `${(Number(d.peso) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg`),
            ].join("")),
            bloco("Pedidos", pedidos ? `<div class="small">${pedidos}${resto}</div>` : '<span class="text-muted">Nenhum pedido no lote.</span>'),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/order_lots/view/${d.codigo}`, rotuloAbrir: "Abrir lote",
            editar: d.acoes.includes("alterar") ? linkPermitido(`${base()}/general/order_lots/edit/${d.codigo}`, "alterar") : "", menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "lotes_pedido",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/lote_pedido/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
