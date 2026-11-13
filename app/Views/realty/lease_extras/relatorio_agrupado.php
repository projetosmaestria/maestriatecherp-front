<?php
/*
 * Corpo do relatório agrupado de lançamentos extras da locação (Lease_extras::relatorioAgrupado), como o
 * relatorioExtraLocacao.fr3 do desktop: um bloco por grupo (imóvel ou serviço; um só sem agrupar) com os lançamentos,
 * o subtotal do grupo e, no fim, os totais de cobranças e de descontos separados. $grupos: rótulo => [linhas da API].
 */
use App\Controllers\Realty\Lease_extras as X;

$geral = ['qtd' => 0, 'C' => 0.0, 'D' => 0.0];
$colunas = 9 - ($agrupar === 'imovel' ? 1 : 0) - ($agrupar === 'servico' ? 1 : 0);
?>
<?php if (!$grupos): ?>
    <p class="vazio">Nenhum lançamento com os filtros escolhidos (os cancelados não entram neste relatório).</p>
<?php endif ?>
<?php foreach ($grupos as $rotulo => $lancamentos): $sub = ['C' => 0.0, 'D' => 0.0]; ?>
    <?php if ($agrupar !== ''): ?>
        <h2 class="secao"><?= $agrupar === 'imovel' ? 'Imóvel ' : 'Serviço ' ?><?= esc($rotulo) ?></h2>
    <?php endif ?>
    <table class="lista">
        <thead>
            <tr>
                <th style="width:8%">Vencimento</th>
                <th style="width:6%" class="direita">Locação</th>
                <th>Locatário</th>
                <?php if ($agrupar !== 'imovel'): ?><th style="width:12%">Imóvel</th><?php endif ?>
                <?php if ($agrupar !== 'servico'): ?><th style="width:20%">Serviço</th><?php endif ?>
                <th style="width:5%" class="direita">Parc.</th>
                <th style="width:8%">C/D</th>
                <th style="width:9%">Situação</th>
                <th style="width:7%">Repassar</th>
                <th style="width:10%" class="direita">Valor</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($lancamentos as $r): $sub[$r->deb_cre === 'C' ? 'C' : 'D'] += (float) $r->valor; ?>
                <tr>
                    <td class="num"><?= X::data($r->vencimento) ?></td>
                    <td class="num direita"><?= esc($r->locacao) ?></td>
                    <td><?= esc($r->locatario . ' - ' . X::locatario($r)) ?></td>
                    <?php if ($agrupar !== 'imovel'): ?><td><?= esc(sprintf('%04d / %s', (int) $r->imovel, $r->imovel_nome ?: 'Imóvel ' . $r->imovel)) ?></td><?php endif ?>
                    <?php if ($agrupar !== 'servico'): ?><td><?= esc($r->servico . ' - ' . trim((string) $r->servico_nome)) ?></td><?php endif ?>
                    <td class="num direita"><?= (int) $r->parcela ?></td>
                    <td><?= esc(X::DEB_CRE[$r->deb_cre] ?? '') ?></td>
                    <td><?= esc(X::SITUACOES[$r->situacao] ?? $r->situacao) ?></td>
                    <td><?= $r->repassar === 'S' ? 'Sim' : 'Não' ?></td>
                    <td class="num direita<?= $r->deb_cre === 'C' ? '' : ' desconto' ?>"><?= $r->deb_cre === 'C' ? '' : '− ' ?><?= X::moeda($r->valor) ?></td>
                </tr>
            <?php endforeach ?>
            <?php $geral['qtd'] += count($lancamentos); $geral['C'] += $sub['C']; $geral['D'] += $sub['D']; ?>
            <tr class="total">
                <td colspan="<?= $colunas ?>">
                    <?= count($lancamentos) ?> lançamento(s) · Cobranças: R$ <?= X::moeda($sub['C']) ?> · Descontos: R$ <?= X::moeda($sub['D']) ?>
                </td>
                <td></td>
            </tr>
        </tbody>
    </table>
<?php endforeach ?>
<?php if ($grupos): ?>
    <h2 class="secao">Totais</h2>
    <table class="dados">
        <tr><td class="rotulo">Lançamentos</td><td class="direita"><?= $geral['qtd'] ?></td></tr>
        <tr><td class="rotulo">Cobranças (somam ao aluguel)</td><td class="direita num">R$ <?= X::moeda($geral['C']) ?></td></tr>
        <tr><td class="rotulo">Descontos (abatem do aluguel)</td><td class="direita num desconto">R$ <?= X::moeda($geral['D']) ?></td></tr>
    </table>
<?php endif ?>
