<?php
/*
 * Corpo do planejamento e realização em publicidade em PDF (Accounting\Advertising_fund::exportar), dentro do modelo
 * includes/relatorio_pdf.php, na horizontal: conta, D/C, janeiro a dezembro (em branco depois da competência) e o total,
 * nos blocos de receitas e de despesas, com o saldo do mês, o saldo anterior e o acumulado (a planilha do botão Excel de
 * u_PlanejamentoRealizacaoPublicidade.pas; o "Visualizar" do desktop não imprimia nada).
 * Variáveis: $dados (resposta de GET /contabil_publicidade), $linhas (Advertising_fund::linhas), $reduzido e $meses.
 */
$valor = fn($v) => $v === '' ? '' : number_format((float) $v, 2, ',', '.');
$classe = fn($v) => 'v' . ($v !== '' && (float) $v < 0 ? ' neg' : '');
$recuo = fn($l) => 'padding-left: ' . (3 + 7 * max(0, (int) $l['nivel'])) . 'px';
$colsFixas = $reduzido ? 4 : 3;
$ate = (int) $dados->ate;
?>
<table class="cab-prev">
    <tr>
        <td>
            <strong><?= esc($dados->periodo_texto) ?></strong><?= $dados->provisorio ? ' · com competências ainda não encerradas (valores provisórios, marcados com *)' : '' ?>
            <br><?= esc($dados->saldo_anterior->texto) ?>: <?= $valor($dados->saldo_anterior->valor) ?><?= $dados->saldo_anterior->existe ? '' : ' (a competência 12/' . ($dados->exercicio - 1) . ' não existe)' ?>
        </td>
        <td style="text-align: right">Saldo do mês = receitas<?= $dados->tem_recuperacao ? ' + recuperações' : '' ?> − despesas.<br>Acumulado = saldo anterior + saldos dos meses.</td>
    </tr>
</table>

<?php if (!$dados->configurado): ?>
    <p>Nenhuma conta marcada para a publicidade desta empresa. Marque as contas em "Contas da publicidade", na tela.</p>
<?php else: ?>
    <table class="prev">
        <thead>
            <tr>
                <th class="esq" style="width: 6%">Código</th>
                <?php if ($reduzido): ?><th style="width: 3.5%">Red.</th><?php endif ?>
                <th class="esq" style="width: 17%">Conta</th>
                <th style="width: 2.5%">D/C</th>
                <?php foreach ($meses as $i => $m): ?><th><?= esc($m) ?><?= $i < $ate && !empty($dados->meses[$i]->provisorio) ? ' *' : '' ?></th><?php endforeach ?>
                <th>Total</th>
            </tr>
        </thead>
        <tbody>
            <?php $zebra = false; ?>
            <?php foreach ($linhas as $l): ?>
                <?php if ($l['tipo'] === 'branco') continue; ?>
                <?php $zebra = $l['tipo'] === 'conta' ? !$zebra : false; ?>
                <tr class="<?= $l['tipo'] === 'conta' ? ($zebra ? 'zebra' : '') . (!empty($l['sintetica']) ? ' sintetica' : '') : $l['tipo'] ?>">
                    <?php if ($l['tipo'] === 'conta'): ?>
                        <td><?= esc($l['cod']) ?></td>
                        <?php if ($reduzido): ?><td><?= (int) $l['reduzido'] ?></td><?php endif ?>
                        <td style="<?= $recuo($l) ?>"><?= esc($l['nome']) ?></td>
                        <td class="c"><?= esc($l['dc']) ?></td>
                    <?php else: ?>
                        <td colspan="<?= $colsFixas ?>" style="text-align: left"><?= esc($l['nome']) ?></td>
                    <?php endif ?>
                    <?php foreach ($l['valores'] as $v): ?><td class="<?= $classe($v) ?>"><?= $valor($v) ?></td><?php endforeach ?>
                    <td class="<?= $classe($l['total']) ?>"><?= $valor($l['total']) ?></td>
                </tr>
            <?php endforeach ?>
        </tbody>
    </table>
<?php endif ?>
<div class="nota">
    Realizado calculado na hora pelos lançamentos contábeis, sem os lotes de abertura e de encerramento, do lado natural da conta
    (receita = crédito, despesa = débito); negativo = do lado contrário. Na linha do acumulado, o total é o acumulado do último mês.
</div>
