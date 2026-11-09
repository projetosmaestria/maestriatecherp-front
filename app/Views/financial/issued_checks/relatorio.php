<?php
/*
 * Corpo do relatório de cheques emitidos (Issued_checks::relatorio): um bloco por grupo com os cheques e o subtotal;
 * no detalhado, os títulos pagos/recebidos com cada cheque logo abaixo dele. $grupos: rótulo => [linhas da API].
 */
use App\Controllers\Financial\Issued_checks as C;

$totalGeral = 0.0;
$qtdGeral = 0;
?>
<?php if (!$grupos): ?>
    <p class="vazio">Nenhum cheque com os filtros escolhidos.</p>
<?php endif ?>
<?php foreach ($grupos as $rotulo => $cheques): $subtotal = 0.0; ?>
    <h2 class="secao"><?= esc($rotulo) ?></h2>
    <table class="lista">
        <thead>
            <tr>
                <th style="width:9%">Número</th>
                <?php if ($agrupar !== 'conta'): ?><th style="width:17%">Conta</th><?php endif ?>
                <?php if ($agrupar !== 'favorecido'): ?><th>Fornecedor</th><?php endif ?>
                <th style="width:8%">Emissão</th>
                <th style="width:8%">Vencimento</th>
                <th style="width:8%">Baixa</th>
                <th style="width:13%">Situação</th>
                <th class="direita" style="width:10%">Valor</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($cheques as $c): $subtotal += (float) $c->valor; ?>
                <tr>
                    <td class="num"><?= esc($c->numero) ?></td>
                    <?php if ($agrupar !== 'conta'): ?><td><?= esc($c->conta_nome ?? '') ?><div class="sub">Ag. <?= esc($c->agencia ?? '') ?> · C/C <?= esc($c->conta_corrente ?? '') ?></div></td><?php endif ?>
                    <?php if ($agrupar !== 'favorecido'): ?><td><?= esc($c->favorecido ?? '') ?: '—' ?><?php if (!empty($c->historico)): ?><div class="sub"><?= esc(mb_strimwidth($c->historico, 0, 120, '…')) ?></div><?php endif ?></td><?php endif ?>
                    <td class="num"><?= C::data($c->emissao ?? null) ?></td>
                    <td class="num"><?= C::data($c->vencimento ?? null) ?></td>
                    <td class="num"><?= C::data($c->baixa ?? null) ?></td>
                    <td><?= esc(C::SITUACOES[$c->situacao] ?? $c->situacao) ?><?php if (!empty($c->alinea)): ?><div class="sub">Alínea <?= esc($c->alinea) ?></div><?php endif ?></td>
                    <td class="direita num"><?= C::moeda($c->valor) ?></td>
                </tr>
                <?php if ($detalhado && !empty($c->destinos)): ?>
                    <tr>
                        <td></td>
                        <td colspan="<?= 6 - ($agrupar === 'conta' ? 1 : 0) - ($agrupar === 'favorecido' ? 1 : 0) + 1 ?>">
                            <div class="sub">
                                <?php foreach ($c->destinos as $d): ?>
                                    <?= $d->tipo === 'P' ? 'Pagou' : 'Recebimento' ?> <?= esc($d->documento ?: $d->titulo) ?> · <?= esc($d->pessoa) ?>
                                    · venc. <?= C::data($d->vencimento ?? null) ?> · <?= C::moeda($d->valor_pago ?: $d->valor) ?><br>
                                <?php endforeach ?>
                            </div>
                        </td>
                    </tr>
                <?php endif ?>
            <?php endforeach ?>
            <?php $totalGeral += $subtotal; $qtdGeral += count($cheques); ?>
            <tr class="total">
                <td colspan="<?= 7 - ($agrupar === 'conta' ? 1 : 0) - ($agrupar === 'favorecido' ? 1 : 0) ?>"><?= count($cheques) ?> cheque(s)</td>
                <td class="direita num"><?= C::moeda($subtotal) ?></td>
            </tr>
        </tbody>
    </table>
<?php endforeach ?>
<?php if ($grupos): ?>
    <h2 class="secao">Total geral</h2>
    <table class="dados">
        <tr><td class="rotulo">Cheques</td><td><?= $qtdGeral ?></td></tr>
        <tr><td class="rotulo"><strong>Valor</strong></td><td><strong><?= C::moeda($totalGeral) ?></strong></td></tr>
    </table>
<?php endif ?>
