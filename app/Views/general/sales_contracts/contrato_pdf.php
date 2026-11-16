<?php
/*
 * PDF padrão do contrato de venda (Dompdf, App\Controllers\General\Sales_contracts::gerarPdf): partes, vigência e
 * cobrança, itens, parcelas, observações, representante e testemunhas e espaço para as assinaturas. É também o
 * arquivo enviado para a assinatura eletrônica. $c = GET /pedidos_venda/:id/contrato/impressao.
 */
$data = fn($d) => $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime((string) $d)) : '';
$moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
$num = fn($v, $casas = 2) => number_format((float) $v, $casas, ',', '.');
$k = $c->contrato ?? (object) [];
$endereco = fn($e, $n, $b, $m, $u) => implode(', ', array_filter([trim((string) $e) . (trim((string) $n) !== '' ? ', ' . trim((string) $n) : ''), trim((string) $b), trim((string) $m) . (trim((string) $u) !== '' ? '/' . trim((string) $u) : '')]));
$titulo = 'Contrato nº ' . $c->codigo . (!empty($k->contrato_pai) ? ' — adendo do contrato nº ' . $k->contrato_pai : '');
?>
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title><?= esc($titulo) ?></title>
<style>
    @page { margin: 28px 34px 44px; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9.5px; color: #1f2937; }
    h1 { font-size: 15px; margin: 0 0 2px; color: #375265; }
    h2 { font-size: 11px; margin: 14px 0 5px; padding-bottom: 3px; border-bottom: 1px solid #cbd5e1; color: #375265; }
    .cabecalho td { vertical-align: top; }
    .logo { max-height: 52px; max-width: 160px; }
    .sub { color: #64748b; font-size: 8.5px; }
    table { width: 100%; border-collapse: collapse; }
    .grade th { background: #eef2f6; text-align: left; font-size: 8.5px; padding: 4px 5px; border-bottom: 1px solid #cbd5e1; }
    .grade td { padding: 4px 5px; border-bottom: 1px solid #e5e7eb; }
    .num { text-align: right; white-space: nowrap; }
    .partes td { width: 50%; vertical-align: top; padding: 6px 8px; border: 1px solid #e5e7eb; }
    .rotulo { color: #64748b; font-size: 8px; text-transform: uppercase; }
    .dados td { padding: 3px 6px 3px 0; }
    .assinaturas td { width: 50%; padding: 40px 18px 4px; text-align: center; vertical-align: bottom; }
    .linha { border-top: 1px solid #334155; padding-top: 4px; }
    .total td { font-weight: bold; }
    .obs { white-space: pre-line; }
</style>
</head>
<body>
<table class="cabecalho">
    <tr>
        <td style="width: 170px"><?php if (!empty($logo)): ?><img class="logo" src="<?= $logo ?>" alt=""><?php endif ?></td>
        <td>
            <h1><?= esc($titulo) ?></h1>
            <div><?= esc($c->empresa_razao ?: $c->empresa_nome) ?><?= !empty($c->empresa_cnpj) ? ' — CNPJ ' . esc($c->empresa_cnpj) : '' ?></div>
            <div class="sub"><?= esc($endereco($c->empresa_endereco ?? '', $c->empresa_numero ?? '', $c->empresa_bairro ?? '', $c->empresa_cidade ?? '', $c->empresa_uf ?? '')) ?></div>
        </td>
        <td class="num sub">Emitido em <?= esc($emissao) ?><br>por <?= esc($usuario) ?><br>Situação: <?= esc($c->situacao_nome ?? '') ?></td>
    </tr>
</table>

<h2>Partes</h2>
<table class="partes">
    <tr>
        <td>
            <div class="rotulo">Contratada</div>
            <strong><?= esc($c->empresa_razao ?: $c->empresa_nome) ?></strong><br>
            <?= !empty($c->empresa_cnpj) ? 'CNPJ ' . esc($c->empresa_cnpj) . '<br>' : '' ?>
            <?= esc($endereco($c->empresa_endereco ?? '', $c->empresa_numero ?? '', $c->empresa_bairro ?? '', $c->empresa_cidade ?? '', $c->empresa_uf ?? '')) ?>
        </td>
        <td>
            <div class="rotulo">Contratante</div>
            <strong><?= esc($c->cliente_nome ?? '') ?></strong><br>
            <?= !empty($c->cliente_documento) ? 'CPF/CNPJ ' . esc($c->cliente_documento) . '<br>' : '' ?>
            <?= esc($endereco($c->cliente_endereco ?? '', $c->cliente_numero ?? '', $c->cliente_bairro ?? '', $c->cliente_cidade ?? '', $c->cliente_uf ?? '')) ?>
            <?php if (!empty($k->cliente_financeiro_nome)): ?><br><span class="sub">Cliente financeiro: <?= esc($k->cliente_financeiro_nome) ?></span><?php endif ?>
            <?php if (!empty($k->responsavel_nome)): ?><br><span class="sub">Responsável financeiro: <?= esc($k->responsavel_nome) ?></span><?php endif ?>
        </td>
    </tr>
</table>

<h2>Vigência e cobrança</h2>
<table class="dados">
    <tr>
        <td><span class="rotulo">Vigência</span><br><?= esc(trim($data($k->inicio_vigencia ?? null) . ' a ' . $data($k->fim_vigencia ?? null), ' a')) ?></td>
        <td><span class="rotulo">Periodicidade</span><br><?= esc($k->periodicidade_nome ?? '') ?></td>
        <td><span class="rotulo">Dia de vencimento</span><br><?= esc($k->dia_vencimento ?? '') ?></td>
        <td><span class="rotulo">Valor do contrato</span><br><strong><?= $moeda($c->total ?? 0) ?></strong></td>
        <?php if ((float) ($k->desconto_vencimento ?? 0) > 0): ?><td><span class="rotulo">Desconto até o vencimento</span><br><?= $moeda($k->desconto_vencimento) ?></td><?php endif ?>
        <?php if (!empty($k->data_fechamento)): ?><td><span class="rotulo">Fechamento</span><br><?= $data($k->data_fechamento) ?></td><?php endif ?>
    </tr>
</table>

<h2>Itens</h2>
<table class="grade">
    <thead><tr><th>Código</th><th>Descrição</th><th class="num">Qtd.</th><th class="num">Unitário</th><th class="num">Total</th></tr></thead>
    <tbody>
    <?php foreach ($c->itens ?? [] as $i): ?>
        <tr>
            <td><?= esc($i->codigo) ?></td>
            <td><?= esc($i->descricao) ?></td>
            <td class="num"><?= $num($i->quantidade, 2) ?><?= !empty($i->unidade) ? ' ' . esc($i->unidade) : '' ?></td>
            <td class="num"><?= $moeda($i->unitario) ?></td>
            <td class="num"><?= $moeda($i->total) ?></td>
        </tr>
    <?php endforeach ?>
    <?php if (empty($c->itens)): ?><tr><td colspan="5" class="sub">Sem itens.</td></tr><?php endif ?>
    <tr class="total"><td colspan="4" class="num">Valor do contrato</td><td class="num"><?= $moeda($c->total ?? 0) ?></td></tr>
    </tbody>
</table>

<h2>Parcelas</h2>
<table class="grade">
    <thead><tr><th>Parcela</th><th>Vencimento</th><th>Tipo de recebimento</th><th class="num">Valor</th></tr></thead>
    <tbody>
    <?php $soma = 0; foreach ($c->parcelas ?? [] as $p): $soma += (float) $p->valor; ?>
        <tr><td><?= esc($p->parcela) ?></td><td><?= $data($p->vencimento) ?></td><td><?= esc($p->tipo_recebimento ?? '') ?></td><td class="num"><?= $moeda($p->valor) ?></td></tr>
    <?php endforeach ?>
    <?php if (empty($c->parcelas)): ?><tr><td colspan="4" class="sub">Sem parcelas.</td></tr><?php else: ?>
        <tr class="total"><td colspan="3" class="num"><?= count($c->parcelas) ?> parcela(s)</td><td class="num"><?= $moeda($soma) ?></td></tr>
    <?php endif ?>
    </tbody>
</table>

<?php if (trim((string) ($c->observacoes ?? '')) !== ''): ?>
    <h2>Observações</h2>
    <div class="obs"><?= esc($c->observacoes) ?></div>
<?php endif ?>

<?php if (!empty($k->represent_legal)): ?>
    <h2>Representante legal</h2>
    <div><?= esc($k->represent_legal) ?><?= !empty($k->cpf_repres) ? ' — CPF ' . esc($k->cpf_repres) : '' ?><?= !empty($k->rg_repres) ? ' — RG ' . esc($k->rg_repres) : '' ?></div>
<?php endif ?>

<h2>Assinaturas</h2>
<p class="sub">Local e data: _______________________________________, ____/____/________</p>
<table class="assinaturas">
    <tr>
        <td><div class="linha"><?= esc($c->empresa_razao ?: $c->empresa_nome) ?><br><span class="sub">Contratada</span></div></td>
        <td><div class="linha"><?= esc(!empty($k->represent_legal) ? $k->represent_legal : ($c->cliente_nome ?? '')) ?><br><span class="sub">Contratante<?= !empty($k->represent_legal) ? ' (representante legal)' : '' ?></span></div></td>
    </tr>
    <tr>
        <td><div class="linha"><?= esc($k->testemunha_1 ?? '') ?: 'Testemunha 1' ?><br><span class="sub"><?= !empty($k->cpf_test_1) ? 'CPF ' . esc($k->cpf_test_1) : 'Testemunha' ?></span></div></td>
        <td><div class="linha"><?= esc($k->testemunha_2 ?? '') ?: 'Testemunha 2' ?><br><span class="sub"><?= !empty($k->cpf_test_2) ? 'CPF ' . esc($k->cpf_test_2) : 'Testemunha' ?></span></div></td>
    </tr>
</table>
</body>
</html>
