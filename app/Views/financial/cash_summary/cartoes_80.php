<?php
/*
 * Comprovante das operações de cartão do caixa em 80 colunas (impressora térmica de 80 mm), no formato do resumo de
 * vendas da maquininha: por cartão/bandeira de cada conta, cada operação com data, forma (débito, crédito à vista ou
 * parcelado), NSU, autorização e valor; subtotal por cartão e total geral. Gerado por Cash_summary::relatorioCartoes.
 * $d: GET /caixa_balcao/:id/cartoes; $usuario: quem imprimiu.
 */
use App\Controllers\Financial\Cash_summary as C;

$s = $d->sessao;
$e = $d->empresa ?? null;
$valido = fn($t) => preg_match('/[\p{L}\p{N}]/u', trim((string) $t)) ? trim((string) $t) : '';
$grupos = $d->grupos ?? [];
?>
<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <title>Cartões do caixa <?= esc($s->id ?? '') ?></title>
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
        .grupo { font-weight: bold; margin-top: 3px; }
        tr.op td { padding-top: 2px; }
    </style>
</head>
<body>
    <?php if ($e): ?>
        <div class="centro forte"><?= esc($valido($e->razao_social ?? '') ?: $valido($e->nome_fantasia ?? '')) ?></div>
        <?php if (!empty($e->cnpj)): ?><div class="centro peq">CNPJ <?= esc($e->cnpj) ?></div><?php endif ?>
    <?php endif ?>
    <hr>
    <div class="titulo">*** CARTÕES DO CAIXA ***</div>
    <hr>
    <table>
        <tr><td>Caixa:</td><td class="v"><?= esc(($s->id ?? '') . ' - ' . ($s->caixa_nome ?? '')) ?></td></tr>
        <tr><td>Operador:</td><td class="v"><?= esc($s->operador_nome ?? '') ?></td></tr>
        <tr><td>Abertura:</td><td class="v"><?= esc(C::dataHora($s->data_abertura ?? null, $s->hora_abertura ?? null)) ?></td></tr>
        <tr><td>Fechamento:</td><td class="v"><?= esc(($s->situacao ?? '') !== 'A' ? (C::dataHora($s->data_fechamento ?? null, $s->hora_fechamento ?? null) ?: 'em aberto') : 'em aberto') ?></td></tr>
        <tr><td>Impressão:</td><td class="v"><?= esc(date('d/m/Y H:i')) ?></td></tr>
    </table>
    <hr>
    <?php if (!$grupos): ?>
        <div class="centro">Nenhuma operação de cartão neste caixa.</div>
        <hr>
    <?php endif ?>
    <?php foreach ($grupos as $g): ?>
        <div class="grupo"><?= esc(mb_strtoupper($g->cartao_nome)) ?> - <?= $g->tipo === 'D' ? 'DÉBITO' : 'CRÉDITO' ?></div>
        <?php if ($valido($g->conta_nome ?? '')): ?><div class="peq"><?= esc($g->conta_nome) ?></div><?php endif ?>
        <table>
            <?php foreach ($g->operacoes as $o): ?>
                <tr class="op"><td><?= esc(C::data($o->data)) ?> <?= esc($o->forma) ?></td><td class="v"><?= C::moeda($o->valor) ?></td></tr>
                <tr class="peq"><td colspan="2">NSU <?= esc($o->nsu !== '' ? $o->nsu : 'não informado') ?><?= $o->autorizacao !== '' ? ' · AUT ' . esc($o->autorizacao) : '' ?></td></tr>
            <?php endforeach ?>
            <tr><td class="forte">Qtde <?= (int) $g->quantidade ?></td><td class="v forte"><?= C::moeda($g->total) ?></td></tr>
        </table>
        <hr>
    <?php endforeach ?>
    <?php if ($grupos): ?>
        <table>
            <tr><td>Débito:</td><td class="v"><?= C::moeda($d->por_tipo->debito ?? 0) ?></td></tr>
            <tr><td>Crédito:</td><td class="v"><?= C::moeda($d->por_tipo->credito ?? 0) ?></td></tr>
            <tr><td>Operações:</td><td class="v"><?= (int) ($d->quantidade ?? 0) ?></td></tr>
        </table>
        <hr>
        <table><tr><td class="forte">TOTAL EM CARTÕES:</td><td class="v forte"><?= C::moeda($d->total ?? 0) ?></td></tr></table>
        <?php if ((int) ($d->sem_nsu ?? 0) > 0): ?>
            <hr>
            <div class="centro peq"><?= (int) $d->sem_nsu ?> <?= (int) $d->sem_nsu === 1 ? 'operação sem NSU' : 'operações sem NSU' ?>: confira com o comprovante da maquininha.</div>
        <?php endif ?>
    <?php endif ?>
    <br><br>
    <div class="centro">________________________________</div>
    <div class="centro peq">Assinatura do operador</div>
    <?php if ($usuario): ?><div class="centro peq">Impresso por <?= esc($usuario) ?></div><?php endif ?>
</body>
</html>
