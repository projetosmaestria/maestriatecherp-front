<?php
/*
 * Corpo do DRE contábil em PDF (Accounting\Income_statement::exportar), dentro do modelo includes/relatorio_pdf.php.
 * Variáveis: $dados (resposta de GET /contabil_dre), $comparar (mostra o ano anterior) e $contas (abre as contas).
 */
$valor = fn($v) => (float) $v < 0 ? '(' . number_format(-(float) $v, 2, ',', '.') . ')' : number_format((float) $v, 2, ',', '.');
$linha = function ($classe, $nome, $x, $recuo = 0) use ($valor, $comparar) {
    return '<tr class="' . $classe . '"><td style="padding-left: ' . (6 + 14 * $recuo) . 'px">' . esc($nome) . '</td><td class="v">' . $valor($x->valor) . '</td>'
        . ($comparar ? '<td class="v">' . $valor($x->anterior) . '</td><td class="v">' . ($x->variacao === null ? '—' : number_format($x->variacao, 1, ',', '.') . '%') . '</td>' : '') . '</tr>';
};
?>
<table class="dre">
    <thead>
        <tr>
            <th>Demonstração do resultado</th>
            <th class="v"><?= esc($dados->atual->texto) ?><?= $dados->atual->provisorio ? '*' : '' ?></th>
            <?php if ($comparar): ?>
                <th class="v"><?= esc($dados->anterior->texto) ?><?= $dados->anterior->provisorio ? '*' : '' ?></th>
                <th class="v">Variação</th>
            <?php endif ?>
        </tr>
    </thead>
    <tbody>
        <?php foreach ($dados->linhas as $l): ?>
            <?= $linha($l->tipo === 'SUBTOTAL' ? 'total' : ($contas && count($l->contas) ? 'linha' : ''), $l->nome, $l) ?>
            <?php foreach ($contas ? $l->contas : [] as $c): ?>
                <?= $linha('', trim($c->cod_contabil . ' ' . $c->nome), $c, 1) ?>
            <?php endforeach ?>
        <?php endforeach ?>
    </tbody>
</table>

<?php if ($dados->atual->provisorio || ($comparar && $dados->anterior->provisorio)): ?>
    <div class="aviso">* Provisório: há competência aberta no período e os valores podem mudar.</div>
<?php endif ?>
<?php if (count($dados->fora)): ?>
    <div class="aviso erro">
        O resultado acima não inclui estas contas:
        <?= implode('; ', array_map(fn($c) => esc(trim($c->cod_contabil . ' ' . $c->nome)) . ' ' . $valor($c->valor) . ' (' . esc($c->motivo) . ')', $dados->fora)) ?>.
    </div>
<?php endif ?>

<table class="assinaturas">
    <tr>
        <td><div>Responsável legal</div></td>
        <td><div>Contador(a) · CRC</div></td>
    </tr>
</table>
