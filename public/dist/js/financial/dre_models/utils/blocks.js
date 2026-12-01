import { api_get } from "../../../helpers/api/get.js";

/*
 * Editor dos blocos do modelo de DRE. As contas são guardadas pelo código interno do plano financeiro; conta ou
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
  const $ajuda = $select.closest(".bloco-tipo-variavel").find(".bloco-variavel-ajuda");
  if (!v) return $ajuda.text("");
  $ajuda.html(`${v.origem === "C" ? "O DRE calcula o valor sozinho." : "O valor é digitado no DRE Gerencial, por mês e empresa."}${v.ativo === "N" ? SELO : ""}`);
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
  const $row = $(getTemplate("template-formula-ref", readonlyMode).trim());
  $card.find(".formula-refs").append($row);
  if (data) {
    $row.find(".formula-ref-operador").val(data.operador || "+");
    if (data._refKey) $row.find(".formula-ref-bloco").data("ref", data._refKey);
  }
  if (!readonlyMode) {
    $row.find(".btn-remover-formula-ref").on("click", () => { $row.remove(); aoAlterar(); });
    $row.find(".formula-ref-bloco").on("change", function () { $(this).data("ref", $(this).val()); });
  }
  refreshFormulaRefs();
  return $row;
}

function toggleTipoFields($card) {
  const tipo = $card.find(".bloco-tipo").val();
  $card.find(".bloco-tipo-contas, .bloco-tipo-variavel, .bloco-tipo-formula").hide();
  $card.find(".bloco-tipo-" + tipo).show();
}

function addBlockCard(data) {
  data = data || {};
  const key = "block_" + (++blockKeySeq);
  const html = getTemplate("template-bloco-card", readonlyMode).replace(/__KEY__/g, key).replace(/__ORDEM__/g, allCards().length + 1);
  const $card = $(html.trim());
  $("#blocos-container").append($card);

  $card.find(".bloco-nome").val(data.nome || "");
  $card.find(".bloco-tipo").val(data.tipo || "contas");
  $card.find(".bloco-sinal").val(data.sinal || "+");
  $card.find(".bloco-destaque").prop("checked", !!data.destaque);
  $card.find(".bloco-base").prop("checked", !!data.base_percentual);
  fillContasSelect($card.find(".select2-contas"), data.contas || []);
  fillVariavelSelect($card.find(".bloco-variavel"), data.variavel_id);
  toggleTipoFields($card);

  if (!readonlyMode) {
    $card.find(".bloco-tipo").on("change", () => toggleTipoFields($card));
    $card.find(".bloco-nome").on("input", refreshFormulaRefs);
    $card.find(".bloco-variavel").on("change", function () { explicarVariavel($(this)); });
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
    $card.find(".btn-add-formula-ref").on("click", () => { addFormulaRefRow($card, null); aoAlterar(); });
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
    if (b.tipo !== "formula" || !Array.isArray(b.formula)) return;
    b.formula.forEach((ref) => {
      const $ref = cartoes[ref.bloco_ordem];
      addFormulaRefRow(cartoes[b.ordem], { operador: ref.operador, _refKey: $ref ? $ref.attr("data-block-key") : null });
    });
  });
  refreshFormulaRefs();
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
    const tipo = $card.find(".bloco-tipo").val();
    if (tipo === "contas" && !($card.find(".select2-contas").val() || []).length) problemas.push({ texto: `${rotulo}: escolha ao menos uma conta`, $campo: $card.find(".select2-contas") });
    if (tipo === "variavel" && !$card.find(".bloco-variavel").val()) problemas.push({ texto: `${rotulo}: selecione a variável`, $campo: $card.find(".bloco-variavel") });
    if (tipo === "formula") {
      const refs = $card.find(".formula-ref-bloco").map(function () { return $(this).val(); }).get();
      if (!refs.length) problemas.push({ texto: `${rotulo}: adicione ao menos um bloco à fórmula`, $campo: $card.find(".btn-add-formula-ref") });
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
    const tipo = $card.find(".bloco-tipo").val();
    return {
      ordem: i + 1,
      nome: $card.find(".bloco-nome").val().trim(),
      tipo,
      sinal: $card.find(".bloco-sinal").val(),
      destaque: $card.find(".bloco-destaque").is(":checked"),
      base_percentual: $card.find(".bloco-base").is(":checked"),
      contas: tipo === "contas" ? ($card.find(".select2-contas").val() || []).map(Number) : [],
      variavel_id: tipo === "variavel" ? $card.find(".bloco-variavel").val() || null : null,
      formula: tipo === "formula" ? $card.find(".formula-ref-row").map(function () {
        return { bloco_ordem: posicao[$(this).find(".formula-ref-bloco").val()] || null, operador: $(this).find(".formula-ref-operador").val() };
      }).get() : [],
    };
  }).get();
}

export { initBlocksEditor, renderBlocks, serializeBlocks, problemasBlocos };
