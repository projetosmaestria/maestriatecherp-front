import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, qtd, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { itensMenu, lembrar, seloOperacao } from "./acoes.js";
import { selosSituacao, dataHora } from "./listagem.js";

/*
 * Prévia da ordem de produção na listagem (painel lateral, helpers/painel_detalhe.js) e blocos da visualização, com
 * os dados de GET /ordens_producao/:id/resumo: produto e quantidade, situação/atraso, datas, empresa e responsável,
 * pedidos de origem, progresso das operações (400.01), consumo dos componentes e apontamentos (400.01).
 * Blocos sem permissão aparecem com cadeado; o clique mostra o caminho de liberação.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/ordens_producao/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    lembrar(r.dados);
    return r.dados;
}

export const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
export const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;

export function blocoDatas(op) {
    const atraso = op.atrasada === "S" ? ` <span class="text-danger small">(${op.dias_atraso} dia${op.dias_atraso === 1 ? "" : "s"} de atraso)</span>` : "";
    return `${linha("Início", `<span class="grid-numero">${dataHora(op.inicio) || "—"}</span>`)}
        ${linha("Previsão de término", `<span class="grid-numero${op.atrasada === "S" ? " text-danger font-weight-bold" : ""}">${dataHora(op.previsao) || "—"}</span>${atraso}`)}
        ${op.situacao === "E" ? linha("Término", `<span class="grid-numero">${dataHora(op.termino) || "—"}</span>`) : ""}`;
}

/*
 * Roteiro de origem da OP (operacao_producao.OPERACAO, gravado pelo Maestria ERP): "Roteiro 1 do produto" ou
 * "Roteiro 2 do grupo X"; OP do desktop (sem o roteiro gravado) = "Roteiro não informado".
 */
export function textoRoteiroOrigem(r) {
    if (!r) return '<span class="text-muted">Roteiro não informado</span>';
    if (!r.existe) return `<span class="text-muted">Roteiro excluído (código ${escapar(r.codigo)})</span>`;
    return r.origem === "grupo"
        ? `Roteiro ${escapar(r.numero)} <span class="badge badge-info font-weight-normal">do grupo ${escapar(r.grupo)}</span>`
        : `Roteiro ${escapar(r.numero)} do produto`;
}

export function blocoOperacoes(op) {
    const o = op.operacoes;
    if (!o || o.bloqueado) return bloqueado("Operações: sem permissão", o && o.mensagem);
    if (!o.total) return '<p class="text-muted mb-0">Esta ordem não tem operações.</p>';
    const pct = Math.round((o.concluidas / o.total) * 100);
    const atual = o.atual
        ? `<div class="mt-2"><div class="small text-muted">Operação atual</div><div class="grid-titulo">${o.atual.sequencia}. ${escapar(o.atual.descricao)} ${seloOperacao(o.atual.situacao)}</div>
            <div class="grid-subtitulo">${[o.atual.recurso, o.atual.celula ? `Célula ${o.atual.celula}` : ""].filter(Boolean).map(escapar).join(" · ")}</div></div>`
        : "";
    return `<div class="d-flex align-items-center" style="gap:.5rem"><div class="progress flex-grow-1" style="height:8px"><div class="progress-bar${pct === 100 ? " bg-success" : ""}" style="width:${pct}%"></div></div>
        <strong class="grid-numero">${o.concluidas}/${o.total}</strong></div>
        <div class="small text-muted mt-1"><i class="fas fa-route fa-fw"></i> ${textoRoteiroOrigem(op.roteiro)}</div>${atual}`;
}

export function blocoConsumo(op) {
    const c = op.consumo || {};
    if (!c.itens) return '<p class="text-muted mb-0">Esta ordem não tem componentes.</p>';
    const lista = (c.componentes || []).map((x) => `<div class="pd-linha small"><span>${escapar(x.descricao || `Produto ${x.produto}`)}</span><span class="grid-numero">${qtd(x.utilizado)} / ${qtd(x.previsto)} ${escapar(x.unidade || "")}${x.perdido ? ` <span class="text-danger" title="Perdido">−${qtd(x.perdido)}</span>` : ""}</span></div>`).join("");
    return `<div class="pd-indicadores">
            <div class="pd-indicador"><small>Previsto</small><strong>${qtd(c.previsto)}</strong><small>${c.itens} componente${c.itens === 1 ? "" : "s"}</small></div>
            <div class="pd-indicador"><small>Utilizado</small><strong>${qtd(c.utilizado)}</strong><small>${c.previsto ? Math.round((c.utilizado / c.previsto) * 100) : 0}% do previsto</small></div>
            <div class="pd-indicador"><small>Perdido</small><strong class="${c.perdido ? "text-danger" : ""}">${qtd(c.perdido)}</strong><small>no empenho</small></div>
        </div>
        <div class="mt-2"><div class="small text-muted mb-1">Utilizado / previsto</div>${lista}${c.itens > (c.componentes || []).length ? `<div class="grid-subtitulo">e mais ${c.itens - c.componentes.length}…</div>` : ""}</div>`;
}

