<?php
/**
 * Filtro em lista: <select id="filtro_<nome>">. Com $opcoes vazio, o JS da tela preenche.
 * @var string $nome
 * @var string $rotulo
 * @var string $vazio     texto da opção sem filtro ('' = sem ela)
 * @var array  $opcoes    valor => texto
 * @var bool   $segmentos mostra as opções como botões
 */
?>
<label for="filtro_<?= $nome ?>" class="d-block"><?= esc($rotulo) ?></label>
<select id="filtro_<?= $nome ?>" class="form-control" <?= !empty($segmentos) ? 'data-segmentos' : '' ?>>
    <?php if (($vazio ?? '') !== ''): ?><option value=""><?= esc($vazio) ?></option><?php endif ?>
    <?php foreach ($opcoes ?? [] as $valor => $texto): ?>
        <option value="<?= esc($valor, 'attr') ?>"><?= esc($texto) ?></option>
    <?php endforeach ?>
</select>
