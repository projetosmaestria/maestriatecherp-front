<?php
/**
 * Corpo do relatório do ajuste de empenho da ordem de produção (dentro do modelo includes/relatorio_pdf.php; decisão 18
 * do ajuste de empenho, permissão 1038.05): dados da OP, componentes com previsto, utilizado, perdido, setor, lotes e
 * custos, perdas registradas e os totais.
 * Variáveis: $e (GET /ordens_producao/:id/empenho), $decimais (casas da quantidade na empresa).
 */
$casas = max(0, min(7, (int) ($decimais ?? 4)));
$q = fn($v) => rtrim(rtrim(number_format((float) $v, $casas ?: 0, ',', '.'), '0'), ',') ?: '0';
$qv = fn($v) => (float) $v ? $q($v) : '—';
$r = fn($v) => ((float) $v < 0 ? '− ' : '') . 'R$ ' . number_format(abs((float) $v), 2, ',', '.');
// Custo unitário: até 5 casas, no mínimo 2
$cu = fn($v) => 'R$ ' . preg_replace('/(,\d\d\d*?)0+$/', '$1', number_format((float) $v, 5, ',', '.'));
$dh = fn($v) => (!empty($v) && strpos((string) $v, '0000-00-00') !== 0) ? date('d/m/Y H:i', strtotime($v)) : '—';
$encerrada = ($e->situacao ?? 'A') === 'E';
$componentes = $e->componentes ?? [];
$perdas = $e->perdas ?? [];
$quantidadeOp = (float) ($e->quantidade ?? 0);
$totalPrevisto = (float) ($e->custo_total_previsto ?? 0);
$totalReal = (float) ($e->custo_total_real ?? 0);
$somaPrevisto = array_sum(array_map(fn($c) => (float) $c->previsto, $componentes));
$somaUtilizado = array_sum(array_map(fn($c) => (float) $c->utilizado, $componentes));
$somaPerdido = array_sum(array_map(fn($c) => (float) $c->perdido, $componentes));
$lotesTexto = function ($c) use ($q) {
    $lotes = $c->lotes ?? [];
    if (!$lotes) {
        return !empty($c->lote_serie) ? 'Controla lote/série: lotes não informados' : '';
    }
    return 'Lotes: ' . implode('; ', array_map(fn($l) => trim(($l->lote ?: '') . ($l->serie ? ' série ' . $l->serie : '')) . ' (' . $q($l->quantidade) . (($l->tipo ?? 'U') === 'P' ? ' perdido' : '') . ')', $lotes));
};
?>
<div class="op-bloco">
    <table style="width:100%"><tr>
        <td style="width:70%;vertical-align:top">
            <table class="op-dados">
                <tr><td class="rot">Produto acabado</td><td><strong><?= esc($e->produto->descricao ?? '') ?></strong> · Cód. <?= esc($e->produto->codigo ?? '') ?></td></tr>
                <tr><td class="rot">Quantidade da ordem</td><td><strong><?= $q($quantidadeOp) ?> <?= esc($e->produto->unidade ?? '') ?></strong></td></tr>
                <tr><td class="rot">Situação</td><td><?= $encerrada ? 'Encerrada (ajuste só para consulta)' : 'Aberta' ?></td></tr>
                <tr><td class="rot">Início</td><td><?= $dh($e->inicio ?? '') ?><?= $encerrada ? ' · término ' . $dh($e->termino ?? '') : '' ?></td></tr>
                <?php if (!empty($e->cod_producao)): ?><tr><td class="rot">Código da produção</td><td><?= esc($e->cod_producao) ?></td></tr><?php endif ?>
                <?php if (!empty($e->lote)): ?><tr><td class="rot">Lote</td><td><?= esc($e->lote) ?></td></tr><?php endif ?>
            </table>
        </td>
        <td style="width:30%;vertical-align:top;text-align:center">
            <div style="font-size:7pt;color:#6c757d">ORDEM DE PRODUÇÃO</div>
            <div style="font-size:18pt;font-weight:bold;color:#3d5170"><?= esc($e->codigo) ?></div>
        </td>
    </tr></table>
    <?php if (!$encerrada): ?>
        <p class="nota">Ordem aberta: o ajuste não movimenta o estoque. O utilizado mais o perdido de cada componente sai do estoque do setor no encerramento da ordem.</p>
    <?php endif ?>
</div>

