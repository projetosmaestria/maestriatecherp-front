<?php
/*
 * Relatório de um lote do Cordilheira (corpo do modelo includes/relatorio_pdf): os lançamentos e, sem busca, o resumo
 * por conta a débito e a crédito. Variáveis: $lancamentos, $total, $contas.
 */
$moeda = fn($v) => number_format((float) $v, 2, ',', '.');
$conta = fn($c) => '<div>' . esc(trim($c->cod_contabil . ' ' . $c->nome)) . '</div><div class="sub">Cordilheira: ' . esc($c->cordilheira !== '' ? $c->cordilheira : 'sem código') . '</div>';
// Tabelas de até 100 linhas: o Dompdf consome muita memória numa tabela única com milhares de linhas
$blocos = $lancamentos ? array_chunk($lancamentos, 100) : [[]];
$ultimo = count($blocos) - 1;
?>
<?php foreach ($blocos as $n => $bloco): ?>
<table class="lista">
    <thead>
        <tr>
            <th style="width: 8%">Número</th>
            <th style="width: 8%">Data</th>
            <th style="width: 24%">Conta a débito</th>
            <th style="width: 24%">Conta a crédito</th>
            <th style="width: 26%">Histórico</th>
            <th style="width: 10%" class="direita">Valor</th>
        </tr>
    </thead>
    <tbody>
        <?php foreach ($bloco as $l): ?>
        <tr>
            <td><?= (int) $l->id ?><div class="sub">Lote <?= (int) $l->lote_contabil ?></div></td>
            <td class="num"><?= $l->data ? date('d/m/Y', strtotime($l->data)) : '' ?></td>
            <td><?= $conta($l->conta_debito) ?></td>
            <td><?= $conta($l->conta_credito) ?></td>
            <td><?= esc($l->historico) ?><?php if ($l->historico_codigo !== ''): ?><div class="sub">Histórico <?= esc($l->historico_codigo) ?></div><?php endif ?></td>
            <td class="valor"><?= $moeda($l->valor) ?></td>
        </tr>
        <?php endforeach ?>
        <?php if (!$bloco): ?>
        <tr><td colspan="6" style="text-align:center; padding: 16px">Nenhum lançamento.</td></tr>
        <?php elseif ($n === $ultimo): ?>
        <tr class="total"><td colspan="5" class="valor">Total</td><td class="valor"><?= $moeda($total) ?></td></tr>
        <?php endif ?>
    </tbody>
</table>
<?php endforeach ?>

<?php if ($contas): ?>
<h2 class="secao">Resumo por conta</h2>
<table class="duas"><tbody><tr>
    <?php foreach (['debito' => 'Contas a débito', 'credito' => 'Contas a crédito'] as $lado => $rotulo): ?>
    <?php $doLado = array_filter($contas, fn($c) => (float) $c->{$lado} !== 0.0); ?>
    <td>
        <table class="lista">
            <thead><tr><th><?= $rotulo ?></th><th style="width: 24%" class="direita">Valor</th></tr></thead>
            <tbody>
                <?php foreach ($doLado as $c): ?>
                <tr><td><?= $conta($c) ?></td><td class="valor"><?= $moeda($c->{$lado}) ?></td></tr>
                <?php endforeach ?>
                <tr class="total"><td class="valor">Total</td><td class="valor"><?= $moeda(array_sum(array_map(fn($c) => (float) $c->{$lado}, $doLado))) ?></td></tr>
            </tbody>
        </table>
    </td>
    <?php endforeach ?>
</tr></tbody></table>
<?php endif ?>
