<?php
/*
 * Formulário de remessa (Billing_documents::remessa), com o layout do formularioDeRemessa.fr3 do SAX desktop:
 * controle de devoluções em garantia com os itens da nota (referência, descrição, nº do cartão/complemento, cliente
 * e nota referenciada, observações do distribuidor) e as colunas em branco reservadas à fábrica.
 * Variáveis: $d (GET /faturamentos/:id/documento/remessa), $usuario, $emissao.
 */
$data = fn($v) => preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $v, $m) ? "{$m[3]}/{$m[2]}/{$m[1]}" : '';
$e = $d->emitente;
?>
<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <title>Formulário de remessa - faturamento <?= esc($d->nota->numero) ?></title>
    <?= view('financial/billing_documents/estilos') ?>
    <style>
        table.remessa { width: 100%; }
        table.remessa th, table.remessa td { border: 1px solid #6b7280; padding: 3px 4px; vertical-align: top; }
        table.remessa th { background: #e6eef5; font-size: 6.5pt; text-transform: uppercase; }
        table.remessa td { height: 18px; }
        table.remessa thead { display: table-header-group; }
        table.remessa tr { page-break-inside: avoid; }
        .assinaturas td { padding: 10px 6px 2px 0; }
    </style>
</head>
<body>
    <table class="largura" style="margin-bottom: 6px;">
        <tr>
            <td><div class="destaque"><?= esc(($e->nome_fantasia ?? '') ?: ($e->razao_social ?? '')) ?></div></td>
            <td style="text-align: right;"><h1>CONTROLE DE DEVOLUÇÕES EM GARANTIA ASSISTÊNCIA TÉCNICA</h1></td>
        </tr>
        <tr>
            <td></td>
            <td style="text-align: right;">Nº __________________ &nbsp;&nbsp; NOTA: <b><?= esc($d->nota->numero) ?></b></td>
        </tr>
    </table>
    <table class="largura assinaturas" style="margin-bottom: 8px;">
        <tr>
            <td style="width: 45%;">Responsável: <b><?= esc($d->vendedor ?: '') ?></b></td>
            <td style="width: 15%;">Data: <?= esc($data($d->nota->data_emissao)) ?></td>
            <td style="width: 28%;">Recebido por: ____________________________</td>
            <td style="width: 12%;">Data: ___________</td>
        </tr>
    </table>

    <table class="remessa">
        <thead>
            <tr>
                <th colspan="7">Reservado ao distribuidor</th>
                <th colspan="4">Reservado à fábrica</th>
            </tr>
            <tr>
                <th rowspan="2" style="width: 3%;">Nº</th>
                <th rowspan="2" style="width: 7%;">Ref.</th>
                <th rowspan="2" style="width: 17%;">Descrição do produto</th>
                <th rowspan="2" style="width: 9%;">Nº cartão</th>
                <th rowspan="2" style="width: 13%;">Cliente</th>
                <th rowspan="2" style="width: 6%;">Nota</th>
                <th rowspan="2" style="width: 12%;">Observações do distribuidor</th>
                <th colspan="2" style="width: 8%;">Defeito</th>
                <th rowspan="2" style="width: 9%;">Disposição</th>
                <th rowspan="2">Observações da fábrica</th>
            </tr>
            <tr>
                <th>Proced.</th>
                <th>Improc.</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($d->itens as $i): ?>
                <tr>
                    <td class="centro"><?= esc($i->numero) ?></td>
                    <td><?= esc($i->referencia) ?></td>
                    <td><?= esc($i->descricao) ?></td>
                    <td><?= esc($i->complemento) ?></td>
                    <td><?= esc($i->cliente) ?></td>
                    <td><?= esc($i->nota_referenciada) ?></td>
                    <td><?= esc($i->observacoes) ?></td>
                    <td></td><td></td><td></td><td></td>
                </tr>
            <?php endforeach; ?>
            <?php if (empty($d->itens)): ?>
                <tr><td colspan="11" class="centro sub">A nota não tem produtos.</td></tr>
            <?php endif; ?>
        </tbody>
    </table>

    <table class="largura assinaturas" style="margin-top: 10px;">
        <tr>
            <td style="width: 34%;">Total a repor: ____________________</td>
            <td style="width: 26%;">Total a devolver: ____________________</td>
            <td style="width: 24%;">Concluído: ______________________</td>
            <td style="width: 16%;">Data: ______________</td>
        </tr>
        <tr>
            <td colspan="2">Despachado por: ______________________________________________</td>
            <td>Data: ______________</td>
            <td></td>
        </tr>
        <tr>
            <td colspan="2"><?= esc($d->vendedor ?: 'Vendedor') ?>: ______________________________________________</td>
            <td>Data: ______________</td>
            <td></td>
        </tr>
    </table>
    <div class="rodape-doc">Emitido pelo Maestria ERP<?= $usuario ? ' por ' . esc($usuario) : '' ?> em <?= esc($emissao) ?>.</div>
</body>
</html>
