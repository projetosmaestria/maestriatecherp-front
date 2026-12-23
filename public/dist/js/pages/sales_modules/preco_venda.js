import { DecimalInterno, DecimalToFloat } from "./helper.js";
import { pedirAutorizacaoDesconto as autorizacaoDesconto } from "../../general/sales/utils/autorizacao_desconto.js";

/*
 * Preço de venda do item para o cliente no formulário de orçamento/pedido/OS (sales/budget e sales/m_budget) —
 * etapa 2 do lançamento de orçamento (decisões 1, 2 e 3 de 20/11/2026, api/docs/vendas_orcamento_comparacao/).
 *
 * O preço vem do serviço único da API (POST /pedidos_venda/precos, services/precos/venda.js): tabela ou promoção,
 * índice, unidade, fator e descontos/acréscimos do cliente e da forma de pagamento — como o desktop. A tela mostra de
 * onde veio o preço, o mínimo e o desconto máximo do item, avisa antes de gravar quando o desconto passa do limite e
 * oferece a liberação do supervisor (POST /pedidos_venda/liberacao_preco). Sem a 017.61 o valor unitário fica
 * bloqueado (com o aviso de permissão, sem ocultar). A API confere tudo de novo ao gravar.
 */

let estado = null; // preço do produto aberto no modal (resposta da API) + liberação do supervisor
let permissoes = null; // { alterar_unitario, abaixo_minimo, trocar_tabela } (a API é a fonte)
let liberacaoSupervisor = false;
// Desconto máximo do vendedor (parâmetro da empresa): { ativo, limite, isento }. Acima dele o orçamento é salvo, mas só
// finaliza com a autorização de um supervisor (pedirAutorizacaoDesconto)
let descontoVendedor = null;

const casas = () => parseInt($("#decimal_prod_unit_vendas").val(), 10) || 2;
const moeda = (v, c = 2) => DecimalInterno(Number(v) || 0, c);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Consulta a API (sem o spinner da tela inteira: o preço chega enquanto o vendedor digita). */
async function consultarPrecos(produtos, servicos = []) {
    const corpo = {
        filial: $("#filial_id").val() || 0, cliente: $("#cliente_id").val() || 0, forma_pagamento: $("#forma_pagamento_id").val() || 0,
        tabela: $("#tabela_id").val() || 0, produtos, servicos,
    };
    const resposta = await fetch(api_url + "/pedidos_venda/precos", { method: "POST", headers: headers, body: JSON.stringify(corpo) });
    const dados = await resposta.json().catch(() => null);
    if (!resposta.ok) throw Object.assign(new Error((dados && dados.message) || `HTTP ${resposta.status}`), { status: resposta.status });
    permissoes = dados.permissoes || permissoes;
    liberacaoSupervisor = !!dados.liberacao_supervisor;
    descontoVendedor = dados.desconto_vendedor || null;
    return dados;
}

/** Valor unitário bloqueado sem a 017.61: continua visível; o clique mostra o "Acesso Negado" com o caminho. */
function travarUnitario() {
    const campo = $("#m_preco");
    if (!campo.length || !permissoes) return;
    const aviso = $("#modal-produto").attr("data-aviso-unitario") || "";
    if (permissoes.alterar_unitario) {
        campo.prop("readonly", false).removeAttr("data-sem-permissao").removeAttr("title");
    } else {
        campo.prop("readonly", true).attr("title", "Alterar o valor unitário exige a permissão 017.61");
        if (aviso) campo.attr("data-sem-permissao", aviso);
    }
    const tabela = $("#m_tabela_btn");
    const avisoTabela = $("#modal-produto").attr("data-aviso-tabela") || "";
    if (tabela.length && !permissoes.trocar_tabela && avisoTabela) tabela.attr("data-sem-permissao", avisoTabela);
    else tabela.removeAttr("data-sem-permissao");
}

/* ---------- Unidade do produto (017.65) ---------- */

