<?php
/*
 * Corpo do relatório de depósitos de cheques (Check_deposits::relatorio): um depósito por linha e, no detalhado, os
 * cheques de cada depósito logo abaixo dele; no fim, o total geral.
 */
use App\Controllers\Financial\Check_deposits as C;

$totalGeral = 0.0;
$qtdCheques = 0;
?>
<?php if (!$depositos): ?>
    <p class="vazio">Nenhum depósito com os filtros escolhidos.</p>
<?php else: ?>
    <table class="lista">
        <thead>
            <tr>
                <th style="width:6%">Cód.</th>
                <th style="width:8%">Depósito</th>
                <th style="width:8%">Cadastro</th>
                <th style="width:9%">Situação</th>
                <th>Conta / empresa</th>
                <th style="width:26%">Plano financeiro / histórico</th>
                <th class="direita" style="width:7%">Cheques</th>
                <th class="direita" style="width:11%">Valor</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($depositos as $d): $totalGeral += (float) $d->valor_total; $qtdCheques += (int) $d->cheques; ?>
                <tr>
                    <td class="num"><?= (int) $d->codigo ?></td>
                    <td class="num"><?= C::data($d->data_deposito ?? null) ?></td>
                    <td class="num"><?= C::data($d->data_cadastro ?? null) ?></td>
                    <td><?= esc(C::SITUACOES[$d->situacao] ?? $d->situacao) ?></td>
                    <td><?= esc($d->conta . ' - ' . ($d->conta_nome ?? '')) ?><?php if (!empty($d->empresa)): ?><div class="sub"><?= esc($d->empresa) ?></div><?php endif ?></td>
                    <td><?= esc($d->plano_texto ?? '') ?: '—' ?><?php if (!empty($d->historico)): ?><div class="sub"><?= esc(mb_strimwidth((string) $d->historico, 0, 160, '…')) ?></div><?php endif ?></td>
                    <td class="direita num"><?= (int) $d->cheques ?></td>
                    <td class="direita num"><?= C::moeda($d->valor_total) ?></td>
                </tr>
                <?php if ($detalhado && !empty($d->cheques_lista)): ?>
                    <tr>
                        <td></td>
                        <td colspan="7">
                            <table class="lista" style="margin:2px 0 6px">
                                <thead>
                                    <tr>
                                        <th style="width:10%">Nº cheque</th>
                                        <th style="width:18%">Banco / agência / conta</th>
                                        <th>Cliente / emitente</th>
                                        <th style="width:10%">Vencimento</th>
                                        <th style="width:14%">Situação</th>
                                        <th class="direita" style="width:12%">Valor</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <?php foreach ($d->cheques_lista as $c): ?>
                                        <tr>
                                            <td class="num"><?= esc($c->numero) ?></td>
                                            <td><?= esc(implode(' / ', array_filter([$c->banco ?? '', $c->agencia ?? '', $c->conta ?? '']))) ?></td>
                                            <td><?= esc($c->cliente_nome ?? '') ?: '—' ?><?php if (!empty($c->emitente) && $c->emitente !== ($c->cliente_nome ?? '')): ?><div class="sub">Emitente: <?= esc($c->emitente) ?></div><?php endif ?></td>
                                            <td class="num"><?= C::data($c->vencimento ?? null) ?></td>
                                            <td><?= esc($c->situacao_texto ?? $c->situacao) ?><?php if (!empty($c->lancamento) && !empty($c->lancamento->conciliado)): ?><div class="sub">crédito conciliado</div><?php endif ?></td>
                                            <td class="direita num"><?= C::moeda($c->valor) ?></td>
                                        </tr>
                                    <?php endforeach ?>
                                </tbody>
                            </table>
                        </td>
                    </tr>
                <?php endif ?>
            <?php endforeach ?>
            <tr class="total">
                <td colspan="6"><?= count($depositos) ?> depósito(s)</td>
                <td class="direita num"><?= $qtdCheques ?></td>
                <td class="direita num"><?= C::moeda($totalGeral) ?></td>
            </tr>
        </tbody>
    </table>
    <h2 class="secao">Total geral</h2>
    <table class="dados">
        <tr><td class="rotulo">Depósitos</td><td><?= count($depositos) ?></td></tr>
        <tr><td class="rotulo">Cheques</td><td><?= $qtdCheques ?></td></tr>
        <tr><td class="rotulo"><strong>Valor</strong></td><td><strong><?= C::moeda($totalGeral) ?></strong></td></tr>
    </table>
<?php endif ?>
