<?php
/**
 * Corpo da ficha do lote de montagem (Compras e Estoque > Lotes de montagem > Imprimir), como o relatório da tela do
 * lote no desktop (CadLote.pas btnRelatorioClick): dados do lote, responsáveis, os produtos a montar com o produzido e
 * a composição de cada um (com os custos dos componentes só com a 063.09) e as assinaturas. Um lote por página.
 * Recebe $dados (GET /lote_montagem/0/relatorio?codigos=&custos=).
 */
use App\Controllers\Purchase\Assembly_batch;

$q = fn($v) => Assembly_batch::qtd($v);
$r = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
$d = fn($v) => Assembly_batch::data($v);
$custos = !empty($dados->custos);
$lista = $dados->data ?? [];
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
    <table class="lista">
        <thead>
            <tr>
                <th style="width: 6%">Item</th><th>Produto / componente</th><th class="num" style="width: 14%">Quantidade</th>
                <th class="num" style="width: 12%">Produzido / montado</th><th style="width: 9%">Pedido</th>
                <?php if ($custos): ?><th class="num" style="width: 13%">Custo</th><?php endif ?>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($l->produtos ?? [] as $p): ?>
                <tr>
                    <td class="num"><?= esc($p->item) ?></td>
                    <td><b><?= esc($p->produto . ' - ' . $p->descricao) ?></b><?= !empty($p->observacao) ? '<br><small>' . esc($p->observacao) . '</small>' : '' ?></td>
                    <td class="num"><?= esc($q($p->quantidade) . ' ' . $p->unidade) ?></td>
                    <td class="num"><?= esc($q($p->produzido)) ?></td>
                    <td><?= $p->pedido ? esc($p->pedido) : '—' ?></td>
                    <?php if ($custos): ?><td class="num"><?= esc($r($p->custo_componentes ?? 0)) ?></td><?php endif ?>
                </tr>
                <?php foreach ($p->composicao ?? [] as $c): ?>
                    <tr class="comp">
                        <td></td>
                        <td>&nbsp;&nbsp;↳ <?= esc($c->subproduto . ' - ' . $c->descricao) ?></td>
                        <td class="num"><?= esc($q($c->quantidade) . ' ' . $c->unidade) ?></td>
                        <td class="num"><?= esc($q($c->montada)) ?></td>
                        <td></td>
                        <?php if ($custos): ?><td class="num"><?= esc($r($c->custo_total ?? 0)) ?></td><?php endif ?>
                    </tr>
                <?php endforeach ?>
            <?php endforeach ?>
            <?php if ($custos): ?>
                <tr class="totais"><td colspan="5" class="num">Custo total dos componentes</td><td class="num"><?= esc($r(array_sum(array_map(fn($p) => (float) ($p->custo_componentes ?? 0), $l->produtos ?? [])))) ?></td></tr>
            <?php endif ?>
        </tbody>
    </table>

    <table class="assinaturas">
        <tr><td><div class="linha">Montado por</div></td><td><div class="linha">Conferido por</div></td></tr>
    </table>
    <?php if ($i < count($lista) - 1): ?><div class="quebra"></div><?php endif ?>
<?php endforeach ?>
