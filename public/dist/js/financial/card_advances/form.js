import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";
// Campos de busca (plano, centro, tipo de pagamento, fornecedor) compartilhados com as telas financeiras
import { campoBusca, ligarBuscas, valorCampo } from "../issued_checks/utils/campos.js";
import { avisarProblemas, numero, lerValor } from "./utils/comum.js";

/*
 * Nova antecipação / alterar antecipação de cartões (AntecipaCartoes.pas do desktop).
 *   1. conta (não caixa, liberada) e cartão ativo da conta; data da antecipação (hoje por padrão);
 *   2. recebíveis em aberto da conta/cartão, com os filtros do desktop; os marcados ficam marcados ao filtrar;
 *   3. valores na hora (os mesmos campos e contas do desktop, ver regras.js da API): bruto, taxas do cartão, líquido,
 *      valor recebido (digitado), juros de antecipação e tarifa/juros totais;
 *   4. plano do dinheiro, centro de custo, pagamento das tarifas/juros e, se desmembrar, o dos juros de antecipação;
 *   5. histórico. Gravar: POST/PUT /antecipacao_cartao; depois oferece efetuar na hora (157.03).
 * Numa antecipação nova, as escolhas de planos e pagamentos da última vez vêm preenchidas (guardadas no navegador).
 */

const API = "/antecipacao_cartao";
const CHAVE = "antecipacao_cartoes_escolhas";
const CODIGO = Number($("#form-antecipacao").data("codigo")) || 0;
const CAMPOS_BUSCA = [
    ["plano_dinheiro", "Plano financeiro do dinheiro", "plano", true],
    ["centro", "Centro de custo", "centro", false],
    ["fornecedor", "Fornecedor (banco/adquirente)", "fornecedor", true],
    ["tipo_pagamento", "Tipo de pagamento", "tipo", true],
    ["plano_tarifa", "Plano financeiro das tarifas/juros", "plano", true],
    ["d_fornecedor", "Fornecedor", "fornecedor", true],
    ["d_tipo_pagamento", "Tipo de pagamento", "tipo", true],
    ["d_plano", "Plano financeiro dos juros", "plano", true],
];
const estado = { opcoes: null, lista: [], marcados: new Map(), alterado: false };

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const valorBr = (v) => numero(v, 2);
const lembrar = () => { try { return JSON.parse(localStorage.getItem(CHAVE) || "{}") || {}; } catch (e) { return {}; } };
const guardar = (escolhas) => { try { localStorage.setItem(CHAVE, JSON.stringify(escolhas)); } catch (e) { /* armazenamento indisponível */ } };

// ---------------------------------------------------------------- campos

function montarCampos(salvo = {}) {
    const $f = $("#form-antecipacao");
    CAMPOS_BUSCA.forEach(([id, rotulo, tipo, obrigatorio]) => {
        const s = salvo[id] || {};
        $(`#campo_${id}`).html(campoBusca(id, rotulo, { tipo, obrigatorio, valor: s.codigo || "", texto: s.texto || "" }));
    });
    const empresas = estado.opcoes.empresas.map((e) => `<option value="${e.filial}">${e.filial} - ${escapar(e.nome)}</option>`).join("");
    $("#empresa, #d_empresa").append(empresas);
    $("#empresa").val(salvo.empresa || (estado.opcoes.empresas.length === 1 ? estado.opcoes.empresas[0].filial : ""));
    $("#d_empresa").val(salvo.d_empresa || "");
    if ($("#empresa").val() === null) $("#empresa").val("");
    if ($("#d_empresa").val() === null) $("#d_empresa").val("");
    $("#desmembrar").prop("checked", !!salvo.desmembrar);
    $("#card_desmembramento").prop("hidden", !salvo.desmembrar);
    ligarBuscas($f, (id) => { $(`#${id}_texto`).removeClass("is-invalid"); estado.alterado = true; });
}

const textoCampo = (id) => ({ codigo: $(`#${id}`).val(), texto: $(`#${id}_texto`).val() });

function escolhasAtuais() {
    const e = { empresa: $("#empresa").val(), d_empresa: $("#d_empresa").val(), desmembrar: $("#desmembrar").is(":checked") };
    CAMPOS_BUSCA.filter(([id]) => id !== "centro").forEach(([id]) => { e[id] = textoCampo(id); });
    e.centro = textoCampo("centro");
    return e;
}