const celularVendas = () => $("#lista-produtos").length > 0; // no celular a linha guarda o desconto do item inteiro
/** Unidade da linha para consultar o preço (ITEM de unid_prod; 0 = a padrão de venda). */
const unidadeDaLinha = (tr) => Number($(tr).find(".produtos_item_unid").val()) || 0;
/** Unidade escolhida no modal, se ainda é a do produto aberto. */
const unidadeDoModal = (produto) => (String($("#m_unidade").attr("data-produto") || "") === String(produto) ? Number($("#m_unidade").val()) || 0 : 0);

/** Modal aberto para outro item: a unidade do anterior não vale. */
function limparUnidade() {
    $("#m_unidade").empty().removeAttr("data-produto").prop("disabled", true);
    $("#m_unidade_ajuda").text("");
}

/** Unidades do produto com a do item marcada. Sem a 017.65 a lista não abre e o clique mostra o "Acesso Negado". */
function mostrarUnidades(p) {
    const $u = $("#m_unidade");
    if (!$u.length) return;
    const unidades = p.unidades || [];
    const atual = p.unidade || {};
    $u.html(unidades.map((u) => `<option value="${u.item}">${esc(u.sigla)}${unidades.length > 1 && u.fator_qtde > 0 ? ` (${esc(String(u.fator_qtde).replace(".", ","))} na unidade base)` : ""}</option>`).join(""))
        .attr("data-produto", p.produto).val(String(atual.item)).prop("disabled", unidades.length < 2);
    const aviso = $("#modal-produto").attr("data-aviso-unidade") || "";
    if (unidades.length > 1 && permissoes && !permissoes.alterar_unidade && aviso) $u.attr("data-sem-permissao", aviso);
    else $u.removeAttr("data-sem-permissao");
    $("#m_unidade_ajuda").text("");
}

/**
 * Unidade trocada no modal, como o desktop: a quantidade é convertida (× fator antigo ÷ novo), o unitário passa ao da
 * unidade nova e o % de desconto fica. O preço do cliente vem da API; o digitado é convertido pelo fator do preço.
 */
async function trocarUnidade() {
    const antes = estado;
    if (!antes) return;
    const achar = (item) => (antes.unidades || []).find((u) => Number(u.item) === Number(item));
    const de = achar(antes.unidade.item);
    const para = achar($("#m_unidade").val());
    if (!de || !para || de.item === para.item) return;
    const quantidade = DecimalToFloat($("#m_quantidade").val()) || 0;
    const preco = DecimalToFloat($("#m_preco").val()) || 0;
    const perc = DecimalToFloat($("#m_per_desc").val()) || 0;
    const eraDoCliente = Math.abs(preco - antes.unitario) <= 0.5 * 10 ** -casas() + 1e-9;
    // Consulta sem override: preço e desconto digitados são tratados aqui. A liberação valia para a unidade antiga
    if (!(await precoNoModal({ override: false }))) {
        $("#m_unidade").val(String(de.item));
        return;
    }
    const convertida = (quantidade * de.fator_qtde) / para.fator_qtde;
    const inteira = Math.ceil(convertida - 1e-6);
    const nova = para.fracionavel ? convertida : inteira;
    const casasQtd = para.fracionavel ? parseInt($("#decimal_prod_qtde_vendas").val(), 10) || 2 : 0;
    const unitario = eraDoCliente ? Number(estado.unitario) : (preco / de.fator_val) * para.fator_val;
    const descUnit = unitario * (perc / 100);
    $("#m_quantidade").val(casasQtd ? moeda(nova, casasQtd) : String(nova));
    $("#m_preco").val(moeda(unitario, casas()));
    $("#m_per_desc").val(moeda(perc, 2));
    $("#m_desconto").val(moeda(celularVendas() ? descUnit * nova : descUnit, casas()));
    $("#m_total").val(moeda((unitario - descUnit) * nova, casas()));
    $("#m_unidade_ajuda").text(!para.fracionavel && Math.abs(inteira - convertida) > 1e-6
        ? `${moeda(quantidade, 2)} ${de.sigla} não fecham em ${para.sigla} inteira: a quantidade foi arredondada para ${nova}. Confira.`
        : `Quantidade e preço convertidos de ${de.sigla} para ${para.sigla}.`);
    conferirModal();
}
$(document).on("mousedown keydown", "#m_unidade[data-sem-permissao]", (e) => { if (e.key !== "Tab") e.preventDefault(); });
$(document).on("change", "#m_unidade", trocarUnidade);

