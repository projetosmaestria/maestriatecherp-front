<?php
/*
 * Corpo do relatório "Movimento das locações" da ordem de aluguel (Lease_orders::relatorioMovimento), como o
 * relatorioMvtoOrdemLocacoes.fr3 do desktop: os dados da ordem, os grupos da ordem de impressão (imóvel, locatário ou
 * proprietário) com as locações e os lançamentos, o subtotal por proprietário (opcional), o total do grupo e o total
 * geral. $dados: resposta de GET /ordem_locacao/:id/relatorio_movimento.
 */
use App\Controllers\Realty\Lease_orders as O;

$o = $dados->ordem;
$op = $dados->opcoes;
$verTitulos = !empty($dados->ver_titulos);
$colunas = $verTitulos ? 7 : 6;
$simNao = fn($v) => $v === 'S' ? 'Sim' : 'Não';
$valor = fn($v) => $v === null ? '' : O::moeda($v);
$totais = function ($t, string $rotulo) use ($op, $colunas): string {
    $partes = [
        'Bruto: ' . O::moeda($t->bruto),
        'Desconto: ' . O::moeda($t->desconto),
        'Locação: ' . O::moeda($t->locacao),
        'Outros: ' . O::moeda($t->outros),
        'I.R.: ' . O::moeda($t->ir),
    ];
    if (!empty($op->taxa)) {
        $partes[] = 'Taxa: ' . O::moeda($t->taxa);
    }
    return '<td colspan="' . $colunas . '"><b>' . esc($rotulo) . '</b> &nbsp; ' . esc(implode('   ·   ', $partes)) . '</td>';
};
?>
<table class="dados">
    <tr><td class="rotulo">Ordem</td><td><b><?= (int) $o->numero ?></b><?= $o->descricao !== '' ? ' - ' . esc($o->descricao) : '' ?> · <?= esc($o->situacao_nome) ?></td>
        <td class="rotulo">Data de referência do faturamento</td><td><?= O::data($o->data_refer_fatur) ?></td></tr>
    <tr><td class="rotulo">Plano financeiro</td><td><?= esc(trim(((int) $o->plano_financeiro ?: '') . ' - ' . $o->plano_nome, ' -')) ?: '—' ?></td>
        <td class="rotulo">Total das parcelas</td><td><?= O::moeda($o->total_valor) ?></td></tr>
    <tr><td class="rotulo">Considerar lançamentos extras</td><td><?= $simNao($o->considerar_extras ?? '') ?></td>
        <td class="rotulo">Considerar faturamentos de lojas</td><td><?= $simNao($o->considerar_faturloja ?? '') ?></td></tr>
</table>

<?php if (empty($dados->grupos)): ?>
    <p class="vazio">Nenhum lançamento nesta ordem com as opções escolhidas.</p>
<?php endif ?>

<?php foreach ($dados->grupos as $g): ?>
    <h2 class="grupo"><?= esc($g->titulo) ?></h2>
    <?php if ($g->subtitulo !== ''): ?><div class="grupo-sub"><?= esc($g->subtitulo) ?></div><?php endif ?>
    <table class="lista">
        <thead>
            <tr>
                <th>Serviço</th>
                <th style="width:5%">D/C</th>
                <th style="width:10%" class="direita">Valor bruto</th>
                <th style="width:9%" class="direita">Desconto</th>
                <th style="width:10%" class="direita">Valor</th>
                <th style="width:7%">Repassar</th>
                <?php if ($verTitulos): ?><th style="width:22%">Título gerado</th><?php endif ?>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($g->proprietarios as $p): ?>
                <?php foreach ($p->locacoes as $l): ?>
                    <tr class="locacao"><td colspan="<?= $colunas ?>">Locação <?= (int) $l->locacao ?><?= $l->decimo === 'S' ? ' (13º)' : '' ?> · <?= esc($l->detalhe) ?></td></tr>
                    <?php foreach ($l->linhas as $x): ?>
                        <tr>
                            <td><?= esc($x->servico_nome) ?><?= $x->tipo === 'IR' ? ' <small>(I.R.)</small>' : ($x->tipo === 'X' ? ' <small>(taxa adm.)</small>' : '') ?></td>
                            <td><?= esc($x->deb_cre) ?></td>
                            <td class="num direita"><?= $valor($x->bruto) ?></td>
                            <td class="num direita"><?= $valor($x->desconto) ?></td>
                            <td class="num direita<?= $x->deb_cre === 'D' && $x->tipo !== 'P' ? ' debito' : '' ?>"><?= O::moeda($x->valor) ?></td>
                            <td><?= $simNao($x->repassar) ?></td>
                            <?php if ($verTitulos): ?>
                                <td><?= esc(implode(', ', array_map(fn($t) => trim($t->documento . '   ' . $t->codigo), $x->titulos))) ?></td>
                            <?php endif ?>
                        </tr>
                        <?php if (($x->observacao ?? '') !== ''): ?>
                            <tr class="obs"><td colspan="<?= $colunas ?>"><?= esc($x->observacao) ?></td></tr>
                        <?php endif ?>
                    <?php endforeach ?>
                <?php endforeach ?>
                <?php if (!empty($op->subtotal_proprietario)): ?>
                    <tr class="subtotal"><?= $totais($p->totais, 'Subtotal do proprietário ' . $p->codigo . ' - ' . $p->nome . ':') ?></tr>
                <?php endif ?>
            <?php endforeach ?>
            <tr class="total"><?= $totais($g->totais, 'Total:') ?></tr>
        </tbody>
    </table>
<?php endforeach ?>

<table class="lista totais">
    <tr class="total"><?= $totais($dados->totais, 'TOTAL GERAL:') ?></tr>
    <tr><td colspan="<?= $colunas ?>">
        Total de locações: <b><?= (int) $dados->qtd_locacoes ?></b>
        <?php if ($verTitulos): ?> &nbsp;·&nbsp; Títulos gerados: <b><?= (int) $dados->qtd_titulos ?></b><?php endif ?>
    </td></tr>
</table>
