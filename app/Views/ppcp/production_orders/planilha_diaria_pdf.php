<?php
/*
 * Corpo do PDF "Planilha diária de controle" (ProductionOrders::planilhaDiaria), dentro de includes/relatorio_pdf.
 * Variáveis: $linhas (uma por pedido da ordem), $ordens, $unidades (totais, cada ordem uma vez) e as formatações
 * $quantidade e $data; $outraData (campo e rótulo) quando o período não é pelo início. Colunas do relatorioPlanilhaDiariaPCP do desktop ("Dealer" é a marca do produto).
 */
?>
<?php foreach ($linhas ? array_chunk($linhas, 100) : [[]] as $bloco): // tabelas de até 100 linhas por causa da memória do Dompdf ?>
<table class="lista">
    <thead>
        <tr>
            <th style="width: 13%">Cliente</th>
            <th style="width: 9%">Marca</th>
            <th style="width: 5%">Pedido</th>
            <th style="width: 5%">Id. interna</th>
            <th style="width: 5%">Ordem</th>
            <th style="width: 21%">Produto</th>
            <th style="width: 8%">Referência</th>
            <th style="width: 4%">Unid.</th>
            <th style="width: 5%" class="direita">Qtde.</th>
            <th style="width: 18%">Célula</th>
            <th style="width: 7%">Início</th>
        </tr>
    </thead>
    <tbody>
        <?php foreach ($bloco as $r): ?>
            <tr>
                <td><?= esc($r->cliente ?? '') ?></td>
                <td><?= esc($r->marca ?? '') ?></td>
                <td class="num"><?= esc($r->pedido ?? '') ?></td>
                <td class="num"><?= esc($r->id_interna ?? '') ?></td>
                <td class="num"><?= esc($r->codigo) ?></td>
                <td><?= esc($r->produto . ' - ' . ($r->produto_descricao ?? '')) ?></td>
                <td><?= esc($r->referencia ?? '') ?></td>
                <td><?= esc($r->unidade ?? '') ?></td>
                <td class="direita num"><?= esc($quantidade($r->quantidade)) ?></td>
                <td><?= esc($r->celula ?? '') ?></td>
                <td class="num"><?= esc($data($r->inicio ?? '')) ?><?php if ($outraData): ?><div class="sub"><?= esc($outraData['rotulo'] . ' ' . $data($r->{$outraData['campo']} ?? '')) ?></div><?php endif ?></td>
            </tr>
        <?php endforeach ?>
        <?php if (!$linhas): ?>
            <tr><td colspan="11" style="text-align: center; padding: 16px">Nenhuma ordem encontrada no período com os filtros aplicados.</td></tr>
        <?php endif ?>
    </tbody>
</table>
<?php endforeach ?>

<?php if ($linhas): ?>
<table class="lista" style="width: 40%; margin-top: 12px; page-break-inside: avoid">
    <thead><tr><th>Totais</th><th class="direita">Quantidade</th></tr></thead>
    <tbody>
        <tr><td>Total de produções</td><td class="direita"><?= number_format($ordens, 0, ',', '.') ?></td></tr>
        <?php foreach ($unidades as $u): ?>
            <tr><td><strong>A produzir (<?= esc($u->unidade ?: 'sem unidade') ?>)</strong></td><td class="direita"><strong><?= esc($quantidade($u->quantidade)) ?></strong></td></tr>
        <?php endforeach ?>
    </tbody>
</table>
<?php if (count($linhas) > $ordens): ?>
    <div class="sub" style="margin-top: 4px">Ordem com mais de um pedido aparece em mais de uma linha e conta uma vez nos totais.</div>
<?php endif ?>
<?php endif ?>
