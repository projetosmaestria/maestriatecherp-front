<?php
/**
 * Relatório de faturamentos em PDF (o Imprimir do desktop, RELNOTASFISCAIS.pas): as notas na ordem escolhida,
 * separadas pelo grupo ("Agrupar por"), com o total de cada grupo, o total geral e os totais de entradas e saídas.
 * Abaixo de cada nota, os detalhes pedidos: impostos retidos, produtos, serviços, parcelas e vendedores.
 * Colunas como no desktop: com "Exibir custo e total", custo dos produtos e dos serviços no lugar dos valores; com
 * "Só parcelas em divergência", o total da nota e o das parcelas; a coluna ICMS só nas compras.
 * Variável: $dados (API /relatorio_faturamentos/relatorio).
 */
use App\Controllers\General\Billing_report as R;

$o = $dados->opcoes;
$detalhes = array_flip($o->detalhes);
$divergencia = (bool) $o->divergencia;
$custos = (bool) $o->custos;
$icms = $o->tipo === 'C' && !$divergencia;
$comPlaca = (bool) array_filter($dados->linhas, fn($l) => $l->placa !== '');
$dataNota = fn($l) => R::data($o->data === 'saida' ? $l->saida : $l->emissao);
// Agrupado por cliente, a coluna mostra o vendedor (como o desktop); nos outros casos, o cliente/fornecedor
$pessoa = $o->agrupar === 'cliente' ? 'Vendedor' : ($o->tipo === 'C' ? 'Fornecedor' : ($o->tipo === 'V' || $o->tipo === 'T' ? 'Cliente' : 'Cliente/fornecedor'));
$nomePessoa = fn($l) => $o->agrupar === 'cliente' ? trim(($l->vendedor ? $l->vendedor . ' - ' : '') . $l->vendedor_nome) : R::cliFor($l);

// Colunas de valores: [título, valor da nota ou do total]
if ($divergencia) {
    $valores = [['Total do fatur.', fn($x) => $x->total], ['Total das parc.', fn($x) => $x->parcelas ?? 0]];
} elseif ($custos) {
    $valores = [['Custo prod.', fn($x) => $x->custo_prod ?? 0], ['Custo serv.', fn($x) => $x->custo_serv ?? 0], ['Outros', fn($x) => $x->outros], ['Total', fn($x) => $x->total]];
} else {
    $valores = [['Produtos', fn($x) => $x->produtos], ['Desc. prod.', fn($x) => $x->desc_prod], ['Serviços', fn($x) => $x->servicos], ['Desc. serv.', fn($x) => $x->desc_serv],
        ['Frete', fn($x) => $x->frete], ['Outros', fn($x) => $x->outros], ['Total', fn($x) => $x->total]];
}
if ($icms) {
    $valores[] = ['ICMS', fn($x) => $x->icms];
}
$temDetalhes = (bool) array_intersect(array_keys($detalhes), ['produtos', 'servicos', 'parcelas', 'vendedores']);
$mostraContato = !$divergencia;
$mostraPedido = !$divergencia;
$antesValores = 4 + ($mostraContato ? 1 : 0) + ($comPlaca ? 1 : 0); // número, data, pessoa, [contato], transação, [veículo]
$colunas = $antesValores + count($valores) + ($mostraPedido ? 1 : 0);

$porGrupo = [];
foreach ($dados->linhas as $l) {
    $porGrupo[$o->agrupar ? (string) $l->grupo_chave : ''][] = $l;
}
$grupos = [];
foreach ($dados->grupos as $g) {
    $grupos[(string) $g->chave] = $g;
}
$tituloGrupo = ['cliente' => 'Cliente/fornecedor', 'vendedor' => 'Vendedor', 'projeto' => 'Projeto', 'plano' => 'Plano financeiro', 'cfop' => 'CFOP'][$o->agrupar] ?? '';
$semNome = ['cliente' => 'Sem cliente/fornecedor', 'vendedor' => 'Sem vendedor', 'projeto' => 'Sem projeto', 'plano' => 'Sem plano financeiro', 'cfop' => 'Sem CFOP'][$o->agrupar] ?? '';

/** Linha de totais (do grupo ou geral) alinhada às colunas de valores. */
$linhaTotal = function (string $rotulo, object $t) use ($valores, $antesValores, $mostraPedido) {
    $html = '<td colspan="' . $antesValores . '">' . esc($rotulo) . '</td>';
    foreach ($valores as [, $valor]) {
        $html .= '<td class="num">' . R::moeda($valor($t)) . '</td>';
    }
    return $html . ($mostraPedido ? '<td></td>' : '');
};