/** Linha editada: a unidade escolhida; se a consulta falhou, fica a da linha (menos quando o produto mudou). */
function gravarUnidadeNaLinha(tr, item) {
    const $tr = $(tr);
    let $campo = $tr.find(".produtos_item_unid");
    if (!$campo.length) {
        $campo = $("<input type='hidden' class='produtos_item_unid'>");
        $tr.find(".produtos_id").first().after($campo);
    }
    const mesmoProduto = String(item.produto_anterior || item.id) === String(item.id);
    if (!item.item_unid && mesmoProduto) return;
    if (String($campo.val()) !== String(item.item_unid || "") || !mesmoProduto) $campo.removeAttr("data-gravada");
    $campo.val(item.item_unid || "");
    $tr.find(".produtos_unidade").text(item.unidade || "");
}

/** "De onde veio o preço", o mínimo e o desconto máximo, abaixo do produto. */
function mostrarOrigem() {
    const alvo = $("#preco_origem");
    if (!alvo.length) return;
    if (!estado) { alvo.empty(); $("#modal-produto .per_desc_max").text(""); return; }
    const c = casas();
    const linhas = (estado.origem || []).map((o) => `<li>${esc(o.texto)}</li>`).join("");
    let limite = "";
    if (permissoes && permissoes.abaixo_minimo) limite = "Sem preço mínimo para você (permissão Preço abaixo do mínimo).";
    else if (!estado.sem_preco) {
        limite = `Mínimo: R$ ${moeda(estado.minimo_unitario, c)} por unidade — desconto máximo de ${moeda(estado.desconto_maximo_perc, 2)}% (${esc(estado.desconto_maximo_texto)}).`;
    }
    // "Máximo de X%" embaixo do % de desconto: o do item (antes um % único para todos)
    $("#modal-produto .per_desc_max").text(permissoes && permissoes.abaixo_minimo ? "" : (estado.sem_preco ? "" : `Máximo de ${moeda(estado.desconto_maximo_perc, 2)}% além do automático`));
    const vendedor = descontoVendedor && descontoVendedor.ativo && !descontoVendedor.isento && !estado.sem_preco
        ? `Seu desconto máximo sem autorização: ${moeda(descontoVendedor.limite, 2)}% além do automático (acima disso o orçamento é salvo, mas só finaliza com a autorização de um supervisor).`
        : "";
    alvo.html(`<div class="small text-muted"><b>Preço para este cliente: R$ ${moeda(estado.unitario, c)}</b>`
        + `${Number(estado.desconto_perc) > 0 ? ` com ${moeda(estado.desconto_perc, 2)}% de desconto automático` : ""}`
        + `<ul class="mb-1 pl-3">${linhas}</ul>${limite ? `<div>${limite}</div>` : ""}${vendedor ? `<div>${vendedor}</div>` : ""}</div>`);
}

/**
 * Busca o preço do produto do modal. `override` = produto escolhido agora (preenche o unitário e o desconto
 * automático); edição de uma linha = mantém o que está na linha. `linha` = { tabela, liberacao } guardados na linha.
 * `aoAplicar` recalcula o total do modal (CalculaValoresProduto, em helper_form_sale.js).
 */
let consultaModal = 0;
let digitouEm = 0;
// O vendedor mexeu no preço ou no desconto: a resposta que chegar depois não apaga o que ele digitou
$(document).on("input", "#m_preco, #m_per_desc, #m_desconto", () => { digitouEm = Date.now(); });

