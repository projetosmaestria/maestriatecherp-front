import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, moeda, qtd, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { SITUACOES } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia da solicitação de compra na listagem (painel lateral, helpers/painel_detalhe.js), com
 * GET /solicitacoes_compra/:id/resumo: dados, observação, motivo da rejeição, cotação e orçamento ligados, estoque atual
 * e real por setor (fórmula de Parâmetros), outras solicitações aguardando do produto, última compra e último custo
 * (custos só com 009.11; sem ela o bloco aparece com cadeado).
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/solicitacoes_compra/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");

function bloqueado(mensagem) {
    return `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem)}"><i class="fas fa-lock mr-1"></i>Sem permissão para ver</a>`;
}

function estoque(o, casas) {
    const e = o.estoque;
    if (!e) return '<p class="text-muted mb-0">Não foi possível calcular o estoque agora.</p>';
    if (!e.setores.length) return `<p class="text-muted mb-0">Sem estoque nos setores das empresas liberadas para você.</p>`;
    const abaixo = o.produto_info && o.produto_info.estoque_min > 0 && e.total_atual < o.produto_info.estoque_min;
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Estoque atual</small><strong class="${e.total_atual <= 0 ? "text-danger" : ""}">${qtd(e.total_atual, casas)}</strong><small>${escapar(o.unidade)}</small></div>
            <div class="pd-indicador"><small>Estoque real</small><strong class="${e.total_real <= 0 ? "text-danger" : ""}">${qtd(e.total_real, casas)}</strong><small>pela fórmula de Parâmetros</small></div>
            ${o.produto_info && o.produto_info.estoque_min > 0 ? `<div class="pd-indicador"><small>Mínimo</small><strong class="${abaixo ? "text-danger" : ""}">${qtd(o.produto_info.estoque_min, casas)}</strong><small>${abaixo ? "abaixo do mínimo" : "acima do mínimo"}</small></div>` : ""}
        </div>
        ${e.setores.map((s) => linha(`${escapar(s.nome)}<div class="grid-subtitulo">${escapar(s.empresa || `Empresa ${s.filial}`)}</div>`,
            `<span class="grid-numero text-nowrap">${qtd(s.atual, casas)}</span><div class="grid-subtitulo text-nowrap">real ${qtd(s.real, casas)}</div>`)).join("")}
        ${e.componentes && e.componentes.length ? `<div class="grid-subtitulo mt-1" title="Fórmula do estoque real em Parâmetros do sistema">Real = ${escapar(e.componentes.join(", "))}</div>` : ""}`;
}

function cotacao(o) {
    const k = o.cotacao_info;
    if (!k) return "";
    const orc = (k.orcamentos || []).map((x) => `<a href="${base()}/purchase/purchase_quotes/view/${x.orcamento}">orçamento ${x.orcamento}</a>${x.fornecedor ? ` · ${escapar(x.fornecedor)}` : ""}`).join("<br>");
    return `<section class="pd-secao"><h3>Cotação</h3>
        ${linha("Cotação", `<a href="${base()}/purchase/quotations/view/${k.codigo}">${k.codigo}</a> · ${escapar(k.situacao_nome)}`)}
        ${linha("Quantidade cotada", k.quantidade !== null ? `${qtd(k.quantidade, o.decimais_quantidade)} ${escapar(o.unidade)}` : "")}
        ${linha("Orçamento gerado", orc)}
    </section>`;
}

function outras(o) {
    if (!o.outras_aguardando.length) return "";
    return `<section class="pd-secao"><h3>Outras aguardando deste produto</h3>${o.outras_aguardando.map((x) => linha(
        `<a href="${base()}/purchase/purchase_requests/view/${x.codigo}">Solicitação ${x.codigo}</a><div class="grid-subtitulo">${dataBr(x.data)}${x.solicitante_nome ? ` · ${escapar(x.solicitante_nome)}` : ""}${x.cotacao ? ` · cotação ${x.cotacao}` : ""}</div>`,
        `<span class="grid-numero text-nowrap">${qtd(x.quantidade, o.decimais_quantidade)}</span>`)).join("")}</section>`;
}

function compras(o) {
    const c = o.ultima_compra;
    const custo = o.custos && o.custos.bloqueado ? bloqueado(o.custos.mensagem) : `<span class="grid-numero">${moeda(o.custos.ultimo_custo)}</span>`;
    const unit = c && c.unitario !== null ? ` · ${moeda(c.unitario)}/${escapar(c.unidade || "un")}` : "";
    return `<section class="pd-secao"><h3>Compras do produto</h3>
        ${linha("Última compra", c ? `${dataBr(c.data)} · NF ${escapar(c.numero)}<div class="grid-subtitulo">${escapar(c.fornecedor || "")} · ${qtd(c.quantidade)} ${escapar(c.unidade || "")}${c.fator && c.fator !== 1 && c.unidade_base ? ` (= ${qtd(c.quantidade_base)} ${escapar(c.unidade_base)})` : ""}${unit}</div>` : '<span class="grid-subtitulo">sem compra registrada</span>')}
        ${linha("Último custo", custo)}
    </section>`;
}

export function desenharResumo(o) {
    lembrar(o);
    const [nomeSituacao, cor] = SITUACOES[o.situacao] || [o.situacao_nome, "secondary"];
    const casas = o.decimais_quantidade ?? 3;
    const titulo = escapar(o.descricao || `Produto ${o.produto}`);
    const subtitulo = `Solicitação ${escapar(o.codigo)} · ${qtd(o.quantidade, casas)} ${escapar(o.unidade)}<br>
        <span class="badge badge-${cor}">${escapar(nomeSituacao)}</span>${o.geracao === "A" ? ' <span class="badge badge-info">Automática</span>' : ""}${o.data_vencida ? ' <span class="badge badge-danger">data esperada vencida</span>' : ""}`;
    const corpo = `
        <section class="pd-secao">
            ${linha("Produto", `<span class="grid-numero">${escapar(o.produto)}</span>${o.referencia ? ` · ref. ${escapar(o.referencia)}` : ""}${o.produto_info && o.produto_info.grupo ? `<div class="grid-subtitulo">${escapar(o.produto_info.grupo)}${o.produto_info.marca ? ` · ${escapar(o.produto_info.marca)}` : ""}</div>` : ""}`)}
            ${linha("Solicitante", escapar(o.solicitante_nome || ""))}
            ${linha("Empresa", escapar(o.empresa || `Empresa ${o.filial}`))}
            ${linha("Solicitada em", dataBr(o.data))}
            ${linha("Data esperada", o.data_expec_receb ? dataBr(o.data_expec_receb) : '<span class="grid-subtitulo">não informada</span>')}
        </section>
        ${textoValido(o.observacao) ? `<section class="pd-secao"><h3>Observação</h3><div class="small" style="white-space:pre-line">${escapar(o.observacao)}</div></section>` : ""}
        ${o.situacao === "R" && o.motivo_rejeicao ? `<section class="pd-secao"><h3>Motivo da rejeição</h3><div class="small text-danger" style="white-space:pre-line">${escapar(o.motivo_rejeicao)}</div></section>` : ""}
        ${cotacao(o)}
        <section class="pd-secao"><h3>Estoque por setor</h3>${estoque(o, casas)}</section>
        ${outras(o)}
        ${compras(o)}`;
    const rodape = rodapePrevia({
        abrir: `${base()}/purchase/purchase_requests/view/${encodeURIComponent(o.codigo)}`,
        rotuloAbrir: "Abrir solicitação",
        editar: !o.bloqueio_alteracao ? linkPermitido(`${base()}/purchase/purchase_requests/edit/${encodeURIComponent(o.codigo)}`, "alterar") : "",
        menu: itensMenu(o),
    });
    return { titulo, subtitulo, corpo, rodape };
}
