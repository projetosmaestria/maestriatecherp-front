<?php
/**
 * Recibo da transferência entre contas em PDF (Dompdf), como o relatorioReciboTransferenciaContas.fr3 do desktop:
 * empresa, contas de origem e destino, plano financeiro, centro de custo, valor (e por extenso), data, conciliado,
 * histórico, local/data de emissão e a assinatura do responsável.
 * Variáveis: $r (resposta de GET /transferencia_contas/recibo), $logo (data URI ou null), $emitido (dd/mm/aaaa hh:mm).
 */
$e = fn($v) => esc(trim((string) ($v ?? '')));
$codigoNome = fn($x) => is_array($x) && !empty($x['codigo']) ? $e($x['codigo'] . ' - ' . ($x['nome'] ?? '')) : '—';
$empresa = $r['empresa'] ?? [];
$moeda = 'R$ ' . number_format((float) ($r['valor'] ?? 0), 2, ',', '.');
$data = !empty($r['data']) ? implode('/', array_reverse(explode('-', substr((string) $r['data'], 0, 10)))) : '';
$local = implode(' - ', array_filter([trim((string) ($empresa['cidade'] ?? '')), trim((string) ($empresa['uf'] ?? ''))]));
$linhas = [
    ['Conta de origem', $codigoNome($r['origem'] ?? null)],
    ['Conta de destino', $codigoNome($r['destino'] ?? null)],
    ['Plano financeiro', $codigoNome($r['plano'] ?? null)],
    ['Centro de custo', $codigoNome($r['centro'] ?? null)],
    ['Valor', '<strong>' . $moeda . '</strong>' . (!empty($r['extenso']) ? ' <span class="extenso">(' . $e(mb_strtoupper((string) $r['extenso'], 'UTF-8')) . ')</span>' : '')],
    ['Data da transferência', $e($data)],
    ['Conciliado', !empty($r['conciliado']) ? 'Sim' : 'Não'],
    ['Histórico', nl2br($e($r['historico'] ?? '')) ?: '—'],
];
?><!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<style>
    @page { margin: 12mm 14mm; }
    body { font-family: 'DejaVu Sans', sans-serif; color: #1f2a37; font-size: 10.5pt; }
    .recibo { border: 1.5px solid #1e1d3f; border-radius: 6px; padding: 14px 18px; }
    .topo { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    .topo td { vertical-align: top; }
    .logo { width: 120px; padding-right: 10px; }
    .logo img { max-width: 115px; max-height: 55px; }
    .empresa-nome { font-size: 12pt; font-weight: bold; }
    .empresa-dados { font-size: 8.5pt; color: #4b5563; line-height: 1.4; }
    .caixa { width: 210px; text-align: right; }
    .titulo { font-size: 12pt; font-weight: bold; letter-spacing: 1px; color: #1e1d3f; }
    .valor { display: inline-block; margin-top: 6px; border: 2px solid #1e1d3f; padding: 4px 10px; font-size: 13pt; font-weight: bold; }
    .dados { width: 100%; border-collapse: collapse; }
    .dados th { width: 32%; text-align: left; font-weight: normal; color: #4b5563; padding: 6px 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
    .dados td { padding: 6px 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
    .extenso { font-size: 8.5pt; color: #4b5563; }
    .local { margin-top: 18px; text-align: right; }
    .assinatura { margin-top: 48px; text-align: center; }
    .assinatura .linha { border-top: 1px solid #1f2a37; width: 60%; margin: 0 auto 4px; }
    .rodape { margin-top: 14px; font-size: 7.5pt; color: #9ca3af; text-align: right; }
</style>
</head>
<body>
    <div class="recibo">
        <table class="topo"><tr>
            <?php if ($logo): ?><td class="logo"><img src="<?= $logo ?>" alt=""></td><?php endif ?>
            <td>
                <div class="empresa-nome"><?= $e($empresa['razao_social'] ?? '') ?></div>
                <?php if (!empty($empresa['cnpj'])): ?><div class="empresa-dados">CNPJ <?= $e($empresa['cnpj']) ?></div><?php endif ?>
            </td>
            <td class="caixa">
                <div class="titulo">RECIBO DE TRANSFERÊNCIA ENTRE CONTAS</div>
                <div class="valor"><?= $moeda ?></div>
            </td>
        </tr></table>

        <table class="dados">
            <?php foreach ($linhas as [$rotulo, $valor]): ?>
                <tr><th><?= $rotulo ?></th><td><?= $valor ?></td></tr>
            <?php endforeach ?>
        </table>

        <p class="local"><?= $e($local) ?><?= $local !== '' ? ', ' : '' ?><?= $e($emitido) ?></p>

        <div class="assinatura">
            <div class="linha"></div>
            <div>Responsável</div>
        </div>
        <div class="rodape">Lançamentos <?= (int) ($r['debito'] ?? 0) ?> (saída) e <?= (int) ($r['credito'] ?? 0) ?> (entrada)</div>
    </div>
</body>
</html>
