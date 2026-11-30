<?php
/*
 * Corpo do relatório "Recebimentos por imóvel" (desktop: relatorioRecebimentoPorImovel.fr3), dentro do modelo padrão
 * includes/relatorio_pdf.php (Exportacao::pdf com 'corpo'). $linhas = GET /recebimento_imovel (já na ordem do relatório:
 * grupo pelo nome e código, data escolhida e documento); $agrupar: nenhum, imovel, proprietario ou locatario; $totais.
 * Colunas do desktop: Filial/Documento, Cliente (o proprietário quando agrupado por locatário), Valor, Juros, Multa,
 * Desconto, Valor pago, Lançamento, Vencimento, Pagamento e Ordem de repasse; subtotal por grupo e total geral.
 */
$e = fn($t) => esc((string) $t);
$m = fn($v) => number_format((float) $v, 2, ',', '.');
$data = fn($d) => $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
$rotulosGrupo = ['imovel' => 'Imóvel', 'proprietario' => 'Proprietário', 'locatario' => 'Locatário'];
$agrupado = isset($rotulosGrupo[$agrupar]);
$porLocatario = $agrupar === 'locatario';
$soma = fn() => ['qtd' => 0, 'valor' => 0.0, 'juros' => 0.0, 'multa' => 0.0, 'desconto' => 0.0, 'valor_pago' => 0.0];
$somar = function (array &$s, $r) {
    $s['qtd']++;
    foreach (['valor', 'juros', 'multa', 'desconto', 'valor_pago'] as $c) $s[$c] += (float) $r->{$c};
};
$linhaTotal = fn($rotulo, array $s) => '<tr class="sub"><td colspan="2">' . $rotulo . ' ' . number_format($s['qtd'], 0, ',', '.') . '</td>'
    . '<td class="d">' . $m($s['valor']) . '</td><td class="d">' . $m($s['juros']) . '</td><td class="d">' . $m($s['multa']) . '</td>'
    . '<td class="d">' . $m($s['desconto']) . '</td><td class="d">' . $m($s['valor_pago']) . '</td><td colspan="4"></td></tr>';
$cliente = function ($r) use ($porLocatario) {
    if ($porLocatario) return $r->proprietario ? $r->proprietario_nome . ((int) $r->proprietarios > 1 ? ' (+' . ((int) $r->proprietarios - 1) . ')' : '') : '';
    return $r->locatario_apelido ?: $r->locatario_nome;
};
$geral = $soma();
$grupo = null;
$doGrupo = $soma();
?>
<style>
    table.ri { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 7pt; }
    table.ri thead { display: table-header-group; }
    table.ri th { background: #3d5170; color: #fff; font-weight: bold; text-align: left; padding: 3px 3px; font-size: 6.8pt; }
    table.ri td { padding: 2px 3px; vertical-align: top; }
    table.ri .d { text-align: right; white-space: nowrap; }
    table.ri .c { text-align: center; white-space: nowrap; }
    table.ri tr.grupo td { background: #e4e4e4; font-size: 8pt; font-weight: bold; padding: 5px 4px; border-top: 1px solid #b9b9b9; }
    table.ri tr.item td { border-top: 1px solid #eef0f3; page-break-inside: avoid; }
    table.ri tr.sub td { font-weight: bold; border-top: 1px solid #555; padding-top: 3px; padding-bottom: 6px; }
    table.ri tr.geral td { font-weight: bold; font-size: 8pt; color: #111; border-top: 2px solid #333; padding-top: 5px; }
    .ri-cod { color: #6b7280; font-weight: normal; }
    .ri-vazio { text-align: center; padding: 18px; color: #6b7280; }
</style>

<?php if (empty($linhas)): ?>
    <div class="ri-vazio">Nenhum título de aluguel com os filtros escolhidos (nas empresas liberadas para você).</div>
<?php else: ?>
<table class="ri">
    <thead>
        <tr>
            <th style="width: 17%">Filial / documento</th><th style="width: 18%"><?= $porLocatario ? 'Proprietário' : 'Cliente' ?></th>
            <th class="d" style="width: 8%">Valor</th><th class="d" style="width: 6%">Juros</th><th class="d" style="width: 6%">Multa</th>
            <th class="d" style="width: 6.5%">Desconto</th><th class="d" style="width: 8%">Valor pago</th><th class="c" style="width: 7%">Lançamento</th>
            <th class="c" style="width: 7%">Vencimento</th><th class="c" style="width: 7%">Pagamento</th><th class="d" style="width: 9.5%">Ordem de repasse</th>
        </tr>
    </thead>
    <tbody>
    <?php foreach ($linhas as $r): ?>
        <?php if ($agrupado && (string) $r->grupo !== (string) $grupo): ?>
            <?php if ($grupo !== null): ?><?= $linhaTotal('Total do grupo:', $doGrupo) ?><?php endif ?>
            <?php $grupo = (string) $r->grupo; $doGrupo = $soma(); ?>
            <tr class="grupo"><td colspan="11"><?= $e($rotulosGrupo[$agrupar]) ?>: <?= $e($r->grupo_nome) ?> <span class="ri-cod">· Cód. <?= $e($r->grupo) ?></span></td></tr>
        <?php endif ?>
        <?php $somar($geral, $r); if ($agrupado) $somar($doGrupo, $r); ?>
        <tr class="item">
            <td><?= $e(str_pad((string) $r->filial, 3, '0', STR_PAD_LEFT)) ?> &nbsp;<?= $e($r->documento) ?></td>
            <td><?= $e($cliente($r)) ?></td>
            <td class="d"><?= $m($r->valor) ?></td>
            <td class="d"><?= $m($r->juros) ?></td>
            <td class="d"><?= $m($r->multa) ?></td>
            <td class="d"><?= $m($r->desconto) ?></td>
            <td class="d"><?= $m($r->valor_pago) ?></td>
            <td class="c"><?= $e($data($r->data_lancamento)) ?></td>
            <td class="c"><?= $e($data($r->vencimento)) ?></td>
            <td class="c"><?= $e($data($r->data_pagamento)) ?></td>
            <td class="d"><?= (int) $r->ordem_repasse ? $e($r->ordem_repasse) : '' ?></td>
        </tr>
    <?php endforeach ?>
    <?php if ($agrupado && $grupo !== null): ?><?= $linhaTotal('Total do grupo:', $doGrupo) ?><?php endif ?>
    <?= str_replace('class="sub"', 'class="sub geral"', $linhaTotal('Total geral:', $geral)) ?>
    </tbody>
</table>
<?php endif ?>