// ---------------------------------------------------------------- conta e cartão

function preencherContas() {
    $("#conta").append(estado.opcoes.contas.map((c) => `<option value="${c.codigo}">${c.codigo} - ${escapar(c.nome)}</option>`).join(""));
    if (!estado.opcoes.contas.length) {
        $("#lista_recebiveis").html('<tr><td colspan="8" class="text-muted text-center py-3">Nenhuma conta com cartão ativo liberada para você.</td></tr>');
    }
}

function preencherCartoes(cartao = "") {
    const conta = estado.opcoes.contas.find((c) => String(c.codigo) === String($("#conta").val()));
    const cartoes = conta ? conta.cartoes : [];
    $("#cartao").prop("disabled", !conta).html(conta
        ? `<option value="">Escolha o cartão</option>${cartoes.map((ca) => `<option value="${ca.cartao}">${escapar(ca.nome)} · taxa ${numero(ca.taxa)}%</option>`).join("")}`
        : '<option value="">Escolha a conta primeiro</option>');
    $("#cartao").val(String(cartao || (cartoes.length === 1 ? cartoes[0].cartao : "")));
    if ($("#cartao").val() === null) $("#cartao").val("");
}

// ---------------------------------------------------------------- recebíveis

function linhaRecebivel(r) {
    const marcado = estado.marcados.has(r.codigo);
    const cliente = r.clientes || r.documentos || "";
    return `<tr data-codigo="${r.codigo}" class="${marcado ? "marcado" : ""}">
        <td class="text-center"><input type="checkbox" class="marcar-recebivel" data-codigo="${r.codigo}"${marcado ? " checked" : ""} aria-label="Marcar o recebível ${r.codigo}"></td>
        <td>${r.codigo}</td>
        <td><div class="grid-titulo">${escapar(cliente) || "—"}</div><div class="grid-subtitulo">${r.nsu ? `NSU ${escapar(r.nsu)}` : ""}${r.parcela ? `${r.nsu ? " · " : ""}parcela ${r.parcela}` : ""}</div></td>
        <td class="text-nowrap">${dataBr(r.lancamento) || "—"}</td>
        <td class="text-nowrap">${dataBr(r.credito) || "—"}</td>
        <td class="text-right">${valorBr(r.bruto)}</td>
        <td class="text-right text-nowrap">${numero(r.taxa)}%<div class="grid-subtitulo">${valorBr(r.valor_taxa)}</div></td>
        <td class="text-right">${numero(r.liquido, 3)}</td>
    </tr>`;
}

function desenharLista(aviso = "") {
    const $t = $("#lista_recebiveis");
    if (!estado.lista.length) {
        $t.html(`<tr><td colspan="8" class="text-muted text-center py-3">${aviso || "Nenhum recebível em aberto para a conta, o cartão e os filtros."}</td></tr>`);
    } else {
        $t.html(estado.lista.map(linhaRecebivel).join("") + (aviso ? `<tr><td colspan="8" class="small text-muted">${aviso}</td></tr>` : ""));
    }
    atualizarMarcarTodos();
}

function atualizarMarcarTodos() {
    const caixas = $("#lista_recebiveis .marcar-recebivel");
    $("#marcar_todos").prop("disabled", !caixas.length).prop("checked", caixas.length > 0 && caixas.filter(":checked").length === caixas.length);
}

const filtrosRecebiveis = () => {
    const f = { conta: $("#conta").val(), cartao: $("#cartao").val() };
    ["lancamento_inicial", "lancamento_final", "credito_inicial", "credito_final"].forEach((c) => { if ($(`#${c}`).val()) f[c] = $(`#${c}`).val(); });
    ["valor_inicial", "valor_final"].forEach((c) => { const v = lerValor($(`#${c}`).val()); if (v > 0) f[c] = v; });
    if (CODIGO) f.antecipacao = CODIGO;
    return f;
};

