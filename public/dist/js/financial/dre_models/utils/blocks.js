import { api_get } from "../../../helpers/api/get.js";

/*
 * Editor dos blocos do modelo de DRE. Cada bloco pode juntar contas do plano financeiro, variáveis e uma fórmula com os
 * blocos anteriores; o tipo gravado sai do que foi preenchido ("misto" quando há mais de uma parte). As contas são guardadas pelo código interno do plano financeiro; conta ou
 * variável inativa já usada no bloco continua na lista com o selo "inativa" e é mantida ao salvar. A fórmula só
 * usa blocos anteriores (a API confere de novo).
 */

let contas = [];
let variaveis = [];
let blockKeySeq = 0;
let readonlyMode = false;
let aoAlterar = () => {};

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SELO = ' <span class="badge badge-secondary selo-inativa">inativa</span>';

function carregarContas() {
  return api_get("/dre_modelo/contas", {}).then((r) => {
    contas = r && Array.isArray(r.data) ? r.data : [];
  }).catch(() => { contas = []; });
}

function carregarVariaveis() {
  return api_get("/dre_variavel/", { ativo: "", limit: 1000, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).then((r) => {
    variaveis = r && Array.isArray(r.data) ? r.data : [];
  }).catch(() => { variaveis = []; });
}

function getTemplate(id, disabled) {
  return document.getElementById(id).innerHTML.replace(/__DISABLED__/g, disabled ? "disabled" : "");
}

const allCards = () => $("#blocos-container > .bloco-card");

function updateEmptyState() {
  $("#blocos-vazio").toggle(allCards().length === 0);
}

function renumberBlocks() {
  allCards().each(function (index) {
    $(this).find(".bloco-ordem-badge").first().text(index + 1);
  });
}

/** Contas: as ativas e, das inativas, só as já escolhidas no bloco (com o selo). */
function fillContasSelect($select, escolhidas) {
  const marcadas = new Set((escolhidas || []).map(Number));
  $select.empty();
  contas.forEach((c) => {
    if (c.ativo === "N" && !marcadas.has(Number(c.codigo))) return;
    const opcao = new Option(`${c.cod_contabil} - ${c.nome}${c.ativo === "N" ? " (inativa)" : ""}`, c.codigo, false, marcadas.has(Number(c.codigo)));
    opcao.dataset.inativa = c.ativo === "N" ? "1" : "";
    $select.append(opcao);
  });
  // Conta escolhida que nem existe mais no plano
  marcadas.forEach((id) => {
    if (!contas.some((c) => Number(c.codigo) === id)) {
      const opcao = new Option(`(conta ${id} removida do plano)`, id, false, true);
      opcao.dataset.inativa = "1";
      $select.append(opcao);
    }
  });
  const desenhar = (item) => {
    if (!item.id) return item.text;
    const inativa = item.element && item.element.dataset.inativa === "1";
    return $(`<span>${escapar(String(item.text).replace(/ \(inativa\)$/, ""))}${inativa ? SELO : ""}</span>`);
  };
  $select.select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", placeholder: "Escolha as contas", disabled: readonlyMode, templateResult: desenhar, templateSelection: desenhar });
}

/** Variáveis: as ativas e a inativa já escolhida (com o selo). */
function fillVariavelSelect($select, escolhida) {
  $select.empty().append(new Option("Selecione...", "", true, false));
  variaveis.forEach((v) => {
    const marcada = String(v.codigo) === String(escolhida);
    if (v.ativo === "N" && !marcada) return;
    const origem = v.origem === "C" ? "calculada pelo sistema" : "digitada no DRE";
    $select.append(new Option(`${v.nome} (${v.identificador}, ${origem})${v.ativo === "N" ? " — inativa" : ""}`, v.codigo, false, marcada));
  });
  explicarVariavel($select);
}

function explicarVariavel($select) {
  const v = variaveis.find((x) => String(x.codigo) === String($select.val()));
  const $ajuda = $select.closest(".bloco-variavel-row").find(".bloco-variavel-ajuda");
  if (!v) return $ajuda.text("");
  $ajuda.html(`${v.origem === "C" ? "O DRE calcula o valor sozinho." : "O valor é digitado no DRE Gerencial, por mês e empresa."}${v.ativo === "N" ? SELO : ""}`);
}

/** Linha de variável do bloco: operação (soma ou subtrai) e a variável. */
function addVariavelRow($card, data) {
  $card.find(".select2-contas").removeClass("is-invalid"); // erro de bloco sem nenhuma parte
  const $row = $(getTemplate("template-bloco-variavel", readonlyMode).trim());
  $card.find(".bloco-variaveis").append($row);
  $row.find(".bloco-variavel-operador").val((data && data.operador) || "+");
  fillVariavelSelect($row.find(".bloco-variavel"), data && data.variavel_id);
  if (!readonlyMode) {
    $row.find(".bloco-variavel").on("change", function () { explicarVariavel($(this)); });
    $row.find(".btn-remover-variavel").on("click", () => { $row.remove(); $card.find(".bloco-variavel").removeClass("is-invalid"); explicarSinal($card); aoAlterar(); });
  }
  explicarSinal($card);
  return $row;
}

/** Variáveis do bloco vindas da API ("variaveis"; antes, só "variavel_id"). */
function variaveisDe(data) {
  if (Array.isArray(data.variaveis) && data.variaveis.length) return data.variaveis;
  return data.variavel_id ? [{ variavel_id: data.variavel_id, operador: "+" }] : [];
}

/** Partes preenchidas do bloco: contas, variavel e formula. */
function partesDoBloco($card) {
  return [
    ($card.find(".select2-contas").val() || []).length && "contas",
    $card.find(".bloco-variavel-row").length && "variavel",
    $card.find(".formula-refs .formula-ref-row").length && "formula",
  ].filter(Boolean);
}

/** Onde o sinal age: no total do bloco; o bloco só de fórmula não usa o sinal. */
function explicarSinal($card) {
  const partes = partesDoBloco($card);
  const texto = partes.length === 1 && partes[0] === "formula" ? "Bloco só de fórmula não usa o sinal: vale o resultado da conta."
    : partes.length > 1 ? "O sinal vale sobre o total das partes do bloco." : "";
  $card.find(".bloco-sinal-ajuda").text(texto);
}

/** Opções de cada referência de fórmula: só os blocos anteriores ao bloco da fórmula. */
function refreshFormulaRefs() {
  const cards = allCards();
  cards.each(function (posicao) {
    const $card = $(this);
    $card.find(".formula-ref-bloco").each(function () {
      const $ref = $(this);
      const atual = $ref.val() || $ref.data("ref");
      $ref.empty().append(new Option("Selecione...", "", false, false));
      cards.each(function (idx) {
        if (idx >= posicao) return;
        const key = $(this).attr("data-block-key");
        const nome = $(this).find(".bloco-nome").val() || `Bloco ${idx + 1}`;
        $ref.append(new Option(`${idx + 1} - ${nome}`, key, false, key === atual));
      });
      // Referência que ficou depois do bloco (ao mover): continua visível para o usuário corrigir
      if (atual && !$ref.find(`option[value="${atual}"]`).length) {
        const idx = cards.index(cards.filter(`[data-block-key="${atual}"]`));
        if (idx >= 0) $ref.append(new Option(`${idx + 1} - ⚠ precisa ser um bloco anterior`, atual, false, true));
      }
      $ref.data("ref", $ref.val());
    });
  });
}

function addFormulaRefRow($card, data) {
  $card.find(".select2-contas").removeClass("is-invalid");
  const $row = $(getTemplate("template-formula-ref", readonlyMode).trim());
  $card.find(".formula-refs").append($row);
  if (data) {
    $row.find(".formula-ref-operador").val(data.operador || "+");
    if (data._refKey) $row.find(".formula-ref-bloco").data("ref", data._refKey);
  }
  if (!readonlyMode) {
    $row.find(".btn-remover-formula-ref").on("click", () => { $row.remove(); $card.find(".formula-ref-bloco").removeClass("is-invalid"); explicarSinal($card); aoAlterar(); });
    $row.find(".formula-ref-bloco").on("change", function () { $(this).data("ref", $(this).val()); });
  }
  refreshFormulaRefs();
  explicarSinal($card);
  return $row;
}

/** Na visualização, só as partes que o bloco usa. */
function ocultarPartesVazias($card) {
  const usadas = partesDoBloco($card);
  $card.find(".bloco-parte").each(function () {
    const parte = { contas: "contas", variaveis: "variavel", formula: "formula" }[$(this).data("parte")];
    $(this).toggleClass("d-none", !usadas.includes(parte));
  });
  $card.find(".btn-add-variavel, .btn-add-formula-ref, .bloco-composicao-ajuda").addClass("d-none");
}

function addBlockCard(data) {
  data = data || {};
  const key = "block_" + (++blockKeySeq);
  const html = getTemplate("template-bloco-card", readonlyMode).replace(/__KEY__/g, key).replace(/__ORDEM__/g, allCards().length + 1);
  const $card = $(html.trim());
  $("#blocos-container").append($card);

  $card.find(".bloco-nome").val(data.nome || "");
  $card.find(".bloco-sinal").val(data.sinal || "+");
  $card.find(".bloco-destaque").prop("checked", !!data.destaque);
  $card.find(".bloco-base").prop("checked", !!data.base_percentual);
  fillContasSelect($card.find(".select2-contas"), data.contas || []);
  variaveisDe(data).forEach((v) => addVariavelRow($card, v));
  explicarSinal($card);

  if (!readonlyMode) {
    $card.find(".select2-contas").on("change", () => explicarSinal($card));
    $card.find(".bloco-nome").on("input", refreshFormulaRefs);
    $card.find(".btn-add-variavel").on("click", () => { addVariavelRow($card, null).find(".bloco-variavel").trigger("focus"); aoAlterar(); });
    // Só um bloco é a base do %
    $card.find(".bloco-base").on("change", function () {
      if ($(this).is(":checked")) allCards().find(".bloco-base").not(this).prop("checked", false);
    });
    $card.find(".btn-remover-bloco").on("click", () => {
      $card.remove();
      renumberBlocks();
      refreshFormulaRefs();
      updateEmptyState();
      aoAlterar();
    });
    $card.find(".btn-mover-up").on("click", () => {
      const $prev = $card.prev(".bloco-card");
      if ($prev.length) $card.insertBefore($prev);
      renumberBlocks();
      refreshFormulaRefs();
      aoAlterar();
    });
    $card.find(".btn-mover-down").on("click", () => {
      const $next = $card.next(".bloco-card");
      if ($next.length) $card.insertAfter($next);
      renumberBlocks();
      refreshFormulaRefs();
      aoAlterar();
    });
    $card.find(".btn-add-formula-ref").on("click", function () { addFormulaRefRow($card, null); aoAlterar(); });
  }

  renumberBlocks();
  refreshFormulaRefs();
  updateEmptyState();
  return $card;
}

function renderBlocks(blocos, options) {
  readonlyMode = !!(options && options.readonly);
  $("#blocos-container").empty();
  const ordenados = (blocos || []).slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0));

  // Primeira passada: os blocos; segunda: as referências das fórmulas (ordem -> chave do cartão)
  const cartoes = {};
  ordenados.forEach((b) => { cartoes[b.ordem] = addBlockCard(b); });
  ordenados.forEach((b) => {
    if (!Array.isArray(b.formula)) return;
    b.formula.forEach((ref) => {
      const $ref = cartoes[ref.bloco_ordem];
      addFormulaRefRow(cartoes[b.ordem], { operador: ref.operador, _refKey: $ref ? $ref.attr("data-block-key") : null });
    });
  });
  refreshFormulaRefs();
  if (readonlyMode) allCards().each(function () { ocultarPartesVazias($(this)); });
  updateEmptyState();
}

