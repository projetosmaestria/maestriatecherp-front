<?php
/*
 * Corpo do PDF do demonstrativo anual (dentro do modelo includes/relatorio_pdf.php, em paisagem): as linhas
 * configuradas com um mês por coluna, o total e o %; líquidos e subtotais em destaque, o total geral e, depois dele,
 * as linhas informativas (fora do total). Meses depois do escolhido ficam em branco; negativos em vermelho.
 */
$v = fn($n) => $n === null ? '' : number_format((float) $n, 2, ',', '.');
$linha = function (object $l, string $classe) use ($v) {
    $html = '<tr class="' . $classe . '"><td>' . esc($l->nome);
    if (!empty($l->cod_contabil)) {
        $html .= ' <span class="cod">' . esc($l->cod_contabil) . (count($l->contas ?? []) > 1 ? ' +' . (count($l->contas) - 1) : '') . '</span>';
    }
    $html .= '</td>';
    foreach ($l->valores as $n) {
        $html .= '<td class="v' . ((float) $n < 0 ? ' neg' : '') . '">' . $v($n) . '</td>';
    }
    $html .= '<td class="v' . ((float) $l->total < 0 ? ' neg' : '') . '"><strong>' . $v($l->total) . '</strong></td>';
    $html .= '<td class="v">' . ($l->percentual === null ? '' : number_format((float) $l->percentual, 2, ',', '.')) . '</td></tr>';
    return $html;
};
?>
<table class="demonstrativo">
    <thead>
        <tr>
            <th style="width: 17%">Descrição</th>
            <?php foreach ($dados->meses as $m): ?>
                <th class="v"><?= esc(mb_substr($m->rotulo, 0, 3)) ?><?= !empty($m->provisorio) ? ' *' : '' ?></th>
            <?php endforeach; ?>
            <th class="v">Total</th>
            <th class="v">%</th>
        </tr>
    </thead>
    <tbody>
        <?php foreach ($dados->linhas as $l): ?>
            <?= $linha($l, !empty($l->destaque) ? 'destaque' : '') ?>
        <?php endforeach; ?>
        <?= $linha((object) (['nome' => 'Total geral', 'cod_contabil' => ''] + (array) $dados->total), 'total') ?>
        <?php if (!empty($dados->informativas)): ?>
            <tr class="separador"><td colspan="<?= count($dados->meses) + 3 ?>">Informativas (fora do total)</td></tr>
            <?php foreach ($dados->informativas as $l): ?>
                <?= $linha($l, 'informativa') ?>
            <?php endforeach; ?>
        <?php endif; ?>
    </tbody>
</table>
<div class="nota">
    Movimento do mês (débitos menos créditos) das contas de cada linha: despesa positiva e recuperação ou receita negativa; as linhas informativas saem pelo lado natural da conta.
    Líquido soma as linhas de contas logo acima; subtotal, todas as linhas de contas acima. O % é sobre o total geral.
    <?php if (!empty($dados->provisorio)): ?>* Mês não encerrado: valor provisório, calculado pelos lançamentos.<?php endif; ?>
    <?php if (!empty($dados->contas_fora)): ?>
        <br>Contas de resultado com movimento fora das linhas (não entram no demonstrativo):
        <?= esc(implode('; ', array_map(fn($c) => $c->cod_contabil . ' ' . $c->nome, $dados->contas_fora))) ?>.
    <?php endif; ?>
</div>
