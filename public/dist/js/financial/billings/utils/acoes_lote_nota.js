import { escapar } from "../../../helpers/modal_busca.js";
import { janela } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { criarEditorRateio } from "../../rateio/rateio.js";
import { abrirTributosItem } from "./tributos_nota.js";
import { abrirIbsCbs, digitadoDoCalculo } from "./ibscbs_nota.js";

/*
 * Ações em lote da nota de entrada (computador e celular; api/docs/nota_entrada/05_cliente_e_lote.md): CFOP, origem do CST,
 * impostos, IBS/CBS e ordem de compra nos itens marcados (sem nenhum marcado, em todos), e o rateio das parcelas.
 * O item marcado fica com produto.marcado = true; a ordem de compra em produto.ordem_compra e produto.item_ordem_compra.
 */

const num = (v) => Number(v) || 0;
const r2 = (v) => Math.round((num(v) + Number.EPSILON) * 100) / 100;
const itens = () => window.produtosSelecionados || [];
const marcados = () => itens().filter((p) => p.marcado);
const alvo = () => (marcados().length ? marcados() : itens());
const textoAlvo = () => {
    const n = marcados().length;
    if (n) return n === 1 ? "no item marcado" : `nos ${n} itens marcados`;
    return itens().length === 1 ? "no item da nota" : `em todos os ${itens().length} itens`;
};
const ORIGENS = [
    "0 - Nacional", "1 - Estrangeira, importação direta", "2 - Estrangeira, comprada no mercado interno", "3 - Nacional, com mais de 40% e até 70% de conteúdo importado",
    "4 - Nacional, pelos processos produtivos básicos", "5 - Nacional, com até 40% de conteúdo importado", "6 - Estrangeira, importação direta, sem similar nacional",
    "7 - Estrangeira, comprada no mercado interno, sem similar nacional", "8 - Nacional, com mais de 70% de conteúdo importado",
];

let opcoes = {};

/** Caixa de seleção do item, na célula do código. */
export const caixaItem = (p, index) => `<input type="checkbox" class="item-marcado mr-1" data-index="${index}" aria-label="Marcar ${escapar(p.descricao)}" ${p.marcado ? "checked" : ""}>`;

/** Ordem de compra do item, abaixo da descrição. */
export const linhaOrdem = (p) => (p.ordem_compra
    ? `<div class="grid-subtitulo"><span class="badge badge-light border mr-1">Ordem de compra ${escapar(p.ordem_compra)}</span>${p.item_ordem_compra ? `item ${escapar(p.item_ordem_compra)}` : ""}</div>` : "");

/** Botão e "marcar todos" conforme os itens da nota. */
export function atualizarLote() {
    const n = marcados().length;
    $("#acoes_lote").toggleClass("d-none", !itens().length);
    $("#btn-acoes-lote-texto").text(n ? `Ações em lote (${n})` : "Ações em lote");
    $("#marcar_todos").prop("checked", n > 0 && n === itens().length).prop("indeterminate", n > 0 && n < itens().length);
}

const negado = (html) => Swal.fire({ icon: "error", title: "Acesso Negado", html, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });

/** Impostos digitados: transação de impostos digitados ou permissão 033.19 (senão, o aviso). */
export function podeDigitarTributos() {
    const digitada = String($("#transacao option:selected").data("transf_impostos") || "").toUpperCase() === "S";
    const aviso = avisoPermissao("tributos");
    if (!aviso || digitada) return true;
    negado(aviso);
    return false;
}

const perguntar = (titulo, html, aoConfirmar, foco) => Swal.fire({
    title: titulo, html: `<p class="text-left ajuda">Vale ${textoAlvo()}.</p>${html}`, showCancelButton: true, confirmButtonText: "Aplicar", cancelButtonText: "Cancelar", focusConfirm: false,
    didOpen: () => document.getElementById(foco)?.focus(), preConfirm: aoConfirmar,
});

async function cfopEmLote() {
    const lista = opcoes.cfops();
    if (!lista.length) { toastr.warning("A transação não tem CFOP relacionado: a API escolhe pela regra fiscal ao salvar."); return; }
    const r = await perguntar("CFOP dos itens", `
        <div class="form-group text-left"><label for="lote_cfop">CFOP</label>
            <select id="lote_cfop" class="form-control">${lista.map((c) => `<option value="${escapar(c.valor)}">${escapar(c.texto)}</option>`).join("")}</select>
            <div class="ajuda">Itens com ICMS-ST costumam usar outro CFOP: marque só os que devem mudar.</div></div>`,
    () => $("#lote_cfop").val(), "lote_cfop");
    if (!r.isConfirmed) return;
    alvo().forEach((p) => { p.cfop = r.value; });
    opcoes.aoMudar();
}