async function precoNoModal({ override = true, linha = null, aoAplicar = null } = {}) {
    const produto = $("#produto_id").val();
    if (!produto) { estado = null; mostrarOrigem(); conferirModal(); return null; }
    const tabela = $("#m_tabela").val() || $("#tabela_id").val() || 0;
    const numero = ++consultaModal;
    const inicio = Date.now();
    // A unidade da linha só vale enquanto o produto é o dela (o produto pode ser trocado na janela)
    const produtoDaLinha = $("#position").val() === "" ? "" : $(".produtos_id").eq(Number($("#position").val())).val();
    const itemUnid = unidadeDoModal(produto) || (linha && String(produtoDaLinha) === String(produto) && Number(linha.itemUnid)) || 0;
    try {
        const dados = await consultarPrecos([{ produto, tabela, sequencia: 1, item_unid: itemUnid }]);
        const p = dados.produtos && dados.produtos[0];
        // Outra consulta mais nova ou outro produto escolhido enquanto buscava: esta resposta não vale
        if (numero !== consultaModal || !p || String(p.produto) !== String($("#produto_id").val())) return null;
        estado = { ...p, liberacao: (linha && linha.liberacao) || "", liberado: linha && linha.liberado ? Number(linha.liberado) : null };
        if (override && digitouEm < inicio) {
            $("#m_preco").val(moeda(p.unitario, casas()));
            $("#m_per_desc").val(moeda(p.desconto_perc, 2));
        }
        travarUnitario();
        mostrarUnidades(p);
        mostrarOrigem();
        if (typeof aoAplicar === "function") aoAplicar(override ? null : "desconto");
        conferirModal();
        return estado;
    } catch (erro) {
        console.error("Preço de venda:", erro);
        estado = null;
        $("#preco_origem").html(`<div class="small text-danger">Não foi possível consultar o preço para este cliente: ${esc(erro.message)}</div>`);
        return null;
    }
}

/** Líquido por unidade no modal: total do item ÷ quantidade (no computador o desconto é por unidade, no celular é o do
 * item inteiro; o total líquido vale nos dois). */
function liquidoModal() {
    const qtd = DecimalToFloat($("#m_quantidade").val()) || 0;
    const total = DecimalToFloat($("#m_total").val());
    if (qtd > 0 && Number.isFinite(total)) return total / qtd;
    return (DecimalToFloat($("#m_preco").val()) || 0) - (DecimalToFloat($("#m_desconto").val()) || 0);
}

/**
 * Confere o item do modal com o mínimo (aviso antes de gravar). Devolve true quando pode incluir: com a 017.14, sem
 * preço na tabela, acima do mínimo ou com a liberação do supervisor até este valor.
 */
function conferirModal() {
    const alvo = $("#preco_alerta");
    if (!estado || estado.sem_preco || (permissoes && permissoes.abaixo_minimo)) { alvo.hide().empty(); return true; }
    const c = casas();
    const liquido = liquidoModal();
    if (liquido + 0.005 >= Number(estado.minimo_unitario)) { alvo.hide().empty(); return true; }
    if (estado.liberacao && estado.liberado !== null && liquido + 0.005 >= estado.liberado) {
        alvo.removeClass("alert-danger").addClass("alert-info")
            .html(`Abaixo do mínimo, liberado por ${esc(estado.supervisor || "supervisor")} até R$ ${moeda(estado.liberado, c)} por unidade.`).show();
        return true;
    }
    const botao = liberacaoSupervisor
        ? ' <button type="button" class="btn btn-sm btn-outline-primary ml-1" id="btnLiberarPreco"><i class="fas fa-user-shield mr-1"></i>Liberar com o supervisor</button>'
        : " Reduza o desconto ou peça a permissão Preço abaixo do mínimo (017.14).";
    alvo.removeClass("alert-info").addClass("alert-danger")
        .html(`Abaixo do mínimo: líquido de R$ ${moeda(liquido, c)} e o mínimo é R$ ${moeda(estado.minimo_unitario, c)} por unidade `
            + `(desconto máximo de ${moeda(estado.desconto_maximo_perc, 2)}% — ${esc(estado.desconto_maximo_texto)}).${botao}`).show();
    return false;
}

