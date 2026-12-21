<?php
/**
 * Relatório "por ambiente / contato" de um orçamento, pedido ou OS para o Dompdf (o "Visualizar (Ambiente/Contato)"
 * do desktop, RelOrcAmbiente.pas).
 *
 * @var object      $dados   { agrupar, registro, empresa, ambientes, grupos } de GET /pedidos_venda/:id/relatorio_ambiente
 * @var array       $exibir  valores, marca, referencia (bool)
 * @var string|null $logo    data URI do logo da empresa do registro
 * @var string      $emitido
 */
$moeda = fn($v) => number_format((float) $v, 2, ',', '.');
$qtd = fn($v) => rtrim(rtrim(number_format((float) $v, 4, ',', '.'), '0'), ',');
$e = fn($v) => esc((string) $v);
$r = $dados->registro;
$c = $r->cliente;
$emp = $dados->empresa;
$valores = !empty($exibir['valores']);
$marca = !empty($exibir['marca']);
$referencia = !empty($exibir['referencia']);
$rotuloGrupo = ['ambiente' => 'Ambiente', 'contato' => 'Contato', 'produto' => ''][$dados->agrupar] ?? '';
$titulo = ['ambiente' => 'por ambiente', 'contato' => 'por contato', 'produto' => 'por produto'][$dados->agrupar] ?? '';
$colunas = 4 + ($marca ? 1 : 0) + ($referencia ? 1 : 0) + ($valores ? 2 : 0);
$enderecoEmpresa = trim(implode(', ', array_filter([$emp->endereco, $emp->numero, $emp->bairro])));
$cidadeEmpresa = trim(implode(' - ', array_filter([$emp->cidade, $emp->uf])));
$enderecoCliente = trim(implode(', ', array_filter([$c->endereco, $c->numero, $c->bairro])));
$cidadeCliente = trim(implode(' - ', array_filter([$c->cidade, $c->uf])));
?>
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<style>
    @page { margin: 12mm 10mm 16mm; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 8.5pt; color: #222; }
    table { border-collapse: collapse; width: 100%; }
    .topo { border-bottom: 1.5px solid #375265; padding-bottom: 6px; margin-bottom: 8px; }
    .topo td { vertical-align: top; }
    .logo { width: 150px; }
    .logo img { max-width: 140px; max-height: 60px; }
    .empresa-nome { font-size: 10.5pt; font-weight: bold; }
    .empresa-dados { color: #555; font-size: 7.5pt; }
    .titulo { text-align: right; width: 34%; }
    .titulo h1 { font-size: 12pt; margin: 0 0 2px; color: #375265; white-space: nowrap; }
    .titulo div { font-size: 7.5pt; color: #555; }
    .cabecalho { border: 1px solid #c9d2da; border-radius: 3px; margin-bottom: 10px; }
    .cabecalho td { padding: 3px 6px; vertical-align: top; }
    .rotulo { color: #666; font-size: 7pt; display: block; }
    .grupo { margin-top: 8px; page-break-inside: auto; }
    .grupo-titulo td { background: #375265; color: #fff; font-weight: bold; padding: 3px 5px; font-size: 9pt; }
    .itens th { background: #eef2f5; text-align: left; font-weight: bold; padding: 2px 4px; border-bottom: 1px solid #c9d2da; font-size: 7.5pt; }
    .itens td { padding: 3px 4px; border-bottom: 1px solid #edf0f2; vertical-align: top; }
    .complemento { color: #666; font-size: 7pt; }
    .num { text-align: right; white-space: nowrap; }
    .itens th.num { text-align: right; }
    .subtotal td { font-weight: bold; border-top: 1px solid #c9d2da; border-bottom: none; }
    .totais { width: 45%; margin: 12px 0 0 auto; }
    .totais td { padding: 2px 4px; }
    .total-geral td { font-weight: bold; font-size: 10pt; border-top: 1.5px solid #375265; }
</style>
</head>
<body>
    <table class="topo">
        <tr>
            <?php if ($logo): ?><td class="logo"><img src="<?= $logo ?>" alt=""></td><?php endif ?>
            <td>
                <div class="empresa-nome"><?= $e($emp->razao_social ?: $emp->fantasia) ?></div>
                <div class="empresa-dados">
                    <?= $emp->cnpj ? 'CNPJ ' . $e($emp->cnpj) . '<br>' : '' ?>
                    <?= $e($enderecoEmpresa) ?><?= $cidadeEmpresa ? ' · ' . $e($cidadeEmpresa) : '' ?><?= $emp->cep ? ' · CEP ' . $e($emp->cep) : '' ?><br>
                    <?= $e($emp->telefone) ?><?= $emp->email ? ' · ' . $e($emp->email) : '' ?>
                </div>
            </td>
            <td class="titulo">
                <h1><?= $e($r->entidade) ?> Nº <?= (int) $r->codigo ?></h1>
                <div>Itens <?= $e($titulo) ?><br>Emissão: <?= $e($emitido) ?></div>
            </td>
        </tr>
    </table>

    <table class="cabecalho">
        <tr>
            <td style="width:55%"><span class="rotulo">Cliente</span><b><?= (int) $c->codigo ?> - <?= $e($c->nome) ?></b><?= $c->documento ? '<br>' . $e($c->documento) : '' ?></td>
            <td><span class="rotulo">Contato</span><?= $e($r->contato->nome) ?><?= $r->contato->telefone ? ' · ' . $e($r->contato->telefone) : '' ?></td>
        </tr>
        <tr>
            <td><span class="rotulo">Endereço</span><?= $e($enderecoCliente) ?><?= $cidadeCliente ? ' · ' . $e($cidadeCliente) : '' ?><?= $c->cep ? ' · CEP ' . $e($c->cep) : '' ?></td>
            <td><span class="rotulo">Vendedor</span><?= $e($r->vendedor) ?></td>
        </tr>
        <?php if ($r->forma_pagamento !== ''): ?>
        <tr>
            <td colspan="2"><span class="rotulo">Forma de pagamento</span><?= $e($r->forma_pagamento) ?></td>
        </tr>
        <?php endif ?>
    </table>

    <?php if (!$dados->grupos): ?>
        <p>Este registro não tem produtos.</p>
    <?php endif ?>

    <?php foreach ($dados->grupos as $grupo): ?>
    <table class="itens grupo">
        <thead>
            <?php if ($rotuloGrupo !== ''): ?>
            <tr class="grupo-titulo"><td colspan="<?= $colunas ?>"><?= $e($rotuloGrupo) ?>: <?= $e($grupo->titulo) ?></td></tr>
            <?php endif ?>
            <tr>
                <th style="width:5%">Seq.</th>
                <th>Produto</th>
                <?php if ($marca): ?><th style="width:14%">Marca</th><?php endif ?>
                <?php if ($referencia): ?><th style="width:13%">Identificação</th><?php endif ?>
                <th class="num" style="width:8%">Qtde.</th>
                <th style="width:6%">Un.</th>
                <?php if ($valores): ?><th class="num" style="width:11%">Unitário</th><th class="num" style="width:12%">Total</th><?php endif ?>
            </tr>
        </thead>
        <tbody>
        <?php foreach ($grupo->itens as $i): ?>
            <tr>
                <td><?= (int) $i->sequencia ?></td>
                <td><?= (int) $i->produto ?> - <?= $e($i->descricao) ?><?= $i->complemento !== '' ? '<div class="complemento">' . $e($i->complemento) . '</div>' : '' ?><?= $dados->agrupar === 'ambiente' && $i->contato !== '' ? '<div class="complemento">Contato: ' . $e($i->contato) . '</div>' : '' ?><?= $dados->agrupar === 'contato' && $i->ambiente !== '' ? '<div class="complemento">Ambiente: ' . $e($i->ambiente) . '</div>' : '' ?></td>
                <?php if ($marca): ?><td><?= $e($i->marca) ?></td><?php endif ?>
                <?php if ($referencia): ?><td><?= $e($i->referencia) ?></td><?php endif ?>
                <td class="num"><?= $qtd($i->quantidade) ?></td>
                <td><?= $e($i->unidade) ?></td>
                <?php if ($valores): ?><td class="num"><?= $moeda($i->unitario_liquido) ?></td><td class="num"><?= $moeda($i->total) ?></td><?php endif ?>
            </tr>
        <?php endforeach ?>
        <?php if ($valores): ?>
            <tr class="subtotal"><td colspan="<?= $colunas - 1 ?>" class="num"><?= $rotuloGrupo !== '' ? 'Subtotal ' . $e($grupo->titulo) : 'Total dos produtos' ?></td><td class="num"><?= $moeda($grupo->subtotal) ?></td></tr>
        <?php endif ?>
        </tbody>
    </table>
    <?php endforeach ?>

    <?php if ($valores): $t = $r->totais; ?>
    <table class="totais">
        <tr><td>Produtos</td><td class="num"><?= $moeda($t->produtos) ?></td></tr>
        <?php if ((float) $t->servicos): ?><tr><td>Serviços</td><td class="num"><?= $moeda($t->servicos) ?></td></tr><?php endif ?>
        <?php if ((float) $t->descontos): ?><tr><td>Descontos</td><td class="num">- <?= $moeda($t->descontos) ?></td></tr><?php endif ?>
        <?php if ((float) $t->frete): ?><tr><td>Frete</td><td class="num"><?= $moeda($t->frete) ?></td></tr><?php endif ?>
        <tr class="total-geral"><td>Total geral</td><td class="num">R$ <?= $moeda($t->geral) ?></td></tr>
    </table>
    <?php endif ?>
</body>
</html>
