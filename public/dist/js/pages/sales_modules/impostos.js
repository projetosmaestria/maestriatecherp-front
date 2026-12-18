import { api_requisicao } from "../../helpers/api/requisicao.js";
import { DecimalToFloat, DecimalInterno } from "./helper.js";

/*
 * Impostos do orçamento/pedido/OS pela API (POST /fiscal/impostos, etapa 6D do cálculo de impostos — ver
 * api/docs/fiscal/08_etapa6_proposta.md). Usado no computador (sales_new.js), no celular (sales_mobile.js) e no
 * checklist. O cálculo daqui só serve para MOSTRAR: na gravação a API recalcula tudo (POST/PUT /pedidos_venda) e ignora
 * os impostos mandados pela tela.
 *
 * - lerItens("produtos" | "servicos"): itens da tela, com o desconto TOTAL do item tirado de quantidade × unitário −
 *   total da linha (vale para as três telas: no computador a coluna de desconto é unitária, no celular e no checklist
 *   é o desconto do item). A gravação usa a mesma leitura, para a conta da tela e a da API serem iguais.
 * - montarEntrada(): corpo do POST /fiscal/impostos (empresa, cliente, transação, consumidor final, presença e frete
 *   com os códigos da NF-e, despesas do cabeçalho e itens por sequência; desconto geral rateado como a API grava).
 * - Impostos(): calcula, preenche os campos de tributos e o total e mostra os avisos do cálculo.
 * - totalCalculado(): total do cálculo (sem o acréscimo financeiro) se ainda vale para o que está na tela; senão null.
 */

const arred = (v, casas = 2) => Math.round((Number(v) + Number.EPSILON) * 10 ** casas) / 10 ** casas;
const num = (v) => DecimalToFloat(v) || 0;
const valorCampo = (seletor) => num($(seletor).val());

// Frete do desktop (letra gravada em cad_orca.FRETE) → modFrete da NF-e
const FRETE_NFE = { C: 0, F: 1, T: 2, R: 3, D: 4, S: 9 };

/** Presença gravada pelo desktop (índice do combo, 6 = "outros") → código da NF-e (0–5, 9). −1/vazio = null. */
function presencaNfe(valor) {
    if (valor === null || valor === undefined || String(valor).trim() === "") return null;
    const n = Number(valor);
    if (n === 6 || n === 9) return 9;
    return Number.isInteger(n) && n >= 0 && n <= 5 ? n : null;
}

/** Itens da tela (produtos ou serviços); no checklist, só as linhas marcadas (as desmarcadas trocam de classe). */
function lerItens(tipo = "produtos") {
    const ids = $(`.${tipo}_id`);
    const seqs = $(`.${tipo}_seq`);
    const qtds = $(`.${tipo}_qtd`);
    const precos = $(`.${tipo}_preco`);
    const descs = $(`.${tipo}_desc`);
    const totais = $(`.${tipo}_total`);
    const itens = [];
    for (let i = 0; i < ids.length; i++) {
        const codigo = ids[i] && ids[i].value;
        if (!codigo) continue;
        const quantidade = num(qtds[i] && qtds[i].innerText);
        const unitario = num(precos[i] && precos[i].innerText);
        const bruto = arred(quantidade * unitario);
        let desconto;
        if (totais[i]) desconto = arred(bruto - num(totais[i].innerText));
        else desconto = arred(num(descs[i] && descs[i].innerText) * quantidade);
        if (!(desconto > 0)) desconto = 0;
        if (desconto > bruto) desconto = bruto;
        itens.push({ sequencia: parseInt(seqs[i] && seqs[i].value, 10) || i + 1, codigo, quantidade, unitario, desconto, bruto });
    }
    return itens;
}

/** Rateia o desconto geral do cabeçalho nos itens, proporcional ao líquido (igual à API: ratearDesconto). */
function ratearDesconto(itens, descontoTotal) {
    if (!Number.isFinite(descontoTotal)) return itens;
    const atual = arred(itens.reduce((t, i) => t + i.desconto, 0));
    let resto = arred(descontoTotal - atual);
    if (!itens.length || Math.abs(resto) < 0.005) return itens;
    const base = itens.reduce((t, i) => t + (i.bruto - i.desconto), 0);
    if (base <= 0) return itens;
    // Proporcional ao líquido de cada item sobre a diferença inteira (igual à API); a sobra fica no último
    const diferenca = resto;
    itens.forEach((item, n) => {
        const parte = n === itens.length - 1 ? resto : arred(diferenca * ((item.bruto - item.desconto) / base));
        const aplicado = Math.max(-item.desconto, Math.min(parte, item.bruto - item.desconto));
        item.desconto = arred(item.desconto + aplicado);
        resto = arred(resto - aplicado);
    });
    return itens;
}

