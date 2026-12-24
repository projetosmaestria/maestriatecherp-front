<?php
/*
 * Corpo do balanço patrimonial em PDF (Accounting\Balance_sheet::exportar), dentro do modelo includes/relatorio_pdf.php.
 * Variáveis: $dados (resposta de GET /contabil_balanco) e $comparar (mostra a coluna do exercício anterior).
 */
$valor = fn($v) => (float) $v < 0 ? '(' . number_format(-(float) $v, 2, ',', '.') . ')' : number_format((float) $v, 2, ',', '.');
$t = $dados->totais;
$linha = function ($classe, $codigo, $nome, $saldo, $anterior, $recuo = 0) use ($valor, $comparar) {
    return '<tr class="' . $classe . '"><td class="cod">' . esc($codigo) . '</td><td style="padding-left: ' . (6 + 9 * $recuo) . 'px">' . esc($nome)
        . '</td><td class="v">' . $valor($saldo) . '</td>' . ($comparar ? '<td class="v">' . $valor($anterior) . '</td>' : '') . '</tr>';
};
?>
<?php foreach ($dados->secoes as $s): ?>
    <?php foreach (array_chunk($s->linhas, 150) ?: [[]] as $i => $bloco): ?>
        <table class="balanco">
            <thead>
                <tr>
                    <th class="cod">Código</th>
                    <th><?= esc($s->nome) ?><?= $i ? ' (continuação)' : '' ?></th>
                    <th class="v"><?= esc($dados->atual->data) ?><?= $dados->atual->provisorio ? '*' : '' ?></th>
                    <?php if ($comparar): ?><th class="v"><?= esc($dados->anterior->data) ?><?= $dados->anterior->provisorio ? '*' : '' ?></th><?php endif ?>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($bloco as $c): ?>
                    <?= $linha($c->sintetica ? 'sintetica' : '', $c->cod_contabil, $c->nome . ($c->ativa ? '' : ' (inativa)'), $c->saldo, $c->anterior, max(0, (int) $c->nivel)) ?>
                <?php endforeach ?>
                <?php if (($i + 1) * 150 >= count($s->linhas)): ?>
                    <?php foreach ($s->resultado ?? [] as $r): ?>
                        <?= $linha('', '', $r->nome, $r->saldo, $r->anterior, 1) ?>
                    <?php endforeach ?>
                    <?= $linha('total', '', 'Total: ' . $s->nome, $s->saldo, $s->anterior) ?>
                    <?php if ($s->tipo === 'L'): ?>
                        <?= $linha('total', '', 'Total do passivo e do patrimônio líquido', $t->saldo->passivo_pl, $t->anterior->passivo_pl) ?>
                    <?php endif ?>
                <?php endif ?>
            </tbody>
        </table>
    <?php endforeach ?>
<?php endforeach ?>

<?php if ($dados->atual->provisorio || ($comparar && $dados->anterior->provisorio)): ?>
    <div class="aviso">* Provisório: a competência não está encerrada e os valores podem mudar.</div>
<?php endif ?>
<?php foreach ([[$dados->atual, $t->saldo, true], [$dados->anterior, $t->anterior, $comparar]] as [$coluna, $total, $mostrar]): ?>
    <?php if ($mostrar && !$total->confere): ?>
        <div class="aviso erro">O balanço de <?= esc($coluna->data) ?> não fecha: diferença de <?= $valor(abs($total->diferenca)) ?> entre o ativo e o passivo com o patrimônio líquido.</div>
    <?php endif ?>
<?php endforeach ?>

<table class="assinaturas">
    <tr>
        <td><div>Responsável legal</div></td>
        <td><div>Contador(a) · CRC</div></td>
    </tr>
</table>
