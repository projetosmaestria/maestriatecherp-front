import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, janela, consultar, falhou, tabela } from "../helpers/acoes_registro.js";
import { abrirBusca } from "../helpers/modal_busca.js";
import { configBuscaContaMovimento, textoContaMovimento } from "../helpers/buscas/conta_movimento.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro } from "../helpers/buscas/financeiro.js";

/*
 * Juros, índice financeiro e atualização monetária do título ("Mais ações" de Recebimentos, Cobranças e Pagamentos):
 *
 * Demonstrativo: PDF do valor original ao total, com o índice mês a mês (mesmas permissões do índice).
 *   itensCorrecao("R" | "P", t, { usaIndice })   itens do menu que valem para o título
 *   abrirCorrecao({ tipo, acao, titulo, aoConcluir })   janela da ação
 *
 * Juros: calculadora com o mesmo cálculo da baixa, não grava. Índice (102.29 e 102.30): só com o parâmetro do sistema
 * ligado (usa_indice da API); também não grava, quem corrige é a baixa. Atualização monetária (102.32 e 143.08): só em
 * título com moeda; grava o valor e, se marcado, a diferença na conta.
 * API: controllers/financeiro/titulos_correcao.js.
 */

const ROTA = { R: "contas_receber", P: "contas_pagar" };
const ACOES = { juros: 1, demonstrativo: 1, "simular-indice": 1, "ver-indice": 1, "atualizacao-monetaria": 1 };
export const ehCorrecao = (acao) => Object.prototype.hasOwnProperty.call(ACOES, acao);

const comData = (d) => /^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900-01-01";
const numero = (v, casas) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const lerNumero = (v) => {
    const s = String(v ?? "").trim();
    if (!/^\d[\d.]*(,\d+)?$/.test(s)) return NaN;
    return Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
};
const mesBr = (d) => `${String(d).slice(5, 7)}/${String(d).slice(0, 4)}`;
const url = (tipo, t, fim) => `/${ROTA[tipo]}/${encodeURIComponent(t.codigo)}/${fim}`;
const cabecalho = (t) => `Título ${escapar(t.codigo)}${t.documento ? ` · doc. ${escapar(t.documento)}` : ""}`;
const linha = (rotulo, valor, forte = false) => `<div class="d-flex justify-content-between py-1${forte ? " font-weight-bold border-top mt-1 pt-2" : ""}"><span>${rotulo}</span><span class="grid-numero">${valor}</span></div>`;
const indicador = (rotulo, valor, detalhe = "") => `<div class="pd-indicador"><small>${rotulo}</small><strong>${valor}</strong>${detalhe ? `<small>${detalhe}</small>` : ""}</div>`;

export function itensCorrecao(tipo, t, { usaIndice = false } = {}) {
    const feito = tipo === "R" ? "recebido" : "pago";
    const pago = Number(t.valor_pago) > 0 || comData(t.data_pagamento);
    const agrupado = t.situacao === "agrupado" || Number(t.agrup_destino) > 0;
    const fechado = pago ? `Este título já foi ${feito}.` : agrupado ? "Este título foi agrupado ou desmembrado em outro. Use o título de destino." : "";
    const itens = [];
    if (tipo === "R") {
        itens.push(["juros", "fa-calculator", "Calcular juros", { indisponivel: fechado }]);
        if (usaIndice && pago) itens.push(["ver-indice", "fa-chart-line", "Ver atualização pelo índice"]);
        else if (usaIndice) itens.push(["simular-indice", "fa-chart-line", "Simular atualização pelo índice", { indisponivel: fechado || (t.tem_indice ? "" : "Este título não tem índice financeiro.") }]);
        if (usaIndice) {
            const semIndice = t.tem_indice ? "" : "Este título não tem índice financeiro.";
            itens.push(["demonstrativo", "fa-file-pdf", "Demonstrativo da atualização (PDF)", { permissao: pago ? "ver-indice" : "simular-indice", indisponivel: pago ? "" : fechado || semIndice }]);
        }
    }
    if (t.tem_moeda) itens.push(["atualizacao-monetaria", "fa-coins", "Atualização monetária", { indisponivel: fechado }]);
    return itens;
}

