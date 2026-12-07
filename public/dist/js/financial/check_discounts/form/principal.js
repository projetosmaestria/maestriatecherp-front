import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { ligarBuscas, definirCampo } from "../utils/buscas.js";
import { menuAcoes, ligarAcoes, avisarRecusa } from "../utils/acoes.js";
import { blocoLancamentos, linkCheque } from "../utils/detalhe.js";
import { seloSituacao } from "../utils/listagem.js";

/*
 * Desconto de cheques (Novo, Alterar e Ver), como o TCad_DescCheques do desktop: data do desconto, empresa, conta (sem
 * caixa), fornecedor, centro, histórico, os cheques em carteira marcados com o juros de cada um (digitado ou pelo %
 * mensal + "Aplicar"), IOF, outras tarifas, os planos financeiros (cada um obrigatório só com o valor) e os cheques de
 * entrada com o cliente. "Salvar" deixa o desconto aberto (os cheques já ficam descontados); "Salvar e efetuar" também
 * lança os créditos e os encargos na conta. Ver: dados, cheques, lançamentos, histórico de alterações e as ações.
 * Os totais seguem o desktop (dinheiro = cheques − juros − IOF − tarifas − entradas); a API confere tudo de novo.
 */

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const r4 = (v) => Math.round((Number(v) || 0) * 10000) / 10000;
const numero = (s) => { const l = String(s ?? "").trim().replace(/[^\d,.-]/g, ""); if (!l) return 0; return parseFloat(l.includes(",") ? l.replace(/\./g, "").replace(",", ".") : l) || 0; };
const fmt = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const hojeIso = () => new Date().toLocaleDateString("sv-SE");
const codigoCampo = (v) => { const t = String(v ?? "").trim(); return /^\d+$/.test(t) ? Number(t) : (t || 0); };
let LIMITE_COMPENSACAO = 300;

let modo = "create";
let alterado = false;
let registro = null;
let preparo = {};
let disponiveis = [];
const marcados = new Map(); // código -> cheque (com valor_juros)
const tela = () => $(".tela").first();
const dataDesconto = () => $("#data_desconto").val() || hojeIso();

// ---------- cálculo (o mesmo de services/financeiro/desconto_cheque/calculo.js) ----------

const diasCorridos = (venc, data) => (venc && data ? Math.trunc((Date.parse(`${venc}T00:00:00Z`) - Date.parse(`${data}T00:00:00Z`)) / 86400000) || 0 : 0);
const dias = (c) => diasCorridos(c.vencimento, dataDesconto()) + (r2(c.valor) < LIMITE_COMPENSACAO ? 2 : 1);
const percentual = (c) => (Number(c.valor) > 0 ? r4((Number(c.valor_juros) || 0) / Number(c.valor) * 100) : 0);

function entradasDigitadas() {
    if (modo === "view" && registro) return registro.entradas.map((e) => ({ ...e, valor: r2(e.valor) }));
    return $("#tabela_entradas tbody tr[data-entrada]").toArray().map((tr) => {
        const $t = $(tr);
        const v = (c) => String($t.find(`[data-campo-entrada="${c}"]`).val() || "").trim();
        return { banco: v("banco"), agencia: v("agencia"), conta: v("conta"), numero: v("numero"), valor: r2(numero(v("valor"))), vencimento: v("vencimento"), emitente: v("emitente") };
    });
}

function totais() {
    const lista = [...marcados.values()];
    const cheques = r2(lista.reduce((s, c) => s + (Number(c.valor) || 0), 0));
    const juros = r2(lista.reduce((s, c) => s + (Number(c.valor_juros) || 0), 0));
    const iof = r2(numero($("#valor_iof").val()));
    const tarifas = r2(numero($("#valor_tarifas").val()));
    const entrada = r2(entradasDigitadas().reduce((s, e) => s + e.valor, 0));
    const liquido = r2(cheques - juros - iof - tarifas);
    const base = lista.reduce((s, c) => s + (Number(c.valor) || 0) * dias(c), 0);
    const prazo = cheques > 0 ? r2(base / cheques) : 0;
    return {
        lista, cheques, juros, iof, tarifas, entrada, liquido, dinheiro: r2(liquido - entrada), prazo,
        taxa: cheques > 0 && prazo > 0 ? r4((juros / cheques) / prazo * 30 * 100) : 0,
    };
}

