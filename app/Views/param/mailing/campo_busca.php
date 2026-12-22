<?php
/**
 * Filtro escolhido num modal de busca (helpers/mala_direta/filtros.js, campoDeBusca).
 * @var string $nome   nome do filtro (#filtro_<nome>)
 * @var string $rotulo rótulo do campo
 * @var string $vazio  texto quando nada foi escolhido
 */
?>
<label for="filtro_<?= $nome ?>_texto"><?= esc($rotulo) ?></label>
<div class="input-group">
    <input type="text" id="filtro_<?= $nome ?>_texto" class="form-control" readonly placeholder="<?= esc($vazio, 'attr') ?>">
    <input type="hidden" id="filtro_<?= $nome ?>">
    <div class="input-group-append">
        <button type="button" class="btn btn-outline-secondary" id="btnBuscar_<?= $nome ?>" title="Escolher"><i class="fas fa-search"></i></button>
        <button type="button" class="btn btn-outline-secondary d-none" id="btnLimpar_<?= $nome ?>" title="<?= esc($vazio, 'attr') ?>"><i class="fas fa-times"></i></button>
    </div>
</div>