/** Impostos calculados pela regra no formato dos digitados; null quando a regra tem algo que a digitação não guarda. */
export function digitadosDoCalculo(c) {
    if (!c || !c.icms) return null;
    const especial = num(c.icms.reducao) || num(c.icms.diferimento) || num(c.icms.recolhimento?.valor) || num(c.icms.desoneracao?.valor) || num(c.icms.creditoSimples?.valor)
        || num(c.icmsSt?.pauta) || num(c.icmsSt?.reducao) || num(c.monofasico?.valor) || num(c.difal?.valor) || num(c.ipi?.valorDevolvido);
    if (especial || !/^\d{3,4}$/.test(String(c.icms.cst || ""))) return null;
    return {
        cst: String(c.icms.cst), aliquota_icms: num(c.icms.aliquota), incidencia_icms: num(c.icms.incidencia) || 100, aliquota_st: num(c.icmsSt?.aliquota), margem_st: num(c.icmsSt?.margem),
        aliquota_fcp: num(c.fcp?.aliquota), cst_ipi: String(c.ipi?.cst || ""), aliquota_ipi: num(c.ipi?.aliquota), tipo_ipi: c.ipi?.tipoTributacao === "V" ? "V" : "A",
        cst_pis: String(c.pis?.cst || ""), aliquota_pis: num(c.pis?.aliquota), cst_cofins: String(c.cofins?.cst || ""), aliquota_cofins: num(c.cofins?.aliquota),
    };
}

async function origemEmLote() {
    if (!podeDigitarTributos()) return;
    const r = await perguntar("Origem da mercadoria (CST do ICMS)", `
        <div class="form-group text-left"><label for="lote_origem">Origem</label>
            <select id="lote_origem" class="form-control">${ORIGENS.map((t) => `<option value="${t[0]}">${t}</option>`).join("")}</select>
            <div class="ajuda">Troca só o primeiro número do CST. Os impostos do item passam a ser digitados, com as alíquotas que já estão no cálculo.</div></div>`,
    () => $("#lote_origem").val(), "lote_origem");
    if (!r.isConfirmed) return;
    const fora = [];
    alvo().forEach((p) => {
        const atual = p.tributos || digitadosDoCalculo(opcoes.calculo(p));
        if (!atual || p.xml) { fora.push(p); return; }
        if (String(atual.cst)[0] !== r.value) p.tributos = { ...atual, cst: r.value + String(atual.cst).slice(1) };
    });
    opcoes.aoMudar();
    if (fora.length) {
        Swal.fire({
            icon: "info", title: "Confira os itens que não mudaram",
            html: `<p class="text-left">Estes itens têm os impostos do XML, ainda não foram calculados ou têm redução, diferimento ou outra regra que a digitação não guarda. Use <b>Impostos</b> para informar os valores.</p><ul class="text-left mb-0">${fora.map((p) => `<li>${escapar(`${p.codigo} - ${p.descricao}`)}</li>`).join("")}</ul>`,
        });
    }
}

function impostosEmLote() {
    if (!podeDigitarTributos()) return;
    const lista = alvo();
    const calculado = digitadosDoCalculo(opcoes.calculo(lista[0]));
    abrirTributosItem({
        titulo: "Impostos dos itens", descricao: `Vale ${textoAlvo()}.`,
        ajuda: "Os valores digitados substituem as regras fiscais nestes itens (o IBS/CBS tem uma ação própria). O item que já tem CST digitado mantém a própria origem.",
        produto: { tributos: lista[0].tributos || calculado }, permiteRegra: lista.some((p) => p.tributos),
        aoSalvar: (t) => {
            lista.forEach((p) => {
                if (!t) { p.tributos = undefined; return; }
                p.tributos = { ...t, cst: p.tributos ? String(p.tributos.cst)[0] + t.cst.slice(1) : t.cst };
            });
            opcoes.aoMudar();
        },
    });
}

/** IBS/CBS digitado em uma lista de itens da nota. */
export function digitarIbsCbs(lista, { titulo, descricao }) {
    if (!podeDigitarTributos()) return;
    abrirIbsCbs({
        titulo, descricao, valor: lista[0].ibscbs || digitadoDoCalculo((opcoes.calculo(lista[0]) || {}).ibscbs),
        voltar: lista.some((p) => p.ibscbs) ? (lista.some((p) => p.xml) ? "Voltar ao cálculo automático" : "Voltar à regra fiscal") : "",
        aoAplicar: (v) => { lista.forEach((p) => { p.ibscbs = v || undefined; }); opcoes.aoMudar(); },
    });
}
const ibscbsEmLote = () => digitarIbsCbs(alvo(), { titulo: "IBS/CBS dos itens", descricao: `Vale ${textoAlvo()}.` });