export function blocoApontamentos(op) {
    const a = op.apontamentos;
    if (!a || a.bloqueado) return bloqueado("Apontamentos: sem permissão", a && a.mensagem);
    return `<div class="pd-indicadores">
            <div class="pd-indicador"><small>Produzido</small><strong>${qtd(a.produzido)}</strong><small>de ${qtd(op.quantidade)} ${escapar(op.unidade || "")}</small></div>
            <div class="pd-indicador"><small>Perdido</small><strong class="${a.perdido ? "text-danger" : ""}">${qtd(a.perdido)}</strong><small>nas operações</small></div>
            <div class="pd-indicador"><small>Tempo</small><strong>${escapar(a.tempo_gasto)}</strong><small>previsto ${escapar(a.tempo_previsto)}</small></div>
        </div>
        ${linha("Apontamentos", `${a.quantidade}${a.encerramentos_parciais ? ` · ${a.encerramentos_parciais} encerrado(s) parcialmente` : ""}`)}
        ${linha("Último apontamento", a.ultimo ? `<span class="grid-numero">${dataHora(a.ultimo)}</span>` : "")}`;
}

export function blocoPedidos(op) {
    if (!op.pedidos || !op.pedidos.length) return '<p class="text-muted mb-0">Ordem sem pedido de venda de origem.</p>';
    return op.pedidos.map((p) => `<div class="pd-linha"><span><strong>Pedido ${escapar(p.numero || p.pedido)}</strong> · ${escapar(p.cliente_nome || "—")}${p.previsao_entrega ? `<br><small class="text-muted">Entrega prevista ${dataHora(p.previsao_entrega)}</small>` : ""}</span>
        <span class="grid-numero">${p.quantidade === null ? "" : qtd(p.quantidade)}</span></div>`).join("");
}

export function desenharResumo(op) {
    const titulo = `OP ${escapar(op.codigo)} · ${escapar(op.produto_descricao || `Produto ${op.produto}`)}`;
    const subtitulo = `${qtd(op.quantidade)} ${escapar(op.unidade || "")} · ${selosSituacao(op)}`;
    const corpo = `
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha("Produto", `Cód. ${escapar(op.produto)}${op.referencia ? ` · Ref. ${escapar(op.referencia)}` : ""}`)}
            ${linha("Código da produção", `<span class="grid-numero">${escapar(op.cod_producao || "")}</span>`)}
            ${linha("Empresa", escapar(op.empresa || ""))}
            ${linha("Responsável", escapar(op.responsavel_nome || ""))}
            ${linha("Setor do produto acabado", escapar(op.setor_acabado_nome || ""))}
            ${linha("Lote", escapar(op.lote || ""))}
            ${op.observacoes ? `<div class="small text-muted mt-1">${escapar(op.observacoes)}</div>` : ""}
        </section>
        <section class="pd-secao"><h3>Datas</h3>${blocoDatas(op)}</section>
        <section class="pd-secao"><h3>Operações</h3>${blocoOperacoes(op)}</section>
        <section class="pd-secao"><h3>Apontamentos</h3>${blocoApontamentos(op)}</section>
        <section class="pd-secao"><h3>Consumo dos componentes</h3>${blocoConsumo(op)}</section>
        <section class="pd-secao"><h3>Pedidos de origem</h3>${blocoPedidos(op)}</section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/ppcp/production_orders/view/${encodeURIComponent(op.codigo)}`,
        rotuloAbrir: "Abrir ordem",
        // Editar (424.03) só na ordem aberta; sem a permissão, o clique mostra o aviso
        editar: op.situacao === "E" ? "" : linkPermitido(`${base()}/ppcp/production_orders/edit/${encodeURIComponent(op.codigo)}`, "editar"),
        menu: itensMenu(op),
    });
    return { titulo, subtitulo, corpo, rodape };
}