async function carregarRecebiveis() {
    const f = filtrosRecebiveis();
    $("#btn_filtrar").prop("disabled", !(f.conta && f.cartao));
    if (!f.conta || !f.cartao) {
        estado.lista = [];
        desenharLista(f.conta ? "Escolha o cartão para ver os recebíveis." : "Escolha a conta e o cartão para ver os recebíveis.");
        return;
    }
    $("#lista_recebiveis").html('<tr><td colspan="8" class="text-muted text-center py-3"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</td></tr>');
    const r = await api_requisicao("GET", `${API}/recebiveis?${new URLSearchParams(f)}`);
    if (!r.ok) { estado.lista = []; desenharLista("Não foi possível carregar os recebíveis."); avisarErroApi(r, "Não foi possível carregar os recebíveis"); return; }
    estado.lista = r.dados.data || [];
    desenharLista(r.dados.mais ? `Mostrando os primeiros ${r.dados.limite} recebíveis: use os filtros para encontrar os demais.` : "");
    calcular();
}

function marcar(codigo, sim) {
    const r = estado.lista.find((x) => x.codigo === codigo);
    if (sim && r) estado.marcados.set(codigo, r);
    else estado.marcados.delete(codigo);
    $(`#lista_recebiveis tr[data-codigo="${codigo}"]`).toggleClass("marcado", estado.marcados.has(codigo)).find(".marcar-recebivel").prop("checked", estado.marcados.has(codigo));
    estado.alterado = true;
}

// ---------------------------------------------------------------- valores

/** Mesmas contas da API (regras.calcular): líquido de cada recebível = bruto − bruto × taxa%, somado sem arredondar. */
function valores() {
    const itens = [...estado.marcados.values()];
    const bruto = r2(itens.reduce((s, r) => s + Number(r.bruto), 0));
    const liquido = r2(itens.reduce((s, r) => s + (Number(r.bruto) - (Number(r.bruto) * Number(r.taxa)) / 100), 0));
    const recebido = lerValor($("#recebido").val());
    const v = Number.isFinite(recebido) ? recebido : 0;
    return { quantidade: itens.length, bruto, liquido, recebido, taxas: r2(bruto - liquido), juros_antecipacao: r2(liquido - v), total_juros: r2(bruto - v) };
}

function calcular() {
    const v = valores();
    $("#v_bruto").text(moeda(v.bruto));
    $("#v_taxas").text(moeda(v.taxas));
    $("#v_liquido").text(moeda(v.liquido));
    const comRecebido = v.recebido > 0;
    $("#v_juros_antecipacao").text(comRecebido ? moeda(v.juros_antecipacao) : "—");
    $("#v_total_juros").text(comRecebido ? moeda(v.total_juros) : "—");
    $("#recebido").toggleClass("is-invalid", comRecebido && v.recebido > v.bruto && v.quantidade > 0);
    $("#resumo_selecao").html(v.quantidade
        ? `<b>${v.quantidade}</b> recebível(is) marcado(s) · bruto <b>${moeda(v.bruto)}</b>`
        : "Nenhum recebível marcado");
}

// ---------------------------------------------------------------- gravar

/** Confere na tela (a API confere tudo de novo); devolve a lista de problemas e marca os campos. */
function conferir(v) {
    const problemas = [];
    const exigir = (id, texto, ok) => { if (!ok) { problemas.push(texto); $(`#${id}`).addClass("is-invalid"); } };
    $(".is-invalid", "#form-antecipacao").removeClass("is-invalid");
    exigir("conta", "Escolha a conta.", !!$("#conta").val());
    exigir("cartao", "Escolha o cartão.", !!$("#cartao").val());
    exigir("data_antecipacao", "Informe a data da antecipação.", !!$("#data_antecipacao").val());
    if (!v.quantidade) problemas.push("Marque ao menos um recebível.");
    exigir("recebido", "Informe o valor recebido (maior que zero).", Number.isFinite(v.recebido) && v.recebido > 0);
    if (v.quantidade && v.recebido > v.bruto) exigir("recebido", `O valor recebido não pode passar do bruto dos recebíveis (${moeda(v.bruto)}).`, false);
    else if (v.quantidade && $("#desmembrar").is(":checked") && v.recebido > v.liquido) exigir("recebido", `Com os juros desmembrados, o valor recebido não pode passar do líquido (${moeda(v.liquido)}).`, false);
    exigir("plano_dinheiro_texto", "Escolha o plano financeiro do dinheiro.", !!valorCampo($("#form-antecipacao"), "plano_dinheiro"));
    exigir("empresa", "Escolha a empresa do pagamento das tarifas/juros.", !!$("#empresa").val());
    exigir("fornecedor_texto", "Escolha o fornecedor das tarifas/juros.", !!$("#fornecedor").val());
    exigir("tipo_pagamento_texto", "Escolha o tipo de pagamento das tarifas/juros.", !!$("#tipo_pagamento").val());
    exigir("plano_tarifa_texto", "Escolha o plano financeiro das tarifas/juros.", !!$("#plano_tarifa").val());
    if ($("#desmembrar").is(":checked")) {
        exigir("d_empresa", "Escolha a empresa do pagamento dos juros de antecipação.", !!$("#d_empresa").val());
        exigir("d_fornecedor_texto", "Escolha o fornecedor dos juros de antecipação.", !!$("#d_fornecedor").val());
        exigir("d_tipo_pagamento_texto", "Escolha o tipo de pagamento dos juros de antecipação.", !!$("#d_tipo_pagamento").val());
        exigir("d_plano_texto", "Escolha o plano financeiro dos juros de antecipação.", !!$("#d_plano").val());
    }
    return problemas;
}