/** Transação que a API vai usar (mesma regra de transacao_venda.resolver: parâmetro × escolhida × gravada). */
function transacaoEfetiva() {
    const parametro = Number($("#transacao_parametro").val()) || 0;
    const informada = Number($("#transacao").val()) || 0;
    const gravada = Number($("#transacao_gravada").val()) || 0;
    const edicao = !!$("#codigo").val() && gravada > 0 && String($("#filial_gravada").val() || "") === String($("#filial_id").val() || "");
    if (edicao) return !parametro && informada ? informada : gravada;
    return parametro || informada;
}

// Só as telas de venda ligam o cálculo (ativarCalculo): outras telas que importam helper_form_sale.js (ex.: nota de
// entrada) seguem com o total antigo e sem consulta à API
let ativo = false;
function ativarCalculo() { ativo = true; }
const calculoAtivo = () => ativo;

// No pedido aprovado (só dados gerais) a tela não recalcula (a API também não)
const tributosLigados = () => ativo && $("#modo_edicao").val() !== "dados_gerais";
// Caixa "Tributos" desmarcada (cad_orca.TRIBUTOS = 'N'): vai ao cálculo como tributos = N, como a gravação (ponto 14 do
// fiscal: ICMS, IPI, PIS/COFINS, ISS e retenções zerados; IBS/CBS pela regra) — a tela mostra o que será gravado
const caixaTributos = () => !$("#tributos").length || $("#tributos").is(":checked");

/** Corpo do POST /fiscal/impostos a partir da tela; null quando falta empresa, cliente ou itens. */
function montarEntrada() {
    const empresa = $("#filial_id").val();
    const cliente = $("#cliente_id").val();
    // A coluna de desconto do checklist (e do celular) é o desconto do item; a leitura acima já trata os dois casos
    const produtos = ratearDesconto(lerItens("produtos"), $("#desconto_produto").length ? valorCampo("#desconto_produto") : NaN);
    const servicos = ratearDesconto(lerItens("servicos"), $("#desconto_servico").length ? valorCampo("#desconto_servico") : NaN);
    if (!empresa || !cliente || (!produtos.length && !servicos.length)) return null;

    const entrada = {
        empresa_id: Number(empresa) || empresa,
        cliente_id: Number(cliente) || cliente,
        produtos: produtos.map((p) => ({ sequencia: p.sequencia, produto: Number(p.codigo) || p.codigo, quantidade: p.quantidade, valor_unitario: p.unitario, desconto: p.desconto })),
        servicos: servicos.map((s) => ({ sequencia: s.sequencia, servico: Number(s.codigo) || s.codigo, quantidade: s.quantidade, valor_unitario: s.unitario, desconto: s.desconto, status: "A" })),
    };
    const transacao = transacaoEfetiva();
    if (transacao > 0) entrada.transacao = transacao;
    if (!caixaTributos()) entrada.tributos = "N";
    const consumidor = $("#consumidor_final").val();
    if (consumidor === "S" || consumidor === "N") entrada.consumidor_final = consumidor;
    const presenca = presencaNfe($("#indicador_presenca").val());
    if (presenca !== null) entrada.presenca = presenca;
    const frete = FRETE_NFE[String($("#frete").val() || "").toUpperCase()];
    if (frete !== undefined) entrada.frete = frete;
    if (entrada.produtos.length) {
        entrada.cabecalho = { frete: arred(valorCampo("#valor_frete")), seguro: arred(valorCampo("#valor_seguro")), outras: arred(valorCampo("#outras_despesas")) };
    }
    if (entrada.servicos.length) {
        entrada.servico = { subtrair: { inss: $("#subtr_inss").is(":checked") ? "S" : "N", irrf: $("#subtr_irff").is(":checked") ? "S" : "N" } };
    }
    // Previsão de viagem CIF (general/sales/previsao_viagem.js): o frete no unitário dos produtos, como a API grava
    if (window.previsaoViagem && typeof window.previsaoViagem.ajustarEntrada === "function") window.previsaoViagem.ajustarEntrada(entrada);
    return entrada;
}

