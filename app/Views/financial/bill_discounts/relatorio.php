<?php
/**
 * Relatório do desconto de duplicatas (desktop: ributaodoFaturamento1Click de DescDuplicatas.pas): datas, prazo médio,
 * IOF, contrato, documento, duplicatas, juros e situação; depois os títulos com o juros e a data do cancelamento.
 * Variável: $d (detalhe da API /desconto_duplicata/:id).
 */
use App\Controllers\Financial\Bill_discounts as B;

$r = $d->resumo;
?>
<table class="bd-titulos">
    <thead>
        <tr><th>Cadastro</th><th>Desconto</th><th>Efetivação</th><th class="num">Prazo médio (dias)</th><th class="num">IOF</th><th class="num">Contrato</th>
            <th class="num">Documento</th><th class="num">Duplicatas</th><th class="num">Juros</th><th class="num">Dinheiro</th><th>Situação</th></tr>
    </thead>
    <tbody>
        <tr>
            <td><?= B::data($d->data_cadastro) ?></td><td><?= B::data($d->data_desconto) ?></td><td><?= B::data($d->data_efetivacao) ?></td>
            <td class="num"><?= number_format((float) $r->prazo_medio, 2, ',', '.') ?></td><td class="num"><?= B::moeda($d->valor_iof) ?></td>
            <td class="num"><?= B::moeda($d->valor_contrato) ?></td><td class="num"><?= B::moeda($d->valor_documento) ?></td>
            <td class="num"><?= B::moeda($r->duplicatas) ?></td><td class="num"><?= B::moeda($r->juros) ?></td><td class="num"><?= B::moeda($d->valor_dinheiro) ?></td>
            <td><?= esc($d->situacao_descricao) ?></td>
        </tr>
    </tbody>
</table>
<p class="bd-texto"><b>Conta:</b> <?= esc($d->conta . ' - ' . $d->conta_nome) ?><?= $d->fornecedor ? ' · <b>Fornecedor:</b> ' . esc($d->fornecedor . ' - ' . $d->fornecedor_nome) : '' ?>
    <?= $d->historico ? ' · <b>Histórico:</b> ' . esc($d->historico) : '' ?></p>
<table class="bd-titulos">
    <thead>
        <tr><th>Empresa</th><th>Documento</th><th>Bloqueto</th><th>Cliente</th><th>Lançamento</th><th>Vencimento</th><th class="num">Valor</th><th class="num">Juros</th><th>Cancelado em</th></tr>
    </thead>
    <tbody>
        <?php foreach ($d->titulos as $x): ?>
            <tr class="<?= $x->data_cancel ? 'cancelado' : '' ?>">
                <td><?= esc(sprintf('%02d', (int) $x->filial) . '/' . $x->empresa_nome) ?></td>
                <td><?= esc($x->documento) ?></td>
                <td><?= esc($x->bloqueto) ?></td>
                <td><?= esc($x->cliente . ' / ' . $x->cliente_nome) ?></td>
                <td><?= B::data($x->lancamento) ?></td>
                <td><?= B::data($x->vencimento) ?></td>
                <td class="num"><?= B::moeda($x->valor) ?></td>
                <td class="num"><?= B::moeda($x->valor_juros) ?></td>
                <td><?= B::data($x->data_cancel) ?></td>
            </tr>
        <?php endforeach ?>
        <tr class="bd-total"><td colspan="6">Total de títulos: <?= count($d->titulos) ?></td><td class="num"><?= B::moeda($r->duplicatas) ?></td><td class="num"><?= B::moeda($r->juros) ?></td><td></td></tr>
    </tbody>
</table>
