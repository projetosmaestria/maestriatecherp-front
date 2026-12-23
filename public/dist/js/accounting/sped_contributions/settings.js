import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { buscarContaContabil, textoContaContabil } from "../../helpers/buscas/contabil.js";
import { lerNumero, formatarNumero } from "../../general/products/form/numeros.js";
import { API, mesBr } from "./utils/formato.js";

/*
 * Contas contábeis, naturezas das receitas sem tributação e saldo inicial dos créditos do SPED PIS/COFINS. Cada cartão grava a
 * lista inteira do CNPJ (GET /cadastros e PUT /contas, /naturezas e /saldo). O saldo inicial só muda antes do primeiro arquivo.
 */

const COR = "#1e1d3f";
const CST_NATUREZA = [["04", "Monofásica, revenda a alíquota zero"], ["06", "Alíquota zero"], ["07", "Isenta"], ["08", "Sem incidência"], ["09", "Suspensão"]];
const VALORES_SALDO = [["apurado", "Crédito apurado"], ["descontado", "Já descontado"], ["ressarcido", "Ressarcido"], ["compensado", "Compensado"], ["outros", "Outros usos"]];
let pessoas = [];
let tabelas = {};
let dados = null;
let sequencia = 0;
const alterados = new Set(); // cartões com mudança não salva

const filial = () => Number($("#empresa").val());
const opcoes = (itens, v) => itens.map(([valor, texto]) => `<option value="${escapar(valor)}"${String(valor) === String(v ?? "") ? " selected" : ""}>${escapar(texto)}</option>`).join("");
const removerHtml = (rotulo) => `<button type="button" class="btn btn-outline-danger remover-linha" title="${rotulo}" aria-label="${rotulo}"><i class="fas fa-trash-alt"></i></button>`;
const campo = (coluna, id, rotulo, html) => `<div class="${coluna}"><div class="form-group mb-2"><label for="${id}">${rotulo}</label>${html}</div></div>`;

/* ------------------------------------------------------------------ contas */

function linhaConta(c, fixa = false) {
    const id = `conta_${++sequencia}`;
    const conta = campo(fixa ? "col-12 col-lg-8" : "col-12 col-lg", id, fixa ? (c.tipo === "RECEITA" ? "Conta geral das receitas" : "Conta geral das compras e despesas") : "Conta contábil", `<div class="input-group">
        <input type="text" class="form-control texto-conta" id="${id}" readonly placeholder="Escolha a conta" value="${escapar(c.conta_nome || "")}">
        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary buscar-conta" aria-label="Buscar conta contábil"><i class="fas fa-search"></i></button></div></div>`);
    if (fixa) return `<div class="form-row linha-conta" data-tipo="${c.tipo}" data-fixa="S" data-conta="${c.conta || ""}">${conta}</div>`;
    return `<div class="form-row align-items-end linha-conta" data-conta="${c.conta || ""}">
        ${campo("col-7 col-lg-3", `${id}_tipo`, "Grupo", `<select class="form-control tipo-conta" id="${id}_tipo">${opcoes([["RECEITA", "Receitas"], ["CREDITO", "Compras e despesas"]], c.tipo)}</select>`)}
        ${campo("col-5 col-lg-2", `${id}_cfop`, "CFOP", `<input type="text" class="form-control cfop-conta" id="${id}_cfop" maxlength="4" inputmode="numeric" autocomplete="off" value="${escapar(c.cfop || "")}">`)}
        ${conta}<div class="col-auto mb-2">${removerHtml("Remover a conta")}</div></div>`;
}

function desenharContas() {
    const geral = (tipo) => dados.contas.find((c) => c.tipo === tipo && !c.cfop) || { tipo };
    $("#lista_contas").html(linhaConta(geral("RECEITA"), true) + linhaConta(geral("CREDITO"), true) + dados.contas.filter((c) => c.cfop).map((c) => linhaConta(c)).join(""));
}

