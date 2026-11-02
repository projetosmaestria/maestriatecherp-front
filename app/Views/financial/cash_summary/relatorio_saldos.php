<?php
/*
 * Corpo do relatório "Saldo dos caixas" (PDF da exportação do Resumo de caixa/balcão), no espírito do
 * relatorioSaldoCaixas.fr3 do desktop: uma linha por sessão com os saldos calculados na hora e os totais.
 * $d: resposta de GET /caixa_balcao com limit=-1 (data[], totais); $especies: chave => rótulo.
 */
use App\Controllers\Financial\Cash_summary as C;

$m = fn($v) => number_format((float) $v, 2, ',', '.');
$situacoes = ['A' => 'Aberto', 'F' => 'Fechado', 'E' => 'Encerrado'];
$curtos = ['dinheiro' => 'Dinheiro', 'cheque_recebido' => 'Cheq. rec.', 'cartao' => 'Cartão', 'pix' => 'Pix', 'cheque_emitido' => 'Cheq. emit.', 'credito_cliente' => 'Créd. cliente', 'credito_fornecedor' => 'Créd. forn.'];
$totais = array_fill_keys(array_keys($especies), 0.0);
$totalGeral = 0.0;
$blocos = $d->data ? array_chunk($d->data, 100) : [[]];
?>
<?php foreach ($blocos as $i => $bloco): ?>
<table class="lista">
    <thead>
        <tr>
            <th style="width:17%">Caixa</th>
            <th style="width:13%">Operador</th>
            <th style="width:7%">Situação</th>
            <th style="width:9%">Abertura</th>
            <th style="width:9%">Fechamento</th>
            <?php foreach ($curtos as $rotulo): ?><th class="direita"><?= $rotulo ?></th><?php endforeach ?>
            <th class="direita">Total</th>
        </tr>
    </thead>
    <tbody>
        <?php foreach ($bloco as $s): ?>
            <tr>
                <td><?= esc($s->caixa_nome) ?><div class="sub">Sessão <?= esc($s->codigo) ?><?= !empty($s->empresa) ? ' · ' . esc($s->empresa) : '' ?></div></td>
                <td><?= esc($s->operador_nome) ?></td>
                <td><?= esc($situacoes[$s->situacao] ?? '') ?></td>
                <td class="num"><?= esc(C::dataHora($s->data_abertura ?? null, $s->hora_abertura ?? null)) ?></td>
                <td class="num"><?= $s->situacao === 'A' ? '' : esc(C::dataHora($s->data_fechamento ?? null, $s->hora_fechamento ?? null)) ?></td>
                <?php foreach (array_keys($curtos) as $k): $v = (float) ($s->{'saldo_' . $k} ?? 0); $totais[$k] += $v; ?>
                    <td class="direita num<?= $v < 0 ? ' neg' : '' ?>"><?= $m($v) ?><?php if ($k === 'dinheiro' && (float) ($s->transferido_encerramento ?? 0) != 0): ?><div class="sub">transf. <?= $m($s->transferido_encerramento) ?></div><?php endif ?></td>
                <?php endforeach ?>
                <?php $totalGeral += (float) ($s->saldo_total ?? 0) ?>
                <td class="direita num"><strong><?= $m($s->saldo_total ?? 0) ?></strong></td>
            </tr>
        <?php endforeach ?>
        <?php if ($i === count($blocos) - 1): ?>
            <tr class="total">
                <td colspan="5">Total (<?= number_format(count($d->data), 0, ',', '.') ?> <?= count($d->data) === 1 ? 'caixa' : 'caixas' ?>)</td>
                <?php foreach (array_keys($curtos) as $k): ?><td class="direita num"><?= $m($totais[$k]) ?></td><?php endforeach ?>
                <td class="direita num"><?= $m($totalGeral) ?></td>
            </tr>
        <?php endif ?>
    </tbody>
</table>
<?php endforeach ?>
<p class="sub">Saldos calculados na emissão a partir dos lançamentos de cada caixa. Cheques emitidos e créditos com fornecedores reduzem o total. No caixa encerrado, o dinheiro já vem descontado do valor transferido no encerramento (indicado abaixo do dinheiro<?= (float) ($d->totais->transferido_encerramento ?? 0) != 0 ? '; total transferido: ' . $m($d->totais->transferido_encerramento) : '' ?>).</p>
