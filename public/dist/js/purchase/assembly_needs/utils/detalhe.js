import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, qtd, dataBr, base } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar, selosPedido, selosProduto } from "./lote.js";
import { quantidadeMontar } from "./montar.js";

/*
 * Prévia do item nas Necessidades de montagem (painel lateral, helpers/painel_detalhe.js), com
 * GET /necessidade_montagem/item/:pedido/:sequencia e os mesmos filtros da grid: o pedido, a conta passo a passo, a
 * composição (a personalizada do pedido ou a da engenharia) × Montar com o estoque de cada componente no setor e os
 * lotes abertos do produto.
 */

let filtrosAtuais = () => ({});
export function definirFiltrosPrevia(fn) { filtrosAtuais = fn; }

export async function carregarResumo(chave) {
    const [pedido, sequencia] = String(chave).split(":");
    const filtros = filtrosAtuais();
    const o = { chave: String(chave), montar: 0 };
    const params = new URLSearchParams(Object.fromEntries(Object.entries({
        setor: filtros.setor, situacao: filtros.situacao, acabados: filtros.acabados, considerar: filtros.considerar, montar: quantidadeMontar(o) || "",
    }).filter(([, v]) => v !== "" && v !== undefined)));
    const r = await api_requisicao("GET", `/necessidade_montagem/item/${encodeURIComponent(pedido)}/${encodeURIComponent(sequencia)}?${params}`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível montar a prévia agora. Tente novamente." };
    lembrar(r.dados);
    return r.dados;
}

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor || '<span class="text-muted">—</span>'}</span></div>`;
const vazio = (texto) => `<p class="text-muted small mb-0">${texto}</p>`;

export function desenharResumo(o) {
    const casas = Math.min(o.casas ?? 4, 4);
    const q = (v) => (v === null || v === undefined ? "—" : `${qtd(v, casas)} ${escapar(o.unidade)}`);
    const selos = [`<span class="badge badge-info">${escapar(o.situacao_texto)}</span>`];
    selos.push(...selosPedido(o), ...selosProduto(o));
    if (o.necessidade > 0) selos.push(`<span class="badge badge-warning">montar ${qtd(o.necessidade, casas)}</span>`);
    else selos.push('<span class="badge badge-success">atendido pelo estoque</span>');

    const pedido = `<section class="pd-secao"><h3>Pedido</h3>
        ${linha("Pedido", `<b class="grid-numero">${escapar(o.pedido)}</b> · item ${escapar(o.sequencia)}${o.id_interna ? ` (${escapar(o.id_interna)})` : ""}`)}
        ${linha("Cliente", escapar(o.cliente_razao || o.cliente_nome))}
        ${linha("Cidade/UF", escapar(o.cidade_uf))}
        ${linha("Vendedor", escapar(o.vendedor_nome))}
        ${linha("Transportadora", escapar(o.transportadora_nome))}
        ${linha("Data do pedido", dataBr(o.data_pedido))}
        ${linha("Previsão de entrega", o.previsao ? dataBr(o.previsao) : "sem previsão")}
        ${linha("Setor", escapar(o.setor_nome || "sem setor (o estoque não entra)"))}
        ${o.complemento ? linha("Complemento", escapar(o.complemento)) : ""}
    </section>`;

    const conta = `<section class="pd-secao"><h3>A conta</h3><table class="table table-sm mb-0 nm-conta"><tbody>${(o.passos || []).map((p) => {
        const destaque = ["Necessidade", "Disponível para este item", "Falta do item"].includes(p.rotulo);
        return `<tr class="${destaque ? "font-weight-bold" : ""}"><td>${escapar(p.rotulo)}<div class="grid-subtitulo font-weight-normal">${escapar(p.origem || "")}</div></td><td class="text-right text-nowrap grid-numero">${q(p.valor)}</td></tr>`;
    }).join("")}</tbody></table></section>`;

    const comp = (o.composicao || []);
    const composicao = `<section class="pd-secao"><h3>Composição para montar ${qtd(o.montar_previa, casas)} ${escapar(o.unidade)}</h3>
        ${comp.length ? `<p class="grid-subtitulo mb-1">${o.composicao_origem === "pedido" ? "Composição personalizada do item do pedido." : "Composição da engenharia do produto."} Estoque atual no setor do pedido.</p>` : ""}
        ${comp.length ? `<div class="table-responsive"><table class="table table-sm mb-0"><thead><tr><th>Componente</th><th class="text-right">Precisa</th><th class="text-right">Estoque</th></tr></thead><tbody>
            ${comp.map((c) => `<tr><td>${escapar(c.subproduto)} - ${escapar(c.descricao)}${c.controla_lote === "S" ? ' <span class="badge badge-light border">lote/série</span>' : ""}</td>
                <td class="text-right text-nowrap">${qtd(c.quantidade, 4)} ${escapar(c.unidade)}</td>
                <td class="text-right text-nowrap ${c.falta > 0 ? "text-danger font-weight-bold" : ""}" title="Estoque real: ${qtd(c.estoque_real, 4)}">${qtd(c.estoque, 4)}${c.falta > 0 ? `<div class="small">falta ${qtd(c.falta, 4)}</div>` : ""}</td></tr>`).join("")}
        </tbody></table></div>` : vazio("O produto não tem composição: ao finalizar o lote só o produto montado entra no estoque.")}
    </section>`;

    const lotes = (o.lotes_abertos || []);
    const secaoLotes = `<section class="pd-secao"><h3>Lotes abertos do produto</h3>${lotes.length ? lotes.map((l) => `<div class="pd-linha"><span><a ${linkPermitido(`${base()}/purchase/assembly_batch/view/${l.lote}`, "lotes")}>Lote ${escapar(l.lote)}</a>
        <span class="grid-subtitulo">${escapar(l.setor_nome || "sem setor")} · ${dataBr(l.data_abertura)}${l.pedido ? ` · pedido ${escapar(l.pedido)}/${escapar(l.sequencia)}` : ""}</span>${l.deste_item ? ' <span class="badge badge-info">deste item</span>' : ""}</span>
        <span class="text-nowrap">${qtd(l.qtde - l.produzido, 4)} a produzir</span></div>`).join("") : vazio("Nenhum lote aberto com este produto.")}</section>`;

    return {
        titulo: `${escapar(o.descricao)}`,
        subtitulo: `Pedido ${escapar(o.pedido)} · item ${escapar(o.sequencia)} · ${escapar(o.cliente_nome)}<div class="mt-1">${selos.join(" ")}</div>`,
        corpo: pedido + conta + composicao + secaoLotes,
        rodape: `
            <button type="button" class="btn btn-primary" data-acao-necessidade="gerar" data-codigo="${escapar(o.chave)}"><i class="fas fa-dolly-flatbed mr-1"></i>Gerar lote com este item</button>
            <a ${linkPermitido(`${base()}/general/products/view/${o.produto}`, "produto")} class="btn btn-light border"><i class="fas fa-box mr-1"></i>Produto</a>
            <div class="btn-group dropup w-100">
                <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                <div class="dropdown-menu w-100 menu-acoes-registro">${itensMenu(o)}</div>
            </div>`,
    };
}
