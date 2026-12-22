<?php
/*
 * Modelo padrão de relatório em PDF das listagens (gerado por App\Libraries\Exportacao::pdf()).
 * Variáveis: $titulo, $empresa, $logo, $colunas, $linhas, $filtros, $usuario, $emissao.
 * Layout próprio (opcional): $corpo (HTML já escapado no lugar da tabela), $estilos (CSS) e $totalRegistros (false esconde o total).
 */
$valido = fn($t) => preg_match('/[\p{L}\p{N}]/u', trim((string) $t)) ? trim((string) $t) : '';
$telefone = function ($t) {
    $d = preg_replace('/\D/', '', (string) $t);
    return strlen($d) >= 10 && !preg_match('/^0+$/', substr($d, 2)) ? trim((string) $t) : '';
};
$nomeEmpresa = $empresa ? ($valido($empresa->nome_fantasia ?? '') ?: $valido($empresa->razao_social ?? '')) : 'Relatório';
$enderecoEmpresa = $empresa ? implode(', ', array_filter([
    trim(($empresa->endereco ?? '') . ' ' . ($empresa->numero ?? '')),
    $empresa->complemento ?? '',
    $empresa->bairro ?? '',
])) : '';
$cidadeEmpresa = $empresa ? implode(' - ', array_filter([$empresa->cidade ?? '', $empresa->estado ?? ''])) : '';