/** Liberação do supervisor (login e senha de quem tem a 017.14), como o desktop pede. */
async function liberarComSupervisor() {
    if (!estado) return;
    const c = casas();
    const liquido = Math.round(liquidoModal() * 10 ** c) / 10 ** c;
    const r = await Swal.fire({
        title: "Liberação do supervisor",
        html: `<p class="text-left small">O produto ficou abaixo do mínimo (líquido de R$ ${moeda(liquido, c)}; mínimo de R$ ${moeda(estado.minimo_unitario, c)} por unidade). `
            + `Um colaborador com a permissão <b>Preço abaixo do mínimo (017.14)</b> pode liberar este valor.</p>`
            + '<input id="lib_usuario" class="swal2-input" placeholder="Usuário do supervisor" autocomplete="off">'
            + '<input id="lib_senha" type="password" class="swal2-input" placeholder="Senha" autocomplete="new-password">',
        showCancelButton: true, confirmButtonText: "Liberar", cancelButtonText: "Cancelar", focusConfirm: false,
        didOpen: () => document.getElementById("lib_usuario").focus(),
        preConfirm: async () => {
            const usuario = document.getElementById("lib_usuario").value.trim();
            const senha = document.getElementById("lib_senha").value;
            if (!usuario || !senha) { Swal.showValidationMessage("Informe o usuário e a senha do supervisor."); return false; }
            const resposta = await fetch(api_url + "/pedidos_venda/liberacao_preco", {
                method: "POST", headers: headers,
                body: JSON.stringify({ usuario, senha, produto: estado.produto, liquido_unitario: liquido, minimo_unitario: estado.minimo_unitario, orcamento: $("#codigo").val() || 0 }),
            });
            const dados = await resposta.json().catch(() => null);
            if (!resposta.ok) { Swal.showValidationMessage((dados && dados.message) || `Não foi possível liberar (HTTP ${resposta.status}).`); return false; }
            return dados;
        },
    });
    if (!r.isConfirmed || !r.value) return;
    estado.liberacao = r.value.liberacao;
    estado.liberado = Number(r.value.liquido_unitario);
    estado.supervisor = r.value.supervisor;
    conferirModal();
}
$(document).on("click", "#btnLiberarPreco", liberarComSupervisor);

/** O que guardar na linha do item ao incluir/alterar (tabela do item e liberação do supervisor). */
function dadosDaLinha() {
    return {
        tabela: $("#m_tabela").val() || $("#tabela_id").val() || "",
        liberacao: estado && estado.liberacao ? estado.liberacao : "",
        liberado: estado && estado.liberacao && estado.liberado !== null ? estado.liberado : "",
        // Unidade do item (ITEM de unid_prod e a sigla mostrada na linha)
        item_unid: estado && estado.unidade && (estado.unidades || []).length ? estado.unidade.item : "",
        unidade: estado && estado.unidade ? estado.unidade.sigla : "",
    };
}

/**
 * Novo % de desconto do item ao reprecificar (pura; a mesma regra do aplicativo). Mantém o % digitado quando cabe no
 * novo limite; quando não cabe, vai ao máximo permitido (ou ao automático, se maior). Item com liberação do supervisor
 * que ficar abaixo do novo mínimo mantém o % e volta a precisar de liberação.
 *   p = resposta da API (unitario, desconto_perc, minimo_unitario); atual = % do item; liberado = tinha liberação;
 *   semMinimo = 017.14. Devolve { perc, ajustado, precisaLiberacao }.
 */
