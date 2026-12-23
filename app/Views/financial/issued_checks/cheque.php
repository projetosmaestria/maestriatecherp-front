<?php
/*
 * Cheque para imprimir na folha (Issued_checks::imprimir), em página A4 sem margem. $d: GET /cheque_emitido/:id/impressao.
 * Courier tem 0,6 em de largura: 12 pt = 10 letras por polegada; condensada, 17 por polegada. $topo/$esquerda em pontos.
 */
$fonte = $d->condensado ? 72 / 17 / 0.6 : 12;
$altura = $d->espacamento === '6' ? 12 : 9;
$pt = fn($n) => number_format($n, 3, '.', '') . 'pt';
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Cheque <?= esc($d->cheque->numero) ?></title>
<style>
@page { margin: 0; }
body { margin: 0; font-family: Courier, monospace; font-size: <?= $pt($fonte) ?>; line-height: 1;<?= $d->negrito ? ' font-weight: bold;' : '' ?> }
div { position: absolute; left: <?= $pt($esquerda) ?>; white-space: nowrap; }
</style>
</head>
<body>
<?php foreach ($d->linhas as $i => $linha): if (rtrim($linha) === '') continue; ?>
<div style="top: <?= $pt($topo + $i * $altura) ?>"><?= str_replace(' ', '&nbsp;', esc(rtrim($linha))) ?></div>
<?php endforeach ?>
</body>
</html>