function corpo(v) {
    const $f = $("#form-antecipacao");
    return {
        conta: Number($("#conta").val()), cartao: Number($("#cartao").val()), data_antecipacao: $("#data_antecipacao").val(),
        recebiveis: [...estado.marcados.keys()], recebido: v.recebido,
        plano_dinheiro: valorCampo($f, "plano_dinheiro"), centro: valorCampo($f, "centro"),
        empresa: Number($("#empresa").val()) || 0, fornecedor: valorCampo($f, "fornecedor"), tipo_pagamento: valorCampo($f, "tipo_pagamento"), plano_tarifa: valorCampo($f, "plano_tarifa"),
        desmembrar: $("#desmembrar").is(":checked"),
        desmembramento: { empresa: Number($("#d_empresa").val()) || 0, fornecedor: valorCampo($f, "d_fornecedor"), tipo_pagamento: valorCampo($f, "d_tipo_pagamento"), plano: valorCampo($f, "d_plano") },
        observacao: String($("#observacao").val() || "").trim(),
    };
}

const voltar = () => { location.href = `${base()}/financial/card_advances`; };

/** Depois de gravar: oferece efetuar na hora (com a 157.03 e data até hoje); senão volta para a listagem. */
async function aposGravar(a) {
    estado.alterado = false;
    if (avisoPermissao("efetuar") || !a || a.antecipacao > estado.opcoes.hoje) { voltar(); return; }
    const r = await Swal.fire({
        icon: "success", title: `Antecipação ${a.codigo} gravada`,
        html: `Efetuar agora? O crédito de <b>${moeda(a.bruto)}</b> e as tarifas/juros de <b>${moeda(a.total_juros)}</b> entram na conta ${a.conta} em ${dataBr(a.antecipacao)}.`,
        showCancelButton: true, confirmButtonText: "Efetuar agora", cancelButtonText: "Depois", confirmButtonColor: "#3d5170",
    });
    if (r.isConfirmed) {
        const e = await api_requisicao("POST", `${API}/${a.codigo}/efetuar`, {});
        if (!e.ok) { await avisarProblemas(e, "Não foi possível efetuar"); voltar(); return; }
        toastr["success"](e.dados.message, "Sucesso");
    }
    voltar();
}

