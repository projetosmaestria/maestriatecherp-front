import { escapar, moeda, qtd, dataBr, base, rodapePrevia, janela, falhou } from "../../helpers/acoes_registro.js";
import { api_requisicao } from "../../helpers/api/requisicao.js";
import { linkPermitido } from "../../helpers/permissao.js";
import { contar, selo } from "../comum.js";
import { menuContratoEditora } from "./menu.js";

/*
 * Prévia do contrato da Editora (painel ao lado da grid) e a janela com tudo: edições, assinaturas, outros itens,
 * parcelas e notas. GET /editora/contratos/:id.
 */

export const SITUACOES = { EA: "warning", RE: "danger", AI: "success", AP: "success", FP: "info", FI: "primary", BM: "secondary", CA: "secondary" };
const PARCELAS = { PREVISTA: ["Prevista", "light border"], RECEBIDA: ["Recebida", "success"], VENCIDA: ["Vencida", "danger"], A_VENCER: ["A vencer", "info"] };
const LINHAS_NA_PREVIA = 8;

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const numero = (valor) => `<span class="grid-numero">${moeda(valor)}</span>`;
const seloParcela = (p) => selo(...(PARCELAS[p.situacao] || [p.situacao, "light border"]));
const seloEnvio = (e) => (e.envio === "ENVIADA" ? selo("Enviada", "success") : selo("A enviar", "warning"));

/** Cor do status: o desktop grava em BGR. */
export function corStatus(bgr) {
    const n = Number(bgr) || 0;
    return `rgb(${n & 255}, ${(n >> 8) & 255}, ${(n >> 16) & 255})`;
}
export const nomeDoStatus = (r) => (r.status_nome ? `<i class="fas fa-circle mr-1" style="color:${corStatus(r.status_cor)}" aria-hidden="true"></i>${escapar(r.status_nome)}` : "");

export async function carregarContrato(codigo) {
    const r = await api_requisicao("GET", `/editora/contratos/${encodeURIComponent(codigo)}`);
    if (!r.ok) throw r;
    return r.dados;
}

const cortar = (lista, desenhar, um, varios) => `${lista.slice(0, LINHAS_NA_PREVIA).map(desenhar).join("")}${lista.length > LINHAS_NA_PREVIA ? `<div class="grid-subtitulo mt-1">Mais ${contar(lista.length - LINHAS_NA_PREVIA, um, varios)}: clique em Ver tudo.</div>` : ""}`;

export function desenharPrevia(d) {
    const pendentes = d.lista_edicoes.filter((e) => e.envio === "PENDENTE");
    const vencidas = d.parcelas.filter((p) => p.situacao === "VENCIDA");
    const editar = d.situacao === "EA" ? linkPermitido(`${base()}/sales/details/${encodeURIComponent(d.codigo)}`, "alterar") : "";
    const rodape = rodapePrevia({ abrir: `${base()}/sales/details_view/${encodeURIComponent(d.codigo)}`, rotuloAbrir: "Abrir", editar, menu: menuContratoEditora(d) });
    return {
        titulo: `Contrato ${escapar(d.codigo)}`,
        subtitulo: `${escapar(d.cliente_nome)}<br>${selo(d.situacao_nome, SITUACOES[d.situacao] || "secondary")}`,
        corpo: `
            <section class="pd-secao"><h3>Contrato</h3>
                ${linha("Status", nomeDoStatus(d))}
                ${linha("Cadastro", dataBr(d.data_cadastro))}
                ${linha("Vigência", d.inicio_vigencia ? `${dataBr(d.inicio_vigencia)} a ${dataBr(d.fim_vigencia)}` : "")}
                ${linha("Vendedor", escapar(d.vendedor_nome))}
                ${linha("Edições enviadas", d.edicoes ? `${d.enviadas} de ${d.edicoes}` : "")}
                ${linha("Vencido em aberto", d.vencido ? `<span class="text-danger">${numero(d.vencido)}</span>` : "")}
                ${linha("<strong>Valor</strong>", `<strong>${numero(d.valor)}</strong>`)}
            </section>
            ${d.assinaturas.length ? `<section class="pd-secao"><h3>Assinaturas</h3>${d.assinaturas.map((a) => linha(escapar(a.periodico_nome), `${a.enviadas} de ${a.edicoes} enviadas`)).join("")}</section>` : ""}
            <section class="pd-secao"><h3>Edições a enviar</h3>${pendentes.length ? cortar(pendentes, (e) => linha(escapar(e.nome), dataBr(e.lancamento)), "edição", "edições") : '<p class="text-muted mb-0">Nenhuma.</p>'}</section>
            <section class="pd-secao"><h3>Parcelas${vencidas.length ? ` <span class="badge badge-danger">${contar(vencidas.length, "vencida", "vencidas")}</span>` : ""}</h3>
                ${d.parcelas.length ? cortar(d.parcelas, (p) => linha(`${escapar(p.parcela)}ª · ${dataBr(p.vencimento)}`, `${numero(p.valor)} ${seloParcela(p)}`), "parcela", "parcelas") : '<p class="text-muted mb-0">Sem parcelas.</p>'}</section>
            ${d.notas.length ? `<section class="pd-secao"><h3>Notas</h3>${cortar(d.notas, (n) => linha(`NF ${escapar(n.numero || n.codigo)} · ${dataBr(n.emissao)}`, n.cancelada === "S" ? selo("Cancelada", "secondary") : numero(n.valor)), "nota", "notas")}</section>` : ""}
            ${d.observacoes ? `<section class="pd-secao"><h3>Observações</h3><div style="white-space:pre-line">${escapar(d.observacoes)}</div></section>` : ""}
            <button type="button" class="btn btn-light border btn-block" data-acao-editora="detalhes" data-codigo="${escapar(d.codigo)}"><i class="fas fa-list mr-1"></i>Ver tudo</button>`,
        rodape,
    };
}

