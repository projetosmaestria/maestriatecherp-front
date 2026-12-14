<?php
/*
 * Corpo do PDF da taxa de inadimplência (dentro do modelo includes/relatorio_pdf.php, em paisagem): um mês por linha,
 * com o faturamento de cada empresa, o faturamento e o vencido dos 12 meses, a taxa, o vencido total e o índice.
 */
$v = fn($n) => $n === null ? '' : number_format((float) $n, 2, ',', '.');
$p = fn($n) => $n === null ? '—' : number_format((float) $n, 2, ',', '.') . '%';
$empresas = $dados->empresas ?? [];
?>
<table class="taxa">
    <thead>
        <tr>
            <th>Mês</th>
            <?php foreach ($empresas as $e): ?>
                <th><?= esc(mb_strimwidth($e->filial . ' - ' . $e->nome, 0, 24, '…')) ?></th>
            <?php endforeach; ?>
            <?php if (count($empresas) > 1): ?><th>Faturamento</th><?php endif; ?>
            <th>Faturamento 12 meses</th>
            <th>Vencido 12 meses</th>
            <th>Taxa</th>
            <th>Vencido total</th>
            <th>Vencido ÷ média</th>
        </tr>
    </thead>
    <tbody>
        <?php foreach ($dados->linhas as $l): ?>
            <tr>
                <td><?= esc($l->rotulo) ?><?= !empty($l->provisorio) ? ' <span class="prov">*</span>' : '' ?></td>
                <?php foreach ($empresas as $e): ?>
                    <td><?= $v($l->faturamento_empresas->{$e->filial} ?? 0) ?></td>
                <?php endforeach; ?>
                <?php if (count($empresas) > 1): ?><td><?= $v($l->faturamento) ?></td><?php endif; ?>
                <td><?= $v($l->faturamento_12m) ?></td>
                <td><?= $v($l->vencido_12m) ?></td>
                <td class="taxa"><?= $p($l->taxa) ?></td>
                <td><?= $v($l->vencido_total) ?></td>
                <td><?= $p($l->indice) ?></td>
            </tr>
        <?php endforeach; ?>
    </tbody>
</table>
<div class="nota">
    Faturamento: lançamentos a débito nas contas do faturamento de cada empresa, pela competência do lote. Faturamento e vencido de 12 meses: os 12 meses que terminam no mês da linha.
    Vencido: títulos a receber vencidos e sem pagamento no fim do mês (o pago depois conta como vencido naquele mês). Taxa = vencido 12 meses ÷ faturamento 12 meses.
    Vencido ÷ média = vencido total ÷ faturamento médio de um mês dos 12 meses.
    <?php if (!empty($dados->provisorio)): ?>* Mês não encerrado em alguma das empresas: valor provisório.<?php endif; ?>
    <?php foreach ($dados->avisos ?? [] as $aviso): ?><br><?= esc($aviso) ?><?php endforeach; ?>
    <br>Contas do faturamento:
    <?= esc(implode('; ', array_map(fn($e) => $e->filial . ' - ' . $e->nome . ': ' . (count($e->contas) ? implode(', ', array_map(fn($c) => trim(($c->cod_contabil ?? '') . ' ' . $c->nome), $e->contas)) : 'nenhuma'), $empresas))) ?>.
</div>
