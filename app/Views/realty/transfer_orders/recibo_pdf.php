<?php
/*
 * Recibo do proprietário (desktop: relatorioReciboProprietario.fr3), um por proprietário em página própria:
 * demonstrativo por locação, totais do proprietário, resumo da pré-nota, valor líquido e o texto do recibo.
 * $d = GET /ordem_repasse/:id/recibo; $logo = logo da empresa da ordem (data URI ou null); $usuario = quem emitiu.
 * Recibos em lote (Consulta recibos do proprietário, realty/owner_receipts): $docs = documentos de
 * GET /recibo_proprietario/recibos (um por ordem, mesmo formato de $d) e $logos = [empresa => logo]. Com várias ordens,
 * cada recibo mostra a ordem e, quando mudam, a empresa e o título do movimento (no cabeçalho fixo ficam os comuns).
 */
$e = fn($t) => esc((string) $t);
$m = fn($v) => number_format((float) $v, 2, ',', '.');
$mz = fn($v) => $v === null || (float) $v == 0 ? '' : number_format((float) $v, 2, ',', '.');
$br = fn($d) => preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $d, $x) ? "$x[3]/$x[2]/$x[1]" : '';
$razaoDa = fn($emp) => trim((string) ($emp->razao_social ?? '')) ?: trim((string) ($emp->nome_fantasia ?? ''));
$docs = isset($docs) && $docs ? array_values($docs) : [$d];
$d = $docs[0];
$logos = $logos ?? [];
$lote = count($docs) > 1;
$mesmaEmpresa = count(array_unique(array_map(fn($x) => (int) ($x->empresa->codigo ?? 0), $docs))) === 1;
$mesmoMovimento = count(array_unique(array_map(fn($x) => (string) ($x->parametros->data_faturamento ?? ''), $docs))) === 1;
$logo = $mesmaEmpresa ? ($logo ?? ($logos[(int) ($d->empresa->codigo ?? 0)] ?? null)) : null;
$emp = $d->empresa;
$par = $d->parametros;
$razaoEmpresa = $razaoDa($emp);
$i = 0;
?>
<!doctype html>
<html lang="pt-br">
<head>
<meta charset="utf-8">
<title>Recibo do proprietário - ordem <?= $e($d->ordem->numero) ?></title>
<style>
    @page { margin: 40mm 10mm 16mm 10mm; }
    body { font-family: "DejaVu Sans", sans-serif; font-size: 7.5pt; color: #1f2937; }
    .topo { position: fixed; top: -32mm; left: 0; right: 0; height: 30mm; }
    .topo table { width: 100%; border-collapse: collapse; }
    .topo td { vertical-align: top; }
    .topo .logo img { max-width: 120px; max-height: 48px; }
    .topo .empresa { font-size: 9pt; }
    .topo .data { text-align: right; font-size: 8pt; color: #4b5563; white-space: nowrap; }
    .topo .titulo { text-align: center; font-size: 11pt; font-weight: bold; margin-top: 4px; }
    .topo .subtitulo { text-align: center; font-size: 9pt; font-weight: bold; }
    .recibo { page-break-before: always; }
    .recibo.primeiro { page-break-before: auto; }
    .numero { text-align: center; font-size: 12pt; font-weight: bold; margin: 0 0 6px; }
    .faixa { background: #f0f0f0; padding: 5px 6px; border: 1px solid #dcdcdc; }
    .faixa table { width: 100%; border-collapse: collapse; font-size: 9pt; font-weight: bold; }
    .faixa .ref { text-align: center; padding-top: 3px; }
    table.dem { width: 100%; border-collapse: collapse; margin-top: 6px; }
    table.dem thead { display: table-header-group; }
    table.dem th { font-weight: normal; text-decoration: underline; text-align: left; padding: 2px 3px; }
    table.dem td { padding: 2px 3px; vertical-align: top; }
    table.dem .d { text-align: right; white-space: nowrap; }
    table.dem .c { text-align: center; }
    table.dem tr.loc td { font-weight: bold; padding-top: 6px; }
    table.dem tr.loc .imoveis { background: #d5f8e0; padding: 1px 5px; }
    table.dem tr.sub td.v { font-weight: bold; border-top: 1px solid #555; }
    .caixa13 { display: inline-block; width: 8px; height: 8px; border: 1px solid #555; text-align: center; line-height: 8px; font-size: 7pt; }
    .totais { width: 100%; border-collapse: collapse; font-size: 7pt; font-weight: bold; border-top: 1px solid #555; margin-top: 6px; page-break-inside: avoid; }
    .totais td { padding: 2px 4px; white-space: nowrap; }
    .totais .total { text-align: right; }
    .resumo { page-break-inside: avoid; margin-top: 10px; border-top: 1px solid #555; padding-top: 6px; font-size: 9pt; }
    .resumo table { width: 100%; border-collapse: collapse; }
    .resumo td { padding: 2px 4px; white-space: nowrap; }
    .resumo .v { text-align: right; }
    .resumo .sub td { font-weight: bold; border-top: 1px solid #555; padding-top: 4px; }
    .liquido { font-weight: bold; font-size: 10pt; text-align: center; margin: 12px 0 6px; }
    .aviso { text-align: center; color: #9a3412; font-size: 8pt; margin-bottom: 6px; }
    .texto { border-top: 1px solid #555; padding-top: 10px; font-size: 9.5pt; text-align: justify; line-height: 1.6; }
    .obs { margin-top: 12px; font-size: 9pt; }
    .assinatura { margin-top: 42px; text-align: center; }
    .assinatura div { border-top: 1px solid #333; width: 70%; margin: 0 auto; padding-top: 4px; font-weight: bold; font-size: 9pt; }
    .vazio { text-align: center; padding: 18px; color: #6b7280; }
</style>
</head>
<body>
<div class="topo">
    <table>
        <tr>
            <?php if ($logo): ?><td class="logo" style="width: 130px"><img src="<?= $logo ?>" alt=""></td><?php endif ?>
            <td class="empresa"><?= $mesmaEmpresa ? $e($razaoEmpresa) . '<br>' . $e($emp->cnpj ?? '') : 'RECIBOS DO PROPRIETÁRIO' ?></td>
            <td class="data">Data: <?= date('d/m/Y') ?><br>Hora: <?= date('H:i:s') ?><?= $usuario ? '<br>Usuário: ' . $e($usuario) : '' ?></td>
        </tr>
    </table>
    <div class="titulo"><?= $mesmoMovimento ? '** RECIBO PROPRIETÁRIO MOVIMENTO ' . $e($br($par->data_faturamento)) . ' **' : '** RECIBOS DO PROPRIETÁRIO **' ?></div>
    <div class="subtitulo">DEMONSTRATIVO DE PAGAMENTOS</div>
</div>

<?php if (!array_filter($docs, fn($x) => !empty($x->recibos))): ?>
    <div class="vazio">Nenhum lançamento no movimento desta ordem para os filtros escolhidos.</div>
<?php endif ?>

<?php foreach ($docs as $doc): $par = $doc->parametros; ?>
<?php foreach ($doc->recibos as $r): $p = $r->proprietario; $tt = $r->totais; $rs = $r->resumo; $razaoEmpresa = $razaoDa($doc->empresa); ?>
<div class="recibo<?= $i++ === 0 ? ' primeiro' : '' ?>">
    <?php if (!$mesmaEmpresa): ?><div class="subtitulo" style="margin-bottom: 2px"><?= $e($razaoEmpresa) ?> · <?= $e($doc->empresa->cnpj ?? '') ?></div><?php endif ?>
    <?php if (!$mesmoMovimento): ?><div class="subtitulo" style="margin-bottom: 4px">** RECIBO PROPRIETÁRIO MOVIMENTO <?= $e($br($par->data_faturamento)) ?> **</div><?php endif ?>
    <div class="numero">RECIBO NÚMERO: <?= $e($r->numero_recibo) ?></div>
    <?php if ($lote): ?><div class="subtitulo" style="margin-bottom: 4px">Ordem de repasse <?= $e($doc->ordem->numero) ?><?= !empty($doc->ordem->descricao) ? ' - ' . $e($doc->ordem->descricao) : '' ?></div><?php endif ?>
    <div class="faixa">
        <table>
            <tr>
                <td>Proprietário: <?= $e($p->codigo) ?> - <?= $e($p->nome) ?></td>
                <td style="text-align: right">CPF/CNPJ: <?= $e($p->cnpj) ?></td>
            </tr>
            <tr><td colspan="2" class="ref"><?= $e($par->referencia) ?></td></tr>
        </table>
    </div>

    <table class="dem">
        <colgroup>
            <col style="width: 5%"><col style="width: 30%"><col style="width: 13%"><col style="width: 13%"><col style="width: 15%">
            <col style="width: 5%"><col style="width: 10%"><col style="width: 9%">
        </colgroup>
        <thead>
            <tr><th class="d">Serv.</th><th>Serviço</th><th class="d">Aluguel bruto</th><th class="d">Desconto</th><th class="d">Valor</th><th class="c">D/C</th><th class="d">Referência</th><th class="c">13º</th></tr>
        </thead>
        <tbody>
        <?php foreach ($r->locacoes as $l): ?>
            <tr class="loc">
                <td colspan="4">Locatário: <?= $e($l->locatario) ?></td>
                <td colspan="2" class="c"><?php if (trim($l->imoveis, '() ') !== ''): ?><span class="imoveis"><?= $e($l->imoveis) ?></span><?php endif ?></td>
                <td colspan="2" class="d">Aluguel: <?= $m($l->aluguel) ?></td>
            </tr>
            <?php foreach ($l->linhas as $x): ?>
                <tr>
                    <td class="d"><?= $e($x->servico) ?></td>
                    <td><?= $e($x->descricao) ?></td>
                    <td class="d"><?= $x->aluguel_bruto !== null ? $m($x->aluguel_bruto) : '' ?></td>
                    <td class="d"><?= $x->desconto !== null ? $m($x->desconto) : '' ?></td>
                    <td class="d"><?= $mz($x->valor) ?></td>
                    <td class="c"><?= $e($x->deb_cre) ?></td>
                    <td class="d"><?= $e($x->data_referencia) ?></td>
                    <td class="c"><span class="caixa13"><?= $x->decimo === 'S' ? 'X' : '&nbsp;' ?></span></td>
                </tr>
            <?php endforeach ?>
            <tr class="sub"><td colspan="3"></td><td class="d">Subtotal locação:</td><td class="d v"><?= $m($l->subtotal) ?></td><td colspan="3"></td></tr>
        <?php endforeach ?>
        </tbody>
    </table>

    <table class="totais">
        <tr><td colspan="6" style="font-size: 8pt; padding-top: 4px">Totais do proprietário: <?= $e($p->nome) ?></td></tr>
        <tr>
            <td>Total bruto: <?= $m($tt->aluguel) ?></td>
            <td>Desconto: <?= $m($tt->desconto) ?></td>
            <td>Taxa adm.: <?= $m($tt->taxa) ?></td>
            <td>IRRF PF: <?= $m($tt->ir) ?></td>
            <td>Extras: <?= $m($tt->extras) ?></td>
            <td class="total">Repasse: <?= $m($tt->repasse) ?></td>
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
                <td>Tributos s/ NFS-e:</td><td>IRRF: <?= $m($tt->irrf) ?></td><td>PIS: <?= $m($tt->pis) ?></td><td>COFINS: <?= $m($tt->cofins) ?></td><td>CSLL: <?= $m($tt->csll) ?></td>
            <?php else: ?>
                <td colspan="5"></td>
            <?php endif ?>
            <td class="total"><?= $e($tt->rotulo_total) ?> <?= $m($tt->total_repasse) ?></td>
        </tr>
    </table>

    <?php if ($rs): ?>
    <div class="resumo">
        <table>
            <tr>
                <td>REPASSE</td><td class="v"><?= $m($rs->repasse) ?></td><td>( + )</td><td style="width: 6%"></td>
                <?php if ($rs->retem_tributos): ?><td>PIS</td><td class="v"><?= $m($rs->pis) ?></td><td>( + )</td><?php else: ?><td colspan="3"></td><?php endif ?>
            </tr>
            <tr>
                <td>TAXA ADMINISTRATIVA</td><td class="v"><?= $m($rs->taxa) ?></td><td>( - )</td><td></td>
                <?php if ($rs->retem_tributos): ?><td>COFINS</td><td class="v"><?= $m($rs->cofins) ?></td><td>( + )</td><?php else: ?><td colspan="3"></td><?php endif ?>
            </tr>
            <tr>
                <td>IR</td><td class="v"><?= $m($rs->ir) ?></td><td>( - )</td><td></td>
                <?php if ($rs->retem_tributos): ?><td>CSLL</td><td class="v"><?= $m($rs->csll) ?></td><td>( + )</td><?php else: ?><td colspan="3"></td><?php endif ?>
            </tr>
            <tr>
                <td>OUTROS</td><td class="v"><?= $m($rs->outros) ?></td><td><?= $e($rs->sinal_outros) ?></td><td></td>
                <?php if ($rs->retem_tributos): ?><td>IRRF</td><td class="v"><?= $m($rs->irrf) ?></td><td>( + )</td><?php else: ?><td colspan="3"></td><?php endif ?>
            </tr>
            <tr class="sub">
                <td>S U B T O T A L</td><td class="v"><?= $m($rs->subtotal) ?></td><td></td><td style="border-top: 0"></td>
                <?php if ($rs->retem_tributos): ?><td>TRIBUTOS</td><td class="v"><?= $m($rs->tributos) ?></td><td></td><?php else: ?><td colspan="3" style="border-top: 0"></td><?php endif ?>
            </tr>
        </table>
        <div class="liquido">VALOR LÍQUIDO PARA O PROPRIETÁRIO RECEBER: ******R$ <?= $e($rs->valor_texto) ?></div>
        <?php if ($rs->aviso): ?><div class="aviso"><?= $e($rs->aviso) ?></div><?php endif ?>
        <div class="texto">
            RECEBI (EMOS) DE <strong><?= $e($razaoEmpresa) ?></strong> A IMPORTÂNCIA ACIMA DE
            <strong>R$ ***********<?= $e($rs->valor_texto) ?> ( <?= $e($rs->valor_extenso) ?> )</strong>, EM <?= $e($br($par->data_pagamento)) ?>.
            <div class="obs">
                PAGAMENTOS EM CHEQUE A LIQUIDAÇÃO SÓ OCORRERÁ APÓS COMPENSADO O CHEQUE.<br>
                ESTE RECIBO NÃO QUITA DÉBITOS ANTERIORES.
            </div>
        </div>
        <div class="assinatura"><div><?= $e($p->nome) ?></div></div>
    </div>
    <?php else: ?>
        <div class="aviso" style="margin-top: 12px">Este proprietário não tem pré-nota de serviço nesta ordem: o resumo e o recibo não são emitidos.</div>
    <?php endif ?>
</div>
<?php endforeach ?>
<?php endforeach ?>
</body>
</html>