<div class="op-bloco">
    <h3>Componentes (<?= count($componentes) ?>)</h3>
    <?php if (!$componentes): ?>
        <p class="nota">Esta ordem não tem componentes no empenho.</p>
    <?php else: ?>
        <table class="op-tabela">
            <thead><tr>
                <th style="width:4%">Item</th><th style="width:7%">Código</th><th>Descrição</th><th style="width:5%">Unid.</th><th style="width:13%">Setor</th>
                <th class="num" style="width:8%">Previsto</th><th class="num" style="width:8%">Utilizado</th><th class="num" style="width:8%">Perdido</th>
                <th class="num" style="width:9%">Custo unit.</th><th class="num" style="width:9%">Custo previsto</th><th class="num" style="width:9%">Custo real</th>
            </tr></thead>
            <tbody>
                <?php foreach ($componentes as $c): ?>
                    <?php $lotes = $lotesTexto($c); ?>
                    <tr>
                        <td><?= esc($c->item) ?></td>
                        <td><?= esc($c->produto) ?></td>
                        <td><?= esc($c->descricao ?? '') ?><?php if ($lotes): ?><div class="sub"><?= esc($lotes) ?></div><?php endif ?></td>
                        <td><?= esc($c->unidade ?? '') ?></td>
                        <td><?= esc($c->setor ? ($c->setor_nome ?: 'Setor ' . $c->setor) : 'Sem setor') ?></td>
                        <td class="num"><?= $q($c->previsto) ?></td>
                        <td class="num"><?= $qv($c->utilizado) ?></td>
                        <td class="num"><?= $qv($c->perdido) ?><?php if ((float) ($c->baixado_perda ?? 0)): ?><div class="sub"><?= $q($c->baixado_perda) ?> no apontamento</div><?php endif ?></td>
                        <td class="num"><?= $cu($c->custo) ?></td>
                        <td class="num"><?= $r($c->custo_total_previsto) ?></td>
                        <td class="num"><?= $r($c->custo_total_real) ?></td>
                    </tr>
                <?php endforeach ?>
            </tbody>
            <tfoot><tr class="total">
                <td colspan="5">Totais</td>
                <td class="num"><?= $q($somaPrevisto) ?></td><td class="num"><?= $q($somaUtilizado) ?></td><td class="num"><?= $q($somaPerdido) ?></td>
                <td></td><td class="num"><?= $r($totalPrevisto) ?></td><td class="num"><?= $r($totalReal) ?></td>
            </tr></tfoot>
        </table>
        <p class="nota">Custo previsto = custo unitário × previsto. Custo real = custo unitário × (utilizado + perdido). Os totais de quantidade somam unidades diferentes e servem só de conferência.</p>
    <?php endif ?>
</div>

<div class="op-bloco">
    <h3>Perdas (<?= count($perdas) ?>)</h3>
    <?php if (!$perdas): ?>
        <p class="nota">Nenhuma perda registrada nesta ordem.</p>
    <?php else: ?>
        <table class="op-tabela">
            <thead><tr>
                <th style="width:4%">Item</th><th>Componente de origem</th><th style="width:22%">Produto destino</th><th style="width:16%">Motivo</th>
                <th class="num" style="width:8%">Quantidade</th><th style="width:9%">Lote</th><th style="width:10%">Origem</th><th style="width:10%">Data</th>
            </tr></thead>
            <tbody>
                <?php foreach ($perdas as $p): ?>
                    <tr>
                        <td><?= esc($p->item) ?></td>
                        <td><?= esc($p->produto . ' - ' . ($p->descricao ?? '')) ?></td>
                        <td><?= esc($p->destino ? $p->destino . ' - ' . ($p->destino_descricao ?? '') : '—') ?></td>
                        <td><?= esc($p->motivo_descricao ?: ($p->motivo ?: '—')) ?></td>
                        <td class="num"><?= $q($p->quantidade) ?></td>
                        <td><?= esc($p->lote ?: '—') ?></td>
                        <td><?= ($p->origem ?? '') === 'apontamento' ? 'Apontamento' . (!empty($p->baixada) ? '<div class="sub">já baixada do estoque</div>' : '') : 'Ajuste de empenho' ?></td>
                        <td><?= $dh($p->data_hora ?? '') ?></td>
                    </tr>
                <?php endforeach ?>
            </tbody>
            <tfoot><tr class="total">
                <td colspan="4">Total perdido</td><td class="num"><?= $q(array_sum(array_map(fn($p) => (float) $p->quantidade, $perdas))) ?></td><td colspan="3"></td>
            </tr></tfoot>
        </table>
    <?php endif ?>
</div>

<div class="op-bloco" style="page-break-inside:avoid">
    <h3>Resumo dos custos</h3>
    <table class="op-tabela resumo">
        <tr><td>Custo dos componentes previsto</td><td class="num"><?= $r($totalPrevisto) ?></td></tr>
        <tr><td>Custo dos componentes real (utilizado + perdido)</td><td class="num"><?= $r($totalReal) ?></td></tr>
        <tr><td>Diferença (real − previsto)</td><td class="num"><?= $r($totalReal - $totalPrevisto) ?></td></tr>
        <?php if ($quantidadeOp > 0): ?>
            <tr><td>Custo por unidade do produto acabado (real ÷ <?= $q($quantidadeOp) ?>)</td><td class="num"><strong><?= $cu($totalReal / $quantidadeOp) ?></strong></td></tr>
        <?php endif ?>
    </table>
</div>
