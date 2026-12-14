<?php
/**
 * Corpo do relatório em PDF da Apuração do PIS/PASEP e da COFINS (dentro de includes/relatorio_pdf): os itens de
 * cada grupo (CST ou CFOP) com o subtotal, depois o resumo por grupo e o total geral. Tabelas de até 100 linhas
 * (o Dompdf consome muita memória numa tabela única grande).
 *
 * Variáveis: $resumo (resposta de GET /contabil_apuracao_pis_cofins), $itens (todos os itens, cada um com a chave do
 * seu grupo), $comItens, $maxItens, e as funções $grupo, $chaveItem, $valor, $aliquota, $data.
 */
$t = $resumo->totais;
$porGrupo = [];
foreach ($itens as $i) {
    $porGrupo[$chaveItem($i)][] = $i;
}
$cabecalhoItens = '<thead><tr><th style="width:7%">Emissão</th><th style="width:7%">Nota/série</th><th style="width:4%">Mod.</th>'
    . '<th style="width:25%">Produto</th><th style="width:8%">NCM</th><th style="width:5%">CFOP</th><th style="width:5%">CST</th>'
    . '<th class="direita" style="width:8%">Total</th><th class="direita" style="width:8%">Base PIS</th><th class="direita" style="width:5%">Alíq.</th>'
    . '<th class="direita" style="width:6%">PIS</th><th class="direita" style="width:8%">Base COFINS</th><th class="direita" style="width:5%">Alíq.</th>'
    . '<th class="direita" style="width:6%">COFINS</th></tr></thead>';
?>
<?php if ((int) $resumo->itens_sem_tributos > 0): ?>
    <p class="aviso"><?= (int) $resumo->itens_sem_tributos ?> <?= (int) $resumo->itens_sem_tributos === 1 ? 'item tem' : 'itens têm' ?> alíquota de PIS ou COFINS sem os valores gravados na nota (<?= (int) $resumo->notas_sem_tributos ?> <?= (int) $resumo->notas_sem_tributos === 1 ? 'nota' : 'notas' ?>): entram com valor zero.</p>
<?php endif ?>

<?php if ($comItens): ?>
    <?php foreach ($resumo->data as $g): ?>
        <h3 class="grupo"><?= esc($grupo($g)) ?> <small><?= esc($g->descricao) ?></small></h3>
        <?php $lista = $porGrupo[$g->grupo] ?? []; ?>
        <?php foreach (array_chunk($lista, 100) as $n => $bloco): ?>
            <table class="lista itens">
                <?= $cabecalhoItens ?>
                <tbody>
                <?php foreach ($bloco as $i): ?>
                    <tr>
                        <td><?= esc($data($i->emissao)) ?></td>
                        <td><?= esc($i->numero !== '' ? $i->numero : $i->nota) ?><?= $i->serie !== '' ? '/' . esc($i->serie) : '' ?></td>
                        <td><?= esc($i->modelo) ?></td>
                        <td><?= esc($i->produto) ?> - <?= esc(mb_strimwidth((string) $i->descricao, 0, 70, '…')) ?><?php if ($i->sem_tributos): ?><div class="sub">sem impostos gravados</div><?php endif ?></td>
                        <td><?= esc($i->ncm) ?></td>
                        <td><?= esc($i->cfop) ?></td>
                        <td><?= esc($i->cst_pis === $i->cst_cofins ? $i->cst_pis : $i->cst_pis . '/' . $i->cst_cofins) ?></td>
                        <td class="direita"><?= $valor($i->total) ?></td>
                        <td class="direita"><?= $valor($i->base_pis) ?></td>
                        <td class="direita"><?= $aliquota($i->aliq_pis) ?></td>
                        <td class="direita"><?= $valor($i->valor_pis) ?></td>
                        <td class="direita"><?= $valor($i->base_cofins) ?></td>
                        <td class="direita"><?= $aliquota($i->aliq_cofins) ?></td>
                        <td class="direita"><?= $valor($i->valor_cofins) ?></td>
                    </tr>
                <?php endforeach ?>
                <?php if ($n === intdiv(max(count($lista) - 1, 0), 100)): ?>
                    <tr class="subtotal">
                        <td colspan="7">Subtotal · <?= (int) $g->itens ?> <?= (int) $g->itens === 1 ? 'item' : 'itens' ?> em <?= (int) $g->notas ?> <?= (int) $g->notas === 1 ? 'nota' : 'notas' ?></td>
                        <td class="direita"><?= $valor($g->total) ?></td>
                        <td class="direita"><?= $valor($g->base_pis) ?></td>
                        <td></td>
                        <td class="direita"><?= $valor($g->valor_pis) ?></td>
                        <td class="direita"><?= $valor($g->base_cofins) ?></td>
                        <td></td>
                        <td class="direita"><?= $valor($g->valor_cofins) ?></td>
                    </tr>
                <?php endif ?>
                </tbody>
            </table>
        <?php endforeach ?>
    <?php endforeach ?>
