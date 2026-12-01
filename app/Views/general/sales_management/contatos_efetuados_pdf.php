<?php
/**
 * Relatório Contatos Efetuados em PDF (desktop: relatorioContatosEfetuadosClientes.fr3): os contatos com o agrupamento
 * escolhido (data, vendedor ou cliente); no cabeçalho de cada grupo por data ou vendedor, as vendas e a quantidade de
 * notas; no rodapé, o total de contatos; no fim, o total geral de contatos, vendas e notas do período.
 * Variável: $dados (API /gestao_vendas/contatos_efetuados/relatorio).
 */
use App\Controllers\General\Sales_management as S;

$casas = (int) $dados->parametros->casas_decimais;
$blocos = [];
foreach ($dados->linhas as $l) {
    $blocos[$dados->agrupar === 'nenhum' ? '' : $l->grupo][] = $l;
}
$grupos = $dados->agrupar === 'nenhum' ? [(object) ['chave' => '', 'rotulo' => '', 'vendas' => null]] : $dados->grupos;
$larguras = [11, 24, 15, 8, 7, 35];
$titulos = ['Data/hora', 'Cliente', 'Vendedor', 'Canal', 'Efetivado', 'Mensagem'];
$vendas = fn($g) => $g->vendas === null ? '' : 'Vendas: ' . S::valor($g->vendas, $casas) . ' · Notas: ' . (int) $g->notas;
?>
<?php foreach ($grupos as $g): $linhas = $blocos[$g->chave] ?? []; ?>
    <?php if ($g->rotulo !== ''): ?><div class="ce-grupo"><?= esc($g->rotulo) ?><span><?= esc($vendas($g)) ?></span></div><?php endif ?>
    <?php if (!$linhas && $g->rotulo !== ''): ?>
        <p style="font-size:7.5pt;margin:0 0 6px"><?= ($g->contatos ?? 0) > 0 ? (int) $g->contatos . ' contato(s) além do limite do relatório.' : 'Nenhum contato no período.' ?></p>
    <?php elseif ($linhas): ?>
    <table class="ce">
        <thead><tr><?php foreach ($titulos as $i => $t): ?><th style="width:<?= $larguras[$i] ?>%"><?= $t ?></th><?php endforeach ?></tr></thead>
        <tbody>
        <?php foreach ($linhas as $l): ?>
            <tr>
                <td><?= esc(S::dataBr($l->data) . ' ' . $l->hora) ?></td>
                <td><?= (int) $l->cliente ?> - <?= esc($l->cliente_nome) ?><?= $l->clientes > 1 ? ' <i>(e mais ' . ($l->clientes - 1) . ')</i>' : '' ?></td>
                <td><?= esc($l->vendedor_nome) ?></td>
                <td><?= esc($l->canal_nome) ?></td>
                <td><?= $l->efetivado ? 'Sim' : 'Não' ?></td>
                <td class="msg"><?= esc($l->mensagem) ?></td>
            </tr>
        <?php endforeach ?>
        <?php if ($g->rotulo !== ''): ?>
            <tr class="ce-total"><td colspan="6">Total de contatos: <?= (int) ($g->contatos ?? count($linhas)) ?></td></tr>
        <?php endif ?>
        </tbody>
    </table>
    <?php endif ?>
<?php endforeach ?>
<?php if (!$dados->linhas && $dados->agrupar !== 'vendedor'): ?>
    <p>Nenhum contato com os filtros escolhidos.</p>
<?php endif ?>
<table class="ce-geral">
    <tr>
        <td>Total geral: <?= number_format((int) $dados->geral->contatos, 0, ',', '.') ?> contato(s)</td>
        <td style="text-align:right">Vendas no período: <?= S::valor($dados->geral->vendas, $casas) ?> · Notas: <?= number_format((int) $dados->geral->notas, 0, ',', '.') ?></td>
    </tr>
</table>