export function abrirCorrecao({ tipo, acao, titulo, aoConcluir = () => {} }) {
    if (acao === "juros") return calculadora(titulo);
    if (acao === "demonstrativo") return window.open(`${base()}/financial/receipts/demonstrativo/${encodeURIComponent(titulo.codigo)}`, "_blank");
    if (acao === "simular-indice") return simularIndice(titulo);
    if (acao === "ver-indice") return verIndice(titulo);
    return atualizacaoMonetaria(tipo, titulo, aoConcluir);
}

// ---------- juros ----------

function descreverRegra(r) {
    if (!r) return "O título não tem tipo de recebimento: não há juros nem multa a calcular.";
    if (!r.juros_dia && !r.multa) return `O tipo de recebimento ${escapar(r.tipo_recebimento)} não tem juros nem multa.`;
    return `${escapar(r.tipo_recebimento)}: juros de ${numero(r.juros_dia, 3)}% ao dia${r.capitalizado ? " (capitalizado)" : ""} e multa de ${numero(r.multa, 2)}%${r.carencia ? `, com carência de ${r.carencia} dia(s)` : ""}${r.dias_uteis ? ", só em dias úteis" : ""}.`;
}

async function calculadora(t) {
    const $m = janela("Calcular juros", cabecalho(t), "modal-md");
    let d;
    try { d = await consultar(url("R", t, "juros")); } catch (r) { return falhou($m, r); }
    $m.find(".modal-body").html(`
        <div class="form-group"><label for="tc_data" class="obrigatorio">Data do pagamento</label><input type="date" id="tc_data" class="form-control" value="${escapar(d.data)}"></div>
        <div id="tc_resultado" aria-live="polite"></div>
        <p class="ajuda mb-0">É o mesmo cálculo da baixa. Nada é gravado no título.</p>`);
    // A 2ª via do boleto sai em Cobranças: abre a tela já com o título
    if (!/\/financial\/collections/.test(location.pathname)) {
        $m.find(".modal-footer").prepend('<button type="button" class="btn btn-outline-secondary" id="tc_cobrancas"><i class="fas fa-barcode mr-1"></i>2ª via em Cobranças</button>');
        $m.on("click", "#tc_cobrancas", () => {
            try {
                sessionStorage.setItem("cobranca_filtros", JSON.stringify({ situacao: "pendentes", texto: String(t.documento || d.titulo.documento || "") }));
                sessionStorage.removeItem("cobranca_filtro_avancado");
            } catch (e) { /* sem armazenamento: abre a tela sem o filtro */ }
            location.href = `${base()}/financial/collections`;
        });
    }
    const desenhar = (x) => $m.find("#tc_resultado").html(`
        ${linha("Vencimento", dataBr(x.titulo.vencimento) || "—")}
        ${linha("Dias de atraso", x.dias_atraso === x.dias_juros ? x.dias_atraso : `${x.dias_atraso} (${x.dias_juros} com juros)`)}
        ${x.correcao ? linha("Valor original", moeda(x.correcao.original)) + linha(`Corrigido pelo índice ${escapar(x.correcao.indice)}`, moeda(x.correcao.corrigido)) : linha("Valor do título", moeda(x.titulo.valor))}
        ${x.titulo.acrescimo ? linha("Acréscimo", moeda(x.titulo.acrescimo)) : ""}
        ${x.titulo.desconto ? linha("Desconto", `- ${moeda(x.titulo.desconto)}`) : ""}
        ${linha(`Juros${x.juros_do_titulo ? " (gravados no título)" : ""}`, moeda(x.juros))}
        ${linha(`Multa${x.multa_do_titulo ? " (gravada no título)" : ""}`, moeda(x.multa))}
        ${linha("Total a receber", moeda(x.total), true)}
        <p class="small text-muted mt-2 mb-2">${descreverRegra(x.regra)}</p>`);
    desenhar(d);
    let pedido = 0;
    $m.on("change", "#tc_data", async function () {
        const atual = ++pedido;
        if (!this.value) return $m.find("#tc_resultado").html('<p class="text-muted">Informe a data.</p>');
        const r = await api_requisicao("GET", `${url("R", t, "juros")}?data=${this.value}`);
        if (atual !== pedido) return;
        if (!r.ok) return avisarErroApi(r, "Não foi possível calcular");
        desenhar(r.dados);
    });
}

// ---------- índice financeiro ----------

