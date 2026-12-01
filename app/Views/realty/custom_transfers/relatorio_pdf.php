<?php
/*
 * Corpo do "Relatório de repasse personalizado por período" (desktop: relatorioRepassePersonalizado.fr3), dentro do
 * modelo padrão includes/relatorio_pdf.php (Exportacao::pdf com 'corpo'). $d = GET /repasse_personalizado/:id/relatorio;
 * $novaPagina: cada proprietário (e o total geral) em nova página.
 * Colunas do desktop: Refer., Filial, Ordem repasse, Imóvel(is), Locatário, Tipo, Vencimento, Aluguel bruto, Desconto,
 * Aluguel (aluguel bruto - desconto), I.R., Tx Adm., Valor repasse (aluguel - desconto - I.R. - taxa) e Outros.
 */
$e = fn($t) => esc((string) $t);
$m = fn($v) => number_format((float) $v, 2, ',', '.');
$data = fn($d) => $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
$g = $d->total_geral;
$linhaTotais = function ($rotulo, $t) use ($m, $e) {
    return '<tr class="sub"><td colspan="7">' . $rotulo . ' ' . $e($t->qtd) . '</td>'
        . '<td class="d">' . $m($t->aluguel_bruto) . '</td><td class="d">' . $m($t->desconto) . '</td><td class="d">' . $m($t->aluguel) . '</td>'
        . '<td class="d">' . $m($t->ir) . '</td><td class="d">' . $m($t->taxa) . '</td><td class="d">' . $m($t->repasse) . '</td><td class="d">' . $m($t->outros) . '</td></tr>';
};
$quadro = function ($t, $geral = false) use ($m) {
    $p = $geral ? 'Total Geral ' : 'Total ';
    return '<table class="rp-quadro' . ($geral ? ' geral' : '') . '">'
        . '<tr><td class="l">' . $p . 'de Tributos s/NFSe:</td><td class="v">' . $m($t->tributos) . '</td></tr>'
        . '<tr><td class="l">' . $p . 'Outros (+/-):</td><td class="v">' . $m($t->outros) . '</td></tr>'
        . '<tr><td class="l">' . $p . 'Repasse + Tributos (+/-) Outros:</td><td class="v total">' . $m($t->total_final) . '</td></tr>'
        . '</table>';
};
?>
<style>
    table.rp { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 6.6pt; margin-bottom: 4px; }
    table.rp thead { display: table-header-group; }
    table.rp th { background: #3d5170; color: #fff; font-weight: bold; text-align: left; padding: 3px 2px; font-size: 6.3pt; }
    table.rp td { padding: 2px 2px; vertical-align: top; }
    table.rp .d { text-align: right; white-space: nowrap; }
    table.rp tr.prop td { background: #e4e4e4; font-size: 8pt; font-weight: bold; padding: 5px 4px; border-top: 1px solid #b9b9b9; }
    table.rp tr.filial td { font-weight: bold; font-size: 7pt; padding-top: 5px; border-bottom: 1px solid #cfd5dc; }
    table.rp tr.item td { border-top: 1px solid #eef0f3; page-break-inside: avoid; }
    table.rp tr.sub td { font-weight: bold; border-top: 1px solid #555; padding-top: 3px; }
    table.rp tr.extras td { padding: 0 2px 4px 2px; }
    table.rp-extras { width: 60%; margin-left: 22%; border-collapse: collapse; font-size: 6.2pt; }
    table.rp-extras th { background: #eef1f5; color: #333; font-weight: bold; padding: 2px 3px; text-align: left; }
    table.rp-extras td { padding: 1px 3px; border-top: 1px solid #f1f1f1; }
    table.rp-extras .d { text-align: right; }
    table.rp-extras tr.tot td { font-weight: bold; border-top: 1px solid #999; }
    .rp-quadro { border-collapse: collapse; font-size: 7pt; font-weight: bold; margin: 2px 0 10px auto; page-break-inside: avoid; }
    .rp-quadro td { padding: 1px 6px; white-space: nowrap; }
    .rp-quadro .l { text-align: right; }
    .rp-quadro .v { text-align: right; min-width: 80px; }
    .rp-quadro .total { border: 1px solid #333; }
    .rp-quadro.geral { font-size: 8.5pt; }
    .rp-geral { width: 100%; border-collapse: collapse; font-size: 7.5pt; font-weight: bold; margin-top: 10px; page-break-inside: avoid; }
    .rp-geral td { padding: 3px 4px; white-space: nowrap; }
    .rp-geral .cab { text-align: center; text-decoration: underline; border-top: 1px solid #333; padding-top: 6px; font-size: 9.5pt; }
    .rp-geral .d { text-align: right; }
    .rp-geral th { font-size: 6.5pt; text-align: right; color: #555; }
    .quebra-pagina { page-break-before: always; }
    .rp-vazio { text-align: center; padding: 18px; color: #6b7280; }
</style>

<?php if (empty($d->proprietarios)): ?>
    <div class="rp-vazio">Nenhum item apurado neste relatório (nas empresas liberadas para você).</div>
<?php endif ?>

<?php foreach ($d->proprietarios as $i => $p): ?>
<div<?= $novaPagina && $i > 0 ? ' class="quebra-pagina"' : '' ?>>
<table class="rp">
    <colgroup>
        <col style="width: 5%"><col style="width: 3.5%"><col style="width: 5%"><col style="width: 11%"><col style="width: 13%"><col style="width: 7%">
        <col style="width: 6%"><col style="width: 7.5%"><col style="width: 6.5%"><col style="width: 7.5%"><col style="width: 6%"><col style="width: 6%">
        <col style="width: 7.5%"><col style="width: 6.5%">
    </colgroup>
    <thead>
        <tr class="prop"><td colspan="14">Proprietário: <?= $e($p->codigo) ?> - <?= $e($p->nome) ?></td></tr>
        <tr>
            <th>Refer.</th><th>Filial</th><th>Ordem repasse</th><th>Imóvel(is)</th><th>Locatário</th><th>Tipo</th><th>Vencim. repasse</th>
            <th class="d">Aluguel bruto</th><th class="d">Desconto</th><th class="d">Aluguel</th><th class="d">I.R.</th><th class="d">Tx Adm.</th>
            <th class="d">Valor repasse</th><th class="d">Outros</th>
        </tr>
    </thead>
    <tbody>
    <?php foreach ($p->filiais as $f): ?>
        <tr class="filial"><td colspan="14">Filial: <?= $e($f->filial) ?></td></tr>
        <?php foreach ($f->itens as $x): ?>
            <tr class="item">
                <td><?= $e($x->data_refer) ?></td>
                <td><?= $e($x->filial) ?></td>
                <td><?= $e($x->ordem_repasse) ?></td>
                <td><?= $e($x->lista_imoveis) ?></td>
                <td><?= $x->locatario ? $e($x->locatario . '-' . ($x->locatario_apelido ?: $x->locatario_nome)) : '' ?></td>
                <td><?= $e($x->tipo_nome) ?></td>
                <td><?= $data($x->vencimento) ?></td>
                <td class="d"><?= $m($x->aluguel_bruto) ?></td>
                <td class="d"><?= $m($x->desconto) ?></td>
                <td class="d"><?= $m($x->aluguel) ?></td>
                <td class="d"><?= $m($x->ir) ?></td>
                <td class="d"><?= $m($x->taxa) ?></td>
                <td class="d"><b><?= $m($x->repasse) ?></b></td>
                <td class="d"><?= $m($x->outros) ?></td>
            </tr>
            <?php if (!empty($x->extras)): ?>
                <tr class="extras"><td colspan="14">
                    <table class="rp-extras">
                        <tr><th>Imóvel</th><th>Serviço</th><th class="d">Valor</th><th>D/C</th></tr>
                        <?php foreach ($x->extras as $ex): ?>
                            <tr><td><?= $e($ex->imovel_nome) ?></td><td><?= $e($ex->servico_nome) ?></td><td class="d"><?= $m($ex->valor) ?></td><td><?= $e($ex->deb_cre) ?></td></tr>
                        <?php endforeach ?>
                        <tr class="tot"><td colspan="2">Total dos extras</td><td class="d"><?= $m($x->total_extras) ?></td><td></td></tr>
                    </table>
                </td></tr>
            <?php endif ?>
        <?php endforeach ?>
        <?= $linhaTotais('SubTotal da Filial (' . str_pad((string) $f->filial, 2, '0', STR_PAD_LEFT) . '):', $f->totais) ?>
        <tr><td colspan="14"><?= $quadro($f->totais) ?></td></tr>
    <?php endforeach ?>
    <?= $linhaTotais('Total de registros do proprietário (cód: ' . $e($p->codigo) . '):', $p->totais) ?>
    <tr><td colspan="14"><?= $quadro($p->totais) ?></td></tr>
    </tbody>
</table>
</div>
<?php endforeach ?>

<?php if (!empty($d->proprietarios)): ?>
<div<?= $novaPagina ? ' class="quebra-pagina"' : '' ?>>
    <table class="rp-geral">
        <tr><td colspan="8" class="cab">Total geral</td></tr>
        <tr>
            <th style="text-align:left">Registros</th><th>Aluguel bruto</th><th>Desconto</th><th>Aluguel</th><th>I.R.</th><th>Tx Adm.</th><th>Valor repasse</th><th>Outros</th>
        </tr>
        <tr>
            <td><?= $e($g->qtd) ?></td><td class="d"><?= $m($g->aluguel_bruto) ?></td><td class="d"><?= $m($g->desconto) ?></td><td class="d"><?= $m($g->aluguel) ?></td>
            <td class="d"><?= $m($g->ir) ?></td><td class="d"><?= $m($g->taxa) ?></td><td class="d"><?= $m($g->repasse) ?></td><td class="d"><?= $m($g->outros) ?></td>
        </tr>
    </table>
    <?= $quadro($g, true) ?>
</div>
<?php endif ?>
