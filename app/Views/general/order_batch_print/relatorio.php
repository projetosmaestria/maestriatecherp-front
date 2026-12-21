<?php
/**
 * Relatórios do lote para o Dompdf (os do desktop: relação de pedidos, com grades e simplificado de 80 colunas).
 *
 * @var object $dados   { empresas, pedidos, totais } de POST /impressao_pedido_lote/dados
 * @var string $modelo  completo | grades | simplificado
 * @var bool   $valores mostra os valores
 * @var string $emitido
 * @var bool   $avulso  um registro só, pelo "Mais ações" de orçamentos, pedidos e OS
 */
$moeda = fn($v) => number_format((float) $v, 2, ',', '.');
$qtd = fn($v) => rtrim(rtrim(number_format((float) $v, 4, ',', '.'), '0'), ',');
$data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
$e = fn($v) => esc((string) $v);
$empresas = (array) $dados->empresas;
$empresa = fn($p) => $empresas[$p->filial] ?? $empresas[(string) $p->filial] ?? null;
$endereco = fn($c) => trim(implode(', ', array_filter([$c->endereco, $c->numero, $c->complemento])));
$telefones = fn($c) => implode(' / ', array_filter([$c->celular, $c->telefone]));
$simples = $modelo === 'simplificado';
$avulso = !empty($avulso);
$titulos = $avulso
    ? ['completo' => $valores ? 'Relatório padrão' : 'Relatório sem valores', 'grades' => 'Relatório com grades', 'simplificado' => 'Impressão']
    : ['completo' => 'Relatório de pedidos em lote', 'grades' => 'Relatório de pedidos em lote (grades)', 'simplificado' => 'Impressão em lote'];
