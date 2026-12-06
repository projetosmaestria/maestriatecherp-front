<?php
/*
 * Corpo do "Visualizar..." dos descontos de cheques (Check_discounts::relatorio, ImprimeCheques do desktop): para cada
 * desconto, os dados, os cheques com vencimento, dias, % e juros, os cheques de entrada e o resumo (prazo médio, taxa
 * mensal, IOF, tarifas, líquido e valor em dinheiro).
 */
use App\Controllers\Financial\Check_discounts as C;
?>
<?php if (!$descontos): ?>
    <p class="vazio">Nenhum desconto com os filtros escolhidos.</p>
<?php else: ?>
    <?php foreach ($descontos as $i => $d): $t = $d->totais; ?>
        <h2 class="secao" <?= $i ? 'style="margin-top:18px"' : '' ?>>Desconto nº <?= (int) $d->codigo ?> · <?= esc(C::SITUACOES[$d->situacao] ?? $d->situacao) ?></h2>
        <table class="dados">
            <tr>
                <td class="rotulo">Data do desconto</td><td><?= C::data($d->data_desconto ?? null) ?></td>
                <td class="rotulo">Efetivação</td><td><?= C::data($d->data_efetivacao ?? null) ?: '—' ?></td>
            </tr>
            <tr>
                <td class="rotulo">Conta</td><td><?= esc($d->conta . ' - ' . ($d->conta_nome ?? '')) ?></td>
                <td class="rotulo">Fornecedor</td><td><?= esc($d->fornecedor_nome ?: '—') ?></td>
            </tr>
            <tr>
                <td class="rotulo">Empresa</td><td><?= esc($d->empresa ?? '') ?></td>
                <td class="rotulo">Histórico</td><td><?= esc($d->historico ?? '') ?: '—' ?></td>
            </tr>
        </table>
        <table class="lista">
            <thead>
                <tr>
                    <th style="width:10%">Nº cheque</th>
                    <th style="width:17%">Banco / agência / conta</th>
                    <th>Cliente / emitente</th>
                    <th style="width:10%">Vencimento</th>
                    <th class="direita" style="width:6%">Dias</th>
                    <th class="direita" style="width:12%">Valor</th>
                    <th class="direita" style="width:7%">%</th>
                    <th class="direita" style="width:10%">Juros</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($d->cheques_lista as $c): ?>
                    <tr>
                        <td class="num"><?= esc($c->numero) ?><?php if (!empty($c->cancelado)): ?><div class="sub">desconto cancelado em <?= C::data($c->data_cancel) ?></div><?php endif ?></td>
                        <td><?= esc(implode(' / ', array_filter([$c->banco ?? '', $c->agencia ?? '', $c->conta ?? '']))) ?></td>
                        <td><?= esc($c->cliente_nome ?? '') ?: '—' ?><?php if (!empty($c->emitente) && $c->emitente !== ($c->cliente_nome ?? '')): ?><div class="sub">Emitente: <?= esc($c->emitente) ?></div><?php endif ?></td>
                        <td class="num"><?= C::data($c->vencimento ?? null) ?></td>
                        <td class="direita num"><?= (int) $c->dias ?></td>
                        <td class="direita num"><?= C::moeda($c->valor) ?></td>
                        <td class="direita num"><?= C::numero($c->percentual, 2) ?></td>
                        <td class="direita num"><?= C::moeda($c->valor_juros) ?></td>
                    </tr>
                <?php endforeach ?>
                <tr class="total">
                    <td colspan="4"><?= count($d->cheques_lista) ?> cheque(s)</td>
                    <td class="direita num"><?= C::numero($t->prazo_medio, 0) ?></td>
                    <td class="direita num"><?= C::moeda($t->cheques) ?></td>
                    <td class="direita num"><?= C::numero($t->percentual_juros, 2) ?></td>
                    <td class="direita num"><?= C::moeda($t->juros) ?></td>
                </tr>
            </tbody>
        </table>
        <?php if (!empty($d->entradas)): ?>
            <table class="lista" style="margin-top:6px">
                <thead>
                    <tr>
                        <th style="width:10%">Cheque de entrada</th>
                        <th style="width:22%">Banco / agência / conta</th>
                        <th>Emitente</th>
                        <th style="width:12%">Vencimento</th>
                        <th class="direita" style="width:14%">Valor</th>
                    </tr>
                </thead>
                <tbody>
                    <?php foreach ($d->entradas as $e): ?>
                        <tr>
                            <td class="num"><?= esc($e->numero) ?></td>
                            <td><?= esc(implode(' / ', array_filter([$e->banco ?? '', $e->agencia ?? '', $e->conta ?? '']))) ?></td>
                            <td><?= esc($e->emitente ?? '') ?></td>
                            <td class="num"><?= C::data($e->vencimento ?? null) ?></td>
                            <td class="direita num"><?= C::moeda($e->valor) ?></td>
                        </tr>
                    <?php endforeach ?>
                </tbody>
            </table>
        <?php endif ?>
        <table class="saldos" style="margin-top:6px">
            <tr>
                <td><small>Prazo médio</small><strong><?= C::numero($t->prazo_medio, 2) ?> dias</strong></td>
                <td><small>Taxa mensal</small><strong><?= C::numero($t->taxa_mensal, 4) ?>%</strong></td>
                <td><small>Juros</small><strong><?= C::moeda($t->juros) ?></strong></td>
                <td><small>IOF + outras tarifas</small><strong><?= C::moeda($t->iof) ?> + <?= C::moeda($t->tarifas) ?></strong></td>
            </tr>
            <tr>
                <td><small>Total dos cheques</small><strong><?= C::moeda($t->cheques) ?></strong></td>
                <td><small>Líquido (cheques − juros e tarifas)</small><strong><?= C::moeda($t->liquido) ?></strong></td>
                <td><small>Cheques de entrada</small><strong><?= C::moeda($t->entrada) ?></strong></td>
                <td><small>Valor em dinheiro</small><strong><?= C::moeda($t->dinheiro) ?></strong></td>
            </tr>
        </table>
    <?php endforeach ?>
<?php endif ?>
