<?php
/*
 * Comprovante de pagamento em 80 colunas (impressora térmica de 80 mm), como o relatorioComprovanteReceb80col.fr3 do
 * desktop. Gerado por Receipts::comprovante (Dompdf com papel de 80 mm de largura).
 * $d: GET /contas_receber/:id/comprovante; $moeda e $data: formatação; $usuario: quem imprimiu.
 */
$e = $d->empresa ?? (object) [];
$c = $d->cliente ?? (object) [];
$juntar = fn(array $partes, string $sep = ', ') => implode($sep, array_filter(array_map(fn($p) => trim((string) $p), $partes)));
?>
<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <title>Comprovante de pagamento <?= esc($d->codigo) ?></title>
    <style>
        @page { margin: 4mm 3mm; }
        body { font-family: "DejaVu Sans Mono", monospace; font-size: 7.4pt; color: #000; line-height: 1.35; }
        .centro { text-align: center; }
        .forte { font-weight: bold; }
        .titulo { font-size: 8.6pt; font-weight: bold; text-align: center; margin: 4px 0; }
        hr { border: 0; border-top: 1px dashed #000; margin: 4px 0; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 1px 0; vertical-align: top; }
        td.v { text-align: right; white-space: nowrap; }
        .peq { font-size: 6.6pt; }
    </style>
</head>
<body>
    <div class="centro forte"><?= esc($e->razao_social ?? '') ?></div>
    <div class="centro peq"><?= esc($juntar([$e->endereco ?? '', $e->cidade_uf ?? ''], ' - ')) ?></div>
    <?php if (!empty($e->cnpj)): ?><div class="centro peq">CNPJ <?= esc($e->cnpj) ?></div><?php endif ?>
    <?php if (!empty($e->telefone)): ?><div class="centro peq">Fone <?= esc($e->telefone) ?></div><?php endif ?>
    <hr>
    <div class="titulo">COMPROVANTE DE PAGAMENTO</div>
    <hr>
    <div>Cliente: <?= esc(($c->codigo ?? '') . ' - ' . ($c->nome ?? '')) ?></div>
    <?php if (!empty($c->documento)): ?><div class="peq">CPF/CNPJ: <?= esc($c->documento) ?></div><?php endif ?>
    <div>Recebido em: <?= esc($data($d->data)) ?></div>
    <?php if (!empty($d->caixa)): ?><div>Caixa: <?= esc($d->caixa) ?></div><?php endif ?>
    <hr>
    <?php foreach ($d->titulos as $t): ?>
        <table>
            <tr><td class="forte"><?= esc($t->documento !== '' ? $t->documento : $t->codigo) ?><?= $t->parcela ? ' parc. ' . (int) $t->parcela : '' ?></td><td class="v">venc. <?= esc($data($t->vencimento)) ?></td></tr>
            <tr><td>Valor</td><td class="v"><?= $moeda($t->valor) ?></td></tr>
            <?php $extra = (float) $t->juros + (float) $t->multa + (float) $t->acrescimo; ?>
            <?php if ($extra > 0): ?><tr><td>Juros e multa</td><td class="v"><?= $moeda($extra) ?></td></tr><?php endif ?>
            <?php if ((float) $t->desconto > 0): ?><tr><td>Desconto</td><td class="v">-<?= $moeda($t->desconto) ?></td></tr><?php endif ?>
            <tr><td>Pago</td><td class="v"><?= $moeda($t->valor_pago) ?></td></tr>
        </table>
    <?php endforeach ?>
    <hr>
    <table><tr><td class="forte">TOTAL PAGO</td><td class="v forte"><?= $moeda($d->totais->pago) ?></td></tr></table>
    <?php if ($d->formas): ?>
        <hr>
        <table>
            <?php foreach ($d->formas as $f): ?>
                <tr><td><?= esc($f->forma) ?><?php if ($f->detalhe !== ''): ?><br><span class="peq"><?= esc($f->detalhe) ?></span><?php endif ?></td><td class="v"><?= $f->valor === null ? '' : $moeda($f->valor) ?></td></tr>
            <?php endforeach ?>
            <?php if ((float) $d->troco > 0): ?><tr><td>Troco</td><td class="v"><?= $moeda($d->troco) ?></td></tr><?php endif ?>
            <?php if ((float) $d->credito_gerado > 0): ?><tr><td>Crédito para o cliente</td><td class="v"><?= $moeda($d->credito_gerado) ?></td></tr><?php endif ?>
        </table>
    <?php endif ?>
    <?php if ($d->em_aberto->quantidade): ?>
        <hr>
        <div class="forte">EM ABERTO: <?= (int) $d->em_aberto->quantidade ?> (<?= $moeda($d->em_aberto->valor) ?>)</div>
        <table class="peq">
            <?php foreach ($d->em_aberto->titulos as $t): ?>
                <tr><td><?= esc($t->documento !== '' ? $t->documento : $t->codigo) ?><?= $t->parcela ? ' parc. ' . (int) $t->parcela : '' ?></td><td class="v"><?= esc($data($t->vencimento)) ?></td><td class="v"><?= $moeda($t->valor) ?></td></tr>
            <?php endforeach ?>
        </table>
        <?php if ($d->em_aberto->quantidade > count($d->em_aberto->titulos)): ?><div class="peq">e mais <?= $d->em_aberto->quantidade - count($d->em_aberto->titulos) ?></div><?php endif ?>
    <?php endif ?>
    <?php if (!empty($d->parcial)): ?><hr><div class="peq">Comprovante parcial: há outros títulos nesta baixa que não aparecem aqui.</div><?php endif ?>
    <br><br>
    <div class="centro">________________________________</div>
    <div class="centro peq"><?= esc($e->razao_social ?? '') ?></div>
    <div class="centro peq"><?= esc(date('d/m/Y H:i')) ?><?= $usuario ? ' - ' . esc($usuario) : '' ?></div>
</body>
</html>