// Texto legível sobre a cor de fundo do selo
$corTexto = function ($hex) {
    $h = ltrim((string) $hex, '#');
    if (strlen($h) !== 6) {
        return '#111827';
    }
    [$r, $g, $b] = [hexdec(substr($h, 0, 2)), hexdec(substr($h, 2, 2)), hexdec(substr($h, 4, 2))];
    return ($r * 299 + $g * 587 + $b * 114) / 1000 > 150 ? '#111827' : '#ffffff';
};
$total = $totalRegistros ?? count($linhas);
?>
<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <title><?= esc($titulo) ?></title>
    <style>
        @page { margin: 18mm 12mm 16mm 12mm; }
        body { font-family: "DejaVu Sans", sans-serif; font-size: 8pt; color: #1f2937; }

        .cabecalho { width: 100%; border-bottom: 2px solid #3d5170; padding-bottom: 6px; margin-bottom: 8px; }
        .cabecalho td { vertical-align: middle; }
        .logo { width: 150px; }
        .logo img { max-width: 140px; max-height: 60px; }
        .empresa-nome { font-size: 13pt; font-weight: bold; color: #111827; }
        .empresa-dados { color: #4b5563; line-height: 1.45; }
        .titulo { text-align: right; }
        .titulo h1 { font-size: 14pt; margin: 0 0 3px; color: #3d5170; }
        .titulo div { color: #4b5563; line-height: 1.45; }

        .filtros { margin: 0 0 8px; padding: 5px 8px; background: #f3f6fa; border: 1px solid #dde2e8; color: #374151; }

        table.lista { width: 100%; border-collapse: collapse; }
        table.lista th { background: #3d5170; color: #fff; font-size: 7pt; text-transform: uppercase; letter-spacing: .3px; text-align: left; padding: 5px 6px; }
        table.lista td { padding: 5px 6px; border-bottom: 1px solid #dde2e8; vertical-align: top; }
        table.lista tr:nth-child(even) td { background: #f3f6fa; }
        table.lista thead { display: table-header-group; }
        table.lista tr { page-break-inside: avoid; }
        .num { white-space: nowrap; }
        .direita, table.lista th.direita { text-align: right; }
        .sub { color: #6b7280; font-size: 7pt; }
        .selo { padding: 2px 6px; border: 1px solid #c4c9d0; font-weight: bold; font-size: 7pt; }

        .rodape { position: fixed; bottom: -10mm; left: 0; right: 0; font-size: 7pt; color: #6b7280; }
        <?= $estilos ?? '' ?>
    </style>
</head>
<body>
    <div class="rodape"><?= esc($nomeEmpresa) ?> · Emitido em <?= esc($emissao) ?><?= $usuario ? ' por ' . esc($usuario) : '' ?></div>

    <table class="cabecalho">
        <tr>
            <?php if ($logo): ?>
                <td class="logo"><img src="<?= $logo ?>" alt=""></td>
            <?php endif ?>
            <td>
                <div class="empresa-nome"><?= esc($nomeEmpresa) ?></div>
                <?php if ($empresa): ?>
                    <div class="empresa-dados">
                        <?php if (($empresa->razao_social ?? '') !== '' && $valido($empresa->razao_social) !== $nomeEmpresa): ?>
                            <?= esc($empresa->razao_social) ?><br>
                        <?php endif ?>
                        <?= !empty($empresa->cnpj) ? 'CNPJ ' . esc($empresa->cnpj) : '' ?>
                        <?= !empty($empresa->inscricao) ? ' · IE ' . esc($empresa->inscricao) : '' ?><br>
                        <?= esc($enderecoEmpresa) ?><?= $cidadeEmpresa ? ' · ' . esc($cidadeEmpresa) : '' ?><?= !empty($empresa->cep) ? ' · CEP ' . esc($empresa->cep) : '' ?><br>
                        <?= esc($telefone($empresa->telefone ?? '')) ?><?= !empty($empresa->email) ? ' · ' . esc($empresa->email) : '' ?>
                    </div>
                <?php endif ?>
            </td>
            <td class="titulo">
                <h1><?= esc($titulo) ?></h1>
                <div>
                    Emissão: <?= esc($emissao) ?><br>
                    <?php if ($usuario): ?>Usuário: <?= esc($usuario) ?><br><?php endif ?>
                    <?php if ($total !== false): // false: documento de um registro só (ex.: guia), sem o total ?>Total: <?= number_format($total, 0, ',', '.') ?> <?= $total === 1 ? 'registro' : 'registros' ?><?php endif ?>
                </div>
            </td>
        </tr>
    </table>

    <?php if ($total !== false || $filtros): // documento de um registro só: sem filtros, a linha não sai ?>
    <div class="filtros"><strong>Filtros:</strong> <?= esc($filtros ?: 'Nenhum') ?></div>
    <?php endif ?>

    <?php if (!empty($corpo)): ?>
        <?= $corpo ?>
    <?php else: ?>
    <?php
    // Tabelas de até 100 linhas: o Dompdf consome muita memória numa tabela única com milhares de linhas
    $blocos = $linhas ? array_chunk($linhas, 100) : [[]];
    ?>
    <?php foreach ($blocos as $bloco): ?>
    <table class="lista">
        <thead>
            <tr>
                <?php foreach ($colunas as $coluna): ?>
                    <th<?= !empty($coluna['largura']) ? ' style="width: ' . esc($coluna['largura'], 'attr') . '"' : '' ?><?= !empty($coluna['classe']) ? ' class="' . esc($coluna['classe'], 'attr') . '"' : '' ?>><?= esc($coluna['titulo']) ?></th>
                <?php endforeach ?>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($bloco as $linha): ?>
                <tr>
                    <?php foreach (array_values($linha) as $i => $celula): ?>
                        <td<?= !empty($colunas[$i]['classe']) ? ' class="' . esc($colunas[$i]['classe'], 'attr') . '"' : '' ?>>
                            <?php if (is_array($celula) && isset($celula['cor'])): ?>
                                <span class="selo" style="background: <?= esc($celula['cor'], 'attr') ?>; color: <?= $corTexto($celula['cor']) ?>"><?= esc($celula['texto'] ?? '') ?></span>
                            <?php elseif (is_array($celula)): ?>
                                <?= esc($celula['texto'] ?? '') ?><?php if (!empty($celula['sub'])): ?><div class="sub"><?= esc($celula['sub']) ?></div><?php endif ?>
                            <?php else: ?>
                                <?= esc((string) $celula) ?>
                            <?php endif ?>
                        </td>
                    <?php endforeach ?>
                </tr>
            <?php endforeach ?>
            <?php if (empty($linhas)): ?>
                <tr><td colspan="<?= count($colunas) ?>" style="text-align:center; padding: 16px">Nenhum registro encontrado com os filtros aplicados.</td></tr>
            <?php endif ?>
        </tbody>
    </table>
    <?php endforeach ?>
    <?php endif ?>
</body>
</html>