const lerContas = () => $(".linha-conta").toArray().map((el) => {
    const $l = $(el);
    const fixa = $l.attr("data-fixa") === "S";
    return { el, fixa, tipo: fixa ? $l.attr("data-tipo") : $l.find(".tipo-conta").val(), cfop: fixa ? "" : $l.find(".cfop-conta").val().trim(), conta: Number($l.attr("data-conta")) || null };
});

function conferirContas() {
    const linhas = lerContas().filter((l) => !(l.fixa && !l.conta));
    const pendentes = [];
    linhas.filter((l) => !l.fixa).forEach((l) => {
        if (!/^\d{4}$/.test(l.cfop)) pendentes.push([$(l.el).find(".cfop-conta"), "CFOP com 4 algarismos"]);
        if (!l.conta) pendentes.push([$(l.el).find(".texto-conta"), `Conta do CFOP ${l.cfop || "novo"}`]);
    });
    return { pendentes, corpo: { contas: linhas.map(({ tipo, cfop, conta }) => ({ tipo, cfop, conta })) } };
}

/* ------------------------------------------------------------------ naturezas */

function linhaNatureza(x = {}) {
    const id = `natureza_${++sequencia}`;
    return `<div class="form-row align-items-end linha-natureza border-bottom mb-2">
        ${campo("col-12 col-md-6 col-xl-3", `${id}_cst`, "CST", `<select class="form-control" data-campo="cst" id="${id}_cst">${opcoes(CST_NATUREZA.map(([v, t]) => [v, `${v} - ${t}`]), x.cst)}</select>`)}
        ${campo("col-6 col-md-3 col-xl-2", `${id}_ncm`, "NCM", `<input type="text" class="form-control" data-campo="ncm" id="${id}_ncm" maxlength="10" inputmode="numeric" autocomplete="off" placeholder="Todos" value="${escapar(x.ncm || "")}">`)}
        ${campo("col-6 col-md-3 col-xl-2", `${id}_nat`, "Natureza", `<input type="text" class="form-control" data-campo="natureza" id="${id}_nat" maxlength="3" inputmode="numeric" autocomplete="off" value="${escapar(x.natureza || "")}">`)}
        ${campo("col", `${id}_desc`, "Descrição", `<input type="text" class="form-control" data-campo="descricao" id="${id}_desc" maxlength="120" autocomplete="off" value="${escapar(x.descricao || "")}">`)}
        <div class="col-auto mb-2">${removerHtml("Remover a natureza")}</div></div>`;
}

const semLinhas = (texto) => `<p class="text-muted lista-vazia">${texto}</p>`;
const lerLinhas = (classe) => $(classe).toArray().map((el) => Object.fromEntries([["el", el], ...$(el).find("[data-campo]").toArray().map((c) => [c.dataset.campo, c.value.trim()])]));

function conferirNaturezas() {
    const linhas = lerLinhas(".linha-natureza");
    const pendentes = [];
    linhas.forEach((l) => {
        if (!/^\d{3}$/.test(l.natureza)) pendentes.push([$(l.el).find("[data-campo=natureza]"), `Natureza com 3 algarismos no CST ${l.cst}`]);
        if (l.ncm.replace(/\D/g, "").length > 8) pendentes.push([$(l.el).find("[data-campo=ncm]"), "NCM com até 8 algarismos"]);
    });
    return { pendentes, corpo: { naturezas: linhas.map(({ el, ...resto }) => resto) } };
}

/* ------------------------------------------------------------------ saldo */

const saldoDa = ($l) => VALORES_SALDO.reduce((s, [c], i) => s + (i ? -1 : 1) * (lerNumero($l.find(`[data-campo="${c}"]`).val()) || 0), 0);
const mostrarSaldo = ($l) => { const s = Math.round(saldoDa($l) * 100) / 100; $l.find(".saldo-linha").html(`Saldo: <b class="${s > 0 ? "" : "text-danger"}">${moeda(s)}</b>`); };

