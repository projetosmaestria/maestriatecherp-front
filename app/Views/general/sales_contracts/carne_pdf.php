<?php
/*
 * Carnê de pagamento de contratos (Dompdf, App\Controllers\General\Sales_contracts::carne): um canhoto por parcela em
 * aberto, seis por folha A4, com linha de corte. Não é boleto bancário. Cada contrato começa numa folha nova.
 * $contratos = GET /pedidos_venda/contratos/carne; $logos = [filial => data URI ou null].
 */
$data = fn($d) => $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime((string) $d)) : '';
$moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
$folhas = [];
foreach ($contratos as $c) {
    foreach (array_chunk($c->parcelas, 6) as $parcelas) {
        $folhas[] = [$c, $parcelas];
    }
}
?>
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Carnê de pagamento</title>
<style>
    @page { margin: 22px 30px 16px; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9px; color: #1f2937; margin: 0; }
    table { width: 100%; border-collapse: collapse; }
    .folha { page-break-after: always; }
    .folha.ultima { page-break-after: auto; }
    .canhoto { height: 150px; border-bottom: 1px dashed #94a3b8; padding-bottom: 6px; margin-bottom: 6px; overflow: hidden; }
    .canhoto td { vertical-align: top; }
    .logo { max-height: 34px; max-width: 110px; }
    .empresa { font-size: 10px; font-weight: bold; color: #1e1d3f; }
    .sub, .rotulo { color: #64748b; font-size: 7.5px; }
    .campos { margin-top: 5px; }
    .campos td { border: 1px solid #cbd5e1; padding: 3px 6px; }
    .valor { font-size: 11px; font-weight: bold; }
    .bonus { margin-top: 4px; font-size: 8px; font-weight: bold; }
    .num { text-align: right; }
</style>
</head>
<body>
<?php foreach ($folhas as $i => [$c, $parcelas]): ?>
<div class="folha<?= $i === count($folhas) - 1 ? ' ultima' : '' ?>">
    <?php foreach ($parcelas as $p): ?>
    <div class="canhoto">
        <table>
            <tr>
                <?php if (!empty($logos[(int) $c->filial])): ?><td style="width: 120px"><img class="logo" src="<?= $logos[(int) $c->filial] ?>" alt=""></td><?php endif ?>
                <td>
                    <div class="empresa"><?= esc($c->empresa ?? '') ?></div>
                    <div class="sub"><?= !empty($c->empresa_cnpj) ? 'CNPJ ' . esc($c->empresa_cnpj) . '<br>' : '' ?><?= esc(implode(' - ', array_filter([implode(', ', array_filter([$c->empresa_endereco ?? '', $c->empresa_numero ?? ''])), implode('/', array_filter([$c->empresa_cidade ?? '', $c->empresa_uf ?? '']))]))) ?></div>
                </td>
                <td class="num sub" style="width: 150px">Carnê de pagamento<br>Emitido em <?= esc($emissao) ?><br>por <?= esc($usuario) ?></td>
            </tr>
        </table>
        <table class="campos">
            <tr>
                <td colspan="2"><div class="rotulo">Aluno</div><?= esc($c->aluno ?? '') ?></td>
                <td colspan="2"><div class="rotulo">Responsável financeiro</div><?= esc(($c->responsavel ?? '') ?: ($c->aluno ?? '')) ?></td>
                <td><div class="rotulo">Contrato</div><?= esc($c->codigo) ?><?= $data($c->aprovado ?? '') ? ' <span class="sub">de ' . $data($c->aprovado) . '</span>' : '' ?></td>
            </tr>
            <tr>
                <td><div class="rotulo">Parcela</div><span class="valor"><?= esc($p->parcela) ?><?= $p->total ? '/' . esc($p->total) : '' ?></span></td>
                <td><div class="rotulo">Vencimento</div><span class="valor"><?= $data($p->vencimento) ?></span></td>
                <td><div class="rotulo">Valor</div><span class="valor"><?= $moeda($p->valor) ?></span></td>
                <td style="width: 24%"><div class="rotulo">Documento</div><?= esc($p->documento) ?></td>
                <td style="width: 24%"><div class="rotulo">Recebido em / assinatura</div>&nbsp;</td>
            </tr>
        </table>
        <?php if ((float) $p->bonus > 0): ?><div class="bonus">Pagamento até o vencimento: bônus de <?= $moeda($p->bonus) ?>.</div><?php endif ?>
    </div>
    <?php endforeach ?>
</div>
<?php endforeach ?>
</body>
</html>
