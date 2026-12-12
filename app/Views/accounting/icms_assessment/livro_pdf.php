<?php
/*
 * Corpo do PDF da Apuração do ICMS (Accounting\Icms_assessment::exportar), no layout do registro de apuração do
 * desktop: entradas e saídas por CFOP, subtotais por grupo (1.000, 2.000...), totais e saldo.
 * $d = resposta de GET /contabil_apuracao_icms.
 */
$m = fn($v) => number_format((float) $v, 2, ',', '.');
$blocos = [
    ['E N T R A D A S', 'Operações com crédito do imposto', 'Operações sem crédito do imposto', 'Imposto creditado', $d->entradas, [1, 2, 3], $d->total_entradas],
    ['S A Í D A S', 'Operações com débito do imposto', 'Operações sem débito do imposto', 'Imposto debitado', $d->saidas, [5, 6, 7], $d->total_saidas],
];
$celulas = fn($r) => '<td class="direita num">' . $m($r->valor) . '</td><td class="direita num">' . $m($r->base) . '</td><td class="direita num">'
    . $m($r->imposto) . '</td><td class="direita num">' . $m($r->isento) . '</td><td class="direita num">' . $m($r->outras) . '</td>';
?>
<?php if (!empty($d->espelho->mensagem)): ?>
    <div class="aviso"><?= esc($d->espelho->mensagem) ?></div>
<?php endif ?>
<?php if ((int) $d->notas_rateadas > 0): ?>
    <div class="aviso">
        <?= number_format((int) $d->notas_rateadas, 0, ',', '.') ?> <?= (int) $d->notas_rateadas === 1 ? 'nota tem' : 'notas têm' ?> itens gravados sem os impostos por item: a base e o ICMS
        desses itens foram rateados do total da nota, pelo valor de cada item.
    </div>
<?php endif ?>
<?php foreach ($blocos as $i => [$nome, $com, $sem, $imposto, $linhas, $grupos, $total]): ?>
    <?php /* Saídas em página própria: o cabeçalho do bloco não fica sozinho no fim da página das entradas */ ?>
    <table class="livro<?= $i > 0 ? ' nova-pagina' : '' ?>">
        <thead>
            <tr><th class="bloco" colspan="7"><?= esc($nome) ?></th></tr>
            <tr>
                <th rowspan="2" style="width: 7%">CFOP</th>
                <th rowspan="2">Natureza da operação</th>
                <th rowspan="2" style="width: 11%">Valor contábil</th>
                <th colspan="2"><?= esc($com) ?></th>
                <th colspan="2"><?= esc($sem) ?></th>
            </tr>
            <tr>
                <th style="width: 11%">Base de cálculo</th>
                <th style="width: 11%"><?= esc($imposto) ?></th>
                <th style="width: 12%">Isentas ou não tributadas</th>
                <th style="width: 11%">Outras</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($linhas as $i => $r): ?>
                <tr class="<?= $i % 2 ? 'par' : '' ?>">
                    <td class="num"><?= esc($r->cfop) ?></td>
                    <td><?= esc($r->descricao !== '' ? $r->descricao : '—') ?></td>
                    <?= $celulas($r) ?>
                </tr>
            <?php endforeach ?>
            <?php if (!$linhas): ?>
                <tr><td colspan="7" class="sub">Nenhuma nota neste bloco na competência.</td></tr>
            <?php endif ?>
            <?php foreach ($grupos as $grupo): $s = $d->subtotais->{$grupo}; ?>
                <tr class="subtotal">
                    <td class="num"><?= $grupo ?>.000</td>
                    <td><?= esc(mb_strtoupper($s->descricao)) ?></td>
                    <?= $celulas($s) ?>
                </tr>
            <?php endforeach ?>
            <tr class="total">
                <td></td>
                <td class="direita">Totais</td>
                <?= $celulas($total) ?>
            </tr>
        </tbody>
    </table>
<?php endforeach ?>
<?php if ($d->outros): ?>
    <table class="livro">
        <thead>
            <tr><th colspan="7">CFOP não identificado (fora de entradas e saídas)</th></tr>
            <tr><th>CFOP</th><th>Natureza da operação</th><th>Valor contábil</th><th>Base de cálculo</th><th>Imposto</th><th>Isentas ou não tributadas</th><th>Outras</th></tr>
        </thead>
        <tbody>
            <?php foreach ($d->outros as $r): ?>
                <tr>
                    <td class="num"><?= esc($r->cfop !== '' ? $r->cfop : '(vazio)') ?></td>
                    <td><?= esc($r->descricao !== '' ? $r->descricao : '—') ?></td>
                    <?= $celulas($r) ?>
                </tr>
            <?php endforeach ?>
        </tbody>
    </table>
<?php endif ?>
<div class="saldo">
    Créditos: <?= $m($d->creditos) ?> &nbsp;·&nbsp; Débitos: <?= $m($d->debitos) ?> &nbsp;·&nbsp;
    <?= esc($d->saldo_texto) ?>: <?= $m(abs((float) $d->saldo)) ?>
</div>