/** Totais na tela e os planos/fornecedor que só valem com o valor (como o desktop, que desabilitava os campos). */
function atualizarTotais() {
    const t = totais();
    $("#v_cheques").val(fmt(t.cheques));
    $("#v_juros").val(fmt(t.juros));
    $("#v_perc_juros").text(t.cheques > 0 ? `(${fmt((t.juros / t.cheques) * 100, 4)}%)` : "");
    $("#v_entrada").val(fmt(t.entrada));
    $("#v_dinheiro").val(fmt(t.dinheiro)).toggleClass("is-invalid", t.lista.length > 0 && (t.liquido <= 0 || t.dinheiro < 0));
    $("#v_resumo").text(`Líquido ${moeda(t.liquido)} (cheques − juros − IOF − tarifas)${t.entrada ? ` − cheques de entrada ${moeda(t.entrada)}` : ""} = valor em dinheiro ${moeda(t.dinheiro)}.`
        + (t.prazo ? ` Prazo médio ${fmt(t.prazo)} dias · taxa ${fmt(t.taxa, 4)}% ao mês.` : ""));
    $("#total_cheques").text(t.lista.length ? `${t.lista.length} cheque(s) marcado(s) · ${moeda(t.cheques)} · juros ${moeda(t.juros)}` : "Nenhum cheque marcado");
    const qtdEntradas = $("#tabela_entradas tbody tr[data-entrada]").length;
    $("#resumo_entradas").text(qtdEntradas ? `· ${qtdEntradas} cheque(s) de entrada · ${moeda(t.entrada)}` : "· cheques de terceiros entregues pelo banco ou pela factoring como parte do pagamento");
    if (modo === "view") return;
    const habilitar = (campo, sim) => {
        $(`[data-grupo=${campo}]`).toggleClass("desabilitado", !sim).find("input:not([type=hidden]), button").prop("disabled", !sim);
        if (!sim) definirCampo($("#form-cadastro"), campo, "plano", null);
    };
    habilitar("plano_juros", t.juros > 0);
    habilitar("plano_iof", t.iof > 0);
    habilitar("plano_tarifas", t.tarifas > 0);
}

// ---------- cheques ----------

function linhaCheque(c) {
    const marcado = marcados.has(c.codigo);
    const atual = marcado ? marcados.get(c.codigo) : c;
    return `
        <tr data-cheque="${c.codigo}" class="${marcado ? "selected" : ""}" style="cursor:pointer">
            <td><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input marcar-cheque" id="ch_${c.codigo}" ${marcado ? "checked" : ""}>
                <label class="custom-control-label" for="ch_${c.codigo}"><span class="sr-only">Marcar o cheque nº ${escapar(c.numero)}</span></label></div></td>
            <td class="grid-numero font-weight-bold d-none d-sm-table-cell">${escapar(c.numero)}</td>
            <td><div class="grid-titulo">${escapar(c.cliente_nome || "—")}</div>${c.emitente && c.emitente !== c.cliente_nome ? `<div class="grid-subtitulo">Emitente: ${escapar(c.emitente)}</div>` : ""}${c.alinea ? '<span class="badge badge-danger">Devolvido</span>' : ""}<div class="grid-subtitulo d-sm-none">Nº ${escapar(c.numero)} · vencimento ${dataBr(c.vencimento) || "—"} · ${dias(c)} dia(s)</div></td>
            <td class="d-none d-md-table-cell">${escapar([c.banco, c.agencia, c.conta].filter(Boolean).join(" / "))}</td>
            <td class="text-nowrap d-none d-sm-table-cell">${dataBr(c.vencimento) || "—"}</td>
            <td class="text-right d-none d-sm-table-cell">${dias(c)}</td>
            <td class="text-right grid-numero text-nowrap">${moeda(c.valor)}</td>
            <td class="text-right d-none d-lg-table-cell perc-cheque">${marcado ? fmt(percentual(atual), 4) : ""}</td>
            <td class="text-right"><input type="text" class="form-control form-control-sm text-right juros-cheque" value="${marcado ? fmt(atual.valor_juros) : ""}" ${marcado ? "" : "disabled"} inputmode="decimal" aria-label="Juros do cheque nº ${escapar(c.numero)}"></td>
        </tr>`;
}

