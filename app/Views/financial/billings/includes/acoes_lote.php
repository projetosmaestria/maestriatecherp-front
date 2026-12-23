<?php /* Ações em lote dos itens da nota de entrada (utils/acoes_lote_nota.js), nas telas de computador e de celular */ ?>
<div class="btn-group d-none <?= $classe ?? '' ?>" id="acoes_lote">
    <button type="button" class="btn btn-outline-primary <?= $tamanho ?? '' ?> dropdown-toggle" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" title="Vale nos itens marcados ou, sem nenhum marcado, em todos">
        <i class="fas fa-tasks mr-1"></i><span id="btn-acoes-lote-texto">Ações em lote</span>
    </button>
    <div class="dropdown-menu dropdown-menu-right">
        <a class="dropdown-item" href="#" data-lote="cfop">CFOP</a>
        <a class="dropdown-item" href="#" data-lote="origem">Origem do CST</a>
        <a class="dropdown-item" href="#" data-lote="impostos">Impostos</a>
        <a class="dropdown-item" href="#" data-lote="ibscbs">IBS/CBS</a>
        <a class="dropdown-item" href="#" data-lote="ordem">Ordem de compra</a>
    </div>
</div>