function linhaSaldo(x = {}) {
    const id = `saldo_${++sequencia}`;
    return `<div class="border rounded p-2 mb-2 linha-saldo"><div class="form-row">
        ${campo("col-6 col-md-3 col-xl-2", `${id}_origem`, "Mês do crédito", `<input type="month" class="form-control" data-campo="origem" id="${id}_origem" value="${escapar(x.origem || "")}">`)}
        ${campo("col-6 col-md-3 col-xl-2", `${id}_tributo`, "Tributo", `<select class="form-control" data-campo="tributo" id="${id}_tributo">${opcoes([["PIS", "PIS"], ["COFINS", "COFINS"]], x.tributo)}</select>`)}
        ${campo("col-12 col-md-6 col-xl-8", `${id}_codigo`, "Tipo do crédito", `<select class="form-control" data-campo="codigo" id="${id}_codigo">${opcoes(tabelas.codigos_credito.map((c) => [c.valor, c.texto]), x.codigo || "101")}</select>`)}
        ${VALORES_SALDO.map(([c, rotulo]) => campo("col-6 col-md-4 col-xl", `${id}_${c}`, rotulo, `<input type="text" class="form-control text-right campo-valor" data-campo="${c}" id="${id}_${c}" inputmode="decimal" autocomplete="off" value="${x[c] ? formatarNumero(x[c]) : ""}">`)).join("")}
        </div><div class="d-flex justify-content-between align-items-center"><span class="saldo-linha" aria-live="polite"></span>${removerHtml("Remover o saldo")}</div></div>`;
}

const tabelaSaldo = (linhas) => `<div class="table-responsive"><table class="table table-sm mb-0"><thead><tr><th>Mês do crédito</th><th>Tributo</th><th>Tipo do crédito</th><th class="text-right">Saldo</th></tr></thead><tbody>${linhas.map((l) => `
    <tr><td>${escapar(mesBr(l.origem))}</td><td>${escapar(l.tributo)}</td><td>${escapar(l.codigo)} - ${escapar(l.codigo_nome || "")}</td><td class="text-right grid-numero">${moeda(l.saldo)}</td></tr>`).join("")}</tbody></table></div>`;

function desenharSaldo() {
    const { saldo, saldo_atual: atual } = dados;
    if (!saldo.pode_mudar) {
        const total = (t) => moeda(((atual && atual.linhas) || []).filter((l) => l.tributo === t).reduce((s, l) => s + l.saldo, 0));
        $("#corpo_saldo").html(`<p class="mb-2">Depois do arquivo de <b>${escapar(mesBr(atual.mes))}</b>: PIS <b>${total("PIS")}</b>, COFINS <b>${total("COFINS")}</b>.</p>
            ${atual.linhas.length ? tabelaSaldo(atual.linhas) : ""}<p class="ajuda">O saldo é atualizado a cada arquivo gerado. O saldo inicial${saldo.mes ? `, de ${escapar(mesBr(saldo.mes))},` : ""} não muda mais. Para corrigir, faça um lançamento de ajuste do crédito.</p>`);
        return;
    }
    $("#corpo_saldo").html(`<p class="ajuda mt-0">Créditos que sobraram antes do primeiro arquivo feito aqui. Copie do registro 1100 (PIS) e do 1500 (COFINS) do último arquivo transmitido. Depois do primeiro arquivo gerado, este saldo não muda mais.</p>
        <div class="row"><div class="col-12 col-md-5 col-xl-3"><div class="form-group"><label for="mes_saldo" class="obrigatorio">Mês do último arquivo transmitido</label><input type="month" class="form-control" id="mes_saldo" value="${escapar(saldo.mes || "")}"></div></div></div>
        <div id="lista_saldo">${saldo.linhas.map(linhaSaldo).join("") || semLinhas("Sem saldo informado. Se a empresa não tem créditos a aproveitar, não precisa preencher.")}</div>
        <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">
            <button type="button" class="btn btn-outline-secondary" id="incluir_saldo"><i class="fas fa-plus mr-1"></i> Incluir crédito</button>
            <button type="button" class="btn btn-primary" id="salvar_saldo"><i class="fas fa-save mr-1"></i> Salvar saldo</button></div>`);
    $(".linha-saldo").each(function () { mostrarSaldo($(this)); });
}

