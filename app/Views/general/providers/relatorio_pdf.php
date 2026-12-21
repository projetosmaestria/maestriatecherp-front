<?php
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
?>
<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <title>Relação de fornecedores</title>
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
        table.lista tr.grupo td { background: #e6ebf2; font-weight: bold; color: #3d5170; border-bottom: 1px solid #b8c3d1; padding-top: 7px; }
        .nome { font-weight: bold; color: #111827; }
        .razao { color: #6b7280; font-size: 7pt; }
        .num { white-space: nowrap; }
        .inativo { color: #b91c1c; font-weight: bold; }

        .rodape { position: fixed; bottom: -10mm; left: 0; right: 0; font-size: 7pt; color: #6b7280; }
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
                <h1>Relação de fornecedores</h1>
                <div>
                    Emissão: <?= esc($emissao) ?><br>
                    <?php if ($usuario): ?>Usuário: <?= esc($usuario) ?><br><?php endif ?>
                    Total: <?= number_format(count($fornecedores), 0, ',', '.') ?> <?= count($fornecedores) === 1 ? 'fornecedor' : 'fornecedores' ?>
                </div>
            </td>
        </tr>
    </table>

    <div class="filtros"><strong>Filtros:</strong> <?= esc($filtros) ?></div>

    <table class="lista">
        <thead>
            <tr>
                <th style="width: 6%">Cód.</th>
                <th style="width: 30%">Fornecedor</th>
                <th style="width: 13%">CNPJ / CPF</th>
                <th style="width: 15%">Cidade</th>
                <th style="width: 11%">Telefone</th>
                <th style="width: 17%">E-mail</th>
                <th style="width: 8%">Situação</th>
            </tr>
        </thead>
        <tbody>
            <?php
            // "Agrupar por cidade" (como no relatório do desktop): uma linha de título a cada cidade/UF, com a quantidade
            $chaveCidade = fn($f) => implode(' - ', array_filter([trim((string) ($f->cidade ?? '')), trim((string) ($f->estado ?? ''))]));
            $porCidade = [];
            if (!empty($agruparCidade)) {
                foreach ($fornecedores as $f) {
                    $porCidade[$chaveCidade($f)] = ($porCidade[$chaveCidade($f)] ?? 0) + 1;
                }
            }
            $cidadeAtual = null;
            foreach ($fornecedores as $f):
                if (!empty($agruparCidade) && $chaveCidade($f) !== $cidadeAtual):
                    $cidadeAtual = $chaveCidade($f);
            ?>
                <tr class="grupo"><td colspan="7"><?= esc($cidadeAtual !== '' ? $cidadeAtual : 'Sem cidade no cadastro') ?> (<?= $porCidade[$cidadeAtual] ?>)</td></tr>
            <?php
                endif;
                $fantasia = $valido($f->nome_fantasia ?? '');
                $razao = trim((string) ($f->razao_social ?? ''));
                $titulo = $fantasia ?: $razao;
            ?>
                <tr>
                    <td class="num"><?= esc($f->codigo) ?></td>
                    <td>
                        <div class="nome"><?= esc($titulo) ?></div>
                        <?php if ($fantasia && $razao && $fantasia !== $razao): ?><div class="razao"><?= esc($razao) ?></div><?php endif ?>
                        <?php if ($mostrarAtividade && !empty($atividades[$f->ativ_empr ?? ''])): ?><div class="razao"><?= esc($atividades[$f->ativ_empr]) ?></div><?php endif ?>
                    </td>
                    <td class="num"><?= esc(trim((string) ($f->cnpj ?? ''))) ?></td>
                    <td><?= esc(implode(' - ', array_filter([trim((string) ($f->cidade ?? '')), $f->estado ?? '']))) ?></td>
                    <td class="num"><?= esc($telefone($f->telefone ?? '')) ?></td>
                    <td><?= esc(trim((string) ($f->email ?? ''))) ?></td>
                    <td><?= ($f->ativo ?? '') === 'S' ? 'Ativo' : '<span class="inativo">Inativo</span>' ?></td>
                </tr>
            <?php endforeach ?>
            <?php if (empty($fornecedores)): ?>
                <tr><td colspan="7" style="text-align:center; padding: 16px">Nenhum fornecedor encontrado com os filtros aplicados.</td></tr>
            <?php endif ?>
        </tbody>
    </table>
</body>
</html>