$primeira = $dados->pedidos[0] ?? null;
$empresaTopo = $primeira ? $empresa($primeira) : null;
?>
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<style>
    @page { margin: <?= $simples ? '6mm 4mm' : '12mm 10mm 14mm' ?>; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: <?= $simples ? '7.5pt' : '8.5pt' ?>; color: #222; }
    h1 { font-size: 12pt; margin: 0; }
    .topo { border-bottom: 1.5px solid #375265; padding-bottom: 4px; margin-bottom: 8px; }
    .topo .direita { float: right; text-align: right; font-size: 7.5pt; color: #555; }
    .pedido { border: 1px solid #c9d2da; border-radius: 3px; padding: 6px 8px; margin-bottom: 10px; page-break-inside: avoid; }
    .cabecalho td { padding: 1px 4px 1px 0; vertical-align: top; }
    .rotulo { color: #666; white-space: nowrap; }
    table { border-collapse: collapse; width: 100%; }
    .itens { margin-top: 5px; }
    .itens th { background: #eef2f5; text-align: left; font-weight: bold; padding: 2px 3px; border-bottom: 1px solid #c9d2da; }
    .itens td { padding: 2px 3px; border-bottom: 1px solid #edf0f2; }
    .num { text-align: right; white-space: nowrap; }
    .grade td { background: #f7f9fb; font-weight: bold; }
    .subtotal td { font-weight: bold; border-top: 1px solid #c9d2da; }
    .rodape td { padding: 2px 4px 0 0; }
    .total-geral { font-weight: bold; font-size: 9.5pt; }
    .resumo { margin-top: 6px; text-align: right; font-weight: bold; }
    .s-pedido { border-bottom: 1px dashed #555; padding-bottom: 6px; margin-bottom: 6px; }
    .s-pedido .itens th, .s-pedido .itens td { padding: 1px 1px; font-size: 7pt; }
    .grande { font-size: 10pt; font-weight: bold; }
</style>
</head>
<body>
<?php if (!$simples): ?>
    <div class="topo">
        <div class="direita">Emitido em <?= $e($emitido) ?><br><?= (int) $dados->totais->pedidos ?> pedido(s)<?= $valores ? ' · R$ ' . $moeda($dados->totais->total) : '' ?></div>
        <h1><?= $e($titulos[$modelo]) ?></h1>
        <?php if ($empresaTopo): ?><div><?= $e($empresaTopo->razao_social) ?><?= $empresaTopo->cnpj ? ' · CNPJ ' . $e($empresaTopo->cnpj) : '' ?></div><?php endif; ?>
    </div>
<?php endif; ?>

<?php foreach ($dados->pedidos as $p): $c = $p->cliente; $emp = $empresa($p); ?>
<?php if ($simples): ?>
    <div class="s-pedido">
        <?php if ($emp): ?><div>Filial: <?= (int) $p->filial ?> - <?= $e($emp->razao_social) ?><br>CNPJ: <?= $e($emp->cnpj) ?></div><?php endif; ?>
        <div>Vend.: <?= (int) $p->vendedor->codigo ?> / <?= $e($p->vendedor->nome) ?></div>
        <?php if ($p->id_interna !== ''): ?><div>Pedido vendedor: <?= $e($p->id_interna) ?></div><?php endif; ?>
        <?php if ($p->pedido_precode !== ''): ?><div>Pedido Precode: <?= $e($p->pedido_precode) ?></div><?php endif; ?>
        <div class="grande">Pedido: #<?= str_pad((string) $p->codigo, 7, '0', STR_PAD_LEFT) ?>#</div>
        <div>Data do pedido: <?= $data($p->data_cadastro) ?></div>
        <div>Cliente: <?= $e(mb_strtoupper($c->apelido ?: $c->nome)) ?></div>
        <div>CPF/CNPJ: <?= $e($c->documento) ?></div>
        <table class="itens">
            <thead><tr><th>Produto</th><th class="num">Qtde.</th><?php if ($valores): ?><th class="num">Vl.Unit</th><th class="num">Total</th><?php endif; ?></tr></thead>
            <tbody>
            <?php foreach (array_merge($p->produtos, $p->servicos) as $i): ?>
                <tr><td><?= (int) $i->codigo ?> <?= $e($i->descricao) ?></td><td class="num"><?= $qtd($i->quantidade) ?></td>
                    <?php if ($valores): ?><td class="num"><?= $moeda($i->unitario) ?></td><td class="num"><?= $moeda($i->total) ?></td><?php endif; ?></tr>
            <?php endforeach; ?>
            </tbody>
        </table>
        <div># Itens: <?= count($p->produtos) + count($p->servicos) ?><?= $valores ? ' · Total produtos: ' . $moeda($p->total_produtos) : '' ?></div>
        <div style="margin-top:3px"><b>Dados para NF-e:</b><br><?= $e(mb_strtoupper($c->apelido ?: $c->nome)) ?><br>
            <?= $e(trim($endereco($c) . ' ' . $c->bairro)) ?><br><?= $e($c->cidade) ?>-<?= $e($c->uf) ?> CEP: <?= $e($c->cep) ?></div>
        <div style="font-size:6.5pt;color:#555"><?= $e($titulos['simplificado']) ?> · <?= $e($emitido) ?></div>
    </div>
<?php else: ?>
    <div class="pedido">
        <table class="cabecalho">
            <tr>
                <td class="rotulo">Pedido nº:</td><td><b><?= $p->id_interna !== '' ? $e($p->id_interna) . ' - ' : '' ?>Interno nº <?= (int) $p->codigo ?></b> <span class="rotulo">(<?= $e($p->texto_tipo) ?>, <?= $e($p->texto_situacao) ?>)</span></td>
                <td class="rotulo">Emissão:</td><td><?= $data($p->data_cadastro) ?></td>
            </tr>
            <tr><td class="rotulo">Cliente:</td><td><?= (int) $c->codigo ?> / <?= $e($c->nome) ?><?= $c->contato ? ' / ' . $e($c->contato) : '' ?></td><td class="rotulo">CNPJ/CPF:</td><td><?= $e($c->documento) ?></td></tr>
            <tr><td class="rotulo">Endereço:</td><td><?= $e($endereco($c)) ?></td><td class="rotulo">Inscr. estadual:</td><td><?= $e($c->inscricao) ?></td></tr>
            <tr><td class="rotulo">Bairro:</td><td><?= $e($c->bairro) ?> · <span class="rotulo">Cidade:</span> <?= $e($c->cidade) ?><?= $c->uf ? '-' . $e($c->uf) : '' ?> · <span class="rotulo">CEP:</span> <?= $e($c->cep) ?></td>
                <td class="rotulo">Telefones:</td><td><?= $e($telefones($c)) ?></td></tr>
            <tr><td class="rotulo">Vendedor:</td><td colspan="3"><?= $e($p->vendedor->nome) ?></td></tr>
        </table>

        <?php if ($p->produtos): ?>
        <table class="itens">
            <thead><tr><th>Item</th><th>Referência</th><th>Produto</th><th>Local</th><th class="num">Qtde</th>
                <?php if ($valores): ?><th class="num">Valor unit.</th><th class="num">Desc.</th><th class="num">Total</th><?php endif; ?></tr></thead>
            <tbody>
            <?php
            $blocos = $modelo === 'grades' ? $p->grades : [(object) ['nome' => '', 'itens' => $p->produtos]];
            foreach ($blocos as $g):
                if ($modelo === 'grades'): ?>
                <tr class="grade"><td colspan="<?= $valores ? 8 : 5 ?>"><?= $e($g->nome) ?></td></tr>
                <?php endif;
                foreach ($g->itens as $i): ?>
                <tr><td><?= (int) $i->sequencia ?></td><td><?= $e($i->referencia) ?></td><td><?= (int) $i->codigo ?> - <?= $e($i->descricao) ?></td><td><?= $e($i->local) ?></td>
                    <td class="num"><?= $qtd($i->quantidade) ?> <?= $e($i->unidade) ?></td>
                    <?php if ($valores): ?><td class="num"><?= $moeda($i->unitario) ?></td><td class="num"><?= $moeda($i->desconto) ?></td><td class="num"><?= $moeda($i->total) ?></td><?php endif; ?></tr>
                <?php endforeach;
                if ($modelo === 'grades'): ?>
                <tr class="subtotal"><td colspan="4"><?= count($g->itens) ?> item(ns) da grade</td><td class="num"><?= $qtd($g->quantidade) ?></td>
                    <?php if ($valores): ?><td></td><td></td><td class="num"><?= $moeda($g->total) ?></td><?php endif; ?></tr>
                <?php endif;
            endforeach; ?>
            </tbody>
        </table>
        <?php endif; ?>

        <?php if ($p->servicos): ?>
        <table class="itens">
            <thead><tr><th>Item</th><th>Serviço</th><th class="num">Qtde</th><?php if ($valores): ?><th class="num">Valor unit.</th><th class="num">Desc.</th><th class="num">Total</th><?php endif; ?></tr></thead>
            <tbody>
            <?php foreach ($p->servicos as $i): ?>
                <tr><td><?= (int) $i->sequencia ?></td><td><?= (int) $i->codigo ?> - <?= $e($i->descricao) ?></td><td class="num"><?= $qtd($i->quantidade) ?></td>
                    <?php if ($valores): ?><td class="num"><?= $moeda($i->unitario) ?></td><td class="num"><?= $moeda($i->desconto) ?></td><td class="num"><?= $moeda($i->total) ?></td><?php endif; ?></tr>
            <?php endforeach; ?>
            </tbody>
        </table>
        <?php endif; ?>

        <table class="rodape">
            <tr>
                <td><span class="rotulo">Pagamento:</span> <?= $e($p->recebimento ?: $p->forma_pagamento) ?></td>
                <td><span class="rotulo">Transportadora:</span> <?= $e($p->transportadora) ?></td>
                <?php if ($valores): ?>
                <td class="num"><span class="rotulo">Frete:</span> <?= $moeda($p->frete) ?></td>
                <td class="num"><span class="rotulo">Desc.:</span> <?= $moeda($p->descontos) ?></td>
                <td class="num total-geral">Geral: R$ <?= $moeda($p->total) ?></td>
                <?php endif; ?>
            </tr>
        </table>
    </div>
<?php endif; ?>
<?php endforeach; ?>

<?php if (!$simples && $valores): ?>
    <div class="resumo"><?= (int) $dados->totais->pedidos ?> pedido(s) · Total geral: R$ <?= $moeda($dados->totais->total) ?></div>
<?php endif; ?>
</body>
</html>