function novoDesconto(p, atual, liberado, semMinimo) {
    const automatico = Number(p.desconto_perc) || 0;
    const digitado = Math.max(Number(atual) || 0, 0);
    if (semMinimo || p.sem_preco || !(p.unitario > 0)) return { perc: Math.max(digitado, 0), ajustado: false, precisaLiberacao: false };
    const limite = Math.max(0, Math.min(100, (1 - (Number(p.minimo_unitario) || 0) / p.unitario) * 100));
    const maximo = Math.floor(Math.max(limite, automatico) * 100 + 1e-6) / 100; // 2 casas, sem passar do limite
    if (digitado <= maximo + 0.005) return { perc: digitado, ajustado: false, precisaLiberacao: false };
    if (liberado) return { perc: digitado, ajustado: false, precisaLiberacao: true };
    return { perc: maximo, ajustado: true, precisaLiberacao: false };
}

/**
 * Cliente, forma de pagamento ou tabela mudou: busca de novo o preço de todos os itens (o desktop faz o mesmo no
 * RecalcularNEW). O unitário passa ao preço novo; o % de desconto digitado fica se couber no novo limite, senão vai ao
 * máximo e a tela avisa quais itens mudaram (de X% para Y%). A liberação do supervisor valia para o valor liberado: se o
 * item ficar abaixo do novo mínimo, ela cai e o item precisa ser liberado de novo. Quem pode alterar o unitário
 * (017.61) confirma antes, para não perder um preço digitado.
 */
async function reprecificarItens(motivo = "") {
    const linhas = $(".produto_tr").toArray().filter((tr) => $(tr).find(".produtos_id").val());
    if (!linhas.length) return;
    let dados;
    try {
        dados = await consultarPrecos(linhas.map((tr, i) => ({
            produto: $(tr).find(".produtos_id").val(), sequencia: i + 1, item_unid: unidadeDaLinha(tr),
            tabela: $(tr).find(".produtos_tabela").val() || $("#tabela_id").val() || 0,
        })));
    } catch (erro) {
        console.error("Preço de venda:", erro);
        return;
    }
    const c = casas();
    const celular = $("#lista-produtos").length > 0; // no celular a linha guarda o desconto do item inteiro
    const semMinimo = !!(permissoes && permissoes.abaixo_minimo);
    const mudancas = [];
    dados.produtos.forEach((p) => {
        const tr = linhas[p.sequencia - 1];
        const atual = DecimalToFloat($(tr).find(".produtos_preco").text()) || 0;
        const percAtual = DecimalToFloat($(tr).find(".produtos_p_desc").text()) || 0;
        const liberado = !!$(tr).find(".produtos_liberacao").val();
        const d = novoDesconto(p, percAtual, liberado, semMinimo);
        if (Math.abs(atual - p.unitario) > 0.5 * 10 ** -c || Math.abs(d.perc - percAtual) > 0.005 || d.precisaLiberacao) mudancas.push({ tr, p, d, percAtual });
    });
    if (!mudancas.length) return;
    if (permissoes && permissoes.alterar_unitario) {
        const r = await Swal.fire({
            title: "Atualizar os preços?", icon: "question", showCancelButton: true, confirmButtonText: "Atualizar", cancelButtonText: "Manter os preços",
            text: `${motivo ? `${motivo}: ` : ""}${mudancas.length} item(ns) têm outro preço para este cliente e forma de pagamento. Atualizar os valores unitários?`,
        });
        if (!r.isConfirmed) return;
    }
    const avisos = [];
    for (const { tr, p, d, percAtual } of mudancas) {
        const qtd = DecimalToFloat($(tr).find(".produtos_qtd").text()) || 0;
        const descUnit = p.unitario * (d.perc / 100);
        $(tr).find(".produtos_preco").text(moeda(p.unitario, c));
        $(tr).find(".produtos_p_desc").text(moeda(d.perc, 2));
        $(tr).find(".produtos_desc").text(moeda(celular ? descUnit * qtd : descUnit, c));
        $(tr).find(".produtos_total").text(moeda((p.unitario - descUnit) * qtd, 2));
        const nome = `Produto ${esc(p.produto)}`;
        if (d.ajustado) avisos.push(`${nome}: desconto ajustado de ${moeda(percAtual, 2)}% para ${moeda(d.perc, 2)}% (máximo para o preço novo)`);
        if (d.precisaLiberacao) {
            $(tr).find(".produtos_liberacao, .produtos_liberado").val("");
            avisos.push(`${nome}: ficou abaixo do mínimo com ${moeda(d.perc, 2)}% — a liberação do supervisor valia para o preço anterior; edite o item e peça a liberação de novo (ou reduza o desconto)`);
        }
    }
    if (typeof window.aposReprecificar === "function") window.aposReprecificar();
    if (avisos.length) {
        Swal.fire({ icon: "warning", title: "Preços atualizados", html: `${motivo ? `<p>${esc(motivo)}.</p>` : ""}<ul class="text-left">${avisos.map((a) => `<li>${a}</li>`).join("")}</ul>` });
    } else if (!(permissoes && permissoes.alterar_unitario) && typeof toastr !== "undefined") {
        toastr.info(`${motivo ? `${motivo}: ` : ""}preços de ${mudancas.length} item(ns) atualizados para este cliente e forma de pagamento.`);
    }
}

