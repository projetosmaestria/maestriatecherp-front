<?php
/*
 * Canhotos das notas da expedição (PDF, Expeditions::canhotos): vários por página, na ordem de entrega.
 * Variáveis: $notas (GET /expedicoes/:id/canhotos), $codigo.
 */
?>
<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <title>Canhotos da expedição <?= esc($codigo) ?></title>
    <style>
        @page { margin: 10mm 10mm 14mm 10mm; }
        body { font-family: "DejaVu Sans", sans-serif; font-size: 7.5pt; color: #000; margin: 0; }
        .canhoto { page-break-inside: avoid; padding-bottom: 9px; margin-bottom: 9px; border-bottom: 1px dashed #6b7280; }
        table { width: 100%; border-collapse: collapse; }
        td { border: 1px solid #000; padding: 4px 5px; vertical-align: top; }
        .texto { height: 42px; line-height: 1.35; }
        .campo { height: 34px; font-size: 6pt; }
        .nota { text-align: center; vertical-align: middle; line-height: 1.5; }
        .nota b { font-size: 11pt; }
        .nota .numero { font-size: 9pt; font-weight: bold; }
        .nota .pedido { font-size: 6.5pt; }
    </style>
</head>
<body>
<?php foreach ($notas as $n): ?>
    <div class="canhoto">
        <table>
            <tr>
                <td colspan="2" class="texto" style="width:79%">
                    Recebemos de <strong><?= esc($n->emitente) ?></strong><?= $n->cnpj ? ' (CNPJ ' . esc($n->cnpj) . ')' : '' ?> os produtos e/ou serviços constantes da nota fiscal indicada ao lado.
                    Emissão: <?= $n->emissao ? date('d/m/Y', strtotime($n->emissao)) : '-' ?>. Valor total: R$&nbsp;<?= number_format((float) $n->total, 2, ',', '.') ?>.<br>
                    Destinatário: <strong><?= esc($n->destinatario) ?></strong><?= $n->endereco ? ' - ' . esc(mb_strimwidth($n->endereco, 0, 130, '…')) : '' ?>
                </td>
                <td rowspan="2" class="nota" style="width:21%">
                    <b><?= esc($n->documento) ?></b><br>
                    <span class="numero">Nº <?= esc($n->numero) ?></span><br>
                    <?= $n->serie !== '' ? 'Série ' . esc($n->serie) : '' ?>
                    <?= $n->pedido ? '<br><span class="pedido">Pedido ' . esc($n->pedido) . '</span>' : '' ?>
                </td>
            </tr>
            <tr><td class="campo" style="width:24%">DATA DE RECEBIMENTO</td><td class="campo" style="width:55%">IDENTIFICAÇÃO E ASSINATURA DO RECEBEDOR</td></tr>
        </table>
    </div>
<?php endforeach; ?>
</body>
</html>