/** Linhas da tabela para escolher (Novo/Alterar): os marcados primeiro, depois os da busca. */
function desenharDisponiveis() {
    const vistos = new Set();
    const linhas = [];
    [...marcados.values(), ...disponiveis].forEach((c) => {
        if (vistos.has(c.codigo)) return;
        vistos.add(c.codigo);
        linhas.push(linhaCheque(c));
    });
    $("#tabela_cheques tbody").html(linhas.join("") || '<tr><td colspan="9" class="text-center text-muted py-3">Nenhum cheque em carteira com esses filtros.</td></tr>');
    atualizarTotais();
}

/** Cheques do desconto (Ver), com os dias, o juros e o lançamento de cada um. */
function desenharCheques(d) {
    $("#tabela_cheques tbody").html(d.cheques_lista.map((c) => `
        <tr>
            <td class="grid-numero font-weight-bold d-none d-sm-table-cell">${linkCheque(c)}</td>
            <td><div class="grid-titulo">${escapar(c.cliente_nome || "—")}</div>${c.emitente && c.emitente !== c.cliente_nome ? `<div class="grid-subtitulo">Emitente: ${escapar(c.emitente)}</div>` : ""}
                ${c.cancelado ? `<span class="badge badge-danger">Desconto cancelado em ${dataBr(c.data_cancel)}</span>` : c.situacao !== "T" ? `<span class="badge badge-light border">${escapar(c.situacao_texto)}</span>` : ""}
                <div class="grid-subtitulo d-sm-none">${linkCheque(c)} · vencimento ${dataBr(c.vencimento) || "—"} · ${c.dias} dia(s)</div>
                ${c.lancamento ? `<div class="grid-subtitulo">Lançamento nº ${escapar(c.lancamento.id)} em ${dataBr(c.lancamento.data)}${c.lancamento.conciliado ? " (conciliado)" : ""}</div>` : ""}</td>
            <td class="d-none d-md-table-cell">${escapar([c.banco, c.agencia, c.conta].filter(Boolean).join(" / "))}</td>
            <td class="text-nowrap d-none d-sm-table-cell">${dataBr(c.vencimento) || "—"}</td>
            <td class="text-right d-none d-sm-table-cell">${c.dias}</td>
            <td class="text-right grid-numero text-nowrap">${moeda(c.valor)}</td>
            <td class="text-right d-none d-lg-table-cell">${fmt(c.percentual, 4)}</td>
            <td class="text-right grid-numero text-nowrap">${moeda(c.valor_juros)}</td>
        </tr>`).join("") || '<tr><td colspan="8" class="text-center text-muted py-3">O desconto não tem cheques.</td></tr>');
}

let pedido = 0;
async function carregarDisponiveis() {
    const meu = ++pedido;
    const params = new URLSearchParams(Object.fromEntries(Object.entries({
        desconto: tela().data("id") || "",
        filial: $("#filial").val() || "",
        texto: $("#cheques_texto").val().trim(),
        vencimento_inicial: $("#cheques_vencimento_inicial").val(),
        vencimento_final: $("#cheques_vencimento_final").val(),
    }).filter(([, v]) => v !== "")));
    const r = await api_requisicao("GET", `/desconto_cheque/cheques?${params}`);
    if (meu !== pedido) return;
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar os cheques em carteira"); return; }
    disponiveis = r.dados.data || [];
    $("#aviso_mais_cheques").toggleClass("d-none", !r.dados.mais);
    desenharDisponiveis();
}