/**
 * Tabela do orçamento como o desktop: a padrão do cliente, senão a do usuário, senão a da empresa (a API devolve em
 * tabela_padrao). Vale ao trocar o cliente e, sem a 017.36, sempre (a API recusa outra tabela).
 */
async function ajustarTabelaPadrao(clienteMudou) {
    if (!$("#tabela_id").length) return false;
    let dados;
    try { dados = await consultarPrecos([]); } catch (erro) { return false; }
    const t = dados.tabela_padrao;
    if (!t || !t.codigo) return false;
    if (!clienteMudou && permissoes && permissoes.trocar_tabela) return false;
    if (String($("#tabela_id").val()) === String(t.codigo)) return false;
    $("#tabela_id").val(t.codigo);
    $("#tabela").text(`${t.codigo} / ${t.descricao}`);
    $("#m_tabela").val(t.codigo);
    $("#tabela_ref").text(`${t.codigo} / ${t.descricao}`);
    return true;
}

/** Itens do formulário abaixo do mínimo (aviso antes de gravar): usa a API e as liberações guardadas nas linhas. */
async function itensAbaixoDoMinimo() {
    const linhas = $(".produto_tr").toArray().filter((tr) => $(tr).find(".produtos_id").val());
    if (!linhas.length) return [];
    const dados = await consultarPrecos(linhas.map((tr, i) => ({
        produto: $(tr).find(".produtos_id").val(), sequencia: i + 1, item_unid: unidadeDaLinha(tr), tabela: $(tr).find(".produtos_tabela").val() || $("#tabela_id").val() || 0,
    })));
    if (permissoes && permissoes.abaixo_minimo) return [];
    const fora = [];
    dados.produtos.forEach((p) => {
        const tr = linhas[p.sequencia - 1];
        const qtd = DecimalToFloat($(tr).find(".produtos_qtd").text()) || 0;
        const total = DecimalToFloat($(tr).find(".produtos_total").text()) || 0;
        const liquido = qtd > 0 ? total / qtd : 0;
        const liberado = Number($(tr).find(".produtos_liberado").val());
        if (p.sem_preco || liquido + 0.005 >= p.minimo_unitario) return;
        if ($(tr).find(".produtos_liberacao").val() && liberado && liquido + 0.005 >= liberado) return;
        fora.push({ produto: p.produto, liquido, minimo: p.minimo_unitario });
    });
    return fora;
}

