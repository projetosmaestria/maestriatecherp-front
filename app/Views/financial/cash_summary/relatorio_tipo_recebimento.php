<?php
/*
 * Corpo do relatório "Caixas por tipo de recebimento" (Cash_summary::tipo_recebimento): por sessão, os recebimentos
 * e os pagamentos por espécie (com o percentual de cada uma) e o resultado. $d: GET /caixa_balcao/relatorios/tipo_recebimento.
 */
use App\Controllers\Financial\Cash_summary as C;

$m = fn($v) => number_format((float) $v, 2, ',', '.');
$p = fn($v) => number_format((float) $v, 1, ',', '.') . '%';
$grupos = ['dinheiro' => 'Dinheiro', 'cheque' => 'Cheque', 'cartao' => 'Cartão', 'pix' => 'Pix', 'credito' => 'Crédito', 'outros' => 'Outros'];
$somas = ['recebimentos' => array_fill_keys(array_keys($grupos), 0.0), 'pagamentos' => array_fill_keys(array_keys($grupos), 0.0)];
?>
<?php foreach (['recebimentos' => 'Recebimentos por espécie', 'pagamentos' => 'Pagamentos por espécie'] as $lado => $tituloLado): ?>
<h2 class="secao"><?= $tituloLado ?></h2>
<table class="lista">
    <thead>
        <tr>
            <th style="width:20%">Caixa</th>
            <th style="width:13%">Operador</th>
            <th style="width:9%">Abertura</th>
            <?php foreach ($grupos as $rotulo): ?><th class="direita"><?= $rotulo ?></th><?php endforeach ?>
            <th class="direita">Total</th>
        </tr>
    </thead>
    <tbody>
        <?php foreach ($d->data as $s): $g = $s->$lado; ?>
            <tr>
                <td><?= esc($s->caixa_nome) ?><div class="sub">Sessão <?= esc($s->codigo) ?> · <?= esc($s->situacao_nome ?? '') ?></div></td>
                <td><?= esc($s->operador_nome) ?></td>
                <td class="num"><?= esc(C::dataHora($s->data_abertura ?? null, $s->hora_abertura ?? null)) ?></td>
                <?php foreach (array_keys($grupos) as $k): $somas[$lado][$k] += (float) $g->$k; ?>
                    <td class="direita num"><?= $m($g->$k) ?><?= (float) $g->$k ? '<div class="sub">' . $p($g->percentuais->$k ?? 0) . '</div>' : '' ?></td>
                <?php endforeach ?>
                <td class="direita num"><strong><?= $m($g->total) ?></strong></td>
            </tr>
        <?php endforeach ?>
        <?php $totalLado = array_sum($somas[$lado]); ?>
        <tr class="total">
            <td colspan="3">Total</td>
            <?php foreach (array_keys($grupos) as $k): ?>
                <td class="direita num"><?= $m($somas[$lado][$k]) ?><?= $totalLado ? '<div class="sub">' . $p($somas[$lado][$k] / $totalLado * 100) . '</div>' : '' ?></td>
            <?php endforeach ?>
            <td class="direita num"><?= $m($totalLado) ?></td>
        </tr>
    </tbody>
</table>
<?php endforeach ?>

<h2 class="secao">Resultado</h2>
<table class="dados">
    <tr><td class="rotulo">Total recebido</td><td><?= C::moeda($d->total_receber) ?></td></tr>
    <tr><td class="rotulo">Total pago</td><td><?= C::moeda($d->total_pagar) ?></td></tr>
    <tr><td class="rotulo"><strong>Resultado</strong></td><td><strong class="<?= $d->resultado < 0 ? 'neg' : '' ?>"><?= C::moeda($d->resultado) ?></strong></td></tr>
</table>
<p class="sub">Só entram os lançamentos ligados a títulos baixados no caixa: recebimentos somam as entradas e descontam os estornos; pagamentos, o contrário. Transferências e lançamentos avulsos ficam fora.</p>
