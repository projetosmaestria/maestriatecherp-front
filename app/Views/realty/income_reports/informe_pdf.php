<?php
/*
 * PDF do informe de rendimentos (Dompdf, App\Controllers\Realty\Income_reports::montarPdf), no layout do
 * relatorioInformeRendimentos.fr3 do SAX desktop: fonte pagadora no topo, quadro do comprovante (exercício, ano-calendário,
 * proprietário, locatário, imóvel, empresa e locação) e a tabela dos meses com os totais. Como o .fr3, cada proprietário,
 * locatário e imóvel começa numa página nova.
 * Variáveis: $d (resposta de GET /informe_rendimentos) e $emissao.
 */
$moeda = fn($v) => number_format((float) $v, 2, ',', '.');
$e = fn($t) => esc((string) $t);
$documento = function ($doc) {
    $d = preg_replace('/\D/', '', (string) $doc);
    if (strlen($d) === 11) return preg_replace('/(\d{3})(\d{3})(\d{3})(\d{2})/', '$1.$2.$3-$4', $d);
    if (strlen($d) === 14) return preg_replace('/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/', '$1.$2.$3/$4-$5', $d);
    return trim((string) $doc);
};
$rotuloDoc = fn($doc) => strlen(preg_replace('/\D/', '', (string) $doc)) === 14 ? 'C.N.P.J.' : 'C.P.F.';
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>Informe de rendimentos</title>
<style>
    @page { margin: 22px 28px 40px 28px; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9.5px; color: #111827; }
    .informe { page-break-inside: avoid; margin-bottom: 18px; }
    .nova-pagina { page-break-before: always; }
    .fonte { border-bottom: 1.5px solid #375265; padding-bottom: 6px; margin-bottom: 10px; }
    .fonte .razao { font-size: 13px; font-weight: bold; }
    .fonte .fantasia { float: right; font-size: 11px; font-weight: bold; color: #375265; }
    .fonte div { line-height: 1.45; }
    .quadro { border: 1px solid #6b7280; border-radius: 4px; padding: 7px 9px; margin-bottom: 8px; }
    .quadro .titulo { font-weight: bold; font-size: 10.5px; text-align: center; margin-bottom: 6px; }
    .quadro table { width: 100%; border-collapse: collapse; }
    .quadro td { padding: 2px 0; vertical-align: top; }
    .rot { font-weight: bold; white-space: nowrap; }
    table.meses { width: 100%; border-collapse: collapse; margin-top: 4px; }
    table.meses th { border-bottom: 1px solid #111827; text-align: right; padding: 3px 4px; font-size: 9px; }
    table.meses th.esq, table.meses td.esq { text-align: left; }
    table.meses td { padding: 3px 4px; text-align: right; border-bottom: 1px solid #e5e7eb; }
    table.meses tr.total td { border-top: 1px solid #111827; border-bottom: none; font-weight: bold; }
</style>
</head>
<body>
<?php
$anterior = null;
foreach ($d->informes as $i => $inf):
    $empresa = $d->empresas->{$inf->filial} ?? null;
    $chave = $inf->proprietario . '|' . $inf->locatario . '|' . $inf->imovel;
    $novaPagina = $anterior !== null && $chave !== $anterior;
    $anterior = $chave;
?>
<div class="informe<?= $novaPagina ? ' nova-pagina' : '' ?>">
    <?php if ($i === 0 || $novaPagina): ?>
        <div class="fonte">
            <?php if ($empresa): ?>
                <span class="fantasia"><?= $e($empresa->nome_fantasia ?? '') ?></span>
                <div class="razao"><?= $e($empresa->razao_social ?? '') ?></div>
                <div>CNPJ: <?= $e($empresa->cnpj ?? '') ?></div>
                <div><?= $e(trim(($empresa->endereco ?? '') . ', ' . ($empresa->numero ?? '') . ' ' . ($empresa->bairro ?? ''), ', ')) ?></div>
                <div><?= $e(($empresa->cidade ?? '') . '-' . ($empresa->estado ?? '')) ?></div>
            <?php endif ?>
        </div>
    <?php endif ?>
    <div class="quadro">
        <div class="titulo">COMPROVANTE DE RENDIMENTOS PAGOS E DE RETENÇÃO DE IRF - ALUGUÉIS - EXERCÍCIO: <?= (int) $inf->exercicio_ir ?><br>ANO-CALENDÁRIO: <?= (int) $inf->ano ?></div>
        <table>
            <tr>
                <td style="width:68%"><span class="rot">PROPRIETÁRIO:</span> <?= $e($inf->proprietario_nome) ?></td>
                <td><span class="rot"><?= $rotuloDoc($inf->proprietario_documento) ?>:</span> <?= $e($documento($inf->proprietario_documento)) ?></td>
            </tr>
            <tr>
                <td><span class="rot">LOCATÁRIO:</span> <?= $e($inf->locatario_nome) ?></td>
                <td><span class="rot"><?= $rotuloDoc($inf->locatario_documento) ?>:</span> <?= $e($documento($inf->locatario_documento)) ?></td>
            </tr>
            <tr>
                <td><span class="rot">IMÓVEL:</span> <?= $e($inf->imoveis) ?></td>
                <td><span class="rot">Locação:</span> <?= (int) $inf->locacao ?></td>
            </tr>
            <tr>
                <td colspan="2"><span class="rot">Filial:</span> <?= (int) $inf->filial ?> - <?= $e($inf->empresa_fantasia) ?></td>
            </tr>
        </table>
    </div>
    <table class="meses">
        <thead>
            <tr>
                <th class="esq">Competência</th>
                <th>Valor bruto</th>
                <th>Taxa admin.</th>
                <th>Rend. tributado</th>
                <th>Valor IRRF</th>
                <th>Valor líquido</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($inf->meses as $m): ?>
                <tr>
                    <td class="esq"><?= $e($m->mes) ?></td>
                    <td><?= $moeda($m->bruto) ?></td>
                    <td><?= $moeda($m->taxa) ?></td>
                    <td><?= $moeda($m->tributado) ?></td>
                    <td><?= $moeda($m->ir) ?></td>
                    <td><?= $moeda($m->liquido) ?></td>
                </tr>
            <?php endforeach ?>
            <tr class="total">
                <td class="esq">Total</td>
                <td><?= $moeda($inf->totais->bruto) ?></td>
                <td><?= $moeda($inf->totais->taxa) ?></td>
                <td><?= $moeda($inf->totais->tributado) ?></td>
                <td><?= $moeda($inf->totais->ir) ?></td>
                <td><?= $moeda($inf->totais->liquido) ?></td>
            </tr>
        </tbody>
    </table>
</div>
<?php endforeach ?>
</body>
</html>
