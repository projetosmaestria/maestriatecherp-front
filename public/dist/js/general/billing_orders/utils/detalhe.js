import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloSituacao } from "./listagem.js";

/*
 * Prévia da ordem de faturamento na listagem (painel lateral, helpers/painel_detalhe.js), com os dados da própria ordem
 * (GET /ordem_faturamento/:id, 330.01): totais, dados do faturamento, contratos/pedidos (ou parcelas) e notas geradas.
 */

const LIMITE = 8;
const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const numero = (v) => `<span class="grid-numero">${v}</span>`;
const resto = (qtd, nome) => (qtd > LIMITE ? `<div class="grid-subtitulo">e mais ${qtd - LIMITE} ${nome}: veja todos ao abrir a ordem</div>` : "");
const urlOrdem = (acao, codigo) => `${base()}/general/billing_orders/${acao}/${encodeURIComponent(codigo)}`;

function itens(o) {
    if (!o.pedidos.length) return '<p class="text-muted mb-0">A ordem não tem itens.</p>';
    return o.pedidos.slice(0, LIMITE).map((p) => `
        <div class="pd-linha"><span style="min-width:0;flex:1 1 auto"><span class="grid-titulo d-block" style="font-size:.9rem">${escapar(p.cliente_nome || `Cliente ${p.cliente}`)}</span>
            <small class="text-muted">Pedido ${escapar(p.codigo)} · ${dataBr(p.data)}${o.recebimentos ? (p.documento ? ` · ${escapar(p.documento)}` : "") : p.situacao_nome ? ` · ${escapar(p.situacao_nome)}` : ""}</small></span>
            ${numero(moeda(o.recebimentos ? p.valor_pago ?? p.valor : p.valor * (p.devolucao ? -1 : 1)))}</div>`).join("") + resto(o.pedidos.length, o.recebimentos ? "parcelas" : "pedidos");
}

function notas(o) {
    if (!o.faturamentos.length) return '<p class="text-muted mb-0">A ordem ainda não gerou notas.</p>';
    return o.faturamentos.slice(0, LIMITE).map((f) => `
        <div class="pd-linha"><span style="min-width:0;flex:1 1 auto"><a href="${base()}/financial/billings/view/${encodeURIComponent(f.codigo)}">${escapar(f.nota)}</a>
            <small class="text-muted d-block">${dataBr(f.emissao)}${f.cliente_nome ? ` · ${escapar(f.cliente_nome)}` : ""}</small></span>${numero(moeda(f.total))}</div>`).join("") + resto(o.faturamentos.length, "notas");
}

function desenhar(o) {
    const clientes = new Set(o.pedidos.map((p) => p.cliente)).size;
    const nomeItens = o.recebimentos ? "Parcelas recebidas" : "Contratos / pedidos";
    const corpo = `
        <section class="pd-secao">
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Valor total</small><strong>${moeda(o.total)}</strong><small>${o.pedidos.length} ${o.recebimentos ? "parcela(s)" : "pedido(s)"} · ${clientes} cliente(s)</small></div>
                <div class="pd-indicador"><small>Notas geradas</small><strong>${o.faturamentos.length}</strong></div>
            </div>
        </section>
        <section class="pd-secao">
            <h3>Faturamento</h3>
            ${linha("Transação", o.transacao ? escapar(`${o.transacao} - ${o.transacao_nome}`) : "")}
            ${linha("Série", escapar(o.serie_nome))}
            ${linha("Plano de contas", escapar(o.plano_nome))}
            ${linha("Vencimento dos contratos", escapar(o.venc_contrato))}
            ${linha("Lote de pedidos", o.lote ? escapar(`${o.lote}${o.lote_descricao ? ` - ${o.lote_descricao}` : ""}`) : "")}
            ${linha("Agrupar pedidos do mesmo cliente", o.agrupar === "S" ? "Sim" : "Não")}
            ${linha("Cadastro", `${dataBr(o.data_cadastro)} ${String(o.hora_cadastro || "").slice(0, 5)}`)}
        </section>
        <section class="pd-secao"><h3>${nomeItens}</h3>${itens(o)}</section>
        <section class="pd-secao"><h3>Notas geradas</h3>${notas(o)}</section>`;
    return {
        titulo: `Ordem de faturamento ${escapar(o.codigo_real)}`,
        subtitulo: `${escapar(o.empresa_nome || "")}<br>${seloSituacao(o)}`,
        corpo,
        rodape: rodapePrevia({
            abrir: urlOrdem("view", o.codigo), rotuloAbrir: "Abrir ordem",
            editar: o.permite && o.permite.alterar ? linkPermitido(urlOrdem("edit", o.codigo), "alterar") : "",
            menu: menuAcoes(o),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "ordens_faturamento",
        carregar: async (codigo) => {
            const r = await api_requisicao("GET", `/ordem_faturamento/${encodeURIComponent(codigo)}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
            // O menu da prévia usa a ordem completa (notas geradas, a transmitir)
            registros.set(String(codigo), { ...(registros.get(String(codigo)) || {}), ...r.dados });
            return r.dados;
        },
        desenhar,
    });
}