function conferirSaldo() {
    const linhas = lerLinhas(".linha-saldo");
    const pendentes = [];
    if (!$("#mes_saldo").val()) pendentes.push([$("#mes_saldo"), "Mês do último arquivo transmitido"]);
    linhas.forEach((l, i) => {
        if (!l.origem) pendentes.push([$(l.el).find("[data-campo=origem]"), `Mês do crédito da linha ${i + 1}`]);
        if (!(lerNumero(l.apurado) > 0)) pendentes.push([$(l.el).find("[data-campo=apurado]"), `Crédito apurado da linha ${i + 1}`]);
        else if (!(saldoDa($(l.el)) > 0)) pendentes.push([$(l.el).find("[data-campo=descontado]"), `Linha ${i + 1}: o que já foi usado não deixa saldo`]);
    });
    return { pendentes, corpo: { mes: $("#mes_saldo").val(), linhas: linhas.map((l) => ({ origem: l.origem, tributo: l.tributo, codigo: l.codigo, ...Object.fromEntries(VALORES_SALDO.map(([c]) => [c, lerNumero(l[c])])) })) } };
}

/* ------------------------------------------------------------------ carga e gravação */

function desenharHistorico() {
    if ($(".tela").attr("data-log") !== "S") return;
    const secoes = [["sped_contrib_conta", "contas"], ["sped_contrib_natureza_receita", "naturezas"], ["sped_contrib_credito", "saldo inicial"]];
    $("#historico_cadastros").html(`<div class="secoes-recolhiveis">${secoes.map(([t, nome]) => `<div class="card"><div class="card-header"><a data-toggle="collapse" href="#historico_${t}" role="button" aria-expanded="false" aria-controls="historico_${t}">
        <span>Histórico de alterações: ${nome} <span class="historico-total"></span></span><i class="fas fa-angle-down"></i></a></div><div id="historico_${t}" class="collapse"><div class="card-body"><p class="historico-status text-muted mb-0">Carregando...</p>
        <ul class="historico-lista"></ul><div class="text-center"><button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button></div></div></div></div>`).join("")}</div>`);
    secoes.forEach(([t]) => iniciarHistorico({ tabela: t, registroId: dados.filial, secao: `#historico_${t}` }));
}

const desenharNaturezas = () => $("#lista_naturezas").html(dados.naturezas.map(linhaNatureza).join("") || semLinhas("Nenhuma natureza informada."));
const CARTOES = {
    contas: { desenhar: desenharContas, conferir: conferirContas, erro: "Não foi possível salvar as contas" },
    naturezas: { desenhar: desenharNaturezas, conferir: conferirNaturezas, erro: "Não foi possível salvar as naturezas" },
    saldo: { desenhar: desenharSaldo, conferir: conferirSaldo, erro: "Não foi possível salvar o saldo" },
};

async function carregar(cartoes = Object.keys(CARTOES)) {
    const p = pessoas.find((x) => x.filial === filial());
    $("#aviso_empresa").html("");
    if (!p || !p.completa) {
        $("#cadastros").addClass("d-none");
        $("#aviso_empresa").html(`<div class="alert alert-warning">${p ? "Estas informações valem para todas as empresas deste CNPJ, e você não tem todas liberadas. Peça a um supervisor em Colaboradores &gt; Liberação de filial." : "Nenhuma empresa com CNPJ liberada para você."}</div>`);
        return;
    }
    const r = await api_requisicao("GET", `${API}/cadastros?filial=${p.filial}`);
    if (p.filial !== filial()) return;
    if (!r.ok) { $("#cadastros").addClass("d-none"); avisarErroApi(r, "Não foi possível carregar os cadastros"); return; }
    dados = r.dados;
    cartoes.forEach((c) => { CARTOES[c].desenhar(); alterados.delete(c); });
    desenharHistorico();
    $("#cadastros").removeClass("d-none");
}

