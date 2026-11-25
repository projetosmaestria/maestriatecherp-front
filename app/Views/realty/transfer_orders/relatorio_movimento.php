<?php
/*
 * Corpo do relatório "Movimento da ordem de repasse" (desktop: relatorioMvtoOrdemContratoAdm.fr3), dentro do modelo
 * padrão includes/relatorio_pdf.php (Exportacao::pdf com 'corpo'). $d = GET /ordem_repasse/:id/relatorio_movimento;
 * $novaPagina: cada proprietário (e o total geral) em nova página; $totalGeral: imprime o total geral.
 */
$e = fn($t) => esc((string) $t);
$m = fn($v) => number_format((float) $v, 2, ',', '.');
$mz = fn($v) => $v === null || (float) $v == 0 ? '' : number_format((float) $v, 2, ',', '.');
$o = $d->ordem;
$g = $d->total_geral;
?>
<style>
    .mv-ordem { text-align: center; font-weight: bold; font-size: 9pt; margin: 2px 0 6px; }
    table.mv { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 6.8pt; margin-bottom: 6px; }
    table.mv thead { display: table-header-group; }
    table.mv th { background: #3d5170; color: #fff; font-weight: bold; text-align: left; padding: 3px 3px; font-size: 6.5pt; }
    table.mv td { padding: 2px 3px; vertical-align: top; }
    table.mv .d { text-align: right; white-space: nowrap; }
    table.mv .c { text-align: center; }
    table.mv tr.prop td { background: #e4e4e4; font-size: 8pt; font-weight: bold; padding: 5px 4px; border-top: 1px solid #b9b9b9; }
    table.mv tr.loc td { border-top: 1px solid #cfd5dc; padding-top: 5px; font-weight: bold; font-size: 7pt; }
    table.mv tr.loc .imoveis { background: #d7feeb; padding: 1px 5px; }
    table.mv tr.quebra td { border-top: 1px solid #e3e6ea; }
    table.mv tr.sub td { font-weight: bold; text-decoration: underline; padding-bottom: 6px; }
    table.mv .doc { font-size: 6pt; }
    table.mv tr.lanc td { page-break-inside: avoid; }
    .mv-totais { width: 100%; border-collapse: collapse; font-size: 7pt; font-weight: bold; border-top: 1px solid #555; margin: 2px 0 12px; page-break-inside: avoid; }
    .mv-totais td { padding: 2px 4px; white-space: nowrap; text-align: left; }
    .mv-totais .titulo { font-size: 8pt; padding-top: 4px; }
    .mv-totais .total { border: 1px solid #333; text-align: right; padding: 3px 6px; }
    .mv-totais .doc { text-align: right; font-weight: normal; }
    .mv-geral { width: 100%; border-collapse: collapse; font-size: 8.5pt; font-weight: bold; page-break-inside: avoid; margin-top: 8px; }
    .mv-geral td { padding: 2px 6px; white-space: nowrap; }
    .mv-geral .cab { text-align: center; text-decoration: underline; border-top: 1px solid #333; padding-top: 6px; font-size: 10pt; }
    .mv-geral .v { text-align: right; }
    .mv-geral .linha td.l { border-top: 1px solid #333; }
    .mv-geral .sub { text-decoration: underline; }
    .quebra-pagina { page-break-before: always; }
    .mv-vazio { text-align: center; padding: 18px; color: #6b7280; }
</style>

<div class="mv-ordem">Empresa <?= $e($o->filial) ?> · Ordem: <?= $e($o->numero) ?> - <?= $e($o->descricao) ?> · "<?= $e($o->situacao_relatorio) ?>"</div>

<?php if (empty($d->proprietarios)): ?>
    <div class="mv-vazio">Nenhum lançamento no movimento desta ordem com os filtros aplicados.</div>
<?php endif ?>

<?php foreach ($d->proprietarios as $i => $p): $tt = $p->totais; ?>
<div<?= $novaPagina && $i > 0 ? ' class="quebra-pagina"' : '' ?>>
<table class="mv">
    <colgroup>
        <col style="width: 3.5%"><col style="width: 19%"><col style="width: 8%"><col style="width: 5%"><col style="width: 7%"><col style="width: 8%">
        <col style="width: 3%"><col style="width: 15%"><col style="width: 5%"><col style="width: 7.5%"><col style="width: 11%"><col style="width: 8%">
    </colgroup>
    <thead>
        <tr class="prop">
            <td colspan="8">Proprietário: <?= $e($p->codigo) ?> - <?= $e($p->nome) ?></td>
            <td colspan="4" class="d">CPF/CNPJ: <?= $e($p->cnpj) ?></td>
        </tr>
        <tr>
            <th class="d">Serv.</th><th>Descrição</th><th class="d">Aluguel bruto</th><th class="d">Ord. loca.</th><th class="d">Desconto</th>
            <th class="d">Valor</th><th class="c">D/C</th><th>Documento</th><th class="d">Cód.</th><th>Data receb.</th><th>Contrato adm.</th><th>Data ref.</th>
        </tr>
    </thead>
    <tbody>
    <?php foreach ($p->locacoes as $l): ?>
        <tr class="loc">
            <td colspan="7">
                <?= $l->locacao > 0 ? 'Locação: ' . $e($l->locacao) . ' &nbsp; Locatário: ' . $e($l->locatario) : 'Sem locação' ?>
                &nbsp; <?php if (trim($l->imoveis, '() ') !== ''): ?><span class="imoveis"><?= $e($l->imoveis) ?></span><?php endif ?>
            </td>
            <td colspan="5" class="d">Aluguel: <?= $m($l->aluguel) ?></td>
        </tr>
        <?php $ordemAnt = null; $codAnt = null; $contratoAnt = null; foreach ($l->linhas as $x): ?>
            <tr class="lanc<?= $ordemAnt !== null && $ordemAnt !== $x->ordem_locacao ? ' quebra' : '' ?>">
                <td class="d"><?= $e($x->servico) ?></td>
                <td><?= $e($x->descricao) ?></td>
                <td class="d"><?= $x->aluguel_bruto !== null ? $m($x->aluguel_bruto) : '' ?></td>
                <td class="d"><?= $x->ordem_locacao ? $e($x->ordem_locacao) : '' ?></td>
                <td class="d"><?= $mz($x->desconto) ?></td>
                <td class="d"><?= $m($x->valor) ?></td>
                <td class="c"><?= $e($x->deb_cre) ?></td>
                <td class="doc"><?= $e($x->documento) ?></td>
                <td class="d"><?= $x->receb_codigo && $x->receb_codigo !== $codAnt ? $e($x->receb_codigo) : '' ?></td>
                <td><?= $e($x->data_receb) ?></td>
                <td><?= $l->contratos !== $contratoAnt ? $e($l->contratos) : '' ?></td>
                <td><?= $e($x->data_referencia) ?></td>
            </tr>
        <?php $ordemAnt = $x->ordem_locacao; $codAnt = $x->receb_codigo ?: $codAnt; $contratoAnt = $l->contratos; endforeach ?>
        <tr class="sub"><td colspan="6" class="d">Subtotal p/ locação: <?= $m($l->subtotal) ?></td><td colspan="6"></td></tr>
    <?php endforeach ?>
    </tbody>
</table>

<table class="mv-totais">
    <tr><td colspan="6" class="titulo">Totais do proprietário: <?= $e($p->nome) ?></td></tr>
    <tr>
        <td>Total aluguel: <?= $m($tt->aluguel) ?></td>
        <td>Desconto: <?= $m($tt->desconto) ?></td>
        <td>Taxa adm.: <?= $m($tt->taxa) ?></td>
        <td>IRRF PF: <?= $m($tt->ir) ?></td>
        <td>Extras: <?= $m($tt->extras) ?></td>
        <td class="d" style="text-align:right">Repasse: <?= $m($tt->repasse) ?></td>
    </tr>
    <?php if ($tt->repasse_extras > 0 || $tt->repasse_faturloja > 0 || $tt->repasse_res_sperata > 0): ?>
    <tr>
        <td></td>
        <td colspan="2"><?= $tt->repasse_extras > 0 ? 'Repasse extras: ' . $m($tt->repasse_extras) : '' ?></td>
        <td colspan="2"><?= $tt->repasse_faturloja > 0 ? 'Repasse fatur. loja: ' . $m($tt->repasse_faturloja) : '' ?></td>
        <td><?= $tt->repasse_res_sperata > 0 ? 'Repasse Res Sperata: ' . $m($tt->repasse_res_sperata) : '' ?></td>
    </tr>
    <?php endif ?>
    <tr>
        <?php if ($tt->retem_tributos): ?>
            <td>Tributos s/ NFS-e:</td>
            <td>IRRF: <?= $m($tt->irrf) ?></td>
            <td>PIS: <?= $m($tt->pis) ?></td>
            <td>COFINS: <?= $m($tt->cofins) ?></td>
            <td>CSLL: <?= $m($tt->csll) ?></td>
        <?php else: ?>
            <td colspan="5"></td>
        <?php endif ?>
        <td class="total"><?= $e($tt->rotulo_total) ?> <?= $m($tt->total_repasse) ?></td>
    </tr>
    <?php if ($p->documento_pagar !== ''): ?>
        <tr><td colspan="6" class="doc"><?= $e($p->documento_pagar) ?></td></tr>
    <?php endif ?>
</table>
</div>
<?php endforeach ?>

<?php if ($totalGeral && !empty($d->proprietarios)): ?>
<div<?= $novaPagina ? ' class="quebra-pagina"' : '' ?>>
<table class="mv-geral">
    <tr><td colspan="5" class="cab">TOTAL GERAL</td></tr>
    <tr><td>Total aluguel:</td><td class="v"><?= $m($g->aluguel) ?></td><td style="width: 18%"></td><td class="sub">Tributos s/ NFS-e</td><td></td></tr>
    <tr><td>Desconto:</td><td class="v"><?= $m($g->desconto) ?></td><td></td><td>IRRF:</td><td class="v"><?= $m($g->irrf) ?></td></tr>
    <tr><td>Taxa adm.:</td><td class="v"><?= $m($g->taxa) ?></td><td></td><td>PIS:</td><td class="v"><?= $m($g->pis) ?></td></tr>
    <tr><td>IRRF pessoa física:</td><td class="v"><?= $m($g->ir) ?></td><td></td><td>COFINS:</td><td class="v"><?= $m($g->cofins) ?></td></tr>
    <tr><td>Extras:</td><td class="v"><?= $m($g->extras) ?></td><td></td><td>CSLL:</td><td class="v"><?= $m($g->csll) ?></td></tr>
    <tr><td>Repasse extra:</td><td class="v"><?= $m($g->repasse_extras) ?></td><td></td><td class="l"></td><td class="l"></td></tr>
    <tr><td>Repasse fatur. loja:</td><td class="v"><?= $m($g->repasse_faturloja) ?></td><td></td><td>Subtotal:</td><td class="v"><?= $m($g->subtotal_tributos) ?></td></tr>
    <tr><td>Repasse Res Sperata:</td><td class="v"><?= $m($g->repasse_res_sperata) ?></td><td></td><td>Tributos não retidos:</td><td class="v"><?= $m($g->nao_retido) ?></td></tr>
    <tr class="linha"><td class="l">Subtotal:</td><td class="v l"><?= $m($g->subtotal) ?></td><td></td><td>Total repasse:</td><td class="v"><?= $m($g->total_repasse) ?></td></tr>
</table>
</div>
<?php endif ?>