function initBlocksEditor(options) {
  readonlyMode = !!(options && options.readonly);
  aoAlterar = (options && options.aoAlterar) || (() => {});
  if (!readonlyMode) $("#btnAdicionarBloco").on("click", () => { addBlockCard({}); aoAlterar(); });
  return Promise.all([carregarContas(), carregarVariaveis()]);
}

/** Problemas dos blocos para a mensagem única de validação (a API confere de novo). */
function problemasBlocos() {
  const problemas = [];
  const posicao = {};
  allCards().each(function (i) { posicao[$(this).attr("data-block-key")] = i + 1; });
  allCards().each(function (i) {
    const $card = $(this);
    const ordem = i + 1;
    const nome = $card.find(".bloco-nome").val().trim();
    const rotulo = `Bloco ${ordem}${nome ? ` (${nome})` : ""}`;
    if (!nome) problemas.push({ texto: `Bloco ${ordem}: informe o nome`, $campo: $card.find(".bloco-nome") });
    const partes = partesDoBloco($card);
    if (!partes.length) problemas.push({ texto: `${rotulo}: escolha ao menos uma conta, uma variável ou um bloco da fórmula`, $campo: $card.find(".select2-contas") });
    if (partes.includes("variavel")) {
      const vistas = new Set();
      $card.find(".bloco-variavel").each(function () {
        const v = $(this).val();
        if (!v) problemas.push({ texto: `${rotulo}: selecione a variável${$card.find(".bloco-variavel").length > 1 ? " de cada linha" : ""}`, $campo: $(this) });
        else if (vistas.has(v)) problemas.push({ texto: `${rotulo}: a mesma variável aparece mais de uma vez`, $campo: $(this) });
        vistas.add(v);
      });
    }
    if (partes.includes("formula")) {
      const refs = $card.find(".formula-ref-bloco").map(function () { return $(this).val(); }).get();
      const vistos = new Set();
      refs.forEach((r) => {
        if (!r) problemas.push({ texto: `${rotulo}: escolha o bloco de cada linha da fórmula`, $campo: $card.find(".formula-ref-bloco") });
        else if (!(posicao[r] < ordem)) problemas.push({ texto: `${rotulo}: a fórmula só pode usar blocos anteriores`, $campo: $card.find(".formula-ref-bloco") });
        else if (vistos.has(r)) problemas.push({ texto: `${rotulo}: o bloco ${posicao[r]} aparece mais de uma vez na fórmula`, $campo: $card.find(".formula-ref-bloco") });
        vistos.add(r);
      });
    }
  });
  return problemas;
}

function serializeBlocks() {
  const posicao = {};
  allCards().each(function (i) { posicao[$(this).attr("data-block-key")] = i + 1; });
  return allCards().map(function (i) {
    const $card = $(this);
    const partes = partesDoBloco($card);
    return {
      ordem: i + 1,
      nome: $card.find(".bloco-nome").val().trim(),
      tipo: partes.length === 1 ? partes[0] : "misto",
      sinal: $card.find(".bloco-sinal").val(),
      destaque: $card.find(".bloco-destaque").is(":checked"),
      base_percentual: $card.find(".bloco-base").is(":checked"),
      contas: ($card.find(".select2-contas").val() || []).map(Number),
      variaveis: $card.find(".bloco-variavel-row").map(function () {
        return { variavel_id: Number($(this).find(".bloco-variavel").val()) || null, operador: $(this).find(".bloco-variavel-operador").val() };
      }).get(),
      formula: $card.find(".formula-refs .formula-ref-row").map(function () {
        return { bloco_ordem: posicao[$(this).find(".formula-ref-bloco").val()] || null, operador: $(this).find(".formula-ref-operador").val() };
      }).get(),
    };
  }).get();
}

export { initBlocksEditor, renderBlocks, serializeBlocks, problemasBlocos };
