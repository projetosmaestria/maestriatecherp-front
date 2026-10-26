import { api_get } from "../../../helpers/api/get.js";

let contasCache = null;
let variaveisCache = null;
let blockKeySeq = 0;
let readonlyMode = false;

function loadPlanoFinanceiroContas() {
  if (contasCache) return Promise.resolve(contasCache);
  return api_get('/plano_financeiro/', { ativo: 'S', limit: 1000 }).then((response) => {
    contasCache = (response && Array.isArray(response.data)) ? response.data : [];
    return contasCache;
  }).catch(() => {
    contasCache = [];
    return contasCache;
  });
}

function loadVariaveis() {
  if (variaveisCache) return Promise.resolve(variaveisCache);
  return api_get('/dre_variavel/', { ativo: 'S', limit: 1000 }).then((response) => {
    variaveisCache = (response && Array.isArray(response.data)) ? response.data : [];
    return variaveisCache;
  }).catch(() => {
    variaveisCache = [];
    return variaveisCache;
  });
}

function getTemplate(id, disabled) {
  const raw = document.getElementById(id).innerHTML;
  return raw.replace(/__DISABLED__/g, disabled ? 'disabled' : '');
}

function allCards() {
  return $("#blocos-container > .bloco-card");
}

function updateEmptyState() {
  $("#blocos-vazio").toggle(allCards().length === 0);
}

function renumberBlocks() {
  allCards().each(function (index) {
    $(this).find(".bloco-ordem-badge").first().text(index + 1);
  });
}

function fillContasSelect($select, selectedCodes) {
  $select.empty();
  (contasCache || []).forEach((conta) => {
    const label = conta.cod_contabil + ' - ' + conta.nome;
    const option = new Option(label, conta.cod_contabil, false, (selectedCodes || []).indexOf(conta.cod_contabil) !== -1);
    $select.append(option);
  });
  if (!readonlyMode) {
    $select.select2({ theme: 'bootstrap4', width: '100%' });
  }
  $select.trigger('change.select2');
}

function fillVariavelSelect($select, selectedId) {
  $select.empty();
  $select.append(new Option('Selecione...', '', true, false));
  (variaveisCache || []).forEach((variavel) => {
    $select.append(new Option(variavel.nome, variavel.codigo, false, String(variavel.codigo) === String(selectedId)));
  });
}

function refreshFormulaRefs() {
  const cards = allCards();
  cards.each(function () {
    const $card = $(this);
    const ownKey = $card.attr('data-block-key');
    $card.find(".formula-ref-bloco").each(function () {
      const $refSelect = $(this);
      const currentVal = $refSelect.val();
      $refSelect.empty();
      cards.each(function (idx) {
        const $otherCard = $(this);
        const otherKey = $otherCard.attr('data-block-key');
        if (otherKey === ownKey) return;
        const nome = $otherCard.find(".bloco-nome").val() || ('Bloco ' + (idx + 1));
        $refSelect.append(new Option((idx + 1) + ' - ' + nome, otherKey, false, otherKey === currentVal));
      });
    });
  });
}

function addFormulaRefRow($card, data) {
  const $refs = $card.find(".formula-refs");
  const html = getTemplate('template-formula-ref', readonlyMode);
  const $row = $(html.trim());
  $refs.append($row);

  if (!readonlyMode) {
    $row.find(".btn-remover-formula-ref").on('click', function () {
      $row.remove();
    });
  }

  refreshFormulaRefs();

  if (data) {
    $row.find(".formula-ref-operador").val(data.operador || '+');
    if (data._refKey) {
      $row.find(".formula-ref-bloco").val(data._refKey);
    }
  }

  return $row;
}

function toggleTipoFields($card) {
  const tipo = $card.find(".bloco-tipo").val();
  $card.find(".bloco-tipo-contas, .bloco-tipo-variavel, .bloco-tipo-formula").hide();
  $card.find(".bloco-tipo-" + tipo).show();
}

