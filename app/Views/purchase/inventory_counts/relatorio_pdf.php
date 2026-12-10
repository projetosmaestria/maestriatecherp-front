<?php
/**
 * Corpo dos relatórios do balanço no modelo includes/relatorio_pdf.php (cabeçalho, filtros e páginas vêm do modelo).
 * $tipo: contagem | branco | acompanhamento | final | diferenca | pedidos | lotes; $dados: resposta de
 * GET /balanco/:id/relatorio; $custos: o usuário vê custos (009.11).
 */
use App\Controllers\Purchase\Inventory_counts as B;

$q = fn($v) => B::qtd($v);
$classe = fn($v) => (float) $v > 0 ? 'ent' : ((float) $v < 0 ? 'sai' : '');
?>
<?php if ($tipo === 'pedidos'): ?>
    <table class="lista">
        <thead><tr><th>Pedido</th><th>Data</th><th>Cliente</th><th>Produto</th><th>Un.</th><th class="direita">Pendente</th><th>Separado</th></tr></thead>
        <tbody>
        <?php foreach ($dados->data as $r): ?>
            <tr>
                <td><?= (int) $r->pedido ?></td><td><?= esc(B::data($r->data ?? '')) ?></td><td><?= esc($r->cliente ?? '') ?></td>
                <td><?= (int) $r->produto ?> - <?= esc($r->descricao ?? '') ?></td><td><?= esc($r->unidade ?? '') ?></td>
                <td class="direita"><?= $q($r->pendente) ?></td><td><?= ($r->separado ?? '') === 'S' ? 'Sim' : 'Não' ?></td>
            </tr>
        <?php endforeach ?>
        <?php if (!$dados->data): ?><tr><td colspan="7">Nenhum pedido em aberto com produtos do balanço.</td></tr><?php endif ?>
        </tbody>
    </table>
<?php elseif ($tipo === 'lotes'): ?>
    <table class="lista">
        <thead><tr><th>Produto</th><th>Etapa</th><th>Lote</th><th>Série</th><th>Validade</th><th class="direita">Saldo na abertura</th><th class="direita">Contado</th></tr></thead>
        <tbody>
        <?php foreach ($dados->data as $r): ?>
            <tr>
                <td><?= (int) $r->produto ?> - <?= esc($r->descricao ?? '') ?></td><td><?= esc($r->etapa) ?></td><td><?= esc($r->lote ?? '') ?></td>
                <td><?= esc($r->serie ?? '') ?></td><td><?= esc(B::data($r->validade ?? '')) ?></td>
                <td class="direita"><?= $q($r->estoque) ?></td><td class="direita"><?= $q($r->quantidade) ?></td>
            </tr>
        <?php endforeach ?>
        <?php if (!$dados->data): ?><tr><td colspan="7">O balanço não tem produtos com lote ou série.</td></tr><?php endif ?>
        </tbody>
    </table>
<?php elseif (in_array($tipo, ['contagem', 'branco'], true)): ?>
    <table class="lista">
        <thead>
            <tr><th>Cód.</th><th>Produto</th><th>Local</th><th>Un.</th>
                <?php if ($tipo === 'contagem'): ?><th class="direita">Contagem</th><th class="direita">Recontagem</th><?php else: ?><th>Contagem</th><th>Recontagem</th><?php endif ?>
            </tr>
        </thead>
        <tbody>
        <?php foreach ($dados->data as $r): ?>
            <tr class="linha-contagem">
                <td><?= (int) $r->produto ?></td>
                <td><?= esc($r->descricao) ?><?= !empty($r->referencia) ? ' <small>(Ref. ' . esc($r->referencia) . ')</small>' : '' ?></td>
                <td><?= esc($r->local ?? '') ?></td><td><?= esc($r->unidade) ?></td>
                <?php if ($tipo === 'contagem'): ?>
                    <td class="direita"><?= $r->contado === 'S' || (float) $r->digit ? $q($r->digit) : '' ?></td>
                    <td class="direita"><?= (float) $r->redigit ? $q($r->redigit) : '' ?></td>
                <?php else: ?>
                    <td><span class="caixa">&nbsp;</span></td><td><span class="caixa">&nbsp;</span></td>
                <?php endif ?>
            </tr>
        <?php endforeach ?>
        </tbody>
    </table>
<?php else: ?>
    <table class="lista">
        <thead>
            <tr>
                <th>Cód.</th><th>Produto</th><th>Un.</th>
                <th class="direita"><?= $tipo === 'final' ? 'Saldo antes' : 'Saldo' ?></th>
                <th class="direita">Contagem</th><th class="direita">Recontagem</th><th class="direita">Separado</th><th class="direita">Final</th><th class="direita">Diferença</th>
                <?php if ($custos): ?><th class="direita">Custo</th><th class="direita">Valor dif.</th><?php endif ?>
            </tr>
        </thead>
        <tbody>
        <?php foreach ($dados->data as $r): ?>
            <tr>
                <td><?= (int) $r->produto ?></td>
                <td><?= esc($r->descricao) ?><?= $r->divergente === 'S' ? ' <small class="sai">(divergente)</small>' : '' ?><?= $r->contado === 'N' ? ' <small>(não contado)</small>' : '' ?></td>
                <td><?= esc($r->unidade) ?></td>
                <td class="direita"><?= $q($r->saldo) ?></td><td class="direita"><?= $q($r->digit) ?></td><td class="direita"><?= $q($r->redigit) ?></td>
                <td class="direita"><?= $q($r->separado) ?></td><td class="direita"><?= $q($r->final) ?></td>
                <td class="direita <?= $classe($r->diferenca) ?>"><?= $q($r->diferenca) ?></td>
                <?php if ($custos): ?><td class="direita"><?= B::moeda($r->custo ?? 0) ?></td><td class="direita <?= $classe($r->valor_diferenca ?? 0) ?>"><?= B::moeda($r->valor_diferenca ?? 0) ?></td><?php endif ?>
            </tr>
        <?php endforeach ?>
        <?php if (!$dados->data): ?><tr><td colspan="<?= $custos ? 11 : 9 ?>">Nenhum produto com os critérios do relatório.</td></tr><?php endif ?>
        </tbody>
        <?php if (!empty($dados->totais)): ?>
            <tfoot>
                <tr class="totais">
                    <td colspan="3"><?= (int) $dados->totais->itens ?> produto(s)</td>
                    <td class="direita"><?= $q($dados->totais->saldo) ?></td><td colspan="3"></td>
                    <td class="direita"><?= $q($dados->totais->final) ?></td><td class="direita"><?= $q($dados->totais->diferenca) ?></td>
                    <?php if ($custos): ?><td></td><td class="direita"><?= B::moeda($dados->totais->valor_diferenca ?? 0) ?></td><?php endif ?>
                </tr>
            </tfoot>
        <?php endif ?>
    </table>
    <?php if ($tipo === 'final' && $custos): ?>
        <p style="margin-top:8px">Valor do estoque contado: <b>R$ <?= B::moeda($dados->totais->valor_final ?? 0) ?></b> · Valor antes do balanço: <b>R$ <?= B::moeda($dados->totais->valor_saldo ?? 0) ?></b></p>
    <?php endif ?>
<?php endif ?>