// Último cálculo (por chave = corpo enviado), para não repetir a consulta e para o total saber se ainda vale
let ultimo = { chave: null, resultado: null, erros: [] };
let emAndamento = null;
let agendado = null;

/** Despesas somadas ao total quando o pedido só tem serviços (como a API: totalGeral). */
function despesasSemProdutos(entrada) {
    if (entrada && entrada.produtos && entrada.produtos.length) return 0;
    return arred(valorCampo("#valor_frete") + valorCampo("#valor_seguro") + valorCampo("#outras_despesas"));
}

/**
 * Calcula pela API. Devolve { ok, resultado, erros, avisos, total } (total sem o acréscimo financeiro) ou null quando
 * ainda não dá para calcular (sem empresa, cliente ou itens) ou no pedido aprovado.
 */
async function GetImpostos() {
    if (!tributosLigados()) return null;
    const entrada = montarEntrada();
    if (!entrada) return null;
    const chave = JSON.stringify(entrada);
    if (ultimo.chave === chave && (ultimo.resultado || ultimo.erros.length)) return resumo(entrada);
    if (emAndamento && emAndamento.chave === chave) return emAndamento.promessa;

    const promessa = (async () => {
        const r = await api_requisicao("POST", "/fiscal/impostos", entrada);
        if (r.ok && r.dados) {
            ultimo = { chave, resultado: r.dados, erros: [] };
        } else {
            const erros = r.dados && Array.isArray(r.dados.erros) && r.dados.erros.length
                ? r.dados.erros
                : [r.mensagem || (r.status ? `Não foi possível calcular os impostos (HTTP ${r.status}).` : "Não foi possível calcular os impostos agora.")];
            ultimo = { chave, resultado: null, erros };
        }
        return resumo(entrada);
    })();
    emAndamento = { chave, promessa };
    try {
        return await promessa;
    } finally {
        if (emAndamento && emAndamento.chave === chave) emAndamento = null;
    }
}

function resumo(entrada) {
    const r = ultimo.resultado;
    if (!r) return { ok: false, resultado: null, erros: ultimo.erros, avisos: [], total: null };
    const total = arred(Number((r.total && r.total.total) || 0) + despesasSemProdutos(entrada));
    return { ok: true, resultado: r, erros: [], avisos: r.avisos || [], total };
}

/** Total do último cálculo (sem acréscimo) se ainda corresponde à tela; null se mudou algo ou não houve cálculo. */
function totalCalculado() {
    if (!tributosLigados() || !ultimo.resultado) return null;
    const entrada = montarEntrada();
    if (!entrada || JSON.stringify(entrada) !== ultimo.chave) return null;
    return resumo(entrada).total;
}

/** Algo mudou na tela e o cálculo ficou velho: agenda um novo (uma vez por mudança). */
function agendarImpostos() {
    if (!tributosLigados()) return;
    const entrada = montarEntrada();
    if (!entrada || JSON.stringify(entrada) === ultimo.chave) return;
    clearTimeout(agendado);
    agendado = setTimeout(() => Impostos(), 500);
}

const moeda = (v) => DecimalInterno(Number(v) || 0, 2);

const CAMPOS = [
    // [campo da tela, valor do cálculo] — o mesmo que a API grava em cad_orca (services/vendas/pedido_impostos.js)
    ["#base_ipi", (p) => p.baseIpi], ["#total_ipi", (p) => p.ipi],
    ["#base_icms", (p) => p.baseIcms], ["#valor_icms", (p) => p.icms],
    ["#base_icms_sub", (p) => p.baseIcmsSt], ["#valor_icms_sub", (p) => p.icmsSt], ["#valor_icms_rec", (p) => p.icmsRecolhido],
    ["#base_fcp", (p) => p.baseFcp], ["#valor_fcp", (p) => p.fcp], ["#base_fcpst", (p) => p.baseFcpSt], ["#valor_fcpst", (p) => p.fcpSt],
    ["#valor_difal", (p) => p.difal],
    ["#base_issqn", (p, s) => s.baseIss], ["#issqn", (p, s) => s.iss], ["#issqn_retido", (p, s) => s.issRetido],
    ["#inss", (p, s) => s.inss && s.inss.valor], ["#irrf", (p, s) => s.irrf && s.irrf.valor],
    ["#pis_dest", (p, s) => s.pis], ["#confins_dest", (p, s) => s.cofins], ["#csll_dest", (p, s) => s.csll],
    ["#valor_ibs", (p, s, t) => t.ibscbs && t.ibscbs.ibs], ["#valor_cbs", (p, s, t) => t.ibscbs && t.ibscbs.cbs],
];

