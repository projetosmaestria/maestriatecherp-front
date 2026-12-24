<?php
/*
 * Relatório em PDF do Faturamento detalhado (corpo do modelo includes/relatorio_pdf), no modelo do relatório do desktop:
 * uma linha por nota com os impostos logo abaixo e, no fim, os totais de entradas, saídas e geral, sem as canceladas.
 * Variáveis: $notas, $totais, $valores (chave => rótulo).
 */
$moeda = fn($v) => number_format((float) $v, 2, ',', '.');
$abaixo = array_diff_key($valores, array_flip(['produtos', 'servicos', 'desconto', 'total']));
// Tabelas de até 100 notas: o Dompdf consome muita memória numa tabela única com milhares de linhas
$blocos = $notas ? array_chunk($notas, 100) : [[]];
?>
<?php foreach ($blocos as $bloco): ?>
<table class="lista">
    <thead>
        <tr>
            <th style="width: 9%">Nota</th>
            <th style="width: 7%">Data</th>
            <th style="width: 13%">Transação</th>
            <th style="width: 6%">CFOP</th>
            <th style="width: 29%">Cliente / fornecedor</th>
            <th style="width: 9%" class="direita">Produtos</th>
            <th style="width: 9%" class="direita">Serviços</th>
            <th style="width: 8%" class="direita">Desconto</th>
            <th style="width: 10%" class="direita">Total</th>
        </tr>
    </thead>
    <tbody>
        <?php foreach ($bloco as $n): ?>
        <?php
        $cancelada = $n->cancelada === 'S' ? ' cancelada' : '';
        // Só os valores que a nota tem
        $impostos = array_filter($abaixo, fn($k) => (float) ($n->$k ?? 0) !== 0.0, ARRAY_FILTER_USE_KEY);
        ?>
        <tr class="nota<?= $cancelada ?>">
            <td class="num"><strong><?= esc($n->numero) ?></strong><?= $n->serie !== '' ? '-' . esc($n->serie) : '' ?><?= $cancelada ? '<div class="sub">CANCELADA</div>' : '' ?></td>
            <td class="num"><?= $n->data ? date('d/m/Y', strtotime($n->data)) : '' ?></td>
            <td><?= $n->operacao === 'E' ? 'Entrada' : 'Saída' ?><div class="sub"><?= esc($n->tipo_nome) ?></div></td>
            <td class="num"><?= esc($n->cfop) ?></td>
            <td><?= esc($n->nome) ?><div class="sub"><?= esc($n->documento) ?></div></td>
            <?php foreach (['produtos', 'servicos', 'desconto', 'total'] as $k): ?>
            <td class="valor"><?= $k === 'total' ? '<strong>' . $moeda($n->$k) . '</strong>' : $moeda($n->$k) ?></td>
            <?php endforeach ?>
        </tr>
        <tr class="impostos<?= $cancelada ?>">
            <td colspan="9">
                <?= $impostos ? implode(' &nbsp;·&nbsp; ', array_map(fn($k, $rotulo) => '<span>' . esc($rotulo) . ': ' . $moeda($n->$k) . '</span>', array_keys($impostos), $impostos)) : 'Sem impostos nem despesas' ?>
                <?php foreach ($n->divergencias as $d): ?>
                <div class="aviso"><?= esc($d->rotulo) ?> diferente: itens <?= $moeda($d->itens) ?>, nota <?= $moeda($d->nota) ?></div>
                <?php endforeach ?>
            </td>
        </tr>
        <?php endforeach ?>
        <?php if (!$bloco): ?>
        <tr><td colspan="9" style="text-align:center; padding: 16px">Nenhuma nota encontrada com os filtros aplicados.</td></tr>
        <?php endif ?>
    </tbody>
</table>
<?php endforeach ?>

<?php if ($notas): ?>
<h2 class="secao">Totais<?= $totais->geral->canceladas ? ', sem ' . ($totais->geral->canceladas == 1 ? 'a nota cancelada' : 'as ' . (int) $totais->geral->canceladas . ' notas canceladas') : '' ?></h2>
<table class="lista">
    <thead><tr><th style="width: 40%"></th><th class="direita">Entradas</th><th class="direita">Saídas</th><th class="direita">Geral</th></tr></thead>
    <tbody>
        <tr><td>Quantidade de notas</td><?php foreach (['entradas', 'saidas', 'geral'] as $g): ?><td class="valor"><?= number_format($totais->$g->notas - $totais->$g->canceladas, 0, ',', '.') ?></td><?php endforeach ?></tr>
        <?php foreach ($valores as $k => $rotulo): ?>
        <?php if (isset($abaixo[$k]) && (float) $totais->geral->$k === 0.0) continue; // só os impostos e despesas que o período tem ?>
        <tr><td><?= esc($rotulo) ?></td><?php foreach (['entradas', 'saidas', 'geral'] as $g): ?><td class="valor"><?= $moeda($totais->$g->$k) ?></td><?php endforeach ?></tr>
        <?php endforeach ?>
    </tbody>
</table>
<?php endif ?>