async function gravar() {
    const v = valores();
    const problemas = conferir(v);
    if (problemas.length) {
        Swal.fire({ icon: "warning", title: "Confira a antecipação", html: `<ul class="text-left small mb-0">${problemas.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>`, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        return;
    }
    const r = await api_requisicao(CODIGO ? "PUT" : "POST", CODIGO ? `${API}/${CODIGO}` : API, corpo(v));
    if (!r.ok) { avisarProblemas(r, "Não foi possível gravar a antecipação"); return; }
    guardar(escolhasAtuais());
    toastr["success"](r.dados.message, "Sucesso");
    await aposGravar(r.dados.antecipacao);
}

// ---------------------------------------------------------------- abrir

/** Valores salvos da antecipação (ao alterar) no formato das escolhas. */
function escolhasDe(a) {
    const n = a.nomes;
    const campo = (codigo, nome) => (codigo ? { codigo, texto: `${codigo} - ${nome || ""}`.trim() } : {});
    return {
        plano_dinheiro: campo(a.plano_dinheiro, n.plano_dinheiro), centro: campo(a.centro, a.centro_nome),
        empresa: a.empresa, fornecedor: campo(a.fornecedor, n.fornecedor), tipo_pagamento: campo(a.tipo_pagamento, n.tipo_pagamento), plano_tarifa: campo(a.plano_tarifa, n.plano_tarifa),
        desmembrar: a.desmembrar, d_empresa: a.desmembramento.empresa || "", d_fornecedor: campo(a.desmembramento.fornecedor, n.desmembramento.fornecedor),
        d_tipo_pagamento: campo(a.desmembramento.tipo_pagamento, n.desmembramento.tipo_pagamento), d_plano: campo(a.desmembramento.plano, n.desmembramento.plano),
    };
}

async function iniciar() {
    const op = await api_get(`${API}/opcoes`, {}).catch(() => null);
    if (!op || typeof op === "string") {
        $("#form-antecipacao").html('<div class="alert alert-warning">Não foi possível carregar as contas e os cartões. Recarregue a página.</div>');
        return;
    }
    estado.opcoes = op;
    preencherContas();
    let antecipacao = null;
    if (CODIGO) {
        const r = await api_requisicao("GET", `${API}/${CODIGO}`);
        if (!r.ok) { await avisarErroApi(r, "Não foi possível abrir a antecipação"); voltar(); return; }
        antecipacao = r.dados;
        if (antecipacao.situacao !== "A") {
            await Swal.fire({ icon: "info", title: "Antecipação já efetuada", text: "Só a antecipação em aberto pode ser alterada. Estorne antes para alterar.", confirmButtonText: "Entendi" });
            voltar();
            return;
        }
    }
    montarCampos(antecipacao ? escolhasDe(antecipacao) : lembrar());
    if (antecipacao) {
        $("#conta").val(antecipacao.conta);
        preencherCartoes(antecipacao.cartao);
        $("#data_antecipacao").val(antecipacao.antecipacao || op.hoje);
        $("#recebido").val(valorBr(antecipacao.recebido));
        $("#observacao").val(antecipacao.observacao);
        // Recebíveis desta antecipação já marcados (mesmo os que não aparecerem com os filtros)
        antecipacao.recebiveis.forEach((x) => estado.marcados.set(x.codigo, x));
    } else {
        $("#data_antecipacao").val(op.hoje);
        if (op.contas.length === 1) { $("#conta").val(op.contas[0].codigo); preencherCartoes(); }
    }
    await carregarRecebiveis();
    calcular();
}

$(async function () {
    await iniciar();

    $("#conta").on("change", () => {
        preencherCartoes();
        estado.marcados.clear();
        carregarRecebiveis();
        calcular();
    });
    $("#cartao").on("change", () => { estado.marcados.clear(); carregarRecebiveis(); calcular(); });
    $("#btn_filtrar").on("click", carregarRecebiveis);
    $(".antec-filtros input").on("keydown", (e) => { if (e.key === "Enter") carregarRecebiveis(); });
    $("#valor_inicial, #valor_final").on("change", function () { const v = lerValor($(this).val()); $(this).val(v > 0 ? valorBr(v) : ""); });
    $("#lista_recebiveis").on("change", ".marcar-recebivel", function () { marcar(Number($(this).data("codigo")), this.checked); atualizarMarcarTodos(); calcular(); });
    $("#lista_recebiveis").on("click", "tr[data-codigo] td:not(:first-child)", function () {
        const codigo = Number($(this).closest("tr").data("codigo"));
        marcar(codigo, !estado.marcados.has(codigo));
        atualizarMarcarTodos();
        calcular();
    });
    $("#marcar_todos").on("change", function () { estado.lista.forEach((r) => marcar(r.codigo, this.checked)); calcular(); });
    $("#recebido").on("input", calcular).on("change", function () { const v = lerValor($(this).val()); if (Number.isFinite(v) && v > 0) $(this).val(valorBr(v)); calcular(); });
    $("#desmembrar").on("change", function () { $("#card_desmembramento").prop("hidden", !this.checked); calcular(); });
    // Corrigiu o campo: some o destaque de inválido (o do valor recebido é refeito pelo calcular)
    $("#form-antecipacao").on("change input", "select, textarea, input:not(#recebido)", function () { $(this).removeClass("is-invalid"); estado.alterado = true; });
    $("#btn_gravar").on("click", gravar);
    window.addEventListener("beforeunload", (e) => { if (estado.alterado && estado.marcados.size) { e.preventDefault(); e.returnValue = ""; } });
});