function preencherCampos(resultado) {
    const p = (resultado && resultado.produtos && resultado.produtos.totais) || {};
    const s = (resultado && resultado.servicos && resultado.servicos.totais) || {};
    const t = (resultado && resultado.total) || {};
    for (const [campo, valor] of CAMPOS) $(campo).val(moeda(resultado ? valor(p, s, t) : 0));
}

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Avisos do cálculo (sem transação, sem regra de ICMS...) e erros, no quadro #avisos_impostos (se a tela tiver). */
function mostrarAvisos(avisos = [], erros = []) {
    const $q = $("#avisos_impostos");
    if (!$q.length) return;
    const linhas = [...erros.map((e) => ({ t: e, erro: true })), ...avisos.map((a) => ({ t: a, erro: false }))];
    if (!linhas.length) { $q.addClass("d-none").empty(); return; }
    $q.removeClass("d-none alert-warning alert-danger").addClass(erros.length ? "alert-danger" : "alert-warning").html(
        `<strong>${erros.length ? "Não foi possível calcular os impostos" : "Avisos do cálculo dos impostos"}</strong>`
        + `<ul class="mb-0 pl-3">${linhas.map((l) => `<li>${escapar(l.t)}</li>`).join("")}</ul>`,
    );
}

/** Função de total da tela (TotalGeral do computador ou do celular), chamada depois de cada cálculo. */
let funcaoTotal = null;
function definirTotal(fn) { funcaoTotal = fn; }

async function Impostos() {
    clearTimeout(agendado);
    if (!ativo) return null;
    if ($("#modo_edicao").val() === "dados_gerais") return null; // aprovado: mostra o que foi gravado
    const r = await GetImpostos();
    if (!r) {
        preencherCampos(null);
        mostrarAvisos();
    } else if (r.ok) {
        preencherCampos(r.resultado);
        mostrarAvisos(r.avisos);
    } else {
        preencherCampos(null);
        mostrarAvisos([], r.erros);
    }
    if (funcaoTotal) funcaoTotal();
    return r;
}

/* ---------- impostos de um item (modal #modal-impostos), por sequência ---------- */

const pct = (v) => `${DecimalInterno(Number(v) || 0, 2)} %`;
// IBS/CBS do item: { aliquotaEfetiva, valor } (ou só o número, por segurança)
const valorIbs = (x) => (x && typeof x === "object" ? { aliquota: x.aliquotaEfetiva ?? x.aliquota, valor: x.valor } : { aliquota: 0, valor: x });
function linha(rotulo, valor) {
    return `<div class="col-6 col-md-3"><div class="form-group mb-2"><label class="mb-0 small text-muted d-block">${escapar(rotulo)}</label><span>${escapar(valor)}</span></div></div>`;
}
function bloco(titulo, linhas) {
    return `<div class="card mb-2"><div class="card-header py-2"><strong>${escapar(titulo)}</strong></div><div class="card-body pb-1"><div class="row">${linhas.join("")}</div></div></div>`;
}

