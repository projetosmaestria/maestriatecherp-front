<?php
/*
 * Corpo do PDF "Ordens de produção por período" (ProductionOrders::relatorioPeriodo), dentro de includes/relatorio_pdf.
 * Variáveis: $ordens, $encerradas, $porUnidade (unidade => quantidade) e as formatações $situacao, $quantidade, $dataHora.
 */
$total = count($ordens);
?>
<?php foreach ($ordens ? array_chunk($ordens, 100) : [[]] as $bloco): // tabelas de até 100 linhas por causa da memória do Dompdf ?>
<table class="lista">
    <thead>
        <tr>
            <th style="width: 6%">Ordem</th>
            <th style="width: 8%">Início</th>
            <th style="width: 8%">Previsão</th>
            <th style="width: 8%">Término</th>
            <th style="width: 11%">Situação</th>
            <th style="width: 8%" class="direita">A produzir</th>
            <th style="width: 22%">Produto</th>
            <th style="width: 7%">Pedido</th>
            <th style="width: 12%">Cliente</th>
            <th style="width: 10%">Vendedor</th>
        </tr>
    </thead>
    <tbody>
        <?php foreach ($bloco as $r): ?>
            <tr>
                <td class="num"><?= esc($r->codigo) ?><?php if (!empty($r->cod_producao) && ltrim(trim($r->cod_producao), '0') !== (string) $r->codigo): ?><div class="sub">Prod. <?= esc($r->cod_producao) ?></div><?php endif ?></td>
                <td><?= esc($dataHora($r->inicio ?? '')) ?></td>
                <td><?= esc($dataHora($r->previsao ?? '')) ?></td>
                <td><?= esc($dataHora($r->termino ?? '')) ?></td>
                <td><?= esc($situacao($r)) ?></td>
                <td class="direita"><?= esc(trim($quantidade($r->quantidade) . ' ' . ($r->unidade ?? ''))) ?></td>
                <td><?= esc($r->produto_descricao ?? '') ?><div class="sub">Cód. <?= esc($r->produto) ?></div></td>
                <td><?= esc($r->col_pedidos ?? '') ?></td>
                <td><?= esc($r->col_clientes ?? '') ?></td>
                <td><?= esc($r->col_vendedores ?? '') ?></td>
            </tr>
        <?php endforeach ?>
        <?php if (!$total): ?>
            <tr><td colspan="10" style="text-align: center; padding: 16px">Nenhuma ordem encontrada com os filtros aplicados.</td></tr>
        <?php endif ?>
    </tbody>
</table>
<?php endforeach ?>

<?php if ($total): ?>
<table class="lista" style="width: 45%; margin-top: 12px; page-break-inside: avoid">
    <thead><tr><th>Totais</th><th class="direita">Quantidade</th></tr></thead>
    <tbody>
        <tr><td>Ordens de produção</td><td class="direita"><?= number_format($total, 0, ',', '.') ?></td></tr>
        <tr><td>Abertas</td><td class="direita"><?= number_format($total - $encerradas, 0, ',', '.') ?></td></tr>
        <tr><td>Encerradas</td><td class="direita"><?= number_format($encerradas, 0, ',', '.') ?></td></tr>
        <?php foreach ($porUnidade as $unidade => $soma): ?>
            <tr><td><strong>A produzir (<?= esc($unidade) ?>)</strong></td><td class="direita"><strong><?= esc($quantidade($soma)) ?></strong></td></tr>
        <?php endforeach ?>
    </tbody>
</table>
<?php endif ?>
