<?php
/**
 * Dados do pagamento do lote (dist/js/editora/copyright_commissions/pagamento.js).
 * @var string $prefixo prefixo dos campos: a tela tem duas janelas com eles
 */
?>
<div class="form-row">
    <div class="form-group col-6 col-md-3">
        <label for="filtro_<?= $prefixo ?>_vencimento" class="obrigatorio">Vencimento</label>
        <input type="date" id="filtro_<?= $prefixo ?>_vencimento" class="form-control">
    </div>
    <div class="form-group col-6 col-md-3">
        <label for="filtro_<?= $prefixo ?>_competencia">Competência</label>
        <input type="text" id="filtro_<?= $prefixo ?>_competencia" class="form-control" maxlength="7" placeholder="mm/aaaa" autocomplete="off">
    </div>
    <div class="form-group col-md-6">
        <label for="filtro_<?= $prefixo ?>_tipo_pagamento" class="obrigatorio">Tipo de pagamento</label>
        <select id="filtro_<?= $prefixo ?>_tipo_pagamento" class="form-control"><option value="">Escolha</option></select>
    </div>
    <div class="form-group col-md-6"><?= parcial('param/mailing/campo_busca', ['nome' => $prefixo . '_plano', 'rotulo' => 'Plano financeiro *', 'vazio' => 'Escolha o plano financeiro']) ?></div>
    <div class="form-group col-md-6"><?= parcial('param/mailing/campo_busca', ['nome' => $prefixo . '_centro_custo', 'rotulo' => 'Centro de custo *', 'vazio' => 'Escolha o centro de custo']) ?></div>
</div>
