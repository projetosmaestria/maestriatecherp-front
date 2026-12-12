<?php
/*
 * Corpo do PDF do extrato MPT (Mpt_adjustments::exportarExtrato, dentro de includes/relatorio_pdf.php): um bloco por
 * cliente/fornecedor e produto, como o relatório analítico agrupado do desktop (RelAcertosSaldos.pas): saldo anterior,
 * movimentos com o saldo corrido e saldo final. Quantidades e saldos na unidade base do produto.
 * Variáveis: $grupos, $totais, $tipo (C|F|T), $valor ('' | custo | unitario), $campoValor, $comAnterior.
 */
use App\Controllers\Purchase\Mpt_adjustments as Mpt;

$qtd = fn($v) => Mpt::qtd($v);
$moeda = fn($v) => number_format((float) $v, 2, ',', '.');
$comValor = $campoValor !== '';
$colunas = 8 + ($comValor ? 2 : 0);
?>
<style>
    table.extrato { width: 100%; border-collapse: collapse; margin-bottom: 10px; page-break-inside: auto; }
    table.extrato th { background: #3d5170; color: #fff; font-size: 7pt; text-transform: uppercase; text-align: left; padding: 4px 5px; }
    table.extrato td { padding: 3px 5px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
    table.extrato tr { page-break-inside: avoid; }
    table.extrato .grupo td { background: #e8edf3; font-weight: bold; border-bottom: 1px solid #c4ccd6; padding: 5px; }
    table.extrato .saldo td { background: #f7f9fb; font-weight: bold; }
    table.extrato .dir { text-align: right; white-space: nowrap; }
    table.extrato .saida { color: #b91c1c; }
    .lotes { color: #6b7280; font-size: 6.5pt; }
    .total-geral { margin-top: 6px; padding: 6px 8px; border: 1px solid #c4ccd6; background: #f3f6fa; font-weight: bold; }
</style>

<?php if (empty($grupos)): ?>
    <p style="text-align:center; padding: 16px">Nenhum movimento encontrado com os filtros aplicados.</p>
<?php endif ?>

<?php foreach ($grupos as $g): ?>
    <table class="extrato">
        <thead>
            <tr class="grupo">
                <td colspan="<?= $colunas ?>">
                    <?= esc(Mpt::terceiroTexto($g, $tipo === 'T' ? 'T' : $tipo)) ?>
                    · Produto <?= (int) $g->produto ?> - <?= esc($g->produto_descricao) ?><?= !empty($g->produto_referencia) ? ' (Ref. ' . esc($g->produto_referencia) . ')' : '' ?>
                    <?= !empty($g->unidade) ? ' · ' . esc($g->unidade) : '' ?>
                </td>
            </tr>
            <tr>
                <th>Nº</th><th>Data</th><th>E/S</th><th class="dir">Quantidade</th><th class="dir">Saldo</th><th>Origem</th><th>Histórico</th><th>Responsável</th>
                <?php if ($comValor): ?><th class="dir"><?= $valor === 'custo' ? 'Custo médio' : 'Unitário' ?></th><th class="dir">Valor</th><?php endif ?>
            </tr>
        </thead>
        <tbody>
            <tr class="saldo">
                <td colspan="4">Saldo anterior<?= $comAnterior ? '' : ' (sem data inicial: desde o primeiro movimento)' ?></td>
                <td class="dir"><?= esc($qtd($g->anterior)) ?></td>
                <td colspan="<?= $colunas - 5 ?>"></td>
            </tr>
            <?php foreach ($g->movimentos_lista as $m): ?>
                <tr>
                    <td><?= (int) $m->codigo ?></td>
                    <td style="white-space:nowrap"><?= esc(Mpt::data($m->data ?? null)) ?> <?= esc($m->hora ?? '') ?></td>
                    <td><?= ($m->ent_sai ?? '') === 'S' ? 'Saída' : 'Entrada' ?></td>
                    <td class="dir<?= ($m->ent_sai ?? '') === 'S' ? ' saida' : '' ?>"><?= ($m->ent_sai ?? '') === 'S' ? '−' : '+' ?> <?= esc($qtd($m->quantidade)) ?> <?= esc($m->unidade ?? '') ?></td>
                    <td class="dir"><?= esc($qtd($m->saldo)) ?></td>
                    <td><?= ($m->origem ?? '') === 'nota' ? 'NF ' . esc((string) ($m->nota ?? $m->nota_codigo)) : 'Acerto manual' ?></td>
                    <td>
                        <?= esc($m->historico ?? '') ?>
                        <?php if (!empty($m->lotes)): ?><div class="lotes">Lotes/séries: <?= esc($m->lotes) ?></div><?php endif ?>
                    </td>
                    <td><?= esc($m->responsavel_nome ?? '') ?></td>
                    <?php if ($comValor): ?>
                        <td class="dir"><?= esc($moeda($valor === 'custo' ? ($m->custo ?? 0) : ($m->unitario ?? 0))) ?></td>
                        <td class="dir"><?= esc($moeda($m->$campoValor ?? 0)) ?></td>
                    <?php endif ?>
                </tr>
            <?php endforeach ?>
            <tr class="saldo">
                <td colspan="3">Saldo final · entradas <?= esc($qtd($g->entradas)) ?> · saídas <?= esc($qtd($g->saidas)) ?></td>
                <td></td>
                <td class="dir"><?= esc($qtd($g->saldo_final ?? $g->saldo)) ?></td>
                <td colspan="<?= $colunas - 5 - ($comValor ? 1 : 0) ?>"></td>
                <?php if ($comValor): ?><td class="dir"><?= esc($moeda($g->$campoValor ?? 0)) ?></td><?php endif ?>
            </tr>
        </tbody>
    </table>
<?php endforeach ?>

<?php if (!empty($grupos) && $totais): ?>
    <div class="total-geral">
        Total de <?= count($grupos) ?> <?= count($grupos) === 1 ? 'cliente/fornecedor e produto' : 'pares de cliente/fornecedor e produto' ?>:
        saldo anterior <?= esc($qtd($totais->anterior ?? 0)) ?> · entradas <?= esc($qtd($totais->entradas ?? 0)) ?> · saídas <?= esc($qtd($totais->saidas ?? 0)) ?>
        · saldo final <?= esc($qtd($totais->saldo ?? 0)) ?>
        <?php if ($comValor): ?> · valor <?= esc($moeda($totais->$campoValor ?? 0)) ?><?php endif ?>
    </div>
<?php endif ?>
