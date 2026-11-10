<?php
/**
 * Borderô para desconto de duplicatas (desktop: OutrosdadosdoFaturamento1Click de DescDuplicatas.pas): banco, convênio,
 * agência e conta, a empresa descontante, os títulos (sem os de desconto cancelado), o total e as assinaturas.
 * Variáveis: $d (detalhe da API /desconto_duplicata/:id) e $titulos.
 */
use App\Controllers\Financial\Bill_discounts as B;

$e = $d->empresa ?? null;
$total = array_sum(array_map(fn($x) => (float) $x->valor, $titulos));
?>
<table class="bd-bloco" width="100%">
    <tr>
        <td width="20%"><small>Banco</small><?= esc($d->banco_nome ?: '—') ?></td>
        <td width="15%"><small>Convênio</small><?= esc($d->convenio ?: '—') ?></td>
        <td width="15%"><small>Agência</small><?= esc($d->conta_agencia) ?></td>
        <td width="15%"><small>N.º da conta</small><?= esc($d->conta_numero) ?></td>
        <td width="35%"><small>Nome da conta</small><?= esc($d->conta_nome) ?></td>
    </tr>
</table>
<table class="bd-bloco" width="100%">
    <tr>
        <td width="45%"><small>Descontante</small><?= esc($e->razao_social ?? '') ?></td>
        <td width="20%"><small>CNPJ</small><?= esc($e->cnpj ?? '') ?></td>
        <td width="20%"><small>Cidade</small><?= esc($e->cidade ?? '') ?></td>
        <td width="5%"><small>UF</small><?= esc($e->uf ?? '') ?></td>
        <td width="10%"><small>CEP</small><?= esc($e->cep ?? '') ?></td>
    </tr>
</table>
<p class="bd-texto">Com base no contrato acima indicado, solicitamos proceder ao desconto do(s) título(s) relacionados abaixo, encaminhados por meio eletrônico.</p>
<table class="bd-titulos">
    <thead>
        <tr><th>N.º título</th><th>Sacado</th><th>CNPJ/CPF</th><th>Cidade</th><th>UF</th><th>Vencimento</th><th class="num">Valor</th></tr>
    </thead>
    <tbody>
        <?php foreach ($titulos as $x): ?>
            <tr>
                <td><?= esc($x->documento) ?></td>
                <td><?= esc($x->cliente_nome) ?></td>
                <td><?= esc($x->cliente_documento) ?></td>
                <td><?= esc($x->cliente_cidade) ?></td>
                <td><?= esc($x->cliente_uf) ?></td>
                <td><?= B::data($x->vencimento) ?></td>
                <td class="num"><?= B::moeda($x->valor) ?></td>
            </tr>
        <?php endforeach ?>
        <tr class="bd-total"><td colspan="5">Qtde. de títulos: <?= count($titulos) ?></td><td>Total (R$)</td><td class="num"><?= B::moeda($total) ?></td></tr>
    </tbody>
</table>
<p class="bd-texto">Declaramos, neste ato, ter pleno conhecimento e concordar com os dados impressos neste borderô e o contido nas cláusulas gerais e especiais que integram o Contrato para Desconto de Títulos.</p>
<table class="bd-bloco" width="100%">
    <tr>
        <td width="50%"><b><?= esc($e->razao_social ?? '') ?></b><br><?= esc($e->cnpj ?? '') ?></td>
        <td width="50%"><small>Local e data</small><?= esc(trim(($e->cidade ?? '') . ', ' . B::data($d->data_desconto), ', ')) ?></td>
    </tr>
</table>
<table class="bd-assinaturas">
    <tr><td><?= esc($e->razao_social ?? '') ?></td><td style="width:10%;border:0"></td><td>Nome:</td></tr>
</table>
