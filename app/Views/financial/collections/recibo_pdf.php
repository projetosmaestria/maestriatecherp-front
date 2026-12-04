<?php
/** Recibos dos títulos selecionados (um por página), no mesmo texto do recibo de Contas a receber. $recibos de POST /cobranca/recibo. */
$e = fn($t) => esc((string) $t);
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<style>
    @page { margin: 18mm 16mm; }
    body { font-family: "DejaVu Sans", sans-serif; color: #1f2a37; font-size: 11px; }
    .recibo { page-break-after: always; border: 1px solid #cfd8e2; border-radius: 6px; padding: 16px 18px; }
    .recibo:last-child { page-break-after: auto; }
    h1 { font-size: 18px; margin: 0 0 4px; color: #1e1d3f; }
    .empresa { font-size: 9px; color: #5b6b7c; }
    .valor { float: right; border: 2px solid #1e1d3f; padding: 6px 14px; font-size: 16px; font-weight: bold; margin: 0 0 14px 14px; }
    .texto { font-size: 12px; line-height: 1.8; margin-top: 26px; clear: both; }
    .sub { font-size: 9px; color: #5b6b7c; }
    .data { margin-top: 20px; font-size: 12px; }
    .assinatura { margin-top: 64px; text-align: center; }
    .assinatura div { border-top: 1px solid #333; width: 60%; margin: 0 auto; padding-top: 4px; font-size: 11px; }
</style>
</head>
<body>
<?php foreach ($recibos as $r): $c = $r->cliente; $emp = $r->empresa;
    $nomeEmpresa = trim((string) ($emp->razao_social ?? '')) ?: trim((string) ($emp->nome_fantasia ?? ''));
    $local = implode('/', array_filter([trim((string) ($emp->cidade ?? '')), trim((string) ($emp->estado ?? ''))]));
    $endereco = implode(' · ', array_filter([implode(', ', array_filter([trim((string) ($c->endereco ?? '')), trim((string) ($c->numero ?? ''))])),
        trim((string) ($c->bairro ?? '')), implode('/', array_filter([trim((string) ($c->cidade ?? '')), trim((string) ($c->estado ?? ''))])), trim((string) ($c->cep ?? ''))])); ?>
    <div class="recibo">
        <div class="valor"><?= $e($moeda($r->valor)) ?></div>
        <h1>RECIBO</h1>
        <div class="empresa"><?= $e($nomeEmpresa) ?><?= !empty($emp->cnpj) ? ' · CNPJ ' . $e($emp->cnpj) : '' ?></div>
        <p class="texto">Recebemos de <strong><?= $e($c->nome ?? '') ?></strong><?= !empty($c->cpf) ? ', CNPJ/CPF ' . $e($c->cpf) : '' ?>,
            a importância de <strong><?= $e($moeda($r->valor)) ?></strong> (<?= $e($r->valor_extenso ?? '') ?>), referente a: <?= $e($r->referencia ?? '') ?>.</p>
        <?php if ($endereco !== ''): ?><p class="sub">Endereço do pagador: <?= $e($endereco) ?></p><?php endif ?>
        <?php if (empty($r->baixado)): ?><p class="sub">Recibo emitido antes da baixa do título.</p><?php endif ?>
        <p class="data"><?= $e($local) ?><?= $local !== '' ? ', ' : '' ?><?= $e($dataBr($r->data ?? null)) ?>.</p>
        <div class="assinatura"><div><?= $e($nomeEmpresa) ?></div></div>
        <p class="sub" style="margin-top:18px">Título <?= $e($r->titulo ?? $r->codigo) ?></p>
    </div>
<?php endforeach ?>
</body>
</html>