function addBlockCard(data) {
  data = data || {};
  const key = 'block_' + (++blockKeySeq);
  const html = getTemplate('template-bloco-card', readonlyMode)
    .replace(/__KEY__/g, key)
    .replace(/__ORDEM__/g, (allCards().length + 1));

  const $card = $(html.trim());
  $("#blocos-container").append($card);

  $card.find(".bloco-nome").val(data.nome || '');
  $card.find(".bloco-tipo").val(data.tipo || 'contas');
  $card.find(".bloco-sinal").val(data.sinal || '+');
  $card.find(".bloco-destaque").prop('checked', !!data.destaque);

  fillContasSelect($card.find(".select2-contas"), data.contas || []);
  fillVariavelSelect($card.find(".bloco-variavel"), data.variavel_id);

  (data.formula || []).forEach((ref) => {
    addFormulaRefRow($card, ref);
  });

  toggleTipoFields($card);

  if (!readonlyMode) {
    $card.find(".bloco-tipo").on('change', function () {
      toggleTipoFields($card);
    });

    $card.find(".bloco-nome").on('input', function () {
      refreshFormulaRefs();
    });

    $card.find(".btn-remover-bloco").on('click', function () {
      $card.remove();
      renumberBlocks();
      refreshFormulaRefs();
      updateEmptyState();
    });

    $card.find(".btn-mover-up").on('click', function () {
      const $prev = $card.prev(".bloco-card");
      if ($prev.length) $card.insertBefore($prev);
      renumberBlocks();
      refreshFormulaRefs();
    });

    $card.find(".btn-mover-down").on('click', function () {
      const $next = $card.next(".bloco-card");
      if ($next.length) $card.insertAfter($next);
      renumberBlocks();
      refreshFormulaRefs();
    });

    $card.find(".btn-add-formula-ref").on('click', function () {
      addFormulaRefRow($card, null);
    });
  }

  renumberBlocks();
  refreshFormulaRefs();
  updateEmptyState();

  return $card;
}

function renderBlocks(blocos, options) {
  options = options || {};
  readonlyMode = !!options.readonly;

  $("#blocos-container").empty();

  const sorted = (blocos || []).slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0));

  // primeira passada: cria os blocos (sem resolver as referências de fórmula ainda)
  const cardsByOrdem = {};
  sorted.forEach((bloco) => {
    const $card = addBlockCard({
      nome: bloco.nome,
      tipo: bloco.tipo,
      sinal: bloco.sinal,
      destaque: bloco.destaque,
      contas: bloco.contas,
      variavel_id: bloco.variavel_id
    });
    cardsByOrdem[bloco.ordem] = $card;
  });

  // segunda passada: resolve as referências de fórmula (bloco_ordem -> block-key)
  sorted.forEach((bloco) => {
    if (bloco.tipo !== 'formula' || !Array.isArray(bloco.formula)) return;
    const $card = cardsByOrdem[bloco.ordem];
    bloco.formula.forEach((ref) => {
      const $refCard = cardsByOrdem[ref.bloco_ordem];
      addFormulaRefRow($card, {
        operador: ref.operador,
        _refKey: $refCard ? $refCard.attr('data-block-key') : null
      });
    });
  });

  updateEmptyState();
}

function initBlocksEditor(options) {
  options = options || {};
  readonlyMode = !!options.readonly;

  if (!readonlyMode) {
    $("#btnAdicionarBloco").on('click', function () {
      addBlockCard({});
    });
  }

  return Promise.all([loadPlanoFinanceiroContas(), loadVariaveis()]);
}

function serializeBlocks() {
  const blocos = [];
  const keyToOrdem = {};

  allCards().each(function (index) {
    keyToOrdem[$(this).attr('data-block-key')] = index + 1;
  });

  allCards().each(function (index) {
    const $card = $(this);
    const tipo = $card.find(".bloco-tipo").val();

    const bloco = {
      ordem: index + 1,
      nome: $card.find(".bloco-nome").val(),
      tipo: tipo,
      sinal: $card.find(".bloco-sinal").val(),
      destaque: $card.find(".bloco-destaque").is(":checked"),
      contas: [],
      variavel_id: null,
      formula: []
    };

    if (tipo === 'contas') {
      bloco.contas = $card.find(".select2-contas").val() || [];
    } else if (tipo === 'variavel') {
      bloco.variavel_id = $card.find(".bloco-variavel").val() || null;
    } else if (tipo === 'formula') {
      $card.find(".formula-ref-row").each(function () {
        const refKey = $(this).find(".formula-ref-bloco").val();
        bloco.formula.push({
          bloco_ordem: keyToOrdem[refKey] || null,
          operador: $(this).find(".formula-ref-operador").val()
        });
      });
    }

    blocos.push(bloco);
  });

  return blocos;
}

export { initBlocksEditor, renderBlocks, serializeBlocks };
