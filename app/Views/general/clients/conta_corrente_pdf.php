<?php
/**
 * Corpo do PDF da conta corrente do cliente (Clients::contaCorrente), dentro do modelo includes/relatorio_pdf.php.
 * Variáveis: $d (resposta de GET /cliente/:id/conta_corrente), $nota (fn série - número), $data (fn AAAA-MM-DD → dd/mm/aaaa).
 */
$moeda = fn($v) => number_format((float) $v, 2, ',', '.');
$qtd = fn($v) => rtrim(rtrim(number_format((float) $v, 3, ',', '.'), '0'), ',');
$itens = !empty($d->filtros->itens);
$agrupado = (float) $d->totais->agrupado > 0;
$colunas = 9 + ($agrupado ? 1 : 0);
?>
<style>
    table.cc { width: 100%; border-collapse: collapse; }
    table.cc th { background: #3d5170; color: #fff; font-size: 7pt; text-transform: uppercase; letter-spacing: .3px; text-align: left; padding: 5px 6px; }
    table.cc td { padding: 4px 6px; border-bottom: 1px solid #dde2e8; vertical-align: top; }
    table.cc thead { display: table-header-group; }
    table.cc tr { page-break-inside: avoid; }
    table.cc .d { text-align: right; white-space: nowrap; }
    table.cc tr.nota td { background: <?= $itens ? '#eef2f7' : 'transparent' ?>; }
    table.cc tr.item td { font-size: 7pt; color: #374151; border-bottom: 1px dotted #e5e7eb; }
    table.cc tr.item td.desc { padding-left: 18px; }
    table.cc tr.total td { font-weight: bold; border-top: 2px solid #3d5170; background: #f3f6fa; }
    .aviso-cc { margin-top: 8px; font-size: 7pt; color: #6b7280; }
</style>
<table class="cc">
    <thead>
        <tr>
            <th style="width: 6%">Empresa</th>
            <th style="width: 11%">Nota</th>
            <th style="width: 8%">Emissão</th>
            <th>Transação</th>
            <th class="d" style="width: 10%">R$ Produtos</th>
            <th class="d" style="width: 10%">R$ Total da nota</th>
            <th class="d" style="width: 10%">R$ Recebido</th>
            <th class="d" style="width: 10%">R$ A receber</th>
            <th class="d" style="width: 9%">R$ Vencido</th>
            <?php if ($agrupado): ?><th class="d" style="width: 9%">R$ Agrupado</th><?php endif ?>
        </tr>
    </thead>
    <tbody>
        <?php foreach ($d->notas as $n): ?>
            <tr class="nota">
                <td><?= sprintf('%02d', $n->filial) ?></td>
                <td><?= esc($nota($n)) ?></td>
                <td><?= $data($n->emissao) ?></td>
                <td><?= esc($n->transacao) ?><?php if (!$n->titulos): ?><div class="sub">sem títulos no contas a receber</div><?php endif ?></td>
                <td class="d"><?= $moeda($n->total_produtos) ?></td>
                <td class="d"><?= $moeda($n->total_nf) ?></td>
                <td class="d"><?= $moeda($n->recebido) ?></td>
                <td class="d"><?= $moeda($n->a_receber) ?></td>
                <td class="d"><?= $moeda($n->vencido) ?></td>
                <?php if ($agrupado): ?><td class="d"><?= $moeda($n->agrupado) ?></td><?php endif ?>
            </tr>
            <?php if ($itens): ?>
                <?php foreach ($n->itens as $i): ?>
                    <tr class="item">
                        <td></td>
                        <td colspan="3" class="desc"><?= esc($i->codigo . ' - ' . $i->descricao) ?></td>
                        <td class="d"><?= $qtd($i->quantidade) ?> <?= esc($i->unidade) ?> × <?= $moeda($i->unitario) ?></td>
                        <td class="d"><?= $moeda($i->total) ?></td>
                        <td colspan="<?= $colunas - 6 ?>"></td>
                    </tr>
                <?php endforeach ?>
                <?php if (empty($n->itens)): ?>
                    <tr class="item"><td></td><td colspan="<?= $colunas - 1 ?>" class="desc">Nota sem itens de produto ou serviço.</td></tr>
                <?php endif ?>
            <?php endif ?>
        <?php endforeach ?>
        <?php if (empty($d->notas)): ?>
            <tr><td colspan="<?= $colunas ?>" style="text-align:center; padding: 16px">Nenhuma nota do cliente com os filtros aplicados.</td></tr>
        <?php else: ?>
            <tr class="total">
                <td colspan="4">Total de notas: <?= count($d->notas) ?></td>
                <td class="d"><?= $moeda($d->totais->total_produtos) ?></td>
                <td class="d"><?= $moeda($d->totais->total_nf) ?></td>
                <td class="d"><?= $moeda($d->totais->recebido) ?></td>
                <td class="d"><?= $moeda($d->totais->a_receber) ?></td>
                <td class="d"><?= $moeda($d->totais->vencido) ?></td>
                <?php if ($agrupado): ?><td class="d"><?= $moeda($d->totais->agrupado) ?></td><?php endif ?>
            </tr>
        <?php endif ?>
    </tbody>
</table>
<div class="aviso-cc">
    Notas de saída do cliente, sem as canceladas. Recebido e a receber pelo valor dos títulos de cada nota; o vencido faz parte do a receber.
    <?php if ($agrupado): ?>Agrupado: títulos da nota que foram agrupados num novo título (o saldo segue nele).<?php endif ?>
</div>
