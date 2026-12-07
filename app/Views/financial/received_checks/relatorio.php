<?php
/*
 * Corpo do relatório de cheques recebidos (Received_checks::relatorio): um bloco por grupo com os cheques e o subtotal;
 * no detalhado, os títulos recebidos (origem) e pagos (destino) com cada cheque logo abaixo dele.
 * $grupos: rótulo => [linhas da API] (rótulo vazio quando sem agrupamento).
 */
use App\Controllers\Financial\Received_checks as C;

$totalGeral = 0.0;
$qtdGeral = 0;
$colunas = 8 - ($agrupar === 'cliente' ? 1 : 0) - ($agrupar === 'situacao' ? 1 : 0);
?>
<?php if (!$grupos): ?>
    <p class="vazio">Nenhum cheque com os filtros escolhidos.</p>
<?php endif ?>
<?php foreach ($grupos as $rotulo => $cheques): $subtotal = 0.0; ?>
    <?php if ($rotulo !== ''): ?><h2 class="secao"><?= esc($rotulo) ?></h2><?php endif ?>
    <table class="lista">
        <thead>
            <tr>
                <th style="width:8%">Número</th>
                <th style="width:15%">Banco / agência / conta</th>
                <?php if ($agrupar !== 'cliente'): ?><th>Cliente / emitente</th><?php endif ?>
                <th style="width:8%">Cadastro</th>
                <th style="width:8%">Vencimento</th>
                <th style="width:8%">Baixa</th>
                <?php if ($agrupar !== 'situacao'): ?><th style="width:16%">Situação / destino</th><?php endif ?>
                <th class="direita" style="width:10%">Valor</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($cheques as $c): $subtotal += (float) $c->valor; ?>
                <tr>
                    <td class="num"><?= esc($c->numero) ?></td>
                    <td><?= esc($c->banco ?? '') ?><div class="sub">Ag. <?= esc($c->agencia ?? '') ?> · C/C <?= esc($c->conta ?? '') ?></div></td>
                    <?php if ($agrupar !== 'cliente'): ?>
                        <td><?= esc($c->cliente_nome ?? '') ?: '—' ?><?php if (!empty($c->emitente)): ?><div class="sub">Emitente: <?= esc($c->emitente) ?></div><?php endif ?></td>
                    <?php endif ?>
                    <td class="num"><?= C::data($c->cadastro ?? null) ?></td>
                    <td class="num"><?= C::data($c->vencimento ?? null) ?></td>
                    <td class="num"><?= C::data($c->baixa ?? null) ?></td>
                    <?php if ($agrupar !== 'situacao'): ?>
                        <td><?= esc(C::SITUACOES[$c->situacao] ?? $c->situacao) ?>
                            <?php if (!empty($c->destino) || !empty($c->alinea)): ?><div class="sub"><?= esc(trim(($c->destino ?? '') . (!empty($c->alinea) ? ' · alínea ' . str_pad((string) $c->alinea, 2, '0', STR_PAD_LEFT) : ''), ' ·')) ?></div><?php endif ?>
                        </td>
                    <?php endif ?>
                    <td class="direita num"><?= C::moeda($c->valor) ?></td>
                </tr>
                <?php if ($detalhado && !empty($c->titulos)): ?>
                    <tr>
                        <td></td>
                        <td colspan="<?= $colunas - 1 ?>">
                            <div class="sub">
                                <?php foreach ($c->titulos as $t): ?>
                                    <?= $t->tipo === 'R' ? 'Recebido do título' : 'Pagou o título' ?> <?= esc($t->documento ?: $t->titulo) ?> · <?= esc($t->pessoa) ?>
                                    · venc. <?= C::data($t->vencimento ?? null) ?> · <?= C::moeda($t->valor_pago ?: $t->valor) ?><br>
                                <?php endforeach ?>
                            </div>
                        </td>
                    </tr>
                <?php endif ?>
            <?php endforeach ?>
            <?php $totalGeral += $subtotal; $qtdGeral += count($cheques); ?>
            <tr class="total">
                <td colspan="<?= $colunas - 1 ?>"><?= count($cheques) ?> cheque(s)</td>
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
