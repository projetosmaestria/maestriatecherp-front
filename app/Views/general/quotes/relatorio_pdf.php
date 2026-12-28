<?php
/*
 * Corpo do relatório de orçamentos/OS/pedidos em PDF (App\Libraries\RelatorioOrcamentos), dentro do modelo
 * includes/relatorio_pdf.php (cabeçalho com a empresa, filtros e rodapé).
 * Variáveis: $d (resposta de GET /pedidos_venda/relatorio: opcoes, data, grupos, totais, margem, sem_custo), $t (tela).
 */
use App\Libraries\RelatorioOrcamentos as R;

$o = $d->opcoes;
$margem = !empty($d->margem);
$moeda = fn($v) => R::moeda($v);
$qtd = fn($v) => rtrim(rtrim(number_format((float) $v, 4, ',', '.'), '0'), ',');
$pct = fn($v) => number_format((float) $v, 2, ',', '.') . '%';
$rotuloGrupo = R::ROTULOS_AGRUPAR[$o->agrupar] ?? '';
// Ordens de serviço: o técnico sai abaixo do vendedor e o tipo de OS abaixo do cliente
$os = isset($d->data[0]) && property_exists($d->data[0], 'tecnico_nome');
$gruposPorRotulo = [];
foreach ($d->grupos as $g) {
    $gruposPorRotulo[$g->rotulo] = $g;
}
$colunas = $o->tipo === 'sintetico'
    ? array_merge([[$rotuloGrupo, $margem ? '34%' : '45%', ''], ['Registros', '8%', 'direita'], ['Produtos', '11%', 'direita'], ['Serviços', '11%', 'direita'], ['Descontos', '10%', 'direita'], ['Total geral', '12%', 'direita']],
        $margem ? [['Custo', '10%', 'direita'], ['Margem', '12%', 'direita']] : [])
    : array_merge([['Nº', '6%', ''], ['Data', '8%', ''], [R::rotuloData($o->data_exibir), '8%', ''], ['Cliente', $margem ? '24%' : '30%', ''], [$os ? 'Vendedor / técnico' : 'Vendedor', '12%', ''], ['Situação', '10%', ''],
        ['Produtos', '9%', 'direita'], ['Serviços', '8%', 'direita'], ['Total geral', '9%', 'direita']],
        $margem ? [['Margem', '10%', 'direita']] : []);
