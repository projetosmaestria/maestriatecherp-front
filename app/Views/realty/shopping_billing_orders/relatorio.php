<?php
/*
 * Corpo do relatório da ordem do Shopping (Shopping_billing_orders::relatorio). $dados: resposta de
 * GET /shp_ordem_fatur/:id/relatorio; $completo lista os serviços de cada box; $faturada mostra a nota e o título.
 */
use App\Controllers\Realty\Shopping_billing_orders as X;

$o = $dados->ordem;
$blocos = ['locatarios' => ['Locatários', 'Locatário'], 'proprietarios' => ['Proprietários dos boxes sem locação', 'Proprietário']];
$percentual = fn($v) => number_format((float) $v, 2, ',', '.') . '%';
$colunas = $faturada ? 9 : 7;
?>
<table class="lista">
    <tbody>
        <tr>
            <td><b>Transação</b><br><?= esc($o->transacao . ' - ' . $o->transacao_nome) ?></td>
            <td><b>Série</b><br><?= esc($o->serie_nome) ?></td>
            <td><b>Plano financeiro</b><br><?= esc($o->plano_financeiro . ' - ' . $o->plano_nome) ?></td>
            <td><b>Faturamento</b><br><?= X::data($o->data_fatur) ?></td>
            <td class="num direita"><b>Valor da ordem</b><br><?= X::valor($o->valor) ?></td>
            <td class="num direita"><b>Calculado</b><br><?= X::valor($dados->totais->calculado) ?></td>
            <td class="num direita"><b>Extras</b><br><?= X::valor($dados->totais->extra) ?></td>
            <td class="num direita"><b>Total</b><br><?= X::valor($dados->totais->total) ?></td>
        </tr>
    </tbody>
</table>
<?php if ($dados->gerada !== 'S'): ?>
    <p class="vazio">A prévia desta ordem ainda não foi gerada.</p>
<?php endif ?>
<?php if ($dados->desatualizada === 'S'): ?>
    <p class="aviso">As locações, os extras ou os boxes mudaram depois desta prévia. Gere a prévia de novo.</p>
<?php endif ?>
<?php foreach (array_merge($dados->pendencias, $dados->avisos) as $aviso): ?>
    <p class="aviso"><?= esc($aviso) ?></p>
<?php endforeach ?>
<?php foreach ($blocos as $chave => [$tituloBloco, $rotuloCliente]):
    $bloco = $dados->$chave;
    if (!$bloco->linhas) {
        continue;
    }
?>
    <?php // Bloco pequeno não é partido entre duas páginas ?>
    <div<?= count($bloco->linhas) <= 10 ? ' style="page-break-inside: avoid"' : '' ?>>
    <h2 class="secao"><?= esc($tituloBloco) ?></h2>
    <table class="lista">
        <thead>
            <tr>
                <th style="width:11%">Box</th>
                <th><?= esc($rotuloCliente) ?></th>
                <th style="width:7%" class="direita">Quota</th>
                <th style="width:10%" class="direita">Calculado</th>
                <th style="width:9%" class="direita">Extras</th>
                <th style="width:10%" class="direita">Total</th>
                <th style="width:12%" class="direita">Total da nota</th>
                <?php if ($faturada): ?><th style="width:7%" class="direita">Nota</th><th style="width:15%">Título</th><?php endif ?>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($bloco->linhas as $l): ?>
                <tr>
                    <td><?= esc($l->box_nome) ?></td>
                    <td><?= esc($l->cliente . ' - ' . ($l->cliente_nome ?: $l->socio_nome)) ?><?php if ($l->cliente_fantasia && $l->cliente_fantasia !== $l->cliente_nome): ?><br><span class="sub"><?= esc($l->cliente_fantasia) ?></span><?php endif ?></td>
                    <td class="num direita"><?= $percentual($l->quota) ?></td>
                    <td class="num direita"><?= X::valor($l->calculado) ?></td>
                    <td class="num direita"><?= X::valor($l->extra) ?></td>
                    <td class="num direita"><?= X::valor($l->total) ?></td>
                    <td class="num direita"><?= $l->nota_total === null ? 'na mesma nota' : X::valor($l->nota_total) . ($l->agrupada === 'S' ? ' (agrupada)' : '') ?></td>
                    <?php if ($faturada): ?><td class="num direita"><?= $l->nota ? (int) $l->nota : '' ?></td><td><?= esc($l->titulo) ?></td><?php endif ?>
                </tr>
                <?php if ($completo): foreach ($l->itens as $i): ?>
                    <tr class="item">
                        <td></td>
                        <td colspan="4"><?= esc($i->servico . ' - ' . $i->servico_nome) ?><?= $i->cfop ? ' · CFOP ' . esc($i->cfop) : '' ?></td>
                        <td class="num direita"><?= X::valor($i->valor) ?></td>
                        <td colspan="<?= $colunas - 6 ?>"></td>
                    </tr>
                <?php endforeach; endif ?>
            <?php endforeach ?>
            <tr class="total">
                <td colspan="3">Total: <?= count($bloco->linhas) ?> <?= count($bloco->linhas) === 1 ? 'cobrança' : 'cobranças' ?> · <?= (int) $bloco->notas ?> <?= (int) $bloco->notas === 1 ? 'nota' : 'notas' ?></td>
                <td class="num direita"><?= X::valor($bloco->calculado) ?></td>
                <td class="num direita"><?= X::valor($bloco->extra) ?></td>
                <td class="num direita"><?= X::valor($bloco->total) ?></td>
                <td colspan="<?= $colunas - 6 ?>"></td>
            </tr>
        </tbody>
    </table>
    </div>
<?php endforeach ?>
<?php if ($dados->gerada === 'S'): ?>
    <h2 class="secao">Total da ordem: <?= (int) $dados->totais->boxes ?> boxes · <?= (int) $dados->totais->notas ?> notas · calculado R$ <?= X::valor($dados->totais->calculado) ?> · extras R$ <?= X::valor($dados->totais->extra) ?> · total R$ <?= X::valor($dados->totais->total) ?></h2>
<?php endif ?>
