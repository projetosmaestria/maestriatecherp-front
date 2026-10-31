<?php
/**
 * Etiquetas do produto da ordem de produção (PDF), como uImpressaoEtiquetaOrdemProducao do SAX desktop: produto,
 * referência, quantidade da etiqueta, OP, início/término, lote e código de barras do produto (ou da OP).
 * Modelos: "a4" (2 colunas × 7 linhas por folha) e "termica" (uma etiqueta de 100 × 70 mm por página).
 * Variáveis: $op (GET /ordens_producao/:id/etiquetas), $quantidade, $porEtiqueta, $modelo, $barras.
 */
$q = fn($v) => rtrim(rtrim(number_format((float) $v, 3, ',', '.'), '0'), ',');
$d = fn($v) => !empty($v) ? date('d/m/Y', strtotime($v)) : '';
$codigoBarras = trim((string) ($op->num_fabricante ?? '')) !== '' ? trim($op->num_fabricante) : 'OP' . str_pad((string) $op->codigo, 6, '0', STR_PAD_LEFT);
$etiqueta = function () use ($op, $q, $d, $porEtiqueta, $barras, $codigoBarras) {
    ob_start(); ?>
    <div class="nome"><?= esc(mb_strimwidth($op->produto_descricao ?? '', 0, 90, '…')) ?></div>
    <div class="linha">Cód. <?= esc($op->produto) ?><?= !empty($op->referencia) ? ' · Ref. ' . esc($op->referencia) : '' ?></div>
    <div class="qtd"><?= $q($porEtiqueta) ?> <?= esc($op->unidade ?? '') ?></div>
    <div class="linha">OP <strong><?= esc($op->codigo) ?></strong><?= $d($op->inicio ?? '') ? ' · início ' . $d($op->inicio) : '' ?><?= $d($op->termino ?? '') ? ' · término ' . $d($op->termino) : '' ?></div>
    <?php if (!empty($op->lote)): ?><div class="linha">Lote <?= esc($op->lote) ?></div><?php endif ?>
    <div class="cb"><?= ($barras)($codigoBarras) ?><div class="cbt"><?= esc($codigoBarras) ?></div></div>
    <?php return ob_get_clean();
};
?>
<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <title>Etiquetas da OP <?= esc($op->codigo) ?></title>
    <style>
        body { font-family: "DejaVu Sans", sans-serif; color: #111; margin: 0; }
        .nome { font-size: 9pt; font-weight: bold; line-height: 1.15; }
        .linha { font-size: 7pt; margin-top: 2px; }
        .qtd { font-size: 13pt; font-weight: bold; margin-top: 3px; }
        .cb { margin-top: 4px; text-align: center; }
        .cbt { font-size: 6.5pt; letter-spacing: 1px; text-align: center; }
        <?php if ($modelo === 'termica'): ?>
            @page { margin: 4mm; }
            .pagina { page-break-after: always; height: 60mm; overflow: hidden; }
            .pagina:last-child { page-break-after: auto; }
        <?php else: ?>
            @page { margin: 10mm 6mm; }
            table.folha { width: 100%; border-collapse: separate; border-spacing: 3mm 2mm; page-break-after: always; }
            table.folha:last-child { page-break-after: auto; }
            td.et { width: 50%; height: 36mm; border: 1px dashed #bbb; padding: 2mm 3mm; vertical-align: top; overflow: hidden; }
        <?php endif ?>
    </style>
</head>
<body>
<?php if ($modelo === 'termica'): ?>
    <?php for ($i = 0; $i < $quantidade; $i++): ?>
        <div class="pagina"><?= $etiqueta() ?></div>
    <?php endfor ?>
<?php else: ?>
    <?php $html = $etiqueta(); ?>
    <?php for ($i = 0; $i < $quantidade; $i += 14): ?>
        <table class="folha">
            <?php for ($l = 0; $l < 7; $l++): ?>
                <tr>
                    <?php for ($c = 0; $c < 2; $c++): $n = $i + $l * 2 + $c; ?>
                        <td class="et"><?= $n < $quantidade ? $html : '' ?></td>
                    <?php endfor ?>
                </tr>
            <?php endfor ?>
        </table>
    <?php endfor ?>
<?php endif ?>
</body>
</html>
