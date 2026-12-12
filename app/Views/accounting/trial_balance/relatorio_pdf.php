<?php
/*
 * Corpo do balancete em PDF (Accounting\Trial_balance::exportar), dentro do modelo includes/relatorio_pdf.php, como o
 * relatório do desktop (relatorioBalanceteContabil.fr3): mensal com saldo anterior, débitos, créditos e saldo atual
 * (valor e D/C); anual com o saldo no fim de cada mês (negativo = devedor) e o total. Sintéticas em negrito e o nome
 * recuado pelo nível. Variáveis: $dados (resposta de GET /contabil_balancete), $reduzido e $meses (os meses calculados).
 */
$valor = fn($v) => number_format((float) $v, 2, ',', '.');
$anual = $dados->modo === 'anual';
// No anual (13 colunas de valor) o recuo é menor e o reduzido fica embaixo do código, para sobrar espaço ao nome
$recuo = fn($c) => 'padding-left: ' . (4 + ($anual ? 4 : 8) * max(0, (int) $c->nivel)) . 'px';
$t = $dados->totais;
?>
<table class="cab-balancete">
    <tr>
        <td>
            <strong><?= esc($dados->periodo_texto) ?></strong><?= $dados->situacao_texto ? ' · ' . esc($dados->situacao_texto) : '' ?>
            · <?= esc($dados->tipo_competencia_texto) ?>
        </td>
        <td style="text-align: right"><?= esc($dados->base_texto) ?></td>
    </tr>
</table>

<?php if (!$dados->data): ?>
    <p>Nenhuma conta com saldo ou movimento com esses filtros.</p>
<?php else: ?>
    <?php
    // Tabelas de até 150 linhas: o Dompdf consome muita memória numa tabela única grande
    $blocos = array_chunk($dados->data, 150);
    $zebra = false;
    ?>
    <?php foreach ($blocos as $bloco): ?>
        <table class="balancete<?= $anual ? ' anual' : '' ?>">
            <thead>
                <tr>
                    <th style="width: <?= $anual ? '8' : '12' ?>%">Código</th>
                    <?php if ($reduzido && !$anual): ?><th style="width: 5%">Red.</th><?php endif ?>
                    <th<?= $anual ? ' style="width: 17%"' : '' ?>>Conta</th>
                    <?php if ($anual): ?>
                        <?php foreach ($meses as $m): ?>
                            <th class="v"><?= esc($m->rotulo) ?><?= $m->situacao === 'E' ? '' : '*' ?></th>
                        <?php endforeach ?>
                        <th class="v">Total</th>
                    <?php else: ?>
                        <th class="v" style="width: 12%">Saldo anterior</th>
                        <th class="dc">D/C</th>
                        <th class="v" style="width: 12%">Débitos</th>
                        <th class="v" style="width: 12%">Créditos</th>
                        <th class="v" style="width: 12%">Saldo atual</th>
                        <th class="dc">D/C</th>
                    <?php endif ?>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($bloco as $c): ?>
                    <?php $zebra = !$zebra; ?>
                    <tr class="<?= $zebra ? 'zebra' : '' ?><?= $c->sintetica ? ' sintetica' : '' ?>">
                        <td><?= esc($c->cod_contabil) ?><?php if ($reduzido && $anual): ?><br><span class="red">red. <?= (int) $c->conta ?></span><?php endif ?></td>
                        <?php if ($reduzido && !$anual): ?><td><?= (int) $c->conta ?></td><?php endif ?>
                        <td style="<?= $recuo($c) ?>"><?= esc($c->nome) ?><?= $c->ativa ? '' : ' (inativa)' ?></td>
                        <?php if ($anual): ?>
                            <?php foreach ($c->meses as $saldo): ?>
                                <td class="v"><?= $valor($saldo) ?></td>
                            <?php endforeach ?>
                            <td class="v"><?= $valor($c->saldo_atual_sinal) ?></td>
                        <?php else: ?>
                            <td class="v"><?= $valor($c->saldo_anterior) ?></td>
                            <td class="dc"><?= esc($c->saldo_anterior_dc) ?></td>
                            <td class="v"><?= $valor($c->debitos) ?></td>
                            <td class="v"><?= $valor($c->creditos) ?></td>
                            <td class="v"><?= $valor($c->saldo_atual) ?></td>
                            <td class="dc"><?= esc($c->saldo_atual_dc) ?></td>
                        <?php endif ?>
                    </tr>
                <?php endforeach ?>
            </tbody>
        </table>
    <?php endforeach ?>
<?php endif ?>

<div class="totais">
    <?php if ($anual): ?>
        Valores: saldo no fim de cada mês; negativo = saldo devedor, positivo = credor. Total = saldo do último mês.
        <?php if (array_filter($meses, fn($m) => $m->situacao !== 'E')): ?>
            <div class="nota">* Mês com a competência em aberto ou não cadastrada: o saldo é calculado pelos lançamentos e pode mudar.</div>
        <?php endif ?>
    <?php else: ?>
        Total de débitos: <?= $valor($t->debitos) ?> · Total de créditos: <?= $valor($t->creditos) ?>
        <?php if ($t->confere === false): ?>
            · <span class="alerta">Diferença: <?= $valor(abs($t->diferenca)) ?> (débitos e créditos não fecham)</span>
        <?php elseif ($t->confere === true): ?>
            · Débitos e créditos conferem
        <?php endif ?>
    <?php endif ?>
    <?php if (!empty($t->fora)): ?>
        <div class="nota">Lançamentos em contas fora do balancete (sintéticas, desmarcadas para o balancete ou fora do plano contábil):
            reduzidos <?= esc(implode(', ', $t->fora->contas)) ?> · débitos <?= $valor($t->fora->debitos) ?> · créditos <?= $valor($t->fora->creditos) ?>.</div>
    <?php endif ?>
</div>