function marcar(codigo, sim) {
    const c = disponiveis.find((x) => x.codigo === codigo) || marcados.get(codigo);
    if (!c) return;
    if (sim) {
        // Retroativo desligado: vencimento até a data do desconto não entra (a API confere de novo)
        if (preparo.retroativo === false && c.vencimento && c.vencimento <= dataDesconto()) {
            toastr["warning"](`O cheque nº ${c.numero} vence em ${dataBr(c.vencimento)}, até a data do desconto: o parâmetro "Permitir desconto de cheque com data retroativa" está desligado.`);
            $(`#tabela_cheques tr[data-cheque="${codigo}"] .marcar-cheque`).prop("checked", false);
            return;
        }
        marcados.set(codigo, { ...c, valor_juros: marcados.has(codigo) ? marcados.get(codigo).valor_juros : r2(c.valor_juros) });
    } else marcados.delete(codigo);
    const $tr = $(`#tabela_cheques tr[data-cheque="${codigo}"]`);
    $tr.replaceWith(linhaCheque(c));
    alterado = true;
    if (marcados.size) $("#cheques_texto").removeClass("is-invalid");
    atualizarTotais();
}

/** % mensal + "Aplicar": juros de cada cheque marcado = valor × (% ÷ 30 × dias), nunca acima do valor. */
function aplicarPercentual() {
    const perc = numero($("#perc_mensal").val());
    if (!marcados.size) { toastr["info"]("Marque os cheques antes de aplicar o % de juros."); return; }
    marcados.forEach((c) => {
        const p = r4(perc / 30 * dias(c));
        c.valor_juros = Math.min(r2(c.valor * p / 100), r2(c.valor));
    });
    alterado = true;
    desenharDisponiveis();
}

// ---------- cheques de entrada ----------

function linhaEntrada(e = {}, leitura = false) {
    if (leitura) {
        return `<tr><td>${escapar(e.banco)}</td><td>${escapar(e.agencia)}</td><td>${escapar(e.conta)}</td>
            <td class="grid-numero">${e.cheque ? linkCheque({ codigo: e.cheque, numero: e.numero }, escapar(e.numero)) : escapar(e.numero)}</td>
            <td class="text-right grid-numero">${moeda(e.valor)}</td><td>${dataBr(e.vencimento)}</td>
            <td>${escapar(e.emitente)}${e.cheque_situacao_texto ? `<div class="grid-subtitulo">${escapar(e.cheque_situacao_texto)}</div>` : ""}</td><td></td></tr>`;
    }
    const campo = (c, extra = "") => `<input type="text" class="form-control form-control-sm" data-campo-entrada="${c}" value="${escapar(e[c] ?? "")}" ${extra}>`;
    return `<tr data-entrada>
        <td>${campo("banco", 'maxlength="5" placeholder="001" inputmode="numeric"')}</td>
        <td>${campo("agencia", 'maxlength="10"')}</td>
        <td>${campo("conta", 'maxlength="20"')}</td>
        <td>${campo("numero", 'maxlength="10"')}</td>
        <td><input type="text" class="form-control form-control-sm text-right" data-campo-entrada="valor" value="${e.valor ? fmt(e.valor) : ""}" inputmode="decimal" placeholder="0,00"></td>
        <td><input type="date" class="form-control form-control-sm" data-campo-entrada="vencimento" value="${escapar(e.vencimento || "")}"></td>
        <td>${campo("emitente", 'maxlength="50"')}</td>
        <td><button type="button" class="btn btn-sm btn-light border remover-entrada" title="Remover o cheque de entrada"><i class="fas fa-times"></i></button></td>
    </tr>`;
}

