<?php
/**
 * Relatório "Análise de compras" (Dompdf): um orçamento por página, com o preço e o histórico de compras de cada
 * item e o giro (frequência de compra). Dados de GET /orcamentos_compra/analise.
 */
$moeda = fn($v) => 'R$ ' . number_format((float) $v, abs((float) $v) > 0 && abs((float) $v) < 1 ? 4 : 2, ',', '.');
$qtd = function ($v) {
    $v = (float) $v;
    return floor($v) == $v ? number_format($v, 0, ',', '.') : rtrim(rtrim(number_format($v, 3, ',', '.'), '0'), ',');
};
$data = fn($d) => $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime($d)) : '';
$pct = fn($v) => ($v > 0 ? '+' : '') . number_format((float) $v, 1, ',', '.') . '%';
$dias = fn($n) => $n === null ? '—' : $n . ($n == 1 ? ' dia' : ' dias');
$RITMOS = [
    'mais_espacado' => ['mais espaçado que o normal', 'verde'],
    'mais_cedo'     => ['mais cedo que o normal', 'amarelo'],
    'normal'        => ['no ritmo normal', 'cinza'],
];
?>
<!DOCTYPE html>
<html lang="pt-br">
<head>
<meta charset="utf-8">
<title>Análise de compras</title>
<style>
    @page { margin: 26px 30px 40px 30px; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 8.5px; color: #1f2937; }
    .orcamento + .orcamento { page-break-before: always; }
    table { border-collapse: collapse; width: 100%; }
    td { vertical-align: top; padding: 0; }
    .titulo { font-size: 14px; font-weight: bold; color: #1f4e79; }
    .sub { color: #6b7280; font-size: 8.5px; margin-top: 2px; }
    .numero-rotulo { color: #6b7280; font-size: 8px; text-align: right; }
    .numero { font-size: 13px; font-weight: bold; text-align: right; }
    .linha-azul { border-bottom: 2px solid #1f4e79; margin: 6px 0 8px; }
    .quadro { background: #f3f5f8; border-radius: 4px; padding: 6px 8px; margin-bottom: 7px; }
    .rotulo { color: #6b7280; font-size: 7px; text-transform: uppercase; letter-spacing: .3px; }
    .forte { font-weight: bold; }
    .item { border: 1px solid #d6dce4; border-radius: 4px; margin-bottom: 7px; page-break-inside: avoid; }
    .item-cab { background: #1f4e79; color: #fff; padding: 3px 8px; font-weight: bold; font-size: 9px; }
    .item-cab .cod { font-weight: normal; font-size: 7.5px; text-align: right; }
    .bloco { padding: 4px 8px; }
    .bloco-hist { padding: 4px 8px; background: #f8fafc; border-left: 1px solid #d6dce4; }
    .secao { color: #6b7280; font-size: 7px; font-weight: bold; text-transform: uppercase; letter-spacing: .3px; margin-bottom: 2px; }
    .dados td { padding: 1px 0; }
    .dados td.v { text-align: right; font-weight: bold; }
    .preco { color: #1f4e79; font-size: 10px; }
    .selo { font-size: 7px; font-weight: bold; padding: 1px 4px; border-radius: 6px; }
    .verde { background: #dcfce7; color: #166534; }
    .vermelho { background: #fee2e2; color: #991b1b; }
    .amarelo { background: #fef3c7; color: #92400e; }
    .cinza { background: #e5e7eb; color: #374151; }
    .alerta { background: #fef3c7; color: #92400e; font-weight: bold; font-size: 7.5px; padding: 3px 6px; margin-top: 3px; border-radius: 3px; }
    .giro { border-top: 1px solid #d6dce4; padding: 4px 8px 5px; background: #f8fafc; }
    .giro td { padding-right: 6px; }
    .giro .r { color: #6b7280; font-size: 7px; }
    .giro .val { font-size: 10px; font-weight: bold; }
    .ultimas { color: #6b7280; font-size: 7.5px; margin-top: 3px; }
    .ultimas b { color: #1f4e79; }
    .total { text-align: right; margin: 2px 0 4px; font-size: 9px; color: #6b7280; }
    .total b { font-size: 12px; color: #1f4e79; margin-left: 8px; }
    .rodape { border-top: 1px solid #d6dce4; padding-top: 4px; font-size: 7px; color: #6b7280; }
    .vazio { color: #6b7280; font-style: italic; }
</style>
</head>
<body>
<?php foreach ($orcamentos as $o):
    $periodo = $data($o->periodo->inicio) . ' a ' . $data($o->periodo->fim);
    $fornecedor = trim($o->fornecedor_razao_social ?? '') ?: ($o->fornecedor_nome ?? '');
?>
<div class="orcamento">
    <table>
        <tr>
            <td>
                <div class="titulo">Análise de Preço e Histórico — Orçamento <?= esc($o->codigo) ?></div>
                <div class="sub"><?= esc($o->empresa ?? '') ?><?= !empty($o->comprador_nome) ? ' · Comprador: ' . esc($o->comprador_nome) : '' ?> · <?= esc($o->situacao_nome) ?></div>
            </td>
            <td style="width: 120px;">
                <div class="numero-rotulo">Orçamento N.º</div>
                <div class="numero"><?= esc($o->codigo) ?></div>
                <div class="numero-rotulo">Emitido em <?= $data($o->data_cadastro) ?></div>
            </td>
        </tr>
    </table>
    <div class="linha-azul"></div>

    <div class="quadro">
        <table>
            <tr>
                <td style="width: 50%; padding-right: 10px;">
                    <div class="rotulo">Fornecedor proposto neste orçamento</div>
                    <div class="forte"><?= esc($o->fornecedor_codigo) ?> — <?= esc($fornecedor) ?></div>
                </td>
                <td>
                    <div class="rotulo">Base de comparação</div>
                    <div class="forte">Histórico de compras <?= $periodo ?> (excluindo este próprio pedido)</div>
                </td>
            </tr>
        </table>
    </div>

    <?php if (empty($o->itens)): ?>
        <p class="vazio">Este orçamento não tem itens.</p>
    <?php endif ?>

    <?php foreach ($o->itens as $i):
        $u = $i->ultima_compra;
        $g = $i->giro;
        $n = (int) $g->compras;
    ?>
    <div class="item">
        <div class="item-cab">
            <table>
                <tr>
                    <td><?= esc($i->descricao) ?></td>
                    <td class="cod" style="width: 90px;">Código <?= esc($i->produto_codigo) ?></td>
                </tr>
            </table>
        </div>
        <table>
            <tr>
                <td class="bloco" style="width: 50%;">
                    <div class="secao">Pedido neste orçamento</div>
                    <table class="dados">
                        <tr><td>Fornecedor</td><td class="v"><?= esc($o->fornecedor_nome ?? '') ?></td></tr>
                        <tr><td>Quantidade</td><td class="v"><?= $qtd($i->quantidade) ?><?= $i->unidade ? ' ' . esc($i->unidade) : '' ?></td></tr>
                        <tr><td>Preço unitário</td><td class="v preco"><?= $moeda($i->unitario) ?></td></tr>
                        <tr><td>Total</td><td class="v"><?= $moeda($i->total) ?></td></tr>
                    </table>
                </td>
                <td class="bloco-hist">
                    <div class="secao">Histórico de compras deste item</div>
                    <?php if ($u): ?>
                        <table class="dados">
                            <tr><td>Última compra (antes deste pedido)</td><td class="v"><?= $data($u->data) ?></td></tr>
                            <tr><td>Fornecedor</td><td class="v"><?= esc($u->fornecedor_nome) ?></td></tr>
                            <tr><td>Preço pago</td><td class="v"><?= $moeda($u->unitario) ?>
                                <?php if ($u->variacao_preco !== null): ?>
                                    <span class="selo <?= $u->variacao_preco < 0 ? 'verde' : ($u->variacao_preco > 0 ? 'vermelho' : 'cinza') ?>"><?= $pct($u->variacao_preco) ?></span>
                                <?php endif ?>
                            </td></tr>
                            <tr><td>Dias desde a compra</td><td class="v"><?= $dias($u->dias) ?></td></tr>
                        </table>
                        <?php if ($u->fornecedor_diferente): ?>
                            <div class="alerta">Fornecedor diferente do proposto — da última vez foi <?= esc($u->fornecedor_nome) ?>, agora é <?= esc($o->fornecedor_nome ?? '') ?></div>
                        <?php endif ?>
                    <?php else: ?>
                        <p class="vazio">Nenhuma compra registrada deste item em notas de entrada.</p>
                    <?php endif ?>
                </td>
            </tr>
        </table>
        <div class="giro">
            <div class="secao">Giro deste item (frequência de compra)</div>
            <table>
                <tr>
                    <td style="width: 17%;"><div class="r">Nº de compras no período</div><div class="val"><?= $n ?></div></td>
                    <td style="width: 17%;"><div class="r">Intervalo médio entre compras</div><div class="val"><?= $g->intervalo_medio !== null ? $dias($g->intervalo_medio) : '—' ?></div></td>
                    <td style="width: 26%;"><div class="r">Dias desde a última compra</div>
                        <div class="val"><?= $dias($g->dias_desde_ultima) ?>
                            <?php if ($g->ritmo && isset($RITMOS[$g->ritmo])): ?>
                                <span class="selo <?= $RITMOS[$g->ritmo][1] ?>"><?= $RITMOS[$g->ritmo][0] ?></span>
                            <?php endif ?>
                        </div>
                    </td>
                    <td style="width: 18%;"><div class="r">Quantidade média por compra</div><div class="val"><?= $g->quantidade_media !== null ? $qtd(round($g->quantidade_media)) : '—' ?></div></td>
                    <td><div class="r">Quantidade deste pedido</div>
                        <div class="val"><?= $qtd($i->quantidade) ?>
                            <?php if ($g->variacao_quantidade !== null): ?>
                                <span class="selo <?= abs($g->variacao_quantidade) < 0.05 ? 'cinza' : 'amarelo' ?>"><?= $pct($g->variacao_quantidade) ?></span>
                            <?php endif ?>
                        </div>
                    </td>
                </tr>
            </table>
            <div class="ultimas">
                <?php if ($g->quantidades): ?>
                    Últimas quantidades compradas: <?= implode(' → ', array_map($qtd, $g->quantidades)) ?> → <b><?= $qtd($i->quantidade) ?> (este pedido)</b>
                <?php else: ?>
                    Sem compras deste item no período.
                <?php endif ?>
            </div>
        </div>
    </div>
    <?php endforeach ?>

    <div class="total">Total de produtos do orçamento <b><?= $moeda($o->total_produtos) ?></b></div>
    <div class="rodape">
        <b>Como ler:</b> este painel mostra, para cada item, o que está sendo pedido agora ao lado do que foi pago e de quem na última vez, e embaixo o giro — com que frequência e em que quantidade esse item costuma ser comprado, para você avaliar se este pedido está no ritmo normal ou fora do padrão. Nada aqui indica aprovação automática; itens sem histórico no período aparecem assim por terem sido comprados antes de <?= $data($o->periodo->inicio) ?> ou por serem raros.
        Gerado a partir do Orçamento N.º <?= esc($o->codigo) ?> e do histórico de compras (notas fiscais de entrada) de <?= $periodo ?>, em <?= esc($emissao) ?><?= $usuario ? ' por ' . esc($usuario) : '' ?>.
    </div>
</div>
<?php endforeach ?>
</body>
</html>
