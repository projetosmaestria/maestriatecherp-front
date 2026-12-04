<?php
/**
 * Recibo avulso em PDF (Dompdf), uma ou duas vias por página A4.
 * Variáveis: $valor, $extenso, $referente, $data, $dataExtenso, $pagador, $recebedor (nome, documento, rg_ie, endereco,
 * bairro, cep, cidade, uf), $logo (data URI ou null), $vias (1 ou 2).
 */
$e = fn($v) => esc(trim((string) ($v ?? '')));
$moeda = 'R$ ' . number_format((float) $valor, 2, ',', '.');
$enderecoDe = function (array $p) use ($e) {
    $partes = array_filter([
        trim((string) ($p['endereco'] ?? '')),
        trim((string) ($p['bairro'] ?? '')),
        implode('/', array_filter([trim((string) ($p['cidade'] ?? '')), trim((string) ($p['uf'] ?? ''))])),
        trim((string) ($p['cep'] ?? '')) !== '' ? 'CEP ' . trim((string) $p['cep']) : '',
    ]);
    return $e(implode(' · ', $partes));
};
$docDe = function (array $p) use ($e) {
    $partes = [];
    if (trim((string) ($p['documento'] ?? '')) !== '') $partes[] = 'CPF/CNPJ ' . $e($p['documento']);
    if (trim((string) ($p['rg_ie'] ?? '')) !== '') $partes[] = 'RG/IE ' . $e($p['rg_ie']);
    return implode(' · ', $partes);
};
$local = implode('/', array_filter([trim((string) ($recebedor['cidade'] ?? '')), trim((string) ($recebedor['uf'] ?? ''))]));
$via = function (int $numero) use ($e, $moeda, $extenso, $referente, $dataExtenso, $data, $pagador, $recebedor, $logo, $vias, $enderecoDe, $docDe, $local) {
    ob_start(); ?>
    <div class="recibo">
        <table class="topo"><tr>
            <?php if ($logo): ?><td class="logo"><img src="<?= $logo ?>" alt=""></td><?php endif ?>
            <td class="emitente">
                <div class="emitente-nome"><?= $e($recebedor['nome'] ?? '') ?></div>
                <div class="emitente-dados"><?= $docDe($recebedor) ?></div>
                <div class="emitente-dados"><?= $enderecoDe($recebedor) ?></div>
            </td>
            <td class="caixa">
                <div class="titulo">RECIBO</div>
                <div class="valor"><?= $moeda ?></div>
                <?php if ($vias === 2): ?><div class="via"><?= $numero ?>ª via</div><?php endif ?>
            </td>
        </tr></table>
        <p class="texto">
            Recebi(emos) de <strong><?= $e($pagador['nome'] ?? '') ?></strong><?= $docDe($pagador) !== '' ? ', ' . $docDe($pagador) : '' ?><?= $enderecoDe($pagador) !== '' ? ', ' . $enderecoDe($pagador) : '' ?>,
            a importância de <strong><?= $moeda ?></strong><?= $extenso !== '' ? ' (' . $e($extenso) . ')' : '' ?>, referente a: <?= nl2br($e(rtrim((string) $referente, ". \t\n\r"))) ?>.
        </p>
        <p class="texto">Para clareza firmo(amos) o presente.</p>
        <p class="data"><?= $e($local) ?><?= $local !== '' ? ', ' : '' ?><?= $e($dataExtenso !== '' ? $dataExtenso : $data) ?>.</p>
        <div class="assinatura">
            <div class="linha"></div>
            <div class="assinatura-nome"><?= $e($recebedor['nome'] ?? '') ?></div>
            <div class="assinatura-doc"><?= $docDe($recebedor) ?></div>
        </div>
    </div>
    <?php return ob_get_clean();
};
?><!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<style>
    @page { margin: 10mm 14mm; }
    body { font-family: 'DejaVu Sans', sans-serif; color: #1f2a37; font-size: 10.5pt; }
    .recibo { border: 1.5px solid #1e1d3f; border-radius: 6px; padding: 14px 18px; height: 112mm; position: relative; }
    .topo { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    .topo td { vertical-align: top; }
    .logo { width: 120px; padding-right: 10px; }
    .logo img { max-width: 115px; max-height: 55px; }
    .emitente-nome { font-size: 12pt; font-weight: bold; }
    .emitente-dados { font-size: 8.5pt; color: #4b5563; line-height: 1.4; }
    .caixa { width: 170px; text-align: right; }
    .titulo { font-size: 16pt; font-weight: bold; letter-spacing: 3px; color: #1e1d3f; }
    .valor { display: inline-block; margin-top: 4px; border: 2px solid #1e1d3f; padding: 4px 10px; font-size: 13pt; font-weight: bold; }
    .via { font-size: 8pt; color: #6b7280; margin-top: 4px; }
    .texto { line-height: 1.75; text-align: justify; margin: 10px 0; }
    .data { margin-top: 16px; text-align: right; }
    .assinatura { position: absolute; bottom: 14px; left: 0; right: 0; text-align: center; }
    .assinatura .linha { border-top: 1px solid #1f2a37; width: 60%; margin: 0 auto 4px; }
    .assinatura-nome { font-weight: bold; font-size: 10pt; }
    .assinatura-doc { font-size: 8.5pt; color: #4b5563; }
    .corte { border-top: 1px dashed #9ca3af; margin: 6mm 0; text-align: center; font-size: 7pt; color: #9ca3af; }
</style>
</head>
<body>
    <?= $via(1) ?>
    <?php if ($vias === 2): ?>
        <div class="corte">corte aqui</div>
        <?= $via(2) ?>
    <?php endif ?>
</body>
</html>