async function ordemEmLote() {
    const lista = alvo();
    const igual = (c) => (lista.every((p) => String(p[c] || "") === String(lista[0][c] || "")) ? String(lista[0][c] || "") : "");
    const r = await perguntar("Ordem de compra", `
        <div class="form-row text-left">
            <div class="form-group col-8"><label for="lote_ordem">Ordem de compra</label><input type="text" id="lote_ordem" class="form-control" maxlength="15" autocomplete="off" value="${escapar(igual("ordem_compra"))}"></div>
            <div class="form-group col-4"><label for="lote_ordem_item">Item</label><input type="text" id="lote_ordem_item" class="form-control" maxlength="6" inputmode="numeric" autocomplete="off" value="${escapar(igual("item_ordem_compra"))}"></div>
        </div><div class="ajuda text-left">Vai para os campos do pedido no XML da NF-e. Em branco, tira a ordem dos itens.</div>`,
    () => {
        const ordem = String($("#lote_ordem").val() || "").trim();
        const item = String($("#lote_ordem_item").val() || "").trim();
        if (item && !/^\d{1,6}$/.test(item)) { Swal.showValidationMessage("O item da ordem de compra aceita só números."); return false; }
        if (item && !ordem) { Swal.showValidationMessage("Informe a ordem de compra."); return false; }
        return { ordem, item };
    }, "lote_ordem");
    if (!r.isConfirmed) return;
    lista.forEach((p) => { p.ordem_compra = r.value.ordem; p.item_ordem_compra = r.value.item; });
    opcoes.aoMudar();
}