/* ---------- janela com tudo ---------- */

/** Tabela de uma aba: colunas [título, (registro) => html, à direita?]. */
function tabela(colunas, registros, vazio) {
    if (!registros.length) return `<p class="text-muted mb-0">${vazio}</p>`;
    const classe = (direita) => (direita ? "text-right text-nowrap" : "");
    return `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0">
        <thead><tr>${colunas.map(([titulo, , direita]) => `<th class="${classe(direita)}">${titulo}</th>`).join("")}</tr></thead>
        <tbody>${registros.map((r) => `<tr>${colunas.map(([, valor, direita]) => `<td class="${classe(direita)}">${valor(r)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

const EDICOES = [
    ["Edição", (e) => `<div class="grid-titulo">${escapar(e.nome)}</div><div class="grid-subtitulo">${escapar(e.tipo_nome)}${e.volume ? ` · volume ${escapar(e.volume)}` : ""}</div>`],
    ["Lançamento", (e) => dataBr(e.lancamento)],
    ["Envio", (e) => `${seloEnvio(e)} ${dataBr(e.data_envio)}${e.data_reenvio ? `<div class="grid-subtitulo">Reenviada em ${dataBr(e.data_reenvio)}: ${escapar(e.motivo_reenvio)}</div>` : ""}`],
    ["Quantidade", (e) => qtd(e.quantidade), true], ["Unitário", (e) => moeda(e.unitario), true], ["Total", (e) => moeda(e.total), true],
];
const ASSINATURAS = [
    ["Periódico", (a) => escapar(a.periodico_nome)], ["Mídia", (a) => escapar(a.midia)], ["Tabela de preços", (a) => escapar(a.tabela)], ["Edição inicial", (a) => escapar(a.edicao_inicial)],
    ["Edições", (a) => escapar(a.edicoes), true], ["Enviadas", (a) => escapar(a.enviadas), true],
];
const OUTROS = [
    ["Item", (i) => `<div class="grid-titulo">${escapar(i.nome)}</div><div class="grid-subtitulo">${i.origem === "SERVICO" ? "Serviço" : "Produto"} ${escapar(i.codigo)}</div>`],
    ["Quantidade", (i) => qtd(i.quantidade), true], ["Unitário", (i) => moeda(i.unitario), true], ["Desconto", (i) => moeda(i.desconto), true], ["Total", (i) => moeda(i.total), true], ["Faturada", (i) => qtd(i.faturada), true],
];
const COLUNAS_PARCELAS = [
    ["Parcela", (p) => escapar(p.parcela)], ["Documento", (p) => escapar(p.documento)], ["Vencimento", (p) => dataBr(p.vencimento)], ["Situação", seloParcela], ["Recebida em", (p) => dataBr(p.pagamento)],
    ["Tipo de recebimento", (p) => escapar(p.tipo_recebimento)], ["Valor", (p) => moeda(p.valor), true], ["Recebido", (p) => moeda(p.pago), true],
];
const NOTAS = [
    ["Nota", (n) => `<a href="${base()}/financial/billings/view/${encodeURIComponent(n.codigo)}">${escapar(n.numero ? `${n.numero}/${n.serie}` : `Código ${n.codigo}`)}</a> ${n.reenvio === "S" ? selo("Reenvio", "light border") : ""} ${n.cancelada === "S" ? selo("Cancelada", "secondary") : ""}`],
    ["Emissão", (n) => dataBr(n.emissao)], ["Transação", (n) => escapar(n.transacao)], ["Valor", (n) => moeda(n.valor), true],
];

export async function verDetalhes(codigo) {
    const $m = janela(`Contrato ${escapar(codigo)}`, "");
    let d;
    try { d = await carregarContrato(codigo); } catch (r) { return falhou($m, r); }
    const abas = [
        ["Edições", d.lista_edicoes, EDICOES, "O contrato não tem edições."], ["Assinaturas", d.assinaturas, ASSINATURAS, "O contrato não tem assinaturas."],
        ["Outros itens", d.outros, OUTROS, "Só edições neste contrato."], ["Parcelas", d.parcelas, COLUNAS_PARCELAS, "O contrato não tem parcelas."], ["Notas", d.notas, NOTAS, "Nenhuma nota emitida."],
    ];
    $m.find("#titulo_acao_registro + .grid-subtitulo").html(`${escapar(d.cliente_nome)} · ${escapar(d.situacao_nome)} · ${moeda(d.valor)}`);
    $m.find(".modal-body").html(`
        <ul class="nav nav-tabs mb-3" role="tablist">${abas.map(([nome, lista], i) => `<li class="nav-item"><a class="nav-link ${i ? "" : "active"}" data-toggle="tab" role="tab" href="#aba_contrato_${i}">${nome} <span class="badge badge-light border">${lista.length}</span></a></li>`).join("")}</ul>
        <div class="tab-content">${abas.map(([, lista, colunas, vazio], i) => `<div class="tab-pane fade ${i ? "" : "show active"}" id="aba_contrato_${i}" role="tabpanel">${tabela(colunas, lista, vazio)}</div>`).join("")}</div>`);
}
