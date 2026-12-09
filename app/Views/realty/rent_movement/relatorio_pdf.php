<?php
/*
 * Corpo do relatório "Faturamento das locações por período" (desktop: relatorioMovimentoAluguel.fr3), dentro do modelo
 * padrão includes/relatorio_pdf.php (Exportacao::pdf com 'corpo'). $linhas = GET /movimento_aluguel/relatorio, já na ordem
 * do relatório (empresa, proprietário, imóveis, ordem, locação e imóvel), cada uma com os lançamentos (sem a taxa) e os
 * documentos dos títulos gerados. Grupos: empresa (com o total da empresa) > proprietário (subtotal com $totalProprietario)
 * > ordem × locação × imóvel (lançamentos e total da ordem). $exibirTaxa mostra a taxa de administração nos totais.
 */
$e = fn($t) => esc((string) $t);
$m = fn($v) => number_format((float) $v, 2, ',', '.');
$campos = ['bruto' => 'Bruto', 'desconto' => 'Desconto', 'parcela' => 'Locação', 'ir' => 'I.R.', 'outros' => 'Outros'];
if ($exibirTaxa) $campos['taxa'] = 'Taxa';
$zero = fn() => array_fill_keys(array_keys($campos), 0.0) + ['qtd' => 0];
$somar = function (array &$s, $r) use ($campos) {
    $s['qtd']++;
    foreach (array_keys($campos) as $c) $s[$c] += (float) $r->{$c};
};
$quadro = function (string $rotulo, array $s, string $classe) use ($campos, $m) {
    // Rótulo longo (proprietário, empresa, geral) numa linha própria, para os valores caberem na largura
    $h = '<table class="mv-tot ' . $classe . '">' . ($classe === 'ordem' ? '<tr><td class="r">' . $rotulo . '</td>' : '<tr><td class="r" colspan="' . count($campos) . '">' . $rotulo . '</td></tr><tr>');
    foreach ($campos as $c => $nome) $h .= '<td class="v"><span>' . $nome . ':</span> ' . $m($s[$c]) . '</td>';
    return $h . '</tr></table>';
};
$geral = $zero();
$filial = null;
$prop = null;
$daFilial = $zero();
$doProp = $zero();
$nomeFilial = '';
$nomeProp = '';
?>
<style>
    .mv-filial { background: #3d5170; color: #fff; font-weight: bold; font-size: 8.5pt; padding: 4px 6px; margin-top: 6px; }
    .mv-prop { background: #e4e4e4; font-weight: bold; font-size: 8pt; padding: 4px 6px; margin-top: 6px; border-top: 1px solid #b9b9b9; }
    .mv-item { page-break-inside: avoid; margin: 4px 0 2px 0; }
    .mv-cab { font-size: 7.2pt; font-weight: bold; padding: 3px 2px 1px 2px; border-bottom: 1px solid #cfd5dc; }
    .mv-cab .sub { font-weight: normal; color: #555; }
    table.mv { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 6.8pt; }
    table.mv th { text-align: left; color: #555; font-weight: bold; padding: 2px; border-bottom: 1px solid #eef0f3; }
    table.mv td { padding: 1px 2px; vertical-align: top; }
    table.mv .d { text-align: right; white-space: nowrap; }
    table.mv-tot { width: 100%; border-collapse: collapse; font-size: 6.8pt; font-weight: bold; }
    table.mv-tot td { padding: 2px 2px; white-space: nowrap; }
    table.mv-tot td.v { text-align: right; }
    table.mv-tot td.v span { font-weight: normal; color: #555; }
    table.mv-tot.ordem { border-top: 1px solid #999; }
    table.mv-tot.prop { border-top: 1px solid #555; background: #f4f4f4; margin-top: 2px; }
    table.mv-tot.filial { border-top: 2px solid #333; font-size: 7.5pt; margin-top: 4px; }
    table.mv-tot.geral { border-top: 2px solid #111; font-size: 8pt; margin-top: 10px; }
    .mv-docs { font-size: 6.4pt; color: #444; padding: 1px 2px 2px 2px; }
    .mv-vazio { text-align: center; padding: 18px; color: #6b7280; }
</style>

<?php if (empty($linhas)): ?>
    <div class="mv-vazio">Nenhum movimento nas ordens de aluguel com os filtros escolhidos (nas empresas liberadas para você).</div>
<?php else: ?>
<?php foreach ($linhas as $r): ?>
    <?php if ((string) $r->filial !== (string) $filial): ?>
        <?php if ($filial !== null): ?>
            <?php if ($totalProprietario): ?><?= $quadro('Subtotal ' . $e($nomeProp) . ' (' . $doProp['qtd'] . ')', $doProp, 'prop') ?><?php endif ?>
            <?= $quadro('Total geral da empresa ' . $e($filial) . ' (' . $daFilial['qtd'] . ')', $daFilial, 'filial') ?>
        <?php endif ?>
        <?php $filial = (string) $r->filial; $nomeFilial = $r->empresa_nome; $daFilial = $zero(); $prop = null; ?>
        <div class="mv-filial">Empresa: <?= $e($r->filial) ?> - <?= $e($nomeFilial) ?></div>
    <?php endif ?>
    <?php if ((string) $r->proprietario !== (string) $prop): ?>
        <?php if ($prop !== null && $totalProprietario): ?><?= $quadro('Subtotal ' . $e($nomeProp) . ' (' . $doProp['qtd'] . ')', $doProp, 'prop') ?><?php endif ?>
        <?php $prop = (string) $r->proprietario; $nomeProp = $r->proprietario_nome; $doProp = $zero(); ?>
        <div class="mv-prop">Proprietário: <?= $e($r->proprietario) ?> - <?= $e($nomeProp) ?></div>
    <?php endif ?>
    <?php $somar($geral, $r); $somar($daFilial, $r); $somar($doProp, $r); ?>
    <div class="mv-item">
        <div class="mv-cab">
            <?= $e($r->imoveis_agrupados ?: $r->imovel_nome) ?> · Locatário: <?= $e($r->locatario_apelido ?: $r->locatario_nome) ?>
            <span class="sub">· Locação <?= $e($r->locacao) ?> · Ordem <?= $e($r->ordem) ?><?= $r->ordem_descricao ? ' - ' . $e($r->ordem_descricao) : '' ?></span>
        </div>
        <table class="mv">
            <thead><tr>
                <th style="width: 34%">Serviço</th><th style="width: 18%">Lançamento</th><th style="width: 6%">D/C</th>
                <th class="d" style="width: 14%">Valor bruto</th><th class="d" style="width: 12%">Desconto</th><th class="d" style="width: 16%">Valor</th>
            </tr></thead>
            <tbody>
            <?php foreach ($r->lancamentos as $l): ?>
                <tr>
                    <td><?= $e(trim($l->servico . ' - ' . $l->servico_nome, ' -')) ?><?= $l->decimo === 'S' ? ' 13º' : '' ?></td>
                    <td><?= $e($l->tipo_texto) ?><?= $l->parcela ? ' · parcela ' . $e($l->parcela) : '' ?></td>
                    <td><?= in_array($l->tipo, ['FT', 'F', 'EX'], true) ? '' : $e($l->deb_cre) ?></td>
                    <td class="d"><?= $l->tipo === 'P' ? $m($l->valor_aluguel) : '' ?></td>
                    <td class="d"><?= $l->tipo === 'P' ? $m($l->valor_desconto) : '' ?></td>
                    <td class="d"><?= $m($l->valor_liquido) ?></td>
                </tr>
            <?php endforeach ?>
            </tbody>
        </table>
        <?= $quadro('Total da ordem', array_merge($zero(), array_intersect_key((array) $r, array_flip(array_keys($campos)))), 'ordem') ?>
        <?php if (!empty($r->documentos)): ?><div class="mv-docs">Títulos gerados: <?= $e(implode(' / ', $r->documentos)) ?></div><?php endif ?>
    </div>
<?php endforeach ?>
<?php if ($totalProprietario): ?><?= $quadro('Subtotal ' . $e($nomeProp) . ' (' . $doProp['qtd'] . ')', $doProp, 'prop') ?><?php endif ?>
<?= $quadro('Total geral da empresa ' . $e($filial) . ' (' . $daFilial['qtd'] . ')', $daFilial, 'filial') ?>
<?= $quadro('TOTAL GERAL (' . $geral['qtd'] . ')', $geral, 'geral') ?>
<?php endif ?>