const mesAMes = (meses, vazio) => tabela([["Mês"], ["Índice", 1], ["Valor base", 1], ["Valor corrigido", 1]],
    meses.map((m) => `<tr><td>${mesBr(m.mes)}</td><td class="text-right grid-numero">${numero(m.percentual, 2)}%</td><td class="text-right grid-numero">${moeda(m.base)}</td><td class="text-right grid-numero">${moeda(m.calculado)}</td></tr>`), vazio);

async function simularIndice(t) {
    const $m = janela("Simular atualização pelo índice", cabecalho(t), "modal-lg");
    let d;
    try { d = await consultar(url("R", t, "indice/simulacao")); } catch (r) { return falhou($m, r); }
    $m.find(".modal-body").html(`
        <div class="pd-indicadores mb-3">${indicador("Valor original", moeda(d.original), `vence ${dataBr(d.titulo.vencimento)}`)}${indicador("Corrigido hoje", moeda(d.corrigido), `até ${mesBr(d.ate)}`)}${indicador("Diferença", moeda(d.diferenca))}</div>
        <p class="mb-2">Índice <b>${escapar(d.indice)}</b>, cálculo ${escapar(d.forma.toLowerCase())}.</p>
        ${d.desatualizado ? `<div class="alert alert-light border small py-2"><i class="fas fa-info-circle text-info mr-1"></i>O último percentual cadastrado do índice é de ${mesBr(d.ultimo_mes)}.</div>` : ""}
        ${mesAMes(d.meses, "Nenhum mês do índice depois do vencimento: o valor não muda.")}
        <p class="ajuda mt-2 mb-0">É uma simulação, nada é gravado. Na baixa, o título é recebido pelo valor corrigido até o mês do pagamento, mais os juros e a multa sobre o valor original.</p>`);
}

async function verIndice(t) {
    const $m = janela("Atualização pelo índice", cabecalho(t), "modal-lg");
    let d;
    try { d = await consultar(url("R", t, "indice")); } catch (r) { return falhou($m, r); }
    const c = d.calculo;
    if (!c) return $m.find(".modal-body").html('<p class="text-muted mb-0">A baixa deste título não teve atualização pelo índice financeiro.</p>');
    $m.find(".modal-body").html(`
        <div class="pd-indicadores mb-3">${indicador("Valor original", moeda(c.original))}${indicador("Corrigido na baixa", moeda(c.corrigido), `cálculo ${escapar(c.forma.toLowerCase())}`)}${indicador("Recebido", moeda(d.titulo.valor_pago), `em ${dataBr(d.titulo.data_pagamento)}`)}</div>
        ${mesAMes(c.meses, "")}
        <p class="ajuda mt-2 mb-0">Cálculo gravado em ${dataBr(c.data_calculo)}. O estorno da baixa volta o valor original.</p>`);
}

// ---------- atualização monetária ----------

