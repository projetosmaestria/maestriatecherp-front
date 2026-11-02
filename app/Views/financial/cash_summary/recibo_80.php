<?php
/*
 * Recibo de resumo do caixa em 80 colunas (impressora térmica de 80 mm), no espírito do ReciboResumoCaixa.fr3 do
 * desktop. Gerado por Cash_summary::recibo80 (Dompdf com papel de 80 mm de largura).
 * $d: GET /caixa_balcao/:id/relatorio; $especies: chave => rótulo; $usuario: quem imprimiu.
 */
use App\Controllers\Financial\Cash_summary as C;

$s = $d->sessao;
$e = $d->empresa ?? null;
$valido = fn($t) => preg_match('/[\p{L}\p{N}]/u', trim((string) $t)) ? trim((string) $t) : '';
?>
<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <title>Resumo de caixa <?= esc($s->id ?? '') ?></title>
    <style>
        @page { margin: 4mm 3mm; }
        body { font-family: "DejaVu Sans Mono", monospace; font-size: 7.4pt; color: #000; line-height: 1.35; }
        .centro { text-align: center; }
        .forte { font-weight: bold; }
        .titulo { font-size: 9pt; font-weight: bold; text-align: center; margin: 4px 0; letter-spacing: 1px; }
        hr { border: 0; border-top: 1px dashed #000; margin: 4px 0; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 1px 0; vertical-align: top; }
        td.v { text-align: right; white-space: nowrap; }
        .peq { font-size: 6.6pt; }
    </style>
</head>
<body>
    <?php if ($e): ?>
        <div class="centro forte"><?= esc($valido($e->razao_social ?? '') ?: $valido($e->nome_fantasia ?? '')) ?></div>
        <div class="centro peq"><?= esc(implode(' - ', array_filter([$valido($e->endereco ?? ''), $valido($e->cidade ?? '') . (!empty($e->uf) ? '/' . $e->uf : '')]))) ?></div>
        <?php if (!empty($e->cnpj)): ?><div class="centro peq">CNPJ <?= esc($e->cnpj) ?></div><?php endif ?>
    <?php endif ?>
    <hr>
    <div class="titulo">*** RESUMO DE CAIXA ***</div>
    <hr>
    <table>
        <tr><td>Caixa:</td><td class="v"><?= esc(($s->id ?? '') . ' - ' . ($s->caixa_nome ?? '')) ?></td></tr>
        <tr><td>Operador:</td><td class="v"><?= esc($s->operador_nome ?? '') ?></td></tr>
        <tr><td>Abertura:</td><td class="v"><?= esc(C::dataHora($s->data_abertura ?? null, $s->hora_abertura ?? null)) ?></td></tr>
        <tr><td>Fechamento:</td><td class="v"><?= esc(($s->situacao ?? '') !== 'A' ? (C::dataHora($s->data_fechamento ?? null, $s->hora_fechamento ?? null) ?: 'em aberto') : 'em aberto') ?></td></tr>
        <tr><td>Impressão:</td><td class="v"><?= esc(date('d/m/Y H:i')) ?></td></tr>
    </table>
    <hr>
    <?php if (empty($d->saldos)): ?>
        <div class="centro peq">Saldos sem permissão de visualização (156.03).</div>
    <?php else: ?>
        <table>
            <?php foreach ($especies as $k => $rotulo): ?>
                <tr><td>Saldo <?= esc(mb_strtolower($rotulo)) ?>:</td><td class="v"><?= C::moeda($d->saldos->$k ?? 0) ?></td></tr>
            <?php endforeach ?>
            <?php if ((float) ($d->transferido_encerramento ?? 0) != 0): ?>
                <tr><td>Transferido no encerramento:</td><td class="v"><?= C::moeda($d->transferido_encerramento) ?></td></tr>
            <?php endif ?>
        </table>
        <hr>
        <table><tr><td class="forte">TOTAL DO CAIXA:</td><td class="v forte"><?= C::moeda($d->saldo_total ?? 0) ?></td></tr></table>
    <?php endif ?>
    <hr>
    <table class="peq">
        <tr><td>Recebimentos:</td><td class="v"><?= (int) ($d->contagens->recebimentos ?? 0) ?> / <?= C::moeda($d->contagens->recebimentos_valor ?? 0) ?></td></tr>
        <tr><td>Pagamentos:</td><td class="v"><?= (int) ($d->contagens->pagamentos ?? 0) ?> / <?= C::moeda($d->contagens->pagamentos_valor ?? 0) ?></td></tr>
        <tr><td>Faturamentos:</td><td class="v"><?= (int) ($d->contagens->faturamentos ?? 0) ?> / <?= C::moeda($d->contagens->faturamentos_valor ?? 0) ?></td></tr>
    </table>
    <br><br>
    <div class="centro">________________________________</div>
    <div class="centro peq">Assinatura do operador</div>
    <?php if ($usuario): ?><div class="centro peq">Impresso por <?= esc($usuario) ?></div><?php endif ?>
</body>
</html>
