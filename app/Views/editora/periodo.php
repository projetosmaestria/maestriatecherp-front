<?php
/**
 * Período de um relatório: #filtro_<nome>_inicio e #filtro_<nome>_fim.
 * @var string $nome
 * @var string $rotulo
 * @var bool   $obrigatorio
 */
?>
<label for="filtro_<?= $nome ?>_inicio" class="<?= !empty($obrigatorio) ? 'obrigatorio' : '' ?>"><?= esc($rotulo) ?></label>
<div class="d-flex align-items-center" style="gap:.4rem">
    <input type="date" id="filtro_<?= $nome ?>_inicio" class="form-control" aria-label="<?= esc($rotulo, 'attr') ?>: de">
    <span class="text-muted">a</span>
    <input type="date" id="filtro_<?= $nome ?>_fim" class="form-control" aria-label="<?= esc($rotulo, 'attr') ?>: até">
</div>
