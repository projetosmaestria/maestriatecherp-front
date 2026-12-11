<?php
/*
 * Livro diário em PDF (Contábil > Relatório diário; App\Controllers\Accounting\Journal::folhas()), no formato do
 * relatorioLivroDiario.fr3 do desktop: em cada folha a razão social e o CNPJ da empresa, "Diário geral", o livro e o
 * período; os lançamentos (data, lote, conta a débito, conta a crédito, histórico e valor) e o transporte de uma folha
 * para a outra. As folhas já vêm montadas pelo controller (o Dompdf não informa onde quebra a página): cada uma é um
 * bloco com quebra de página antes, e a fonte, as larguras das colunas (no <td>: o Dompdf ignora a largura do <th>) e o
 * espaçamento daqui são os medidos para a conta. A coluna Lote mostra o lote e, abaixo, o número do lançamento.
 * Variáveis: $folhas, $titulo.
 */
$conta = function ($c, int $largura) {
    $codigo = trim((string) ($c->cod_contabil ?? ''));
    $nome = trim((string) ($c->nome ?? ''));
    $linha1 = $codigo !== '' ? $codigo : ((int) ($c->codigo ?? 0) > 0 ? 'Reduzido ' . (int) $c->codigo : '—');
    return '<div class="cod">' . esc($linha1) . '</div><div class="nome">' . esc(mb_strimwidth($nome, 0, $largura, '…')) . '</div>';
};
?>
<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <title><?= esc($titulo) ?></title>
    <style>
        @page { margin: 12mm 12mm 16mm 12mm; }
        body { font-family: "DejaVu Sans", sans-serif; font-size: 7pt; color: #1f2937; margin: 0; }
        .folha-nova { page-break-before: always; }
        table.cab { width: 100%; border-collapse: collapse; border-bottom: 1.2pt solid #3d5170; margin-bottom: 4pt; }
        table.cab td { vertical-align: bottom; padding: 0 0 3pt 0; }
        .razao { font-size: 9.5pt; font-weight: bold; color: #111827; }
        .sub { color: #4b5563; }
        .titulo { text-align: right; }
        .titulo .nome-livro { font-size: 11pt; font-weight: bold; color: #3d5170; letter-spacing: .5pt; }
        .aviso { font-size: 6.8pt; line-height: 11pt; color: #92400e; }
        .aviso.filtro { color: #374151; }
        table.diario { width: 100%; border-collapse: collapse; }
        table.diario th { background: #3d5170; color: #fff; font-size: 6.5pt; text-transform: uppercase; text-align: left; padding: 3pt 3pt; }
        table.diario td { padding: 2pt 3pt; border-bottom: .5pt solid #e5e9ef; vertical-align: top; }
        table.diario tr { page-break-inside: avoid; }
        table.diario .v { text-align: right; white-space: nowrap; }
        table.diario .cod { font-weight: bold; white-space: nowrap; }
        table.diario .nome, table.diario .lanc { font-size: 6.3pt; color: #4b5563; white-space: nowrap; }
        table.diario tr.transporte td { background: #f3f6fa; font-weight: bold; border-bottom: .5pt solid #9aa8b8; }
        table.diario tr.total td { background: #eef2f6; font-weight: bold; border-top: .8pt solid #3d5170; border-bottom: 0; }
        .vazio { text-align: center; padding: 16pt; color: #6b7280; }
    </style>
</head>
<body>
<?php foreach ($folhas as $i => $folha): ?>
    <div class="<?= $i > 0 ? 'folha-nova' : '' ?>">
        <table class="cab">
            <tr>
                <td>
                    <div class="razao"><?= esc($folha['empresa']) ?></div>
                    <div class="sub"><?= $folha['cnpj'] !== '' ? 'CNPJ ' . esc($folha['cnpj']) . ' · ' : '' ?>Empresa <?= (int) $folha['filial'] ?></div>
                </td>
                <td class="titulo">
                    <div class="nome-livro"><?= esc(mb_strtoupper($titulo)) ?></div>
                    <div class="sub"><?= $folha['livro'] !== '' ? 'Livro nº ' . esc($folha['livro']) . ' · ' : '' ?>Período: <?= esc($folha['periodo']) ?></div>
                </td>
            </tr>
        </table>
        <?php if ($folha['filtro'] !== ''): ?>
            <div class="aviso filtro"><?= esc($folha['filtro']) ?></div>
        <?php endif ?>
        <?php if ($folha['abertos'] > 0): ?>
            <div class="aviso">Provisório: <?= number_format($folha['abertos'], 0, ',', '.') ?> <?= $folha['abertos'] === 1 ? 'lançamento é de competência ainda não encerrada e pode mudar' : 'lançamentos são de competências ainda não encerradas e podem mudar' ?>.</div>
        <?php endif ?>
        <table class="diario">
            <thead>
                <tr>
                    <th style="width: 44pt">Data</th>
                    <th style="width: 30pt">Lote</th>
                    <th style="width: 104pt">Conta débito</th>
                    <th style="width: 104pt">Conta crédito</th>
                    <th>Histórico</th>
                    <th class="v" style="width: 62pt">Valor</th>
                </tr>
            </thead>
            <tbody>
                <?php if ($folha['de_transporte'] !== null): ?>
                    <tr class="transporte"><td colspan="5" class="v">De transporte</td><td class="v"><?= esc($folha['de_transporte']) ?></td></tr>
                <?php endif ?>
                <?php foreach ($folha['linhas'] as $l): ?>
                    <tr>
                        <td style="width: 44pt; white-space: nowrap"><?= esc($l['data']) ?></td>
                        <td style="width: 30pt"><div class="cod"><?= (int) $l['lote'] ?></div><div class="lanc" title="Lançamento"><?= (int) $l['numero'] ?></div></td>
                        <td style="width: 104pt"><?= $conta($l['debito'], $folha['largura_nome']) ?></td>
                        <td style="width: 104pt"><?= $conta($l['credito'], $folha['largura_nome']) ?></td>
                        <td><?= implode('<br>', array_map('esc', $l['historico'])) ?></td>
                        <td class="v" style="width: 62pt"><?= esc($l['valor']) ?></td>
                    </tr>
                <?php endforeach ?>
                <?php if (!$folha['linhas']): ?>
                    <tr><td colspan="6" class="vazio">Nenhum lançamento no período com esses filtros.</td></tr>
                <?php endif ?>
                <?php if ($folha['a_transportar'] !== null): ?>
                    <tr class="transporte"><td colspan="5" class="v">A transportar</td><td class="v"><?= esc($folha['a_transportar']) ?></td></tr>
                <?php endif ?>
                <?php if ($folha['total'] !== null && $folha['linhas']): ?>
                    <tr class="total">
                        <td colspan="5" class="v">Total do período · <?= number_format($folha['total']['quantidade'], 0, ',', '.') ?> <?= $folha['total']['quantidade'] === 1 ? 'lançamento' : 'lançamentos' ?></td>
                        <td class="v"><?= esc($folha['total']['soma']) ?></td>
                    </tr>
                <?php endif ?>
            </tbody>
        </table>
    </div>
<?php endforeach ?>
</body>
</html>
