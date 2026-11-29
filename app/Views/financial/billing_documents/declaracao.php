<?php
/*
 * Declaração de isenção de CSLL e PIS/Pasep (Billing_documents::declaracao): o texto configurado na empresa da nota
 * no SAX desktop, já com os campos do cliente e da empresa trocados pela API (ImprimirDeclar). FORMA_DECLAR = H é
 * HTML (como o desktop abre no navegador); M é texto para impressora matricial (fonte de largura fixa).
 * Variáveis: $d (GET /faturamentos/:id/documento/declaracao), $usuario, $emissao.
 */
$texto = (string) ($d->texto ?? '');
// HTML configurado pela empresa: sem scripts, eventos, quadros ou recursos externos (o Dompdf já não executa nem baixa)
$limpar = function (string $html): string {
    $html = preg_replace('#<(script|style|iframe|object|embed|link|meta)\b[^>]*>.*?</\1>#is', '', $html);
    $html = preg_replace('#<(script|iframe|object|embed|link|meta)\b[^>]*/?>#is', '', $html);
    $html = preg_replace('#\son\w+\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)#i', '', $html);
    return preg_replace('#(href|src)\s*=\s*("|\')\s*javascript:[^"\']*\2#i', '$1=$2#$2', $html);
};
$completo = $d->forma === 'H' && stripos($texto, '<body') !== false;
if ($completo) {
    echo $limpar($texto);
    return;
}
?>
<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <title>Declaração - faturamento <?= esc($d->nota->numero ?? '') ?></title>
    <style>
        @page { margin: 20mm 18mm; }
        body { font-family: "DejaVu Sans", sans-serif; font-size: 10pt; color: #111827; line-height: 1.5; }
        pre { font-family: "DejaVu Sans Mono", monospace; font-size: 8.5pt; white-space: pre-wrap; line-height: 1.35; }
    </style>
</head>
<body>
    <?php if ($d->forma === 'H'): ?>
        <?= $limpar($texto) ?>
    <?php else: ?>
        <pre><?= esc($texto) ?></pre>
    <?php endif; ?>
</body>
</html>
