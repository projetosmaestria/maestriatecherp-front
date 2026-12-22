<?php
/*
 * Corpo do relatório da ordem de chamada de capital do Shopping (Shopping_capital_calls::relatorio). $dados: resposta de
 * GET /shp_chamada_capital/:id/relatorio; $definitiva mostra o título de cada box.
 */
use App\Controllers\Realty\Shopping_capital_calls as X;

$o = $dados->ordem;
$numero = fn($v, $casas) => rtrim(rtrim(number_format((float) $v, $casas, ',', '.'), '0'), ',');
?>
<table class="lista">
    <tbody>
        <tr>
            <td><b>Tipo de recebimento</b><br><?= esc($o->tipo_recebimento_nome) ?></td>
            <td><b>Plano financeiro</b><br><?= esc($o->plano_financeiro . ' - ' . $o->plano_nome) ?></td>
            <?php if ($o->centro_custo): ?><td><b>Centro de custo</b><br><?= esc($o->centro_custo_nome) ?></td><?php endif ?>
            <td><b>Faturamento</b><br><?= X::data($o->data_fatur) ?></td>
            <td class="num direita"><b>Valor da ordem</b><br><?= X::valor($o->valor) ?></td>
            <td class="num direita"><b>Calculado</b><br><?= X::valor($dados->totais->calculado) ?></td>
        </tr>
    </tbody>
</table>
<?php if ($o->observacao !== ''): ?>
    <p><b>Observação:</b> <?= nl2br(esc($o->observacao)) ?></p>
<?php endif ?>
<?php if ($dados->gerada !== 'S'): ?>
    <p class="vazio">A prévia desta ordem ainda não foi gerada.</p>
<?php endif ?>
<?php if ($dados->desatualizada === 'S'): ?>
    <p class="aviso">Os boxes, os proprietários ou os clientes mudaram depois desta prévia. Gere a prévia de novo.</p>
<?php endif ?>
<?php foreach (array_merge($dados->pendencias, $dados->avisos) as $aviso): ?>
    <p class="aviso"><?= esc($aviso) ?></p>
<?php endforeach ?>
<?php if ($dados->proprietarios): ?>
    <h2 class="secao">Proprietários</h2>
    <table class="lista">
        <thead>
            <tr>
                <th>Proprietário e boxes</th>
                <th style="width:14%" class="direita">Coeficiente</th>
                <th style="width:10%" class="direita">Quota</th>
                <th style="width:14%" class="direita">Valor</th>
                <?php if ($definitiva): ?><th style="width:23%">Título</th><?php endif ?>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($dados->proprietarios as $p): ?>
                <tr class="dono">
                    <td colspan="3"><?= esc($p->nome) ?><br><span class="sub"><?= esc(implode(' · ', array_filter([$p->cliente ? 'Cliente ' . $p->cliente : 'Sem cliente vinculado', $p->cliente_documento, $p->agrupado === 'S' ? 'um título só' : 'um título por box']))) ?></span></td>
                    <td class="num direita"><?= X::valor($p->total) ?></td>
                    <?php if ($definitiva): ?><td></td><?php endif ?>
                </tr>
                <?php foreach ($p->linhas as $l): ?>
                    <tr>
                        <td style="padding-left:14px"><?= esc($l->box_nome) ?></td>
                        <td class="num direita"><?= $numero($l->coeficiente, 7) ?></td>
                        <td class="num direita"><?= $numero($l->quota, 2) ?>%</td>
                        <td class="num direita"><?= X::valor($l->calculado) ?></td>
                        <?php if ($definitiva): ?><td><?= esc($l->titulo) ?></td><?php endif ?>
                    </tr>
                <?php endforeach ?>
            <?php endforeach ?>
            <tr class="total">
                <td colspan="3">Total: <?= (int) $dados->totais->boxes ?> boxes · <?= (int) $dados->totais->proprietarios ?> proprietários · <?= (int) $dados->totais->titulos ?> títulos</td>
                <td class="num direita"><?= X::valor($dados->totais->calculado) ?></td>
                <?php if ($definitiva): ?><td></td><?php endif ?>
            </tr>
        </tbody>
    </table>
<?php endif ?>