// ---------- gravar ----------

function coletar() {
    return {
        data_desconto: $("#data_desconto").val(),
        filial: Number($("#filial").val()) || 0,
        conta: Number($("#conta").val()) || 0,
        fornecedor: codigoCampo($("#fornecedor").val()),
        cliente: codigoCampo($("#cliente").val()),
        centro: Number($("#centro").val()) || 0,
        historico: String($("#historico").val() || "").trim(),
        plano_dinheiro: Number($("#plano_dinheiro").val()) || 0,
        plano_juros: Number($("#plano_juros").val()) || 0,
        plano_iof: Number($("#plano_iof").val()) || 0,
        plano_tarifas: Number($("#plano_tarifas").val()) || 0,
        valor_iof: r2(numero($("#valor_iof").val())),
        valor_tarifas: r2(numero($("#valor_tarifas").val())),
        cheques: [...marcados.values()].map((c) => ({ codigo: c.codigo, valor_juros: r2(c.valor_juros) })),
        entradas: entradasDigitadas(),
    };
}

function validar(d, efetuar) {
    $(".is-invalid").removeClass("is-invalid");
    const t = totais();
    const p = [];
    if (!d.data_desconto) p.push(["#data_desconto", "Data do desconto"]);
    else if (efetuar && d.data_desconto > hojeIso()) p.push(["#data_desconto", "Data do desconto (para efetuar, não pode ser futura)"]);
    if (!d.filial) p.push(["#filial", "Empresa"]);
    if (!d.conta) p.push(["#conta_texto", "Conta do desconto"]);
    if (!d.historico) p.push(["#historico", "Histórico"]);
    if (!d.cheques.length) p.push(["#cheques_texto", "Ao menos um cheque marcado"]);
    if (!d.plano_dinheiro) p.push(["#plano_dinheiro_texto", "Plano financeiro do dinheiro"]);
    if (t.juros > 0 && !d.plano_juros) p.push(["#plano_juros_texto", "Plano financeiro dos juros"]);
    if (d.valor_iof > 0 && !d.plano_iof) p.push(["#plano_iof_texto", "Plano financeiro do IOF"]);
    if (d.valor_tarifas > 0 && !d.plano_tarifas) p.push(["#plano_tarifas_texto", "Plano financeiro das outras tarifas"]);
    if (t.juros + d.valor_iof + d.valor_tarifas > 0 && !d.fornecedor) p.push(["#fornecedor_texto", "Fornecedor (há juros ou tarifas)"]);
    if (d.cheques.length && t.liquido <= 0) p.push(["#v_dinheiro", "Valor líquido maior que zero (juros e tarifas passam do total dos cheques)"]);
    else if (t.dinheiro < 0) p.push(["#v_dinheiro", "Cheques de entrada até o valor líquido"]);
    if (d.entradas.length && !d.cliente) {
        p.push(["#cliente_texto", "Cliente dos cheques de entrada"]);
    }
    d.entradas.forEach((e, i) => {
        const faltam = ["banco", "agencia", "conta", "numero", "vencimento", "emitente"].filter((c) => !e[c]);
        if (!(e.valor > 0)) faltam.push("valor");
        if (faltam.length) {
            const $tr = $("#tabela_entradas tbody tr[data-entrada]").eq(i);
            faltam.forEach((c) => $tr.find(`[data-campo-entrada="${c}"]`).addClass("is-invalid"));
            p.push([$tr.find(".is-invalid").first(), `Cheque de entrada ${i + 1}: ${faltam.map((c) => ({ agencia: "agência", numero: "número" }[c] || c)).join(", ")}`]);
        }
    });
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    if (p.some(([c]) => $(c).closest("#secao_entradas").length)) $("#secao_entradas").collapse("show");
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` })
        .then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(efetuar) {
    const d = coletar();
    if (!validar(d, efetuar)) return;
    const t = totais();
    if (efetuar) {
        const ok = await Swal.fire({
            icon: "question", title: "Salvar e efetuar o desconto?",
            html: `Grava o desconto de <b>${moeda(t.cheques)}</b> (${d.cheques.length} cheque(s)) e lança na conta <b>${escapar($("#conta_texto").val())}</b>, em <b>${dataBr(d.data_desconto)}</b>, `
                + `${d.entradas.length ? `um crédito de ${moeda(t.cheques - t.entrada)} e cadastra ${d.entradas.length} cheque(s) de entrada` : "um crédito por cheque"}`
                + `${t.juros + t.iof + t.tarifas > 0 ? `, com os pagamentos dos juros e das tarifas (${moeda(t.juros + t.iof + t.tarifas)})` : ""}. O saldo da conta aumenta ${moeda(t.dinheiro)}.`,
            showCancelButton: true, confirmButtonText: "Salvar e efetuar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        });
        if (!ok.isConfirmed) return;
    }
    const $botoes = $("#btn_salvar, #btn_salvar_efetuar").prop("disabled", true);
    const $b = $(efetuar ? "#btn_salvar_efetuar" : "#btn_salvar");
    const original = $b.html();
    $b.html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const corpo = { ...d, efetuar: !!efetuar };
    const r = modo === "edit" ? await api_requisicao("PUT", `/desconto_cheque/${tela().data("id")}`, corpo) : await api_requisicao("POST", "/desconto_cheque/", corpo);
    $botoes.prop("disabled", false);
    $b.html(original);
    if (!r.ok) {
        avisarRecusa(r, "Não foi possível gravar o desconto");
        if ([409, 422].includes(r.status)) carregarDisponiveis();
        return;
    }
    alterado = false;
    toastr["success"](r.dados.message || "Desconto gravado.", "Sucesso");
    setTimeout(() => (location.href = `${base()}/financial/check_discounts/view/${r.dados.codigo}`), 700);
}

// ---------- carregar ----------

function prepararEmpresas(p) {
    (p.empresas || []).forEach((e) => $("#filial").append(`<option value="${e.filial}">${String(e.filial).padStart(3, "0")} - ${escapar(e.nome)}</option>`));
}

/** Cliente padrão da empresa nos cheques de entrada (CLIENTE_PADRAO), só quando o campo está vazio. */
function clientePadrao() {
    if ($("#cliente").val()) return;
    const e = (preparo.empresas || []).find((x) => String(x.filial) === String($("#filial").val()));
    if (e && e.cliente_padrao) {
        $("#cliente").val(e.cliente_padrao_id || e.cliente_padrao);
        $("#cliente_texto").val(`${e.cliente_padrao} - ${e.cliente_padrao_nome || ""}`);
    }
}

const definir = (id, valor, texto) => { $(`#${id}`).val(valor || ""); $(`#${id}_texto`).val(valor ? texto : ""); };

async function carregar() {
    const r = await api_requisicao("GET", `/desconto_cheque/${tela().data("id")}`);
    if (!r.ok || !r.dados) {
        await avisarErroApi(r.status ? r : { status: 404, mensagem: "Desconto não encontrado." }, "Desconto não disponível");
        location.href = `${base()}/financial/check_discounts`;
        return false;
    }
    const d = registro = r.dados;
    if (modo === "edit" && !d.acoes.alterar.pode) {
        await Swal.fire({ icon: "info", title: "Não é possível alterar", text: d.acoes.alterar.motivo, confirmButtonColor: "#3d5170" });
        location.href = `${base()}/financial/check_discounts/view/${d.codigo}`;
        return false;
    }
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_desconto").html(seloSituacao({ ...d, cancelados: (d.resumo || {}).cancelados }));
    $("#data_desconto").val(d.data_desconto || "");
    if (d.filial && !$(`#filial option[value="${d.filial}"]`).length) $("#filial").append(`<option value="${d.filial}">${escapar(d.empresa || d.filial)}</option>`);
    $("#filial").val(String(d.filial || ""));
    definir("conta", d.conta, `${d.conta} - ${d.conta_nome}`);
    definir("fornecedor", d.fornecedor_id || d.fornecedor, `${d.fornecedor} - ${d.fornecedor_nome}`);
    definir("cliente", d.cliente_id || d.cliente, `${d.cliente} - ${d.cliente_nome}`);
    definir("centro", d.centro, d.centro_texto);
    ["plano_dinheiro", "plano_juros", "plano_iof", "plano_tarifas"].forEach((k) => definir(k, d[k], d[`${k}_texto`]));
    $("#historico").val(d.historico || "");
    $("#valor_iof").val(d.iof ? fmt(d.iof) : "");
    $("#valor_tarifas").val(d.tarifas ? fmt(d.tarifas) : "");
    // Ver: todos os cheques entram nos totais (como o desconto foi feito); Alterar: só desconto aberto, sem cancelados
    d.cheques_lista.filter((c) => modo === "view" || !c.cancelado).forEach((c) => marcados.set(c.codigo, { ...c }));
    $("#tabela_entradas tbody").html(d.entradas.map((e) => linhaEntrada(e, modo === "view")).join(""));
    if (d.entradas.length) $("#secao_entradas").addClass("show");
    if (modo === "view") {
        $("#form-cadastro").find("input, select, textarea").prop("disabled", true);
        $("#form-cadastro [data-busca]").prop("disabled", true);
        $("#form-cadastro .ajuda").not("#v_resumo").addClass("d-none");
        if (!d.entradas.length) $("#tabela_entradas tbody").html('<tr><td colspan="8" class="text-muted">Sem cheques de entrada.</td></tr>');
        desenharCheques(d);
        atualizarTotais();
        $("#total_cheques").text(`${d.cheques_lista.length} cheque(s) · ${moeda(d.totais.cheques)} · juros ${moeda(d.totais.juros)}`);
        $("#card_resumo").removeClass("d-none");
        $("#resumo_desconto").html(blocoLancamentos(d));
        $("#menu_desconto").html(menuAcoes(d));
        if (d.acoes.alterar.pode) {
            const aviso = tela().attr("data-aviso-alterar");
            $("#btn_editar").removeClass("d-none").attr(aviso ? { href: "#", "data-sem-permissao": aviso } : { href: `${base()}/financial/check_discounts/edit/${d.codigo}` });
        }
    }
    return true;
}

export function iniciarFormulario(m) {
    modo = m;
    $(async function () {
        const p = await api_requisicao("GET", "/desconto_cheque/novo");
        preparo = p.ok ? p.dados : {};
        LIMITE_COMPENSACAO = Number(preparo.limite_compensacao) || 300;
        prepararEmpresas(preparo);
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "desc_cheques", registroId: registro.historico_id });
        }
        if (modo === "view") {
            ligarAcoes({ aoConcluir: (r) => {
                if (r && r.excluido) location.href = `${base()}/financial/check_discounts`;
                else location.reload();
            } });
            return;
        }

        if (modo === "create") {
            $("#data_desconto").val(preparo.hoje || hojeIso());
            if (preparo.filial_login) $("#filial").val(String(preparo.filial_login));
        }
        // Uma empresa só: não precisa escolher; nenhuma: avisa (o campo continua visível para a validação)
        const empresas = $("#filial option").length;
        if (empresas === 1) $("#grupo_empresa").addClass("d-none");
        else if (!empresas) Swal.fire("Sem empresa liberada", "Você não tem nenhuma empresa liberada para lançar descontos. Peça a liberação em Colaboradores > Liberação de filial.", "warning");
        if (preparo.retroativo === false) $("#ajuda_cheques").append(" Cheques que vencem até a data do desconto não entram (parâmetro \"Permitir desconto de cheque com data retroativa\" desligado).");

        ligarBuscas($("#form-cadastro"), () => { alterado = true; });
        await carregarDisponiveis();

        $("#tabela_cheques").on("change", ".marcar-cheque", function () {
            marcar(Number($(this).closest("tr").data("cheque")), $(this).is(":checked"));
        }).on("click", "tbody tr[data-cheque] td", function (e) {
            if ($(e.target).closest(".custom-control, .juros-cheque").length) return;
            const codigo = Number($(this).closest("tr").data("cheque"));
            marcar(codigo, !marcados.has(codigo));
        }).on("change", ".juros-cheque", function () {
            const codigo = Number($(this).closest("tr").data("cheque"));
            const c = marcados.get(codigo);
            if (!c) return;
            const juros = Math.max(r2(numero($(this).val())), 0);
            if (juros > r2(c.valor)) toastr["warning"](`Os juros do cheque nº ${c.numero} ficaram no valor do cheque (${moeda(c.valor)}).`);
            c.valor_juros = Math.min(juros, r2(c.valor));
            $(this).val(fmt(c.valor_juros));
            $(this).closest("tr").find(".perc-cheque").text(fmt(percentual(c), 4));
            alterado = true;
            atualizarTotais();
        });
        $("#btnMarcarTodos").on("click", () => disponiveis.forEach((c) => { if (!marcados.has(c.codigo)) marcar(c.codigo, true); }));
        $("#btnDesmarcarTodos").on("click", () => { marcados.clear(); alterado = true; desenharDisponiveis(); });
        $("#btnAplicarPerc").on("click", aplicarPercentual);
        $("#perc_mensal").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); aplicarPercentual(); } });
        let temporizador = null;
        $("#cheques_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(carregarDisponiveis, 350); })
            .on("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
        $("#cheques_vencimento_inicial, #cheques_vencimento_final").on("change", carregarDisponiveis);
        // A empresa limita os cheques (os que têm empresa só entram no desconto dela) e define o cliente padrão
        $("#filial").on("change", () => { clientePadrao(); carregarDisponiveis(); });
        // A data muda os dias (e, com o parâmetro de retroativo desligado, quais cheques valem)
        $("#data_desconto").on("change", () => desenharDisponiveis());
        $("#valor_iof, #valor_tarifas").on("change", function () { $(this).val(numero($(this).val()) ? fmt(numero($(this).val())) : ""); atualizarTotais(); })
            .on("input", atualizarTotais);

        $("#btnAdicionarEntrada").on("click", () => {
            clientePadrao();
            $("#tabela_entradas tbody").append(linhaEntrada());
            $("#tabela_entradas tbody tr[data-entrada]").last().find("input").first().trigger("focus");
            alterado = true;
            atualizarTotais();
        });
        $("#tabela_entradas").on("click", ".remover-entrada", function () { $(this).closest("tr").remove(); alterado = true; atualizarTotais(); })
            .on("input", "[data-campo-entrada]", function () { $(this).removeClass("is-invalid"); if ($(this).data("campo-entrada") === "valor") atualizarTotais(); })
            .on("change", "[data-campo-entrada=valor]", function () { $(this).val(numero($(this).val()) ? fmt(numero($(this).val())) : ""); atualizarTotais(); });

        $("#btn_salvar").on("click", () => salvar(false));
        $("#btn_salvar_efetuar").on("click", (e) => {
            if ($(e.currentTarget).is("[data-sem-permissao]")) return;
            salvar(true);
        });
        // Campo corrigido deixa de ficar marcado como pendente
        $("#form-cadastro").on("input change", ".is-invalid", function () { if (String($(this).val() || "").trim()) $(this).removeClass("is-invalid"); });
        $("#form-cadastro").on("input change", "#data_desconto, #filial, #historico, #valor_iof, #valor_tarifas", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        atualizarTotais();
        alterado = false;
        $(modo === "create" ? "#conta_texto" : "#historico").trigger("focus");
    });
}
