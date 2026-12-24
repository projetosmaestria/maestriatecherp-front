<?php
/**
 * Corpo da ficha do lote de montagem (Compras e Estoque > Lotes de montagem > Imprimir), como o relatório da tela do
 * lote no desktop (CadLote.pas btnRelatorioClick): dados do lote, responsáveis, os produtos a montar com o produzido e
 * a composição de cada um (com os custos dos componentes só com a 063.09) e as assinaturas. Um lote por página.
 * Opções (no lugar dos relatórios próprios do desktop): componentes por produto, somados no lote ou sem eles, e o estoque
 * atual de cada componente. Os lotes/séries separados aparecem quando o lote tem.
 * Recebe $dados (GET /lote_montagem/0/relatorio?codigos=&custos=&estoque=) e $componentes (produto | somados | sem).
 */
use App\Controllers\Purchase\Assembly_batch;

$q = fn($v) => Assembly_batch::qtd($v);
$r = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
$d = fn($v) => Assembly_batch::data($v);
$custos = !empty($dados->custos);
$lista = $dados->data ?? [];
$componentes = $componentes ?? 'produto';
$estoque = !empty($dados->estoque) && $componentes !== 'sem';
$somar = fn($itens, $campo) => array_sum(array_map(fn($x) => (float) ($x->$campo ?? 0), $itens));
// "Lote A123 (val. 10/01/2027): 4; Série 55: 1"
$separados = fn($lotes) => implode('; ', array_map(fn($s) => implode(' ', array_filter([
    $s->lote !== '' ? 'Lote ' . $s->lote : '', $s->serie !== '' ? 'Série ' . $s->serie : '', $d($s->validade) !== '' ? '(val. ' . $d($s->validade) . ')' : '',
])) . ': ' . $q($s->quantidade), $lotes));
?>
<?php foreach ($lista as $i => $l): ?>
    <table class="dados" style="width: 100%">
        <tr>
            <td class="r">Nº do lote</td><td><b><?= esc($l->codigo) ?></b></td>
            <td class="r">Situação</td><td><?= esc(Assembly_batch::SITUACOES[$l->situacao] ?? $l->situacao) ?></td>
        </tr>
        <tr>
            <td class="r">Abertura</td><td><?= esc($d($l->data_abertura) . ' ' . ($l->hora_abertura ?? '')) ?></td>
            <td class="r">Finalização</td><td><?= !empty($l->data_fechamento) ? esc($d($l->data_fechamento) . ' ' . ($l->hora_fechamento ?? '')) : '—' ?></td>
        </tr>
        <tr>
            <td class="r">Setor de origem</td><td><?= !empty($l->origem) ? esc($l->origem . ' - ' . ($l->setor_nome ?? '')) : 'Sem setor (automático do faturamento)' ?></td>
            <td class="r">Usuário</td><td><?= esc($l->usuario_nome ?: '—') ?></td>
        </tr>
        <tr>
            <td class="r">Responsáveis</td><td colspan="3"><?= esc(implode(', ', array_map(fn($x) => $x->nome, $l->responsaveis ?? [])) ?: '—') ?></td>
        </tr>
    </table>

    <h2 class="secao">Produtos a montar</h2>
    <table class="lista ficha">
        <thead>
            <tr>
                <th style="width: 5%">Item</th><th>Produto<?= $componentes === 'produto' ? ' / componente' : '' ?></th><th class="num" style="width: 13%">Quantidade</th>
                <th class="num" style="width: 11%">Produzido<?= $componentes === 'produto' ? ' / montado' : '' ?></th><th style="width: 16%">Pedido / cliente</th>
                <?php if ($estoque && $componentes === 'produto'): ?><th class="num" style="width: 9%">Estoque atual</th><?php endif ?>
                <?php if ($custos): ?><th class="num" style="width: 12%">Custo</th><?php endif ?>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($l->produtos ?? [] as $p): ?>
                <tr>
                    <td class="num"><?= esc($p->item) ?></td>
                    <td><b><?= esc($p->produto . ' - ' . $p->descricao) ?></b><?= !empty($p->observacao) ? '<br><small>' . esc($p->observacao) . '</small>' : '' ?></td>
                    <td class="num"><?= esc($q($p->quantidade) . ' ' . $p->unidade) ?></td>
                    <td class="num"><?= esc($q($p->produzido)) ?></td>
                    <td><?= $p->pedido ? esc($p->pedido) . (!empty($p->cliente) ? '<br><small>' . esc($p->cliente . ' - ' . $p->cliente_nome) . '</small>' : '') : '—' ?></td>
                    <?php if ($estoque && $componentes === 'produto'): ?><td></td><?php endif ?>
                    <?php if ($custos): ?><td class="num"><?= esc($r($p->custo_componentes ?? 0)) ?></td><?php endif ?>
                </tr>
                <?php foreach ($componentes === 'produto' ? ($p->composicao ?? []) : [] as $c): ?>
                    <tr class="comp">
                        <td></td>
                        <td>&nbsp;&nbsp;↳ <?= esc($c->subproduto . ' - ' . $c->descricao) ?><?= !empty($c->separados) ? '<br><small>&nbsp;&nbsp;&nbsp;&nbsp;Separado: ' . esc($separados($c->separados)) . '</small>' : '' ?></td>
                        <td class="num"><?= esc($q($c->quantidade) . ' ' . $c->unidade) ?></td>
                        <td class="num"><?= esc($q($c->montada)) ?></td>
                        <td></td>
                        <?php if ($estoque): ?><td class="num"><?= esc($q($c->estoque ?? 0)) ?></td><?php endif ?>
                        <?php if ($custos): ?><td class="num"><?= esc($r($c->custo_total ?? 0)) ?></td><?php endif ?>
                    </tr>
                <?php endforeach ?>
            <?php endforeach ?>
            <tr class="totais">
                <td colspan="2">Total de produtos: <?= count($l->produtos ?? []) ?></td>
                <td class="num"><?= esc($q($somar($l->produtos ?? [], 'quantidade'))) ?></td><td class="num"><?= esc($q($somar($l->produtos ?? [], 'produzido'))) ?></td>
                <td></td><?php if ($estoque && $componentes === 'produto'): ?><td></td><?php endif ?><?php if ($custos): ?><td></td><?php endif ?>
            </tr>
            <?php if ($componentes === 'produto' && !empty($l->componentes)): ?>
                <tr class="totais">
                    <td colspan="2">Total de componentes: <?= count($l->componentes) ?></td>
                    <td class="num"><?= esc($q($somar($l->componentes, 'quantidade'))) ?></td><td class="num"><?= esc($q($somar($l->componentes, 'montada'))) ?></td>
                    <td></td><?php if ($estoque): ?><td></td><?php endif ?><?php if ($custos): ?><td></td><?php endif ?>
                </tr>
            <?php endif ?>
            <?php if ($custos): ?>
                <tr class="totais"><td colspan="<?= $estoque && $componentes === 'produto' ? 6 : 5 ?>" class="num">Custo total dos componentes</td><td class="num"><?= esc($r(array_sum(array_map(fn($p) => (float) ($p->custo_componentes ?? 0), $l->produtos ?? [])))) ?></td></tr>
            <?php endif ?>
        </tbody>
    </table>

    <?php if ($componentes === 'somados'): ?>
        <?php
        $porComponente = [];
        foreach ($l->produtos ?? [] as $p) foreach ($p->composicao ?? [] as $c) $porComponente[$c->subproduto] = array_merge($porComponente[$c->subproduto] ?? [], $c->separados ?? []);
        ?>
        <h2 class="secao">Componentes do lote</h2>
        <table class="lista">
            <thead>
                <tr>
                    <th>Componente</th><th class="num" style="width: 16%">Quantidade</th><th class="num" style="width: 13%">Montado</th>
                    <?php if ($estoque): ?><th class="num" style="width: 14%">Estoque atual</th><?php endif ?>
                    <?php if ($custos): ?><th class="num" style="width: 14%">Custo</th><?php endif ?>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($l->componentes ?? [] as $c): ?>
                    <tr>
                        <td><?= esc($c->subproduto . ' - ' . $c->descricao) ?><?= !empty($porComponente[$c->subproduto]) ? '<br><small>Separado: ' . esc($separados($porComponente[$c->subproduto])) . '</small>' : '' ?></td>
                        <td class="num"><?= esc($q($c->quantidade) . ' ' . $c->unidade) ?></td><td class="num"><?= esc($q($c->montada)) ?></td>
                        <?php if ($estoque): ?><td class="num"><?= esc($q($c->estoque ?? 0)) ?></td><?php endif ?>
                        <?php if ($custos): ?><td class="num"><?= esc($r($c->custo_total ?? 0)) ?></td><?php endif ?>
                    </tr>
                <?php endforeach ?>
                <tr class="totais">
                    <td>Total de componentes: <?= count($l->componentes ?? []) ?></td>
                    <td class="num"><?= esc($q($somar($l->componentes ?? [], 'quantidade'))) ?></td><td class="num"><?= esc($q($somar($l->componentes ?? [], 'montada'))) ?></td>
                    <?php if ($estoque): ?><td></td><?php endif ?><?php if ($custos): ?><td></td><?php endif ?>
                </tr>
            </tbody>
        </table>
    <?php endif ?>

    <table class="assinaturas">
        <tr><td><div class="linha">Montado por</div></td><td><div class="linha">Conferido por</div></td></tr>
    </table>
    <?php if ($i < count($lista) - 1): ?><div class="quebra"></div><?php endif ?>
<?php endforeach ?>
