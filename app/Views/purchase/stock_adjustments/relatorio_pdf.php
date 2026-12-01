<?php
/**
 * Corpo do relatório de acertos de estoque (Compras > Estoque > Acertos de estoque > Exportar), como o RELACERTOS.pas do
 * desktop: analítico (cada acerto) ou sintético (por produto), entradas e saídas na unidade base do produto e a
 * valorização pelo custo médio e pelo último custo gravados no acerto (só para quem vê custos, 009.11).
 * Recebe $tipo ('analitico' | 'sintetico') e $dados (GET /acerto_estoque/relatorio).
 */
use App\Controllers\Purchase\Stock_adjustments;

$q = fn($v) => Stock_adjustments::qtd($v);
$r = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
$custos = !empty($dados->custos);
$t = $dados->totais ?? (object) [];
$linhas = $dados->data ?? [];
$blocos = $linhas ? array_chunk($linhas, 100) : [[]];
?>
<?php if ($tipo === 'sintetico'): ?>
    <?php foreach ($blocos as $i => $bloco): ?>
    <table class="lista">
        <thead>
            <tr>
                <th style="width: 8%">Código</th>
                <th>Produto</th>
                <th class="direita" style="width: 11%">Entradas</th>
                <th class="direita" style="width: 11%">Saídas</th>
                <th class="direita" style="width: 11%">Saldo dos acertos</th>
                <?php if ($custos): ?>
                    <th class="direita" style="width: 12%">Valor entradas (médio / último)</th>
                    <th class="direita" style="width: 12%">Valor saídas (médio / último)</th>
                <?php endif ?>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($bloco as $p): ?>
                <tr>
                    <td class="num"><?= esc($p->produto) ?></td>
                    <td><?= esc($p->descricao ?? '') ?><?php if (!empty($p->referencia)): ?><div class="sub">Ref. <?= esc($p->referencia) ?></div><?php endif ?></td>
                    <td class="num direita ent"><?= $q($p->entradas ?? 0) ?> <?= esc($p->unidade_base ?? '') ?></td>
                    <td class="num direita sai"><?= $q($p->saidas ?? 0) ?> <?= esc($p->unidade_base ?? '') ?></td>
                    <td class="num direita"><?= $q(($p->entradas ?? 0) - ($p->saidas ?? 0)) ?></td>
                    <?php if ($custos): ?>
                        <td class="num direita"><?= $r($p->medio_e ?? 0) ?><div class="sub"><?= $r($p->ultimo_e ?? 0) ?></div></td>
                        <td class="num direita"><?= $r($p->medio_s ?? 0) ?><div class="sub"><?= $r($p->ultimo_s ?? 0) ?></div></td>
                    <?php endif ?>
                </tr>
            <?php endforeach ?>
            <?php if (empty($linhas)): ?>
                <tr><td colspan="<?= $custos ? 7 : 5 ?>" style="text-align:center; padding: 16px">Nenhum acerto encontrado com os filtros aplicados.</td></tr>
            <?php endif ?>
            <?php if ($i === count($blocos) - 1 && $linhas): ?>
                <tr class="totais">
                    <td colspan="2">Totais (<?= (int) ($t->acertos ?? 0) ?> acertos; quantidades somadas na unidade base de cada produto)</td>
                    <td class="num direita"><?= $q($t->entradas ?? 0) ?></td>
                    <td class="num direita"><?= $q($t->saidas ?? 0) ?></td>
                    <td class="num direita"><?= $q(($t->entradas ?? 0) - ($t->saidas ?? 0)) ?></td>
                    <?php if ($custos): ?>
                        <td class="num direita"><?= $r($t->medio_e ?? 0) ?><div class="sub"><?= $r($t->ultimo_e ?? 0) ?></div></td>
                        <td class="num direita"><?= $r($t->medio_s ?? 0) ?><div class="sub"><?= $r($t->ultimo_s ?? 0) ?></div></td>
                    <?php endif ?>
                </tr>
            <?php endif ?>
        </tbody>
    </table>
    <?php endforeach ?>
