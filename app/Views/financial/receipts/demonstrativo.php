<?php
/*
 * Demonstrativo da atualização do título (Receipts::demonstrativo), dentro de includes/relatorio_pdf.php: do valor
 * original ao total, com o índice mês a mês. $d: GET /contas_receber/:id/demonstrativo.
 */
$t = $d->titulo;
$v = $d->valores;
$numero = fn($x, $casas = 2) => number_format((float) $x, $casas, ',', '.');
$linhas = array_filter([
    ['Valor original', $v->original, true],
    ['Correção pelo índice ' . $d->indice, $v->correcao, true],
    ['Valor corrigido', $v->corrigido, true],
    ['Juros' . ($d->juros_dia ? ' (' . rtrim(rtrim($numero($d->juros_dia, 4), '0'), ',') . '% ao dia, ' . (int) $d->dias_atraso . ' dia(s) de atraso)' : ''), $v->juros, true],
    ['Multa' . ($d->percentual_multa ? ' (' . $numero($d->percentual_multa) . '%)' : ''), $v->multa, true],
    ['Acréscimo', $v->acrescimo, false],
    ['Custas', $v->custas, false],
    ['Honorários contratados', $v->honorarios, false],
    ['Desconto', -$v->desconto, false],
], fn($l) => $l[2] || (float) $l[1] != 0);
?>
<h2 class="secao">Título</h2>
<table class="dados">
    <tr><td class="rotulo">Cliente</td><td colspan="3"><strong><?= esc($t->cliente) ?></strong><?= $t->cliente_documento !== '' ? ' · CNPJ/CPF ' . esc($t->cliente_documento) : '' ?></td></tr>
    <tr><td class="rotulo">Título</td><td><?= esc($t->codigo) ?></td><td class="rotulo">Documento</td><td><?= esc($t->documento) ?><?= $t->parcela ? ' · parcela ' . (int) $t->parcela : '' ?></td></tr>
    <tr><td class="rotulo">Vencimento</td><td><?= $data($t->vencimento) ?></td><td class="rotulo"><?= $d->recebido ? 'Recebido em' : 'Calculado até' ?></td><td><?= $data($d->data) ?></td></tr>
    <?php if ($t->projeto !== ''): ?><tr><td class="rotulo">Projeto</td><td colspan="3"><?= esc($t->projeto) ?></td></tr><?php endif ?>
</table>

<h2 class="secao">Índice mês a mês</h2>
<?php if (!$d->meses): ?>
    <p class="vazio">Nenhum mês do índice depois do vencimento: o valor não muda.</p>
<?php else: ?>
    <p class="sub">Índice <?= esc($d->indice ?: 'do título') ?><?= $d->forma !== '' ? ', cálculo ' . esc(mb_strtolower($d->forma)) : '' ?>.</p>
    <table class="lista">
        <thead><tr><th>Mês</th><th class="direita" style="width:20%">Índice</th><th class="direita" style="width:25%">Valor base</th><th class="direita" style="width:25%">Valor corrigido</th></tr></thead>
        <tbody>
            <?php foreach ($d->meses as $x): ?>
                <tr><td><?= esc(substr($x->mes, 5, 2) . '/' . substr($x->mes, 0, 4)) ?></td><td class="direita num"><?= $numero($x->percentual) ?>%</td><td class="direita num"><?= $moeda($x->base) ?></td><td class="direita num"><?= $moeda($x->calculado) ?></td></tr>
            <?php endforeach ?>
        </tbody>
    </table>
<?php endif ?>

<h2 class="secao">Demonstrativo</h2>
<table class="lista">
    <tbody>
        <?php foreach ($linhas as [$rotulo, $valor]): ?>
            <tr><td><?= esc($rotulo) ?></td><td class="direita num" style="width:25%"><?= $moeda($valor) ?></td></tr>
        <?php endforeach ?>
        <tr class="total"><td>Total <?= $d->recebido ? 'do título' : 'a receber em ' . $data($d->data) ?></td><td class="direita num"><?= $moeda($d->total) ?></td></tr>
        <?php if ($d->recebido): ?><tr><td>Valor recebido</td><td class="direita num"><?= $moeda($d->valor_pago) ?></td></tr><?php endif ?>
    </tbody>
</table>
<?php if (!$d->recebido): ?>
    <p class="vazio">Cálculo até a data acima, sem gravar no título. Na baixa, os juros e a multa podem ser alterados.</p>
<?php endif ?>
