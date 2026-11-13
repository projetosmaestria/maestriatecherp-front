import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, qtd, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";
import { quantidadeComprar, editado } from "./editados.js";
import { nomeMes } from "./listagem.js";

/*
 * Prévia "por que comprar" da Necessidade de compra (painel lateral, helpers/painel_detalhe.js), com
 * GET /necessidade_compra/:produto e os mesmos filtros da grid: a conta passo a passo, cada número clicável levando à
 * lista de onde veio (estoque por setor, consumo mês a mês, pedidos de compra a receber, pedidos de venda e OS
 * reservando com a idade, transferências, empenhos de OP, fornecedores com o prazo e as entregas usadas, solicitações e
 * cotações em aberto). Custos só com 009.11; sem ela aparecem com cadeado.
 */

let filtrosAtuais = () => ({});
export function definirFiltrosPrevia(fn) { filtrosAtuais = fn; }

export async function carregarResumo(produto) {
    const params = new URLSearchParams(Object.fromEntries(Object.entries(filtrosAtuais()).filter(([, v]) => v !== "" && v !== undefined)));
    const r = await api_requisicao("GET", `/necessidade_compra/${encodeURIComponent(produto)}?${params}`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível montar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const bloqueado = (mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem)}"><i class="fas fa-lock mr-1"></i>Sem permissão para ver</a>`;
const vazio = (texto) => `<p class="text-muted small mb-0">${texto}</p>`;

// Passo da conta → seção com a origem do número
const DESTINOS = {
    consumo: "pd_consumo", consumo_diario: "pd_consumo", prazo: "pd_fornecedores", disp_estoque_geral: "pd_estoque", disp_compra: "pd_compras",
    disp_venda: "pd_vendas", disp_orcamento: "pd_vendas", disp_ordem_servico: "pd_os", disp_transferencia_entrada: "pd_transf",
    disp_transferencia_saida: "pd_transf", disp_empenho: "pd_empenhos",
};

function secao(id, titulo, conteudo, quantidade = null) {
    return `<details class="pd-secao nc-secao" id="${id}"><summary><h3 class="d-inline">${titulo}</h3>${quantidade !== null ? ` <span class="badge badge-light border">${quantidade}</span>` : ""}</summary><div class="mt-2">${conteudo}</div></details>`;
}

function conta(o) {
    const casas = 4;
    const linhas = (o.passos || []).map((p) => {
        const destino = DESTINOS[p.chave];
        const destaque = ["falta", "comprar", "alvo", "disponivel"].includes(p.chave);
        const valor = `${qtd(p.valor, casas)} ${escapar(p.unidade)}`;
        const numero = destino ? `<a href="#${destino}" class="nc-ir" title="Ver de onde vem">${valor}</a>` : valor;
        return `<tr class="${destaque ? "font-weight-bold" : ""}"><td>${escapar(p.rotulo)}<div class="grid-subtitulo font-weight-normal">${escapar(p.origem || "")}</div></td><td class="text-right text-nowrap grid-numero">${numero}</td></tr>`;
    }).join("");
    return `<section class="pd-secao"><h3>A conta</h3><table class="table table-sm mb-0 nc-conta"><tbody>${linhas}</tbody></table></section>`;
}

function graficoConsumo(o) {
    const meses = (o.conta && o.conta.consumo_meses) || [];
    const maior = Math.max(...meses.map((m) => Math.max(m.quantidade, 0)), 0);
    const barras = meses.map((m) => {
        const altura = maior > 0 ? Math.max(Math.round((Math.max(m.quantidade, 0) / maior) * 60), 2) : 2;
        return `<div class="nc-barra" title="${nomeMes(m.mes)}: ${qtd(m.quantidade, 4)} ${escapar(o.unidade)}"><div style="height:${altura}px"></div><small>${nomeMes(m.mes)}</small></div>`;
    }).join("");
    const NOMES = { faturamento: "Faturamento (saídas − devoluções)", producao: "Produção", requisicao: "Requisições", acerto: "Acertos de saída" };
    const detalhe = meses.map((m) => linha(`${nomeMes(m.mes)}${m.origens.length ? `<div class="grid-subtitulo">${m.origens.map((x) => `${NOMES[x.origem] || x.origem}: ${qtd(x.quantidade, 4)} (${x.documentos} doc.)`).join(" · ")}</div>` : ""}`,
        `<span class="grid-numero">${qtd(m.quantidade, 4)}</span>`)).join("");
    return `<div class="nc-grafico" aria-hidden="true">${barras}</div>${detalhe}`;
}

const ORIGEM_PRAZO = { historico: "pelo histórico", cadastro: "do cadastro", sem: "sem prazo" };

function fornecedores(o) {
    const lista = (o.fornecedores_produto || []).map((f) => linha(
        `${escapar(f.nome)}${f.da_linha ? ' <span class="badge badge-info">da linha</span>' : ""}<div class="grid-subtitulo">${f.ult_compra ? `última compra ${dataBr(f.ult_compra)} · ` : ""}prazo ${f.prazo} dias (${ORIGEM_PRAZO[f.prazo_origem]}${f.prazo_origem === "historico" ? `, ${f.prazo_pedidos} entregas` : ""})</div>`,
        o.custos && o.custos.bloqueado ? bloqueado(o.custos.mensagem) : (f.ult_custo ? `<span class="grid-numero">${moeda(f.ult_custo)}</span><div class="grid-subtitulo">/${escapar(o.unidade_compra)}</div>` : '<span class="grid-subtitulo">—</span>'))).join("");
    const entregas = (o.entregas_fornecedor || []).map((e) => linha(
        `NF ${escapar(e.numero)} · pedido <a href="${base()}/purchase/purchase_orders/view/${e.pedido}">${escapar(e.pedido)}</a><div class="grid-subtitulo">pedido ${dataBr(e.data_pedido)} → entrada ${dataBr(e.data_entrada)}</div>`,
        `<span class="grid-numero">${e.dias}</span> <span class="grid-subtitulo">dias</span>`)).join("");
    return `${lista || vazio("O produto não tem fornecedores no cadastro.")}
        ${entregas ? `<h4 class="small font-weight-bold mt-3 mb-1">Entregas do fornecedor da linha usadas no prazo (últimos 12 meses)</h4>${entregas}` : ""}`;
}

const idade = (dias) => (dias > 365 ? `<span class="badge badge-danger" title="Pedido aberto há mais de um ano: confira se ainda vai ser entregue">${dias} dias</span>` : `<span class="grid-subtitulo">${dias} dias</span>`);

export function desenharResumo(o) {
    lembrar(o);
    const comprar = quantidadeComprar(o);
    const titulo = escapar(o.descricao);
    const selos = [
        comprar > 0 ? `<span class="badge badge-primary">comprar ${qtd(comprar, 4)} ${escapar(o.unidade_compra)}${editado(o.produto) ? " (editado)" : ""}</span>` : '<span class="badge badge-success">sem falta</span>',
        o.abaixo_minimo === "S" ? '<span class="badge badge-warning">abaixo do mínimo</span>' : "",
        o.aviso === "S" ? '<span class="badge badge-warning"><i class="fas fa-exclamation-triangle mr-1"></i>compra em andamento</span>' : "",
    ].filter(Boolean).join(" ");
    const subtitulo = `<span class="grid-numero">${escapar(o.produto)}</span>${o.referencia ? ` · ref. ${escapar(o.referencia)}` : ""}${o.grupo_nome ? ` · ${escapar(o.grupo_nome)}` : ""}<br>${selos}`;
    const u = escapar(o.unidade);
    const ctx = o.contexto || {};
    const corpo = `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Falta</small><strong class="${o.falta > 0 ? "text-danger" : ""}">${qtd(o.falta, 4)}</strong><small>${u}</small></div>
            <div class="pd-indicador"><small>Disponível</small><strong>${qtd(o.disponivel, 4)}</strong><small>${u}</small></div>
            <div class="pd-indicador"><small>Consumo/mês</small><strong>${qtd(o.consumo_mes, 4)}</strong><small>${o.cobertura_atual !== null ? `cobre ${o.cobertura_atual} dias` : "sem consumo"}</small></div>
        </div>
        <p class="grid-subtitulo mb-2">Setores: ${escapar((ctx.setores || []).map((s) => s.nome).join(", ") || "—")} · ${escapar(o.unidade === o.unidade_base ? `unidade base (${o.unidade_base})` : `unidade de compra (${o.unidade_compra} = ${qtd(o.fator_compra, 4)} ${o.unidade_base})`)}</p>
        ${conta(o)}
        ${secao("pd_estoque", "Estoque por setor", (o.estoque_setores || []).map((s) => linha(escapar(s.nome), `<span class="grid-numero">${qtd(s.quantidade, 4)}</span> ${u}`)).join("") || vazio("Sem estoque nos setores escolhidos."), (o.estoque_setores || []).length)}
        ${secao("pd_consumo", "Consumo mês a mês", graficoConsumo(o))}
        ${secao("pd_compras", "Pedidos de compra a receber", (o.pedidos_compra || []).map((c) => linha(
            `<a href="${base()}/purchase/purchase_orders/view/${c.codigo}">Pedido ${escapar(c.codigo)}</a><div class="grid-subtitulo">${escapar(c.fornecedor || "")} · ${dataBr(c.data)}${c.previsao ? ` · previsão ${dataBr(c.previsao)}` : ""}</div>`,
            `<span class="grid-numero">${qtd(c.quantidade, 4)}</span> ${u}`)).join("") || vazio("Nenhum pedido de compra a receber nos setores."), (o.pedidos_compra || []).length)}
        ${secao("pd_vendas", "Pedidos de venda reservando", (o.pedidos_venda || []).map((c) => linha(
            `Pedido ${escapar(c.numero || c.codigo)}<div class="grid-subtitulo">${escapar(c.cliente || "")} · ${dataBr(c.data)}</div>`,
            `<span class="grid-numero">${qtd(c.quantidade, 4)}</span> ${u}<div>${idade(c.idade)}</div>`)).join("") || vazio("Nenhum pedido de venda em aberto reservando o produto."), (o.pedidos_venda || []).length)}
        ${(o.ordens_servico || []).length ? secao("pd_os", "Ordens de serviço reservando", o.ordens_servico.map((c) => linha(`OS ${escapar(c.numero || c.codigo)}<div class="grid-subtitulo">${escapar(c.cliente || "")} · aprovada em ${dataBr(c.data)}</div>`, `<span class="grid-numero">${qtd(c.quantidade, 4)}</span> ${u}<div>${idade(c.idade)}</div>`)).join(""), o.ordens_servico.length) : ""}
        ${secao("pd_transf", "Transferências em aberto", (o.transferencias || []).map((t) => linha(
            `<a href="${base()}/purchase/stock_transfers/view/${t.codigo}">Transferência ${escapar(t.codigo)}</a><div class="grid-subtitulo">${escapar(t.origem_nome || "")} → ${escapar(t.destino_nome || "")} · ${dataBr(t.data)}</div>`,
            `<span class="grid-numero">${t.sentido === "E" ? "+" : "−"}${qtd(t.quantidade, 4)}</span> ${escapar(t.unidade || "")}`)).join("") || vazio("Nenhuma transferência em aberto com os setores escolhidos."), (o.transferencias || []).length)}
        ${(o.empenhos || []).length ? secao("pd_empenhos", "Empenhos de ordens de produção", o.empenhos.map((e) => linha(`OP ${escapar(e.numero || e.codigo)}${e.previsao ? `<div class="grid-subtitulo">previsão ${dataBr(e.previsao)}</div>` : ""}`, `<span class="grid-numero">${qtd(e.quantidade, 4)}</span> ${u}`)).join(""), o.empenhos.length) : ""}
        ${secao("pd_fornecedores", "Fornecedores e prazo de entrega", fornecedores(o), (o.fornecedores_produto || []).length)}
        ${secao("pd_andamento", "Solicitações e cotações em aberto", [
            ...(o.solicitacoes_aguardando || []).map((s) => linha(`<a href="${base()}/purchase/purchase_requests/view/${s.codigo}">Solicitação ${escapar(s.codigo)}</a><div class="grid-subtitulo">${dataBr(s.data)} · ${escapar(s.solicitante || "")}${s.cotacao ? ` · cotação ${s.cotacao}` : ""}</div>`, `<span class="grid-numero">${qtd(s.quantidade, 4)}</span> ${escapar(o.unidade_base)}`)),
            ...(o.cotacoes_abertas || []).map((c) => linha(`<a href="${base()}/purchase/quotations/view/${c.codigo}">Cotação ${escapar(c.codigo)}</a><div class="grid-subtitulo">${dataBr(c.data)}</div>`, `<span class="grid-numero">${qtd(c.quantidade, 4)}</span> ${escapar(o.unidade_compra)}`)),
        ].join("") || vazio("Nenhuma solicitação aguardando nem cotação em aberto."), (o.solicitacoes_aguardando || []).length + (o.cotacoes_abertas || []).length)}
        <p class="grid-subtitulo mt-2 mb-0">As listas mostram até ${o.limite_listas || 20} documentos, só das empresas liberadas para você.</p>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/general/products/view/${encodeURIComponent(o.produto)}`,
        rotuloAbrir: "Abrir produto",
        editar: "",
        menu: itensMenu(o),
    });
    return { titulo, subtitulo, corpo, rodape };
}

// Número da conta → abre a seção de onde ele vem
$(document).on("click", ".nc-ir", function (e) {
    e.preventDefault();
    const alvo = document.getElementById(String($(this).attr("href")).slice(1));
    if (!alvo) return;
    alvo.open = true;
    alvo.scrollIntoView({ behavior: "smooth", block: "start" });
    $(alvo).addClass("nc-destaque");
    setTimeout(() => $(alvo).removeClass("nc-destaque"), 1500);
});