<?php else: ?>
    <?php foreach ($blocos as $i => $bloco): ?>
    <table class="lista">
        <thead>
            <tr>
                <th style="width: 6%">Acerto</th>
                <th style="width: 9%">Data</th>
                <th>Produto</th>
                <th style="width: 11%">Setor</th>
                <th class="direita" style="width: 9%">Entrada</th>
                <th class="direita" style="width: 9%">Saída</th>
                <th style="width: 20%">Histórico</th>
                <th style="width: 8%">Usuário</th>
                <?php if ($custos): ?>
                    <th class="direita" style="width: 10%">Valor (médio / último)</th>
                <?php endif ?>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($bloco as $a): ?>
                <?php
                $base = $q($a->quantidade_base ?? 0) . ' ' . ($a->unidade_base ?? '');
                $doc = ($a->unidade ?? '') !== ($a->unidade_base ?? '') ? $q($a->quantidade ?? 0) . ' ' . ($a->unidade ?? '') . ' no acerto' : '';
                $lotes = implode('; ', array_map(fn($l) => trim(implode(' / ', array_filter([$l->lote ?? '', $l->serie ?? '']))) . ' (' . $q($l->quantidade ?? 0) . ')', $a->lotes ?? []));
                ?>
                <tr>
                    <td class="num"><?= esc($a->item) ?></td>
                    <td class="num"><?= esc(Stock_adjustments::data($a->data ?? null)) ?><div class="sub"><?= esc($a->hora ?? '') ?></div></td>
                    <td><?= esc($a->produto . ' - ' . ($a->produto_descricao ?? '')) ?><?php if ($lotes !== ''): ?><div class="sub">Lotes: <?= esc($lotes) ?></div><?php endif ?></td>
                    <td><?= esc($a->setor_nome ?? '') ?></td>
                    <td class="num direita ent"><?= ($a->ent_sai ?? '') === 'E' ? esc($base) . ($doc ? '<div class="sub">' . esc($doc) . '</div>' : '') : '' ?></td>
                    <td class="num direita sai"><?= ($a->ent_sai ?? '') === 'S' ? esc($base) . ($doc ? '<div class="sub">' . esc($doc) . '</div>' : '') : '' ?></td>
                    <td><?= esc($a->historico ?? '') ?><?php $s = Stock_adjustments::situacaoTexto($a); if ($s !== 'Acerto'): ?><div class="sub"><?= esc($s) ?></div><?php endif ?></td>
                    <td><?= esc($a->usuario_nome ?? '') ?></td>
                    <?php if ($custos): ?>
                        <td class="num direita"><?= $r($a->valor_medio ?? 0) ?><div class="sub"><?= $r($a->valor_ultimo ?? 0) ?></div></td>
                    <?php endif ?>
                </tr>
            <?php endforeach ?>
            <?php if (empty($linhas)): ?>
                <tr><td colspan="<?= $custos ? 9 : 8 ?>" style="text-align:center; padding: 16px">Nenhum acerto encontrado com os filtros aplicados.</td></tr>
            <?php endif ?>
        </tbody>
    </table>
    <?php endforeach ?>
    <?php if ($linhas): ?>
        <h2 class="secao">Totais</h2>
        <table class="lista">
            <thead>
                <tr><th>Acertos</th><th class="direita">Entradas</th><th class="direita">Saídas</th>
                    <?php if ($custos): ?><th class="direita">Entradas pelo custo médio</th><th class="direita">Entradas pelo último custo</th><th class="direita">Saídas pelo custo médio</th><th class="direita">Saídas pelo último custo</th><?php endif ?></tr>
            </thead>
            <tbody>
                <tr class="totais">
                    <td class="num"><?= (int) ($t->acertos ?? 0) ?></td>
                    <td class="num direita"><?= $q($t->entradas ?? 0) ?></td>
                    <td class="num direita"><?= $q($t->saidas ?? 0) ?></td>
                    <?php if ($custos): ?>
                        <td class="num direita"><?= $r($t->medio_e ?? 0) ?></td><td class="num direita"><?= $r($t->ultimo_e ?? 0) ?></td>
                        <td class="num direita"><?= $r($t->medio_s ?? 0) ?></td><td class="num direita"><?= $r($t->ultimo_s ?? 0) ?></td>
                    <?php endif ?>
                </tr>
            </tbody>
        </table>
        <p class="sub">Quantidades na unidade base de cada produto (a de fator 1), como o relatório do SAX desktop; os totais somam produtos de unidades diferentes.<?= $custos ? ' Valores pelo custo médio e pelo último custo gravados em cada acerto.' : '' ?></p>
    <?php endif ?>
<?php endif ?>