/* Rateio das parcelas: as partes (plano, centro, projeto, atividade) valem para todas, na mesma proporção. */
let partes = []; // [{ plano, plano_texto, ..., fracao }]
let sugerido = null; // rateio do pedido de compra em uso: { pedidos, sem_rateio, media }
const valoresParcelas = () => $(".parcelas_valor").map((_, el) => lerValor(el.value)).get();
/** "1.234,56" ou "1234.56" (como as parcelas são geradas) → número. */
export function lerValor(texto) {
    const t = String(texto ?? "").trim();
    return num(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
}

/** Linhas do rateio de uma parcela: a sobra dos centavos fica na maior parte. Pura. */
export function ratearValor(lista, valor) {
    const linhas = lista.map((p) => ({ plano: p.plano, centro: p.centro || undefined, projeto: p.projeto || undefined, atividade: p.atividade || undefined, valor: r2(valor * p.fracao) }));
    const sobra = r2(valor - linhas.reduce((s, l) => s + l.valor, 0));
    if (linhas.length && sobra) {
        const maior = linhas.reduce((m, l) => (l.valor > m.valor ? l : m), linhas[0]);
        maior.valor = r2(maior.valor + sobra);
    }
    return linhas;
}
export const rateioDaParcela = (valor) => (partes.length ? ratearValor(partes, valor).filter((l) => l.valor > 0) : undefined);

function desenharRateio() {
    $("#resumo_rateio").html(partes.length
        ? `<i class="fas fa-sitemap mr-1"></i>Todas as parcelas: ${partes.map((p) => `${escapar(p.plano_texto || p.plano)} (${(p.fracao * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%)`).join(" · ")}${sugerido ? `<div>Sugerido pelo rateio do pedido ${sugerido.pedidos.join(", ")}${sugerido.media ? " (média, porque as parcelas ou os pedidos têm divisões diferentes)" : ""}${sugerido.sem_rateio.length ? `. Sem rateio: pedido ${sugerido.sem_rateio.join(", ")}` : ""}. Confira em Ratear parcelas.</div>` : ""}` : "");
}

/** Rateio dos pedidos trazidos para a nota: entra quando ainda não há rateio e o usuário pode ratear. */
export function sugerirRateio(r) {
    if (!r || !r.partes.length || !opcoes.geraParcelas()) return;
    const pedidos = `${r.pedidos.length === 1 ? "O pedido" : "Os pedidos"} ${r.pedidos.join(", ")} ${r.pedidos.length === 1 ? "tem" : "têm"} rateio`;
    if (avisoPermissao(opcoes.cliente() ? "ratear-receber" : "ratear-pagar")) { toastr.info(`${pedidos}, mas o seu usuário não tem permissão para ratear: as parcelas ficam sem rateio.`); return; }
    if (partes.length) { toastr.info(`${pedidos}. O rateio que já está na nota foi mantido: confira em Ratear parcelas.`); return; }
    const nome = (codigo, n) => (codigo ? `${codigo}${n ? ` - ${n}` : ""}` : "");
    partes = r.partes.map((p) => ({
        plano: p.plano, plano_texto: nome(p.plano, p.plano_nome), centro: p.centro, centro_texto: nome(p.centro, p.centro_nome), projeto: p.projeto, projeto_texto: nome(p.projeto, p.projeto_nome),
        atividade: p.atividade, atividade_texto: nome(p.atividade, p.atividade_nome), fracao: p.fracao,
    }));
    sugerido = { pedidos: r.pedidos, sem_rateio: r.sem_rateio, media: r.media };
    desenharRateio();
}
/** Itens desligados do pedido: o rateio que veio dele sai junto; o digitado fica. */
export const soltarRateioSugerido = () => { if (sugerido) limparRateio(); };

function ratear() {
    const aviso = avisoPermissao(opcoes.cliente() ? "ratear-receber" : "ratear-pagar");
    if (aviso) { negado(aviso); return; }
    const total = r2(valoresParcelas().reduce((s, v) => s + v, 0));
    if (!(total > 0)) { toastr.warning("Escolha a forma de pagamento para gerar as parcelas antes de ratear."); return; }
    const $m = janela("Ratear parcelas", "A divisão vale para todas as parcelas, na mesma proporção", "modal-lg");
    const $corpo = $m.find(".modal-body").html('<div id="rateio_nota"></div><div class="campo-alerta text-danger mt-2" id="rateio_nota_erro" style="white-space:pre-line"></div>');
    const deCampo = (id) => ({ codigo: num($(`#${id}_id`).val()), texto: $(`#${id}`).text().trim() });
    const plano = deCampo("plano_financeiro"); const centro = deCampo("centro_custo");
    const iniciais = partes.length ? ratearValor(partes, total).map((l, i) => ({ ...partes[i], valor: l.valor }))
        : [{ plano: plano.codigo, plano_texto: plano.texto, centro: centro.codigo, centro_texto: centro.texto, valor: total }];
    const editor = criarEditorRateio($corpo.find("#rateio_nota"), { total, linhas: iniciais });
    $m.find(".modal-footer").html(`${partes.length ? '<button type="button" class="btn btn-light border mr-auto" id="rateio_tirar">Tirar o rateio</button>' : ""}
        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="rateio_aplicar">Aplicar</button>`);
    $m.find("#rateio_tirar").on("click", () => { limparRateio(); $m.modal("hide"); });
    $m.find("#rateio_aplicar").on("click", () => {
        const pendencia = editor.quantidade() ? editor.pendencia() : "Inclua ao menos uma linha.";
        $m.find("#rateio_nota_erro").text(pendencia);
        if (pendencia) return;
        const textos = $corpo.find("[data-rateio-buscar=plano]").map((_, el) => $(el).closest(".input-group").find("input").val()).get();
        partes = editor.linhas().map((l, i) => ({ ...l, plano_texto: textos[i], fracao: l.valor / total }));
        sugerido = null;
        desenharRateio();
        $m.modal("hide");
    });
}

/** Sem parcelas (transação sem financeiro) ou troca de cliente/fornecedor: o rateio deixa de valer. */
export function limparRateio() {
    partes = [];
    sugerido = null;
    desenharRateio();
}

/** opcoes: aoMudar() redesenha os itens, cfops() → [{ valor, texto }], calculo(item) → impostos calculados, cliente() → nota de cliente, geraParcelas(). */
export function iniciarAcoesLote(config) {
    opcoes = config;
    partes = [];
    sugerido = null;
    const acoes = { cfop: cfopEmLote, origem: origemEmLote, impostos: impostosEmLote, ibscbs: ibscbsEmLote, ordem: ordemEmLote };
    $(document).off(".lote")
        .on("click.lote", "[data-lote]", function (e) { e.preventDefault(); if (itens().length) acoes[$(this).data("lote")](); })
        .on("change.lote", ".item-marcado", function () { const p = itens()[$(this).data("index")]; if (p) p.marcado = this.checked; atualizarLote(); })
        .on("change.lote", "#marcar_todos", function () { itens().forEach((p) => { p.marcado = this.checked; }); $(".item-marcado").prop("checked", this.checked); atualizarLote(); })
        .on("click.lote", "#btn-ratear", ratear);
}