/** Cabeçalho das colunas; vazio (só as larguras) na tabela do total geral, para os valores ficarem alinhados. */
$cabecalho = function (bool $vazio = false) use ($pessoa, $mostraContato, $o, $comPlaca, $valores, $mostraPedido) {
    $th = fn(string $texto, string $largura = '', string $classe = '') => '<th' . ($classe ? ' class="' . $classe . '"' : '') . ($largura ? ' style="width:' . $largura . '"' : '') . '>'
        . ($vazio ? '' : esc($texto)) . '</th>';
    $html = $th('Número', '9%') . $th('Data', '6%') . $th($pessoa);
    if ($mostraContato) {
        $html .= $th($o->contato === 'telefone' ? 'Telefones' : 'CPF/CNPJ', '10%');
    }
    $html .= $th('Transação', '12%') . ($comPlaca ? $th('Veículo', '6%') : '');
    foreach ($valores as [$titulo]) {
        $html .= $th($titulo, '6.5%', 'num');
    }
    return '<tr' . ($vazio ? ' class="fat-larguras"' : '') . '>' . $html . ($mostraPedido ? $th('Pedido', '5%', 'num') : '') . '</tr>';
};
?>
<?php foreach ($porGrupo as $chave => $linhas): $g = $grupos[$chave] ?? null; ?>
    <?php if ($o->agrupar): ?>
        <div class="fat-grupo"><?= esc($tituloGrupo) ?>: <?= esc($g && $g->nome !== '' ? $g->nome : $semNome) ?></div>
    <?php endif ?>
    <?php // Até 50 notas por tabela (as seguintes só com as larguras): uma tabela muito longa esgota a memória do dompdf.
    // Com produtos, serviços, parcelas ou vendedores, cada nota tem a sua tabela e os detalhes vêm logo abaixo (sem
    // tabela dentro de tabela, que também pesa no dompdf).
    foreach (array_chunk($linhas, $temDetalhes ? 1 : 50) as $b => $bloco): ?>
    <table class="fat fat-segue">
        <thead><?= $cabecalho($b > 0) ?></thead>
        <?php foreach ($bloco as $l): $cls = $l->cancelada ? ' fat-cancelada' : ''; ?>
            <tbody class="fat-bloco">
                <tr class="fat-linha<?= $cls ?>">
                    <td><?= esc(R::numeroNota($l)) ?></td><td><?= $dataNota($l) ?></td><td><?= esc($nomePessoa($l)) ?></td>
                    <?php if ($mostraContato): ?><td><?= esc($o->contato === 'telefone' ? $l->telefone : $l->documento) ?></td><?php endif ?>
                    <td><?= esc($l->transacao_nome) ?><?= $l->ent_sai ? ' (' . esc($l->ent_sai) . ')' : '' ?></td>
                    <?php if ($comPlaca): ?><td><?= esc($l->placa) ?></td><?php endif ?>
                    <?php foreach ($valores as [, $valor]): ?><td class="num"><?= R::moeda($valor($l)) ?></td><?php endforeach ?>
                    <?php if ($mostraPedido): ?><td class="num"><?= $l->pedido ?: '' ?></td><?php endif ?>
                </tr>
                <?php if (isset($detalhes['impostos']) && ($l->pis + $l->cofins + $l->csll + $l->irrf + $l->iss + $l->iss_retido) > 0): ?>
                    <tr class="fat-imp<?= $cls ?>"><td></td><td colspan="<?= $colunas - 1 ?>">
                        PIS: <?= R::moeda($l->pis) ?> · COFINS: <?= R::moeda($l->cofins) ?> · CSLL: <?= R::moeda($l->csll) ?> · IRRF: <?= R::moeda($l->irrf) ?>
                        · ISSQN: <?= R::moeda($l->iss) ?> · ISSQN retido: <?= R::moeda($l->iss_retido) ?>
                    </td></tr>
                <?php endif ?>
            </tbody>
        <?php endforeach ?>
    </table>
    <?php if ($temDetalhes): $l = $bloco[0]; ?>
        <?php if (!empty($l->det_produtos)): ?>
            <table class="det det-fora">
                <tr><th>Item</th><th><?= $o->codigo_produto === 'referencia' ? 'Referência' : 'Código' ?></th><th>Descrição</th><th>Unid.</th><th class="num">Qtde</th><th class="num">Vl. unit.</th>
                    <th class="num">Total c/ desc.</th><th>CFOP</th><th class="num">ICMS %</th><th class="num">Inc. %</th><th class="num">IPI %</th><th class="num">COFINS</th><th class="num">PIS</th><th class="num">Tab.</th></tr>
                <?php foreach ($l->det_produtos as $p): ?>
                    <tr><td><?= str_pad((string) $p->item, 3, '0', STR_PAD_LEFT) ?></td><td><?= esc((string) $p->codigo) ?></td><td><?= esc((string) $p->descricao) ?></td><td><?= esc((string) $p->unidade) ?></td>
                        <td class="num"><?= R::quantidade($p->quantidade) ?></td><td class="num"><?= R::moeda($p->unitario) ?></td><td class="num"><?= R::moeda($p->total) ?></td><td><?= esc((string) $p->cfop) ?></td>
                        <td class="num"><?= R::moeda($p->aliq_icms) ?></td><td class="num"><?= R::moeda($p->inci_icms) ?></td><td class="num"><?= R::moeda($p->ipi) ?></td>
                        <td class="num"><?= R::moeda($p->cofins) ?></td><td class="num"><?= R::moeda($p->pis) ?></td><td class="num"><?= $p->tabela ?: '' ?></td></tr>
                <?php endforeach ?>
            </table>
        <?php endif ?>
        <?php if (!empty($l->det_servicos)): ?>
            <table class="det det-fora">
                <tr><th>Item</th><th>Código</th><th>Aplicação</th><th class="num">Qtde</th><th class="num">Vl. unit.</th><th class="num">Total c/ desc.</th><th>CFOP</th><th class="num">COFINS</th><th class="num">PIS</th></tr>
                <?php foreach ($l->det_servicos as $s): ?>
                    <tr><td><?= str_pad((string) $s->item, 3, '0', STR_PAD_LEFT) ?></td><td><?= esc((string) $s->codigo) ?></td><td><?= esc((string) $s->descricao) ?></td>
                        <td class="num"><?= R::quantidade($s->quantidade) ?></td><td class="num"><?= R::moeda($s->unitario) ?></td><td class="num"><?= R::moeda($s->total) ?></td>
                        <td><?= esc((string) $s->cfop) ?></td><td class="num"><?= R::moeda($s->cofins) ?></td><td class="num"><?= R::moeda($s->pis) ?></td></tr>
                <?php endforeach ?>
            </table>
        <?php endif ?>
        <?php if (!empty($l->det_parcelas)): ?>
            <table class="det det-fora">
                <tr><th>Parc.</th><th>Documento</th><th>Tipo de <?= $l->cli_for === 'C' ? 'recebimento' : 'pagamento' ?></th><th>Vencimento</th><th class="num">Valor</th><th class="num">Valor pago</th><th>Pagamento</th><th>Agrupada</th></tr>
                <?php foreach ($l->det_parcelas as $p): ?>
                    <tr><td><?= (int) $p->parcela ?></td><td><?= esc((string) $p->documento) ?></td><td><?= esc(trim($p->tipo . ' - ' . $p->tipo_nome, ' -')) ?></td><td><?= R::data($p->vencimento) ?></td>
                        <td class="num"><?= R::moeda($p->valor) ?></td><td class="num"><?= R::moeda($p->pago) ?></td><td><?= R::data($p->pagamento) ?></td><td><?= $p->agrupada ? 'Sim' : 'Não' ?></td></tr>
                <?php endforeach ?>
            </table>
        <?php endif ?>
        <?php if (!empty($l->det_vendedores)): ?>
            <table class="det det-fora">
                <tr><th>Seq.</th><th>Vendedor</th><th class="num">Base (prod.)</th><th class="num">%</th><th class="num">Comissão (prod.)</th><th class="num">Base (serv.)</th><th class="num">%</th>
                    <th class="num">Comissão (serv.)</th><th class="num">Total de comissão</th></tr>
                <?php foreach ($l->det_vendedores as $v): ?>
                    <tr><td><?= str_pad((string) $v->seq, 3, '0', STR_PAD_LEFT) ?></td><td><?= esc(trim($v->vendedor . ' - ' . $v->nome, ' -')) ?></td>
                        <td class="num"><?= R::moeda($v->base_prod) ?></td><td class="num"><?= R::moeda($v->perc_prod) ?></td><td class="num"><?= R::moeda($v->comis_prod) ?></td>
                        <td class="num"><?= R::moeda($v->base_serv) ?></td><td class="num"><?= R::moeda($v->perc_serv) ?></td><td class="num"><?= R::moeda($v->comis_serv) ?></td>
                        <td class="num"><?= R::moeda($v->comissao) ?></td></tr>
                <?php endforeach ?>
            </table>
        <?php endif ?>
    <?php endif ?>
    <?php endforeach ?>
    <?php if ($o->agrupar && $g): ?>
        <table class="fat">
            <thead><?= $cabecalho(true) ?></thead>
            <tbody><tr class="fat-total"><?= $linhaTotal('Total (' . $g->quantidade . ' nota' . ($g->quantidade === 1 ? '' : 's') . ')', $g) ?></tr></tbody>
        </table>
    <?php endif ?>
<?php endforeach ?>
<?php if (!$dados->linhas): ?>
    <p>Nenhum faturamento com os filtros escolhidos.</p>
<?php else: $t = $dados->geral; ?>
    <table class="fat fat-geral-valores">
        <thead><?= $cabecalho(true) ?></thead>
        <tbody><tr class="fat-total"><?= $linhaTotal('Total geral (' . $t->quantidade . ' nota' . ($t->quantidade === 1 ? '' : 's') . ')', $t) ?></tr></tbody>
    </table>
    <table class="fat-geral">
        <tr><td>Total de entradas: R$ <?= R::moeda($t->entradas) ?></td><td class="num">Total de saídas: R$ <?= R::moeda($t->saidas) ?></td></tr>
    </table>
<?php endif ?>
