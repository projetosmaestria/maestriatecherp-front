<?php
/*
 * Corpo da previsão e realização em PDF (Accounting\Forecast_actual::exportar), dentro do modelo
 * includes/relatorio_pdf.php, como o relatório do desktop (frxReportPREV de u_relPrevistoRealizadoContabil.pas): conta,
 * R/D, previsto, realizado, diferença (positivo = favorável) e % realizado; com a coluna de outro mês, a coluna e o
 * quadro do rateio. Sintéticas em negrito e o nome recuado pelo nível; no fim, o saldo final e as informações
 * adicionais. Variáveis: $dados (resposta de GET /contabil_previsto_realizado) e $exibir (reduzido, codigo, informacoes).
 */
$valor = fn($v) => number_format((float) $v, 2, ',', '.');
$percentual = fn($p) => $p === null ? '—' : number_format((float) $p, 1, ',', '.') . '%';
$cor = fn($v) => (float) $v > 0 ? 'pos' : ((float) $v < 0 ? 'neg' : '');
$recuo = fn($c) => 'padding-left: ' . (4 + 8 * max(0, (int) $c->nivel)) . 'px';
$coluna = $dados->coluna ?? null;
$t = $dados->totais;
?>
<table class="cab-prev">
    <tr>
        <td>
            <strong><?= esc($dados->periodo_texto) ?></strong> · <?= esc($dados->situacao_texto) ?><?= $dados->provisorio ? ' (valores provisórios)' : '' ?>
            <br>Cenário: <?= esc($dados->cenario_texto) ?>
            <?php if ($coluna): ?><br>Coluna <?= esc($coluna->rotulo) ?>: cenário <?= esc($coluna->cenario_texto) ?><?php endif ?>
        </td>
        <td style="text-align: right">Diferença: despesa = previsto − realizado; receita = realizado − previsto.<br>Positivo = favorável.</td>
    </tr>
</table>

<?php if (!$dados->data): ?>
    <p>Nenhuma conta com previsto ou realizado com esses filtros.</p>
<?php else: ?>
    <?php
    // Tabelas de até 150 linhas: o Dompdf consome muita memória numa tabela única grande
    $blocos = array_chunk($dados->data, 150);
    $zebra = false;
    ?>
    <?php foreach ($blocos as $bloco): ?>
        <table class="prev">
            <thead>
                <tr>
                    <?php if ($exibir['codigo']): ?><th style="width: 11%">Código</th><?php endif ?>
                    <?php if ($exibir['reduzido']): ?><th style="width: 5%">Red.</th><?php endif ?>
                    <th>Conta</th>
                    <th class="c">R/D</th>
                    <th class="v" style="width: 11%">Previsto</th>
                    <th class="v" style="width: 11%">Realizado</th>
                    <th class="v" style="width: 11%">Diferença</th>
                    <th class="v" style="width: 7%">% real.</th>
                    <?php if ($coluna): ?><th class="v" style="width: 11%"><?= esc($coluna->rotulo) ?></th><?php endif ?>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($bloco as $c): ?>
                    <?php $zebra = !$zebra; ?>
                    <tr class="<?= $zebra ? 'zebra' : '' ?><?= $c->sintetica ? ' sintetica' : '' ?>">
                        <?php if ($exibir['codigo']): ?><td><?= esc($c->cod_contabil) ?></td><?php endif ?>
                        <?php if ($exibir['reduzido']): ?><td><?= (int) $c->conta ?></td><?php endif ?>
                        <td style="<?= $recuo($c) ?>"><?= esc($c->nome) ?><?= $c->ativa ? '' : ' (inativa)' ?><?= !empty($c->sem_previsao) ? ' <span class="red">sem previsão</span>' : '' ?></td>
                        <td class="c"><?= esc($c->receita_despesa) ?></td>
                        <td class="v"><?= $valor($c->previsto) ?></td>
                        <td class="v"><?= $valor($c->realizado) ?></td>
                        <td class="v <?= $cor($c->diferenca) ?>"><?= $valor($c->diferenca) ?></td>
                        <td class="v"><?= $percentual($c->percentual) ?></td>
                        <?php if ($coluna): ?><td class="v"><?= $valor($c->coluna) ?></td><?php endif ?>
                    </tr>
                <?php endforeach ?>
            </tbody>
        </table>
    <?php endforeach ?>
<?php endif ?>

<table class="saldo">
    <tr>
        <th>Saldo final</th>
        <th class="v">Previsto</th>
        <th class="v">Realizado</th>
        <th class="v">Diferença</th>
        <th class="v">% realizado</th>
        <?php if ($coluna): ?><th class="v"><?= esc($coluna->rotulo) ?></th><?php endif ?>
    </tr>
    <?php foreach ([['Receitas', $t->receitas, ''], ['Despesas', $t->despesas, ''], ['Resultado (receitas − despesas)', $t->resultado, 'resultado']] as [$rotulo, $v, $classe]): ?>
        <tr class="<?= $classe ?>">
            <td><?= esc($rotulo) ?></td>
            <td class="v"><?= $valor($v->previsto) ?></td>
            <td class="v"><?= $valor($v->realizado) ?></td>
            <td class="v"><?= $valor($v->diferenca) ?></td>
            <td class="v"><?= $classe ? $percentual($v->percentual ?? null) : '' ?></td>
            <?php if ($coluna): ?><td class="v"><?= $valor($v->coluna) ?></td><?php endif ?>
        </tr>
    <?php endforeach ?>
</table>

<?php if (!empty($dados->rateio)): $r = $dados->rateio; ?>
    <table class="rateio">
        <tr><td>Valor previsto <?= esc($coluna->rotulo) ?></td><td class="v"><?= $valor($r->valor_previsto) ?> <?= esc($r->valor_previsto_dc) ?></td></tr>
        <tr><td>Diferença a compensar</td><td class="v"><?= $valor($r->diferenca_compensar) ?> <?= esc($r->diferenca_compensar_dc) ?></td></tr>
        <tr><td>Saldo a ser rateado</td><td class="v"><?= $valor($r->saldo_ratear) ?></td></tr>
    </table>
<?php endif ?>

<?php if ($exibir['informacoes'] !== ''): ?>
    <div class="informacoes"><?= esc($exibir['informacoes']) ?></div>
<?php endif ?>

<?php if ($dados->provisorio): ?>
    <div class="nota">Competência não encerrada: o realizado é calculado pelos lançamentos e pode mudar.</div>
<?php endif ?>
<?php if ((int) $dados->contas_sem_previsao > 0): ?>
    <div class="nota"><?= (int) $dados->contas_sem_previsao ?> conta(s) com realizado e sem previsão no cenário.</div>
<?php endif ?>