<?php else: ?>
    <p class="aviso">A apuração tem <?= number_format((int) $t->itens, 0, ',', '.') ?> itens: o PDF traz só o resumo (até <?= number_format($maxItens, 0, ',', '.') ?> itens ele traz o detalhe). Para todos os itens, exporte em XLSX ou CSV.</p>
<?php endif ?>

<h2 class="secao">Resumo por <?= esc($resumo->agrupar_nome) ?></h2>
<table class="lista">
    <thead>
        <tr>
            <th style="width:12%"><?= esc($resumo->agrupar_nome) ?></th>
            <th style="width:30%">Descrição</th>
            <th class="direita" style="width:8%">Total dos itens</th>
            <th class="direita" style="width:9%">Base PIS</th>
            <th class="direita" style="width:5%">Alíq.</th>
            <th class="direita" style="width:8%">PIS</th>
            <th class="direita" style="width:9%">Base COFINS</th>
            <th class="direita" style="width:5%">Alíq.</th>
            <th class="direita" style="width:8%">COFINS</th>
        </tr>
    </thead>
    <tbody>
    <?php foreach ($resumo->data as $g): ?>
        <tr>
            <td><?= esc($grupo($g)) ?><div class="sub"><?= (int) $g->notas ?> <?= (int) $g->notas === 1 ? 'nota' : 'notas' ?>, <?= (int) $g->itens ?> <?= (int) $g->itens === 1 ? 'item' : 'itens' ?></div></td>
            <td><?= esc($g->descricao) ?></td>
            <td class="direita"><?= $valor($g->total) ?></td>
            <td class="direita"><?= $valor($g->base_pis) ?></td>
            <td class="direita"><?= $aliquota($g->aliq_pis) ?></td>
            <td class="direita"><?= $valor($g->valor_pis) ?></td>
            <td class="direita"><?= $valor($g->base_cofins) ?></td>
            <td class="direita"><?= $aliquota($g->aliq_cofins) ?></td>
            <td class="direita"><?= $valor($g->valor_cofins) ?></td>
        </tr>
    <?php endforeach ?>
    <?php if (empty($resumo->data)): ?>
        <tr><td colspan="9" style="text-align:center; padding: 16px">Nenhum item de nota no período com estes filtros.</td></tr>
    <?php endif ?>
        <tr class="subtotal">
            <td colspan="2">Total geral · <?= (int) $t->notas ?> <?= (int) $t->notas === 1 ? 'nota' : 'notas' ?>, <?= (int) $t->itens ?> <?= (int) $t->itens === 1 ? 'item' : 'itens' ?></td>
            <td class="direita"><?= $valor($t->total) ?></td>
            <td class="direita"><?= $valor($t->base_pis) ?></td>
            <td></td>
            <td class="direita"><?= $valor($t->valor_pis) ?></td>
            <td class="direita"><?= $valor($t->base_cofins) ?></td>
            <td></td>
            <td class="direita"><?= $valor($t->valor_cofins) ?></td>
        </tr>
    </tbody>
</table>
