<?php
/*
 * Corpo do PDF do resumo do balancete (dentro do modelo includes/relatorio_pdf.php): blocos com o total, as contas e as
 * linhas de diferença; uma coluna por empresa e o total (mensal) ou por mês (anual). Valores negativos em vermelho
 * (saldo do lado contrário à natureza da conta).
 */
$v = fn($n) => number_format((float) $n, 2, ',', '.');
$largo = count($dados->colunas) > 4;
?>
<table class="resumo<?= $largo ? ' largo' : '' ?>">
    <thead>
        <tr>
            <th style="width: <?= $largo ? '24' : '40' ?>%">Descrição</th>
            <?php foreach ($dados->colunas as $c): ?>
                <th class="v"><?= esc($c->rotulo) ?><?= !empty($c->provisorio) ? ' *' : '' ?></th>
            <?php endforeach; ?>
        </tr>
    </thead>
    <tbody>
        <?php foreach ($dados->data as $l): ?>
            <tr class="<?= esc($l->tipo) ?><?= $l->tipo === 'conta' && $l->sintetica ? ' sintetica' : '' ?>">
                <td class="nome">
                    <?php if ($l->tipo === 'conta'): ?>
                        <?= esc($l->nome) ?> <span class="cod"><?= esc($l->cod_contabil) ?> · <?= (int) $l->conta ?></span>
                    <?php else: ?>
                        <?= esc($l->nome) ?>
                    <?php endif; ?>
                </td>
                <?php foreach ($l->valores as $n): ?>
                    <td class="v<?= (float) $n < 0 ? ' neg' : '' ?>"><?= $v($n) ?></td>
                <?php endforeach; ?>
            </tr>
        <?php endforeach; ?>
    </tbody>
</table>
<div class="nota">
    Saldo de cada conta no fim do mês, positivo do lado natural da conta (devedora com saldo devedor, credora com saldo credor) e negativo quando invertido.
    Conta sintética soma todas as analíticas abaixo dela; o total do bloco conta cada analítica uma vez.
    <?php if (!empty($dados->provisorio)): ?>* Competência não encerrada em alguma empresa: valor provisório, calculado pelos lançamentos.<?php endif; ?>
</div>