/** Tabela do item, unidade e liberação do supervisor de cada linha, por sequência (vão no corpo da gravação). */
function extrasDoItem(sequencia) {
    const tr = $(".produtos_seq").filter((_, el) => String(el.value) === String(sequencia)).closest(".produto_tr");
    const tabela = tr.find(".produtos_tabela").val() || $("#tabela_id").val() || 0;
    const liberacao = tr.find(".produtos_liberacao").val() || "";
    // Unidade: só a do item novo ou trocada na tela; a gravada fica como está na API
    const unid = tr.find(".produtos_item_unid");
    const itemUnid = unid.length && !unid.attr("data-gravada") ? Number(unid.val()) || 0 : 0;
    return { tabela_preco: tabela, ...(liberacao ? { liberacao } : {}), ...(itemUnid ? { item_unid: itemUnid } : {}) };
}

/**
 * Aviso antes de gravar: itens abaixo do mínimo sem liberação. Devolve true quando pode seguir (a API confere de novo,
 * já com o desconto geral rateado).
 */
async function conferirAntesDeGravar() {
    let fora = [];
    try { fora = await itensAbaixoDoMinimo(); } catch (erro) { console.error("Preço de venda:", erro); return true; }
    if (!fora.length) return true;
    const c = casas();
    await Swal.fire({
        icon: "warning", title: "Itens abaixo do mínimo",
        html: `<ul class="text-left">${fora.map((f) => `<li>Produto ${esc(f.produto)}: líquido de R$ ${moeda(f.liquido, c)} e mínimo de R$ ${moeda(f.minimo, c)} por unidade</li>`).join("")}</ul>`
            + `<p class="small text-left">Abra o item (Editar) e reduza o desconto${liberacaoSupervisor ? " ou peça a liberação do supervisor" : ""}. Quem tem a permissão Preço abaixo do mínimo (017.14) não tem mínimo.</p>`,
    });
    return false;
}

/**
 * "Salvar e finalizar" acima do desconto máximo do vendedor (parâmetro da empresa): pede a autorização pela janela
 * comum (general/sales/utils/autorizacao_desconto.js, a mesma do "Finalizar" da grid) com a empresa e o orçamento do
 * formulário. Devolve undefined quando a resposta não é esse caso e null quando o vendedor cancelou.
 */
async function pedirAutorizacaoDesconto(resposta) {
    return autorizacaoDesconto(resposta, { filial: $("#filial_id").val() || 0, orcamento: $("#codigo").val() || 0 });
}

/**
 * Cliente, forma de pagamento ou tabela trocados pelo vendedor: preços dos itens de novo. A primeira interação do
 * usuário marca o ponto de partida (o carregamento de um orçamento gravado não reprecifica nada).
 */
let ligado = false;
function ligarReprecificacao() {
    if (ligado || !$("#datatable-produtos, .produto_tr").length && !$("#cliente_id").length) return;
    ligado = true;
    const assinatura = () => [$("#cliente_id").val(), $("#forma_pagamento_id").val(), $("#tabela_id").val()].map((v) => String(v || "")).join("|");
    let base = null;
    let espera = null;
    const marcar = () => { if (base === null) base = assinatura(); };
    document.addEventListener("pointerdown", marcar, true);
    document.addEventListener("keydown", marcar, true);
    setInterval(() => {
        if (base === null) return;
        const atual = assinatura();
        if (atual === base) return;
        const clienteMudou = atual.split("|")[0] !== base.split("|")[0];
        base = atual;
        clearTimeout(espera);
        // Espera os padrões do cliente (tabela, forma) chegarem antes de buscar
        espera = setTimeout(async () => {
            if (await ajustarTabelaPadrao(clienteMudou)) base = assinatura();
            reprecificarItens("Cliente, forma de pagamento ou tabela alterados");
        }, 900);
    }, 700);
}

export { limparUnidade, gravarUnidadeNaLinha, novoDesconto, precoNoModal, conferirModal, dadosDaLinha, reprecificarItens, itensAbaixoDoMinimo, liberarComSupervisor, extrasDoItem, conferirAntesDeGravar, ligarReprecificacao, pedirAutorizacaoDesconto };
