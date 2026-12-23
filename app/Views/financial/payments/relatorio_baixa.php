<?php
/*
 * Detalhes da baixa de um pagamento (Payments::baixa), dentro de includes/relatorio_pdf.php: títulos pagos juntos,
 * movimentação da conta ou do caixa, cheques próprios e de terceiros e créditos. $d: GET /contas_pagar/:id/baixa.
 */
$t = $d->totais;
// Tabela de uma seção: [título, largura, à direita?] e as linhas já escapadas; $total: última linha
$tabela = function (string $titulo, array $colunas, array $linhas, ?float $total = null) use ($moeda) {
    if (!$linhas) {
        return;
    } ?>
    <h2 class="secao"><?= $titulo ?></h2>
    <table class="lista">
        <thead><tr><?php foreach ($colunas as $c): ?><th<?= !empty($c[2]) ? ' class="direita"' : '' ?><?= $c[1] ? ' style="width:' . $c[1] . '"' : '' ?>><?= $c[0] ?></th><?php endforeach ?></tr></thead>
        <tbody>
            <?php foreach ($linhas as $linha): ?>
                <tr><?php foreach ($linha as $i => $celula): ?><td<?= !empty($colunas[$i][2]) ? ' class="direita num"' : '' ?>><?= nl2br(esc((string) $celula)) ?></td><?php endforeach ?></tr>
            <?php endforeach ?>
            <?php if ($total !== null && count($linhas) > 1): ?>
                <tr class="total"><td colspan="<?= count($colunas) - 1 ?>">Total</td><td class="direita num"><?= $moeda($total) ?></td></tr>
            <?php endif ?>
        </tbody>
    </table>
<?php };
$soma = fn($lista) => array_sum(array_map(fn($x) => ($x->tipo ?? 'D') === 'C' ? -$x->valor : $x->valor, $lista));
$somaSimples = fn($lista) => array_sum(array_column($lista, 'valor'));
$entradaSaida = fn($x) => $x->tipo === 'C' ? 'Entrada' : 'Saída';
?>
<h2 class="secao">Pagamento</h2>
<table class="dados">
    <tr><td class="rotulo">Fornecedor</td><td><strong><?= esc($d->titulos[0]->fornecedor_nome) ?></strong></td><td class="rotulo">Empresa</td><td><?= esc(trim($d->filial . ' - ' . $d->empresa, ' -')) ?></td></tr>
    <tr><td class="rotulo">Pago em</td><td><?= $data($d->data_pagamento) ?></td><td class="rotulo">Tipo de pagamento</td><td><?= esc($d->tipo_pagamento) ?></td></tr>
    <?php if ($d->historico !== ''): ?><tr><td class="rotulo">Histórico</td><td colspan="3"><?= nl2br(esc($d->historico)) ?></td></tr><?php endif ?>
</table>

<h2 class="secao"><?= count($d->titulos) > 1 ? 'Títulos pagos na mesma baixa' : 'Título' ?></h2>
<table class="lista">
    <thead><tr><th style="width:8%">Título</th><th style="width:13%">Documento</th><th>Fornecedor</th><th style="width:9%">Vencimento</th><th class="direita" style="width:11%">Valor</th><th class="direita" style="width:10%">Desconto</th><th class="direita" style="width:9%">Juros</th><th class="direita" style="width:9%">Multa</th><th class="direita" style="width:11%">Pago</th></tr></thead>
    <tbody>
        <?php foreach ($d->titulos as $x): ?>
            <tr><td class="num"><?= esc($x->codigo) ?></td><td><?= esc($x->documento) ?><?= $x->parcela ? '<div class="sub">parcela ' . (int) $x->parcela . '</div>' : '' ?></td><td><?= esc($x->fornecedor_nome) ?></td><td><?= $data($x->vencimento) ?></td>
                <td class="direita num"><?= $moeda($x->valor) ?></td><td class="direita num"><?= $moeda($x->desconto) ?></td><td class="direita num"><?= $moeda($x->juros) ?></td><td class="direita num"><?= $moeda($x->multa) ?></td><td class="direita num"><?= $moeda($x->valor_pago) ?></td></tr>
        <?php endforeach ?>
        <?php if (count($d->titulos) > 1): ?>
            <tr class="total"><td colspan="4">Total</td><td class="direita num"><?= $moeda($t->valor) ?></td><td class="direita num"><?= $moeda($t->desconto) ?></td><td class="direita num"><?= $moeda($t->juros) ?></td><td class="direita num"><?= $moeda($t->multa) ?></td><td class="direita num"><?= $moeda($t->valor_pago) ?></td></tr>
        <?php endif ?>
    </tbody>
</table>
<?php if ($d->titulos_ocultos): ?>
    <p class="vazio">Mais <?= (int) $d->titulos_ocultos ?> título(s) desta baixa não aparecem porque você não tem acesso a eles.</p>
<?php endif ?>

<?php
$tabela('Movimentação financeira', [['Data', '9%'], ['Conta', '17%'], ['Banco / agência / conta', '17%'], ['Plano financeiro', '16%'], ['Histórico', ''], ['Conciliação', '9%'], ['Tipo', '7%'], ['Valor', '11%', true]],
    array_map(fn($c) => [$data($c->data), $c->conta, implode(' / ', array_filter([$c->banco, $c->agencia, $c->numero_conta])), trim(($c->plano ?: '') . ' ' . $c->plano_nome), $c->historico,
        $c->conciliado ? ($data($c->data_conciliacao) ?: 'Conciliado') : 'Pendente', $entradaSaida($c), $moeda($c->valor)], $d->contas), $soma($d->contas));
$tabela('Movimentação do caixa', [['Data', '9%'], ['Caixa', '22%'], ['Sessão', '9%'], ['Histórico', ''], ['Tipo', '8%'], ['Valor', '12%', true]],
    array_map(fn($c) => [$data($c->data), $c->caixa, $c->sessao, $c->historico, $entradaSaida($c), $moeda($c->valor)], $d->lancamentos_caixa), $soma($d->lancamentos_caixa));
$tabela('Cheques emitidos', [['Número', '12%'], ['Conta', ''], ['Banco / agência / conta', '25%'], ['Vencimento', '11%'], ['Baixa', '11%'], ['Valor', '13%', true]],
    array_map(fn($c) => [$c->numero, $c->conta, implode(' / ', array_filter([$c->banco, $c->agencia, $c->numero_conta])), $data($c->vencimento), $data($c->baixa), $moeda($c->valor)], $d->cheques), $somaSimples($d->cheques));
$tabela('Cheques de terceiros', [['Número', '11%'], ['Banco', '8%'], ['Emitente', ''], ['Cliente', '24%'], ['Cadastro', '9%'], ['Vencimento', '9%'], ['Baixa', '9%'], ['Valor', '12%', true]],
    array_map(fn($c) => [$c->numero, $c->banco, $c->emitente, $c->cliente, $data($c->cadastro), $data($c->vencimento), $data($c->baixa), $moeda($c->valor)], $d->cheques_terceiros), $somaSimples($d->cheques_terceiros));
$tabela('Créditos do fornecedor', [['Data', '12%'], ['Histórico', ''], ['Valor', '15%', true]],
    array_map(fn($c) => [$data($c->data), $c->historico, $moeda($c->valor)], $d->creditos), $somaSimples($d->creditos));
if (!$d->contas && !$d->lancamentos_caixa && !$d->cheques && !$d->cheques_terceiros && !$d->creditos): ?>
    <p class="vazio">Nenhum lançamento ligado a esta baixa.</p>
<?php endif ?>
