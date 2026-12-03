<?php
/**
 * Relatório de comissões em PDF (RelComiss.pas do desktop): as comissões agrupadas por vendedor, com o total de cada
 * vendedor (quantidade, base, % e comissão, como o desktop, mais a paga) e o total geral. Colunas do desktop (cadastro,
 * vencimento, faturamento, cliente, localidade-UF, base, comissão, %, parcela e placa) mais o pedido (opção "Pedido",
 * marcada quando a comissão é sobre o pedido) e a comissão paga. Com os itens, cada comissão tem a sua tabela e os
 * produtos e serviços logo abaixo; sem eles, blocos de 50 linhas (o dompdf esgota a memória com tabelas longas ou aninhadas).
 * Variável: $dados (API /relatorio_comissoes/relatorio).
 */
use App\Controllers\Sales\Commission_report as R;

$o = $dados->opcoes;
$linhasTodas = array_merge(...array_map(fn($g) => $g->linhas, $dados->grupos ?: [(object) ['linhas' => []]]));
$comPlaca = (bool) array_filter($linhasTodas, fn($l) => $l->placa !== '');
$colunas = [['Cadastro', '7%', ''], ['Vencimento', '7%', ''], ['Faturamento', '11%', '']];
if ($o->pedido) $colunas[] = ['Pedido', '7%', ''];
$colunas[] = ['Cliente', '', ''];
if ($comPlaca) $colunas[] = ['Placa', '6%', ''];
array_push($colunas, [$o->base === 'efetiva' ? 'Base efetiva' : 'Base (venda/parc.)', '9%', 'num'], ['%', '5%', 'num'], ['Comissão', '8%', 'num'], ['Paga', '8%', 'num']);
$antesValores = count($colunas) - 4;

$cabecalho = '<thead><tr>' . implode('', array_map(fn($c) => '<th' . ($c[1] ? ' style="width:' . $c[1] . '"' : '') . ($c[2] ? ' class="' . $c[2] . '"' : '') . '>' . esc($c[0]) . '</th>', $colunas)) . '</tr></thead>';
$larguras = '<colgroup>' . implode('', array_map(fn($c) => '<col' . ($c[1] ? ' style="width:' . $c[1] . '"' : '') . '>', $colunas)) . '</colgroup>';

$linhaHtml = function ($l) use ($o, $comPlaca) {
    $fat = esc($l->faturamento) . ($l->parcela !== '' ? '<br><small>Parcela ' . esc($l->parcela) . '</small>' : '');
    $cliente = esc($l->cliente) . ($l->cidade_uf ? '<br><small>' . esc($l->cidade_uf) . '</small>' : '');
    $html = '<tr class="com-linha' . ($l->devolucao ? ' com-devolucao' : '') . '"><td>' . R::data($l->data_cadastro) . '</td><td>' . R::data($l->vencimento) . '</td><td>' . $fat . '</td>';
    if ($o->pedido) $html .= '<td>' . esc(implode(', ', $l->pedidos ?? [])) . '</td>';
    $html .= '<td>' . $cliente . '</td>';
    if ($comPlaca) $html .= '<td>' . esc($l->placa) . '</td>';
    return $html . '<td class="num">' . R::moeda($l->base) . '</td><td class="num">' . R::moeda($l->percentual) . '</td><td class="num">' . R::moeda($l->comissao) . '</td>'
        . '<td class="num">' . ($l->comissao_paga ? R::moeda($l->comissao_paga) : '') . ($l->data_pgto ? '<br><small>' . R::data($l->data_pgto) . '</small>' : '') . '</td></tr>';
};

$itensHtml = function ($itens) {
    if (!$itens) return '';
    $comTotal = (bool) array_filter($itens, fn($i) => $i->total !== null);
    $html = '<table class="det"><thead><tr><th style="width:7%">Tipo</th><th style="width:7%">Código</th><th>Descrição</th><th style="width:4%">Un.</th>'
        . '<th class="num" style="width:7%">Quant.</th><th class="num" style="width:8%">Unitário</th><th class="num" style="width:7%">Desc.</th>'
        . ($comTotal ? '<th class="num" style="width:8%">Tot. c/ desc.</th>' : '') . '<th class="num" style="width:8%">Base</th><th class="num" style="width:5%">%</th><th class="num" style="width:8%">Comissão</th></tr></thead><tbody>';
    foreach ($itens as $i) {
        $html .= '<tr><td>' . esc($i->tipo) . '</td><td>' . esc((string) $i->item) . '</td><td>' . esc((string) $i->descricao) . ($i->pedido ? ' <small>(pedido ' . esc((string) $i->pedido) . ')</small>' : '') . '</td>'
            . '<td>' . esc($i->unidade) . '</td><td class="num">' . ($i->quantidade === null ? '' : R::quantidade($i->quantidade)) . '</td>'
            . '<td class="num">' . ($i->unitario === null ? '' : R::moeda($i->unitario)) . '</td><td class="num">' . ($i->desconto === null ? '' : R::moeda($i->desconto)) . '</td>'
            . ($comTotal ? '<td class="num">' . ($i->total === null ? '' : R::moeda($i->total)) . '</td>' : '')
            . '<td class="num">' . R::moeda($i->base) . '</td><td class="num">' . R::moeda($i->percentual) . '</td><td class="num">' . R::moeda($i->comissao) . '</td></tr>';
    }
    return $html . '</tbody></table>';
};

$totalHtml = fn(string $rotulo, $t) => '<table class="tot">' . $larguras . '<tr><td colspan="' . $antesValores . '">' . esc($rotulo) . ' (' . number_format($t->quantidade, 0, ',', '.') . ' comissões)</td>'
    . '<td class="num">' . R::moeda($t->base) . '</td><td class="num">' . R::moeda($t->percentual) . '</td><td class="num">' . R::moeda($t->comissao) . '</td><td class="num">' . R::moeda($t->paga) . '</td></tr></table>';
?>
<?php if (!$dados->grupos): ?>
    <p>Nenhuma comissão nos filtros escolhidos.</p>
<?php endif ?>
<?php foreach ($dados->grupos as $n => $g): ?>
    <div class="grupo<?= $o->pagina_vendedor && $n > 0 ? ' quebra' : '' ?>">Vendedor<?= $g->indicacao ? '/indicação' : '' ?>: <?= esc($g->vendedor . ' - ' . $g->vendedor_nome) ?></div>
    <?php if ($o->itens): ?>
        <?php foreach ($g->linhas as $l): ?>
            <table class="com"><?= $larguras . $cabecalho ?><tbody><?= $linhaHtml($l) ?></tbody></table>
            <?= $itensHtml($l->itens ?? []) ?>
        <?php endforeach ?>
    <?php else: ?>
        <?php foreach (array_chunk($g->linhas, 50) as $bloco): ?>
            <table class="com"><?= $larguras . $cabecalho ?><tbody><?= implode('', array_map($linhaHtml, $bloco)) ?></tbody></table>
        <?php endforeach ?>
    <?php endif ?>
    <?= $totalHtml('Total do vendedor', $g->totais) ?>
<?php endforeach ?>
<?php if ($dados->grupos): ?>
    <?= $totalHtml('Total geral', $dados->geral) ?>
<?php endif ?>