async function atualizacaoMonetaria(tipo, t, aoConcluir) {
    const $m = janela("Atualização monetária", cabecalho(t), "modal-md");
    let d;
    try { d = await consultar(url(tipo, t, "atualizacao_monetaria")); } catch (r) { return falhou($m, r); }
    const m = d.moeda;
    const resumo = `${linha("Moeda", escapar(m.nome))}
        ${linha("Valor na moeda", `${escapar(m.simbolo)} ${numero(m.convertido, 2)}`)}
        ${linha("Cotação do título", m.cotacao_titulo ? numero(m.cotacao_titulo, 4) : "não informada")}
        ${linha("Valor atual", moeda(m.valor))}`;
    if (d.impedimento) return $m.find(".modal-body").html(`${resumo}<div class="alert alert-warning mt-3 mb-0">${escapar(d.impedimento)}</div>`);
    const ultima = m.cotacao_atual;
    const lancar = { conta: 0, plano: 0 };
    const campoBusca = (id, rotulo) => `<div class="form-group mb-2"><label for="${id}" class="obrigatorio">${rotulo}</label>
        <div class="input-group"><input type="text" id="${id}" class="form-control" readonly placeholder="Clique em buscar"><div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-buscar="${id}" title="Buscar" aria-label="Buscar ${rotulo.toLowerCase()}"><i class="fas fa-search"></i></button></div></div></div>`;
    $m.find(".modal-body").html(`${resumo}
        <form id="tc_form" class="mt-3" novalidate>
            <div class="form-group"><label for="tc_cotacao" class="obrigatorio">Nova cotação</label>
                <input type="text" id="tc_cotacao" class="form-control" inputmode="decimal" maxlength="9" autocomplete="off" value="${ultima ? numero(ultima.valor, 4) : ""}">
                <div class="ajuda">${ultima ? `Última cotação cadastrada: ${numero(ultima.valor, 4)}, de ${dataBr(ultima.data)}. Você pode digitar outra.` : "Não há cotação cadastrada para esta moeda: digite a cotação."}</div></div>
            <div id="tc_novo" aria-live="polite"></div>
            <div class="custom-control custom-checkbox mt-3"><input type="checkbox" class="custom-control-input" id="tc_lancar"><label class="custom-control-label" for="tc_lancar">Lançar a diferença na conta</label></div>
            <div id="tc_lancamento" class="d-none mt-2">${campoBusca("tc_conta", "Conta movimento")}${campoBusca("tc_plano", "Plano financeiro")}</div>
        </form>`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="submit" form="tc_form" class="btn btn-primary"><i class="fas fa-check mr-1"></i>Atualizar valor</button>');

    // O mesmo cálculo da API (que refaz a conta ao gravar): valor na moeda × cotação
    const calcular = () => {
        const cotacao = lerNumero($m.find("#tc_cotacao").val());
        if (!(cotacao > 0)) return null;
        const valor = Math.round(m.convertido * cotacao * 100) / 100;
        return { valor, diferenca: Math.round((valor - m.valor) * 100) / 100 };
    };
    const desenhar = () => {
        const c = calcular();
        const sai = c && (tipo === "R" ? c.diferenca < 0 : c.diferenca > 0);
        $m.find("#tc_novo").html(c ? `${linha("Novo valor", moeda(c.valor), true)}${linha("Diferença", `${c.diferenca > 0 ? "+" : ""}${moeda(c.diferenca)}`)}` : "");
        $m.find("label[for=tc_lancar]").text(c && c.diferenca ? `Lançar a diferença na conta (${sai ? "saída" : "entrada"} de ${moeda(Math.abs(c.diferenca))})` : "Lançar a diferença na conta");
    };
    desenhar();
    $m.on("input", "#tc_cotacao", function () { $(this).removeClass("is-invalid"); desenhar(); });
    $m.on("change", "#tc_lancar", function () { $m.find("#tc_lancamento").toggleClass("d-none", !this.checked); });

    const escolher = (chave, campo, texto) => ({
        aoSelecionar: (r) => { lancar[chave] = r.codigo; $m.find(campo).val(texto(r)).removeClass("is-invalid"); },
        aoLimpar: () => { lancar[chave] = 0; $m.find(campo).val(""); },
        temValor: () => !!lancar[chave],
    });
    $m.on("click", "[data-buscar=tc_conta], #tc_conta", () => abrirBusca({ ...configBuscaContaMovimento({ params: { ativa: "S", tipo_conta__nin: "C" } }), ...escolher("conta", "#tc_conta", textoContaMovimento) }));
    $m.on("click", "[data-buscar=tc_plano], #tc_plano", () => abrirBusca({ ...configBuscaPlanoFinanceiro({ params: { tipo: "O" } }), ...escolher("plano", "#tc_plano", textoPlanoFinanceiro) }));

    $m.on("submit", "#tc_form", async (e) => {
        e.preventDefault();
        const marcado = $m.find("#tc_lancar").is(":checked");
        const pendentes = [];
        if (!calcular()) pendentes.push(["#tc_cotacao", "Nova cotação"]);
        if (marcado && !lancar.conta) pendentes.push(["#tc_conta", "Conta movimento"]);
        if (marcado && !lancar.plano) pendentes.push(["#tc_plano", "Plano financeiro"]);
        if (pendentes.length) {
            pendentes.forEach(([campo]) => $m.find(campo).addClass("is-invalid"));
            toastr["warning"](`Preencha: ${pendentes.map(([, nome]) => nome).join(", ")}.`);
            return $m.find(pendentes[0][0]).trigger("focus");
        }
        const $botao = $m.find(".modal-footer .btn-primary").prop("disabled", true);
        const r = await api_requisicao("POST", url(tipo, t, "atualizacao_monetaria"), {
            cotacao: $m.find("#tc_cotacao").val(), valor_atual: m.valor, lancar: marcado, ...(marcado ? lancar : {}),
        });
        $botao.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível atualizar o título");
        toastr["success"](r.dados.message);
        $m.modal("hide");
        aoConcluir();
    });
}