async function salvar(qual, $botao) {
    const { pendentes, corpo } = CARTOES[qual].conferir();
    $(".is-invalid").removeClass("is-invalid");
    if (pendentes.length) {
        pendentes.forEach(([$c]) => $c.addClass("is-invalid"));
        await Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${[...new Set(pendentes.map((p) => p[1]))].map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: COR });
        pendentes[0][0].trigger("focus");
        return;
    }
    $botao.prop("disabled", true);
    const r = await api_requisicao("PUT", `${API}/${qual}`, { filial: filial(), ...corpo });
    $botao.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, CARTOES[qual].erro); return; }
    toastr["success"](escapar(r.dados.message));
    carregar([qual]);
}

$(async function () {
    const [o, t] = await Promise.all([api_requisicao("GET", `${API}/opcoes`), api_requisicao("GET", `${API}/tabelas`)]);
    if (!o.ok || !t.ok) { avisarErroApi(o.ok ? t : o, "Não foi possível abrir a tela"); return; }
    ({ pessoas } = o.dados);
    tabelas = t.dados;
    $("#empresa").html(pessoas.map((p) => `<option value="${p.filial}">${escapar(`${p.filial} - ${p.nome}${p.total_empresas > 1 ? ` (${p.total_empresas} empresas)` : ""}`)}</option>`).join(""));
    if (o.dados.filial) $("#empresa").val(String(o.dados.filial));
    let atual = $("#empresa").val();
    $("#empresa").on("change", async function () {
        if (alterados.size) {
            const d = await Swal.fire({ icon: "warning", title: "Trocar de empresa sem salvar?", text: "As mudanças desta empresa serão perdidas.", showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar", confirmButtonColor: COR });
            if (!d.isConfirmed) { $(this).val(atual); return; }
        }
        atual = $(this).val();
        alterados.clear();
        carregar();
    });

    const mudou = (el) => { const id = $(el).closest(".card[id^=cartao_]").attr("id"); if (id) alterados.add(id.replace("cartao_", "")); };
    const $c = $("#cadastros");
    $c.on("input change", "input, select", function () { $(this).removeClass("is-invalid"); mudou(this); });
    $c.on("click", ".remover-linha", function () { mudou(this); $(this).closest(".linha-conta, .linha-natureza, .linha-saldo").remove(); });
    $c.on("click", ".buscar-conta", function () {
        const $l = $(this).closest(".linha-conta");
        const gravar = (codigo, texto) => { $l.attr("data-conta", codigo).find(".texto-conta").val(texto).removeClass("is-invalid"); mudou($l); };
        buscarContaContabil({ aoSelecionar: (r) => gravar(r.codigo, textoContaContabil(r)), aoLimpar: () => gravar("", ""), temValor: () => !!$l.attr("data-conta") });
    });
    const incluir = (lista, html) => { $(lista).find(".lista-vazia").remove(); $(lista).append(html).find(".form-row").last().find("select, input").first().trigger("focus"); mudou($(lista)); };
    $c.on("click", "#incluir_conta", () => incluir("#lista_contas", linhaConta({ tipo: "RECEITA" })));
    $c.on("click", "#incluir_natureza", () => incluir("#lista_naturezas", linhaNatureza()));
    $c.on("click", "#incluir_saldo", () => { incluir("#lista_saldo", linhaSaldo({ origem: $("#mes_saldo").val() })); mostrarSaldo($(".linha-saldo").last()); });
    $c.on("input", ".campo-valor", function () { mostrarSaldo($(this).closest(".linha-saldo")); });
    $c.on("blur", ".campo-valor", function () { const v = lerNumero(this.value); if (this.value.trim() && v >= 0) this.value = formatarNumero(v); });
    ["contas", "naturezas", "saldo"].forEach((q) => $c.on("click", `#salvar_${q}`, function () { salvar(q, $(this)); }));
    $(window).on("beforeunload", (e) => {
        if (!alterados.size) return undefined;
        e.preventDefault();
        return "";
    });
    carregar();
});
