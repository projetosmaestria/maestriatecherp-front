<?php
/**
 * Corpo do relatório da transferência entre setores (Compras e Estoque > Transferências entre setores > Imprimir), como
 * o relatório do desktop (TransferenciaEntreSetores.pas, relatorioTransferenciasEntreSetores.fr3): dados da
 * transferência, os produtos com a quantidade (e o custo, com 053.08, ou o preço de venda da tabela padrão, com 053.09),
 * os lotes/séries e as assinaturas "Entregue por" e "Recebido por". Uma transferência por página.
 * Recebe $dados (GET /transferencia_setores/0/relatorio?codigos=).
 */
use App\Controllers\Purchase\Stock_transfers;

$q = fn($v) => Stock_transfers::qtd($v);
$r = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
$d = fn($v) => Stock_transfers::data($v);
$valores = $dados->valores ?? '';
$lista = $dados->data ?? [];
$setor = fn($c, $n) => $c ? $c . ' - ' . $n : '—';
?>
<?php foreach ($lista as $i => $t): ?>
    <table class="dados" style="width: 100%">
        <tr>
            <td class="r">Nº da transferência</td><td><b><?= esc($t->codigo) ?></b></td>
            <td class="r">Situação</td><td><?= esc(Stock_transfers::SITUACOES[$t->situacao] ?? $t->situacao) ?><?= !empty($t->data_efetuacao) ? ' em ' . esc($d($t->data_efetuacao)) : '' ?></td>
        </tr>
        <tr>
            <td class="r">Data</td><td><?= esc($d($t->data_mov)) ?></td>
            <td class="r">Responsável</td><td><?= esc($t->responsavel_nome ?: '—') ?></td>
        </tr>
        <tr>
            <td class="r">Setor de origem</td><td><?= esc($setor($t->origem, $t->origem_nome ?? '')) ?></td>
            <td class="r">Setor de destino</td><td><?= esc($setor($t->destino, $t->destino_nome ?? '')) ?></td>
        </tr>
        <tr>
            <td class="r">Requerente</td><td><?= esc($t->requerente_nome ?: '—') ?></td>
            <td class="r">Centro de custo</td><td><?= esc($t->centro_custo_nome ?: '—') ?></td>
        </tr>
        <?php if (!empty($t->producao) || !empty($t->pedido)): ?>
        <tr>
            <td class="r">Ordem de produção</td><td><?= !empty($t->op) ? esc(($t->op->cod_producao ?: $t->op->codigo) . ' - ' . ($t->op->produto_descricao ?? '')) : ($t->producao ? esc($t->producao) : '—') ?></td>
            <td class="r">Pedido</td><td><?= $t->pedido ? esc($t->pedido) : '—' ?></td>
        </tr>
        <?php endif ?>
        <tr><td class="r">Histórico</td><td colspan="3" style="white-space: pre-wrap"><?= esc($t->historico) ?></td></tr>
    </table>

    <h2 class="secao">Produtos</h2>
    <table class="lista">
        <thead>
            <tr>
                <th style="width: 5%">Item</th>
                <th style="width: 9%">Código</th>
                <th>Produto</th>
                <th class="direita" style="width: 13%">Quantidade</th>
                <?php if ($valores === 'custo'): ?>
                    <th class="direita" style="width: 12%">Custo (unid. base)</th><th class="direita" style="width: 12%">Total</th>
                <?php elseif ($valores === 'preco'): ?>
                    <th class="direita" style="width: 12%">Preço (unid. base)</th><th class="direita" style="width: 12%">Total</th>
                <?php endif ?>
            </tr>
        </thead>
        <tbody>
            <?php $total = 0; foreach ($t->itens as $it): ?>
                <?php $valor = $valores === 'custo' ? (float) ($it->valor_custo ?? 0) : ($valores === 'preco' ? (float) ($it->valor_preco ?? 0) : 0); $total += $valor; ?>
                <tr>
                    <td class="num"><?= esc($it->item) ?></td>
                    <td class="num"><?= esc($it->produto) ?></td>
                    <td><?= esc($it->descricao) ?><?php if (($it->fator ?? 1) != 1): ?><div class="sub">= <?= $q($it->quantidade_base) ?> <?= esc($it->unidade_base) ?></div><?php endif ?></td>
                    <td class="num direita"><?= $q($it->quantidade) ?> <?= esc($it->unidade) ?></td>
                    <?php if ($valores === 'custo'): ?>
                        <td class="num direita"><?= $r($it->custo ?? 0) ?></td><td class="num direita"><?= $r($valor) ?></td>
                    <?php elseif ($valores === 'preco'): ?>
                        <td class="num direita"><?= $r($it->preco ?? 0) ?></td><td class="num direita"><?= $r($valor) ?></td>
                    <?php endif ?>
                </tr>
            <?php endforeach ?>
            <?php if ($valores !== ''): ?>
                <tr class="totais"><td colspan="5" class="direita">Total da transferência</td><td class="num direita"><?= $r($total) ?></td></tr>
            <?php endif ?>
        </tbody>
    </table>

    <?php $comLotes = array_filter($t->itens, fn($it) => !empty($it->lotes)); ?>
    <?php if ($comLotes): ?>
        <h2 class="secao">Lotes e séries</h2>
        <table class="lista">
            <thead><tr><th style="width: 9%">Código</th><th>Produto</th><th style="width: 18%">Lote</th><th style="width: 18%">Série</th><th style="width: 11%">Validade</th><th class="direita" style="width: 12%">Quantidade</th></tr></thead>
            <tbody>
                <?php foreach ($comLotes as $it): foreach ($it->lotes as $l): ?>
                    <tr>
                        <td class="num"><?= esc($it->produto) ?></td><td><?= esc($it->descricao) ?></td>
                        <td><?= esc($l->lote ?: '—') ?></td><td><?= esc($l->serie ?: '—') ?></td><td><?= esc($d($l->validade ?? null) ?: '—') ?></td>
                        <td class="num direita"><?= $q($l->quantidade) ?> <?= esc($it->unidade) ?></td>
                    </tr>
                <?php endforeach; endforeach ?>
            </tbody>
        </table>
    <?php endif ?>

    <table class="assinaturas">
        <tr>
            <td><div class="linha">Entregue por</div><div class="sub"><?= esc($setor($t->origem, $t->origem_nome ?? '')) ?></div></td>
            <td><div class="linha">Recebido por</div><div class="sub"><?= esc($setor($t->destino, $t->destino_nome ?? '')) ?></div></td>
        </tr>
    </table>
    <?php if ($i < count($lista) - 1): ?><div class="quebra"></div><?php endif ?>
<?php endforeach ?>