async function modalImpostosProduto(sequencia) {
    const $corpo = $("#modal-impostos .modal-body");
    $corpo.html('<p class="text-muted mb-0"><span class="spinner-border spinner-border-sm mr-2"></span>Calculando os impostos…</p>');
    $("#modal-impostos").modal("show");
    if (!tributosLigados()) {
        $corpo.html('<p class="mb-0">Pedido aprovado: os impostos gravados não são recalculados.</p>');
        return;
    }
    const r = await GetImpostos();
    if (!r) {
        $corpo.html('<p class="mb-0">Escolha a empresa e o cliente para calcular os impostos.</p>');
        return;
    }
    if (!r.ok) {
        $corpo.html(`<div class="alert alert-danger mb-0"><strong>Não foi possível calcular os impostos</strong><ul class="mb-0 pl-3">${r.erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul></div>`);
        return;
    }
    const it = ((r.resultado.produtos && r.resultado.produtos.itens) || []).find((i) => Number(i.sequencia) === Number(sequencia));
    if (!it) {
        $corpo.html('<p class="mb-0">Item não encontrado no cálculo. Confira se ele ainda está no pedido.</p>');
        return;
    }
    const icms = it.icms || {}, st = it.icmsSt || {}, fcp = it.fcp || {}, fcpSt = it.fcpSt || {}, difal = it.difal || {};
    const ipi = it.ipi || {}, pis = it.pis || {}, cofins = it.cofins || {}, ibs = it.ibscbs || {};
    const cfop = it.cfop && it.cfop.cfop ? it.cfop.cfop : "—";
    const avisos = [...(caixaTributos() ? [] : ['Caixa "Tributos" desmarcada: ICMS, IPI, PIS e COFINS zerados; IBS e CBS calculados pela regra.']), ...(r.avisos || [])];
    $corpo.html(
        `<p class="mb-2"><strong>Item ${escapar(sequencia)}</strong> · produto ${escapar(it.produto)} · valor líquido R$ ${moeda(it.liquido)} · total com impostos R$ ${moeda(it.total)} · CFOP ${escapar(cfop)}</p>`
        + bloco("ICMS", [linha("CST", icms.cst || "—"), linha("Base", `R$ ${moeda(icms.base)}`), linha("Alíquota", pct(icms.aliquota)), linha("Incidência", pct(icms.incidencia)), linha("Valor", `R$ ${moeda(icms.valor)}`), linha("Diferimento", pct(icms.diferimento))])
        + bloco("ICMS ST", [linha("Base", `R$ ${moeda(st.base)}`), linha("Alíquota", pct(st.aliquota)), linha("MVA", pct(st.margem)), linha("Pauta", `R$ ${moeda(st.pauta)}`), linha("Valor", `R$ ${moeda(st.valor)}`)])
        + bloco("FCP, FCP-ST e DIFAL", [linha("Base do FCP", `R$ ${moeda(fcp.base)}`), linha("FCP", `${pct(fcp.aliquota)} · R$ ${moeda(fcp.valor)}`), linha("Base do FCP-ST", `R$ ${moeda(fcpSt.base)}`), linha("FCP-ST", `${pct(fcpSt.aliquota)} · R$ ${moeda(fcpSt.valor)}`), linha("Base do DIFAL", `R$ ${moeda(difal.base)}`), linha("DIFAL", `R$ ${moeda(difal.valor)}`)])
        + bloco("IPI, PIS e COFINS", [linha("IPI (CST " + (ipi.cst || "—") + ")", `${pct(ipi.aliquota)} · R$ ${moeda(ipi.valor)}`), linha("Base do IPI", `R$ ${moeda(ipi.base)}`), linha("PIS (CST " + (pis.cst || "—") + ")", `${pct(pis.aliquota)} · R$ ${moeda(pis.valor)}`), linha("COFINS (CST " + (cofins.cst || "—") + ")", `${pct(cofins.aliquota)} · R$ ${moeda(cofins.valor)}`), linha("Base do PIS/COFINS", `R$ ${moeda(pis.base)}`)])
        + bloco("IBS e CBS", [linha("CST / classificação", `${ibs.cst || "—"} / ${ibs.classificacaoTributaria || "—"}`), linha("Base", `R$ ${moeda(ibs.base)}`),
            linha("IBS estadual", `${pct(valorIbs(ibs.ibsEstadual).aliquota)} · R$ ${moeda(valorIbs(ibs.ibsEstadual).valor)}`),
            linha("IBS municipal", `${pct(valorIbs(ibs.ibsMunicipal).aliquota)} · R$ ${moeda(valorIbs(ibs.ibsMunicipal).valor)}`),
            linha("CBS", `${pct(valorIbs(ibs.cbs).aliquota)} · R$ ${moeda(valorIbs(ibs.cbs).valor)}`)])
        + (avisos.length ? `<div class="alert alert-warning mb-0"><ul class="mb-0 pl-3">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></div>` : ""),
    );
}

export {
    GetImpostos, Impostos, lerItens, ratearDesconto, montarEntrada, totalCalculado, agendarImpostos, definirTotal,
    modalImpostosProduto, presencaNfe, transacaoEfetiva, mostrarAvisos, ativarCalculo, calculoAtivo,
};
