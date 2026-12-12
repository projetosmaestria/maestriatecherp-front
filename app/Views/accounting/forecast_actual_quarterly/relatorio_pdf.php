<?php
/*
 * Corpo da previsão e realização trimestral em PDF (Accounting\Forecast_actual_quarterly::exportar), dentro do modelo
 * includes/relatorio_pdf.php, na horizontal: conta, R/D, previsto, realizado e diferença de cada mês e o acumulado do ano
 * com o % realizado (a planilha do botão Excel de u_TrimestralPrevistoRealizadoContabil.pas; o "Visualizar" do desktop
 * imprimia outro relatório). Sintéticas em negrito e o nome recuado pelo nível; no fim, os totais de receitas, despesas e
 * resultado. Variáveis: $dados (resposta de GET /contabil_previsto_realizado/trimestral) e $exibir (reduzido).
 */
$valor = fn($v) => number_format((float) $v, 2, ',', '.');
$percentual = fn($p) => $p === null || $p === '' ? '—' : number_format((float) $p, 1, ',', '.') . '%';
$cor = fn($v) => (float) $v > 0 ? 'pos' : ((float) $v < 0 ? 'neg' : '');
$recuo = fn($c) => 'padding-left: ' . (3 + 7 * max(0, (int) $c->nivel)) . 'px';
$meses = $dados->meses;
$colsFixas = $exibir['reduzido'] ? 4 : 3;
$celulas = function ($m) use ($valor, $cor) {
    return '<td class="v inicio">' . $valor($m->previsto) . '</td><td class="v">' . $valor($m->realizado) . '</td><td class="v ' . $cor($m->diferenca) . '">' . $valor($m->diferenca) . '</td>';
};
?>
<table class="cab-prev">
    <tr>
        <td>
            <strong><?= esc($dados->periodo_texto) ?></strong> · acumulado: <?= esc($dados->acumulado_texto) ?>
            <br>Cenário: <?= esc($dados->cenario_texto) ?>
            <br><?php foreach ($meses as $i => $m): ?><?= $i ? ' · ' : '' ?><?= esc($m->rotulo) ?> <?= esc(mb_strtolower($m->situacao_texto)) ?><?= $m->provisorio ? ' (provisório)' : '' ?><?php endforeach ?>
        </td>
        <td style="text-align: right">Diferença: despesa = previsto − realizado; receita = realizado − previsto.<br>Positivo = favorável.</td>
    </tr>
</table>

<?php if (!$dados->data): ?>
    <p>Nenhuma conta com previsto ou realizado com esses filtros.</p>
<?php else: ?>
    <?php
    // Tabelas de até 120 linhas: o Dompdf consome muita memória numa tabela única grande
    $blocos = array_chunk($dados->data, 120);
    $zebra = false;
    ?>
    <?php foreach ($blocos as $n => $bloco): ?>
        <table class="prev">
            <thead>
                <tr>
                    <th colspan="<?= $colsFixas ?>"></th>
                    <?php foreach ($meses as $m): ?><th colspan="3"><?= esc($m->nome) ?><?= $m->provisorio ? ' *' : '' ?></th><?php endforeach ?>
                    <th colspan="4">Acumulado no ano</th>
                </tr>
                <tr>
                    <th class="esq" style="width: 6%">Código</th>
                    <?php if ($exibir['reduzido']): ?><th style="width: 4%">Red.</th><?php endif ?>
                    <th class="esq" style="width: 15%">Conta</th>
                    <th style="width: 2.5%">R/D</th>
                    <?php foreach ($meses as $m): ?><th>Previsto</th><th>Realizado</th><th>Diferença</th><?php endforeach ?>
                    <th>Previsto</th><th>Realizado</th><th>Diferença</th><th>%</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($bloco as $c): ?>
                    <?php $zebra = !$zebra; ?>
                    <tr class="<?= $zebra ? 'zebra' : '' ?><?= $c->sintetica ? ' sintetica' : '' ?>">
                        <td><?= esc($c->cod_contabil) ?></td>
                        <?php if ($exibir['reduzido']): ?><td><?= (int) $c->conta ?></td><?php endif ?>
                        <td style="<?= $recuo($c) ?>"><?= esc($c->nome) ?><?= $c->ativa ? '' : ' (inativa)' ?><?= !empty($c->sem_previsao) ? ' <span class="red">sem previsão</span>' : '' ?></td>
                        <td class="c"><?= esc($c->receita_despesa) ?></td>
                        <?php foreach ($c->meses as $m): ?><?= $celulas($m) ?><?php endforeach ?>
                        <?= $celulas($c->ano) ?>
                        <td class="v"><?= $percentual($c->ano->percentual) ?></td>
                    </tr>
                <?php endforeach ?>
                <?php if ($n === count($blocos) - 1): ?>
                    <?php foreach (['receitas' => 'Receitas', 'despesas' => 'Despesas', 'resultado' => 'Resultado (receitas − despesas)'] as $chave => $rotulo): ?>
                        <tr class="total">
                            <td colspan="<?= $colsFixas ?>"><?= $rotulo ?></td>
                            <?php foreach ($dados->totais->meses as $m): ?><?= $celulas($m->$chave) ?><?php endforeach ?>
                            <?= $celulas($dados->totais->ano->$chave) ?>
                            <td class="v"><?= $chave === 'resultado' ? $percentual($dados->totais->ano->resultado->percentual) : '' ?></td>
                        </tr>
                    <?php endforeach ?>
                <?php endif ?>
            </tbody>
        </table>
    <?php endforeach ?>
<?php endif ?>
<div class="nota">
    Valores do lado natural da conta (despesa = débito, receita = crédito); negativo = do lado contrário. O realizado é calculado na
    hora pelos lançamentos contábeis, sem os lotes de abertura e de encerramento.<?= $dados->provisorio ? ' * Competência ainda não encerrada: valores provisórios.' : '' ?>
</div>