$ncol = count($colunas);
$linhaTotais = function ($t, string $rotulo) use ($o, $margem, $moeda, $pct, $ncol) {
    $desc = (float) $t->descontos;
    if ($o->tipo === 'sintetico') {
        return '<tr class="total"><td>' . esc($rotulo) . '</td><td class="direita">' . (int) $t->quantidade . '</td><td class="direita num">' . $moeda($t->total_produtos)
            . '</td><td class="direita num">' . $moeda($t->total_servicos) . '</td><td class="direita num">' . $moeda($desc) . '</td><td class="direita num">' . $moeda($t->total_geral) . '</td>'
            . ($margem ? '<td class="direita num">' . $moeda($t->custo) . '</td><td class="direita num">' . $moeda($t->margem) . '<div class="sub">' . $pct($t->margem_perc) . '</div></td>' : '') . '</tr>';
    }
    $texto = esc($rotulo) . ' · ' . (int) $t->quantidade . ' registro(s)' . ($desc > 0 ? ' · descontos ' . $moeda($desc) : '');
    return '<tr class="total"><td colspan="6">' . $texto . '</td><td class="direita num">' . $moeda($t->total_produtos) . '</td><td class="direita num">' . $moeda($t->total_servicos)
        . '</td><td class="direita num">' . $moeda($t->total_geral) . '</td>'
        . ($margem ? '<td class="direita num">' . $moeda($t->margem) . '<div class="sub">' . $pct($t->margem_perc) . '</div></td>' : '') . '</tr>';
};
?>
<style>
    tr.grupo td { background: #e5eaf1 !important; color: #1f2937; font-weight: bold; font-size: 8.5pt; border-bottom: 1px solid #c4ccd8; }
    tr.total td { background: #eef1f5 !important; font-weight: bold; border-top: 1px solid #c4ccd8; }
    tr.geral td { background: #3d5170 !important; color: #fff; }
    tr.geral td .sub { color: #dfe6ee; }
    td.itens { padding: 0 6px 8px 30px; background: #fff !important; }
    table.itens { width: 100%; border-collapse: collapse; font-size: 7pt; }
    table.itens th { background: #eef1f5; color: #374151; text-align: left; padding: 3px 4px; font-weight: bold; text-transform: none; letter-spacing: 0; }
    table.itens td { padding: 2px 4px; border-bottom: 1px solid #eef1f5; background: #fff !important; }
    table.itens .direita { text-align: right; }
    table.lista { table-layout: fixed; }
    table.lista td { word-wrap: break-word; }
    .vazio { text-align: center; padding: 16px; }
    .legenda { margin-top: 8px; color: #6b7280; font-size: 7pt; }
</style>

<?php if (!(int) $d->totais->quantidade): ?>
    <p class="vazio">Nenhum registro encontrado com os filtros aplicados.</p>
<?php else: ?>
    <table class="lista">
        <thead><tr><?php foreach ($colunas as [$titulo, $largura, $classe]): ?><th style="width: <?= $largura ?>" class="<?= $classe ?>"><?= esc($titulo) ?></th><?php endforeach ?></tr></thead>
        <tbody>
        <?php if ($o->tipo === 'sintetico'): ?>
            <?php foreach ($d->grupos as $g): ?>
                <tr>
                    <td><?= esc($g->rotulo) ?></td>
                    <td class="direita"><?= (int) $g->quantidade ?></td>
                    <td class="direita num"><?= $moeda($g->total_produtos) ?></td>
                    <td class="direita num"><?= $moeda($g->total_servicos) ?></td>
                    <td class="direita num"><?= $moeda($g->descontos) ?></td>
                    <td class="direita num"><?= $moeda($g->total_geral) ?></td>
                    <?php if ($margem): ?>
                        <td class="direita num"><?= $moeda($g->custo) ?></td>
                        <td class="direita num"><?= $moeda($g->margem) ?><div class="sub"><?= $pct($g->margem_perc) ?></div></td>
                    <?php endif ?>
                </tr>
            <?php endforeach ?>
        <?php else: ?>
            <?php $grupoAtual = null; $n = count($d->data); ?>
            <?php foreach ($d->data as $i => $r): ?>
                <?php $grupo = $rotuloGrupo ? R::grupoDo($r, $o->agrupar) : null; ?>
                <?php if ($rotuloGrupo && $grupo !== $grupoAtual): $grupoAtual = $grupo; ?>
                    <tr class="grupo"><td colspan="<?= $ncol ?>"><?= esc($rotuloGrupo . ': ' . $grupo) ?></td></tr>
                <?php endif ?>
                <tr>
                    <td class="num"><?= (int) $r->codigo ?><?= ($r->destacar ?? '') === 'S' ? ' <span class="sub">★</span>' : '' ?></td>
                    <td class="num"><?= R::data($r->data_cadastro ?? '') ?></td>
                    <td class="num"><?= R::data($r->data_exibir ?? '') ?></td>
                    <td><?= esc($r->cliente_exibir) ?><div class="sub"><?= esc(implode(' · ', array_filter([$o->agrupar !== 'tipo_os' ? ($r->tipo_os_nome ?? '') : '', $r->cliente_documento ?? '', implode('/', array_filter([$r->cliente_cidade ?? '', $r->cliente_uf ?? ''])), $o->agrupar !== 'empresa' && !empty($r->empresa) ? 'Empresa ' . $r->filial : '']))) ?></div></td>
                    <td><?= esc($r->vendedor_nome ?? '') ?><?php if (!empty($r->tecnico_nome)): ?><div class="sub">Téc.: <?= esc($r->tecnico_nome) ?></div><?php endif ?></td>
                    <td><?= esc(R::NOMES_SITUACAO[$r->situacao][0] ?? $r->situacao) ?><?php if (!empty($r->status_nome)): ?><div class="sub"><?= esc($r->status_nome) ?></div><?php endif ?></td>
                    <td class="direita num"><?= $moeda($r->total_produtos) ?></td>
                    <td class="direita num"><?= $moeda($r->total_servicos) ?></td>
                    <td class="direita num"><?= $moeda($r->total_geral) ?><?php if ((float) $r->desc_prod + (float) $r->desc_serv > 0): ?><div class="sub">desc. <?= $moeda((float) $r->desc_prod + (float) $r->desc_serv) ?></div><?php endif ?></td>
                    <?php if ($margem): ?><td class="direita num"><?= $moeda($r->margem) ?><div class="sub"><?= $pct($r->margem_perc) ?></div></td><?php endif ?>
                </tr>
                <?php if (!empty($r->produtos) || !empty($r->servicos)): ?>
                    <tr><td class="itens" colspan="<?= $ncol ?>">
                        <table class="itens">
                            <thead><tr><th style="width: 7%">Item</th><th style="width: 8%">Código</th><th>Descrição</th><th style="width: 6%">Un.</th><th class="direita" style="width: 9%">Qtde.</th><th class="direita" style="width: 10%">Unitário</th><th class="direita" style="width: 9%">Desconto</th><th class="direita" style="width: 10%">Total</th><?php if ($margem): ?><th class="direita" style="width: 9%">Custo</th><?php endif ?></tr></thead>
                            <tbody>
                            <?php foreach (($r->produtos ?? []) as $p): ?>
                                <tr><td>Prod. <?= (int) $p->sequencia ?></td><td><?= (int) $p->produto ?></td><td><?= esc($p->descricao) ?><?= !empty($p->referencia) ? ' <span class="sub">· ref. ' . esc($p->referencia) . '</span>' : '' ?><?= (float) $p->faturado > 0 ? ' <span class="sub">· faturado ' . $qtd($p->faturado) . '</span>' : ((float) $p->separado > 0 ? ' <span class="sub">· separado ' . $qtd($p->separado) . '</span>' : '') ?></td>
                                    <td><?= esc($p->unidade ?? '') ?></td><td class="direita"><?= $qtd($p->quantidade) ?></td><td class="direita"><?= $moeda($p->unitario) ?></td><td class="direita"><?= (float) $p->desconto > 0 ? $moeda($p->desconto) : '' ?></td><td class="direita"><?= $moeda($p->total) ?></td><?php if ($margem): ?><td class="direita"><?= $moeda($p->custo ?? 0) ?></td><?php endif ?></tr>
                            <?php endforeach ?>
                            <?php foreach (($r->servicos ?? []) as $s): ?>
                                <tr><td>Serv. <?= (int) $s->sequencia ?></td><td><?= (int) $s->servico ?></td><td><?= esc($s->descricao) ?></td>
                                    <td></td><td class="direita"><?= $qtd($s->quantidade) ?></td><td class="direita"><?= $moeda($s->unitario) ?></td><td class="direita"><?= (float) $s->desconto > 0 ? $moeda($s->desconto) : '' ?></td><td class="direita"><?= $moeda($s->total) ?></td><?php if ($margem): ?><td class="direita"><?= $moeda($s->custo ?? 0) ?></td><?php endif ?></tr>
                            <?php endforeach ?>
                            </tbody>
                        </table>
                    </td></tr>
                <?php endif ?>
                <?php
                // Subtotal ao fim de cada grupo
                $proximo = $i + 1 < $n ? R::grupoDo($d->data[$i + 1], $o->agrupar) : null;
                if ($rotuloGrupo && $proximo !== $grupo && isset($gruposPorRotulo[$grupo])) {
                    echo $linhaTotais($gruposPorRotulo[$grupo], 'Subtotal ' . $grupo);
                }
                ?>
            <?php endforeach ?>
        <?php endif ?>
        <?= str_replace('class="total"', 'class="total geral"', $linhaTotais($d->totais, 'Total geral')) ?>
        </tbody>
    </table>
    <?php if ($margem): ?>
        <p class="legenda">Custo = custo médio gravado em cada item × quantidade (no produto indexado, × índice); margem = produtos + serviços − descontos − custo, em % sobre esse valor líquido.
            <?php if ((int) ($d->sem_custo ?? 0) > 0): ?><strong><?= (int) $d->sem_custo ?> registro(s) sem custo nos itens</strong>: a margem deles sai cheia (100%). Use "Atualizar custos e valores" no orçamento para gravar o custo atual.<?php endif ?></p>
    <?php endif ?>
<?php endif ?>
