<?php
/**
 * Impressão em lote com a configuração de impressão: junta o HTML que o Maestria ERP gerou para cada pedido numa página só, um
 * pedido por folha, e abre a impressão do navegador (como a impressão HTML do desktop). Os estilos de cada documento
 * entram uma vez; a imagem do logotipo usa a do Maestria ERP, como a impressão do pedido.
 *
 * @var array  $documentos [{ pedido, html }]
 * @var array  $falhas     [{ pedido, motivo }]
 * @var string $logo
 */
$estilos = [];
$corpos = [];
foreach ($documentos as $d) {
    $html = (string) $d->html;
    if (preg_match_all('/<style[^>]*>.*?<\/style>/is', $html, $m)) {
        foreach ($m[0] as $bloco) {
            $estilos[md5($bloco)] = $bloco;
        }
    }
    $corpo = preg_match('/<body[^>]*>(.*)<\/body>/is', $html, $b) ? $b[1] : $html;
    $corpo = preg_replace('/<script\b[^>]*>.*?<\/script>/is', '', $corpo);
    $corpos[] = preg_replace('/<img\s+([^>]*)src=("|\')([^"\']+)("|\')([^>]*)>/i', '<img height="100" ${1}src="' . esc($logo, 'attr') . '"${5}>', $corpo);
}
?>
<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <title>Impressão de pedidos em lote</title>
    <?= implode("\n", $estilos) ?>
    <style>
        .pedido-lote { page-break-after: always; break-after: page; }
        .pedido-lote:last-child { page-break-after: auto; break-after: auto; }
        .aviso-lote { font: 14px/1.4 Arial, sans-serif; background: #fff4e0; color: #7a4a00; border: 1px solid #f0c36d; padding: 8px 12px; margin: 8px; }
        @media print { .aviso-lote { display: none; } }
    </style>
</head>
<body>
<?php if (!empty($falhas)): ?>
    <div class="aviso-lote">
        <b><?= count($falhas) ?> pedido(s) não foram impressos</b> (continuam como não impressos):
        <?= esc(implode('; ', array_map(fn($f) => $f->pedido . ' - ' . $f->motivo, array_slice($falhas, 0, 20)))) ?>
    </div>
<?php endif; ?>
<?php foreach ($corpos as $corpo): ?>
    <div class="pedido-lote"><?= $corpo ?></div>
<?php endforeach; ?>
<script>window.onload = function () { window.print(); };</script>
</body>
</html>
