<?php
/**
 * Corpo da Relação de lotes de montagem em PDF (Lotes de montagem > Exportar > Relação de lotes): um produto por linha,
 * agrupado por lote, produto, cliente ou pedido, com subtotais, total geral e, opcional, a soma dos componentes.
 * Recebe $dados (GET /lote_montagem/relacao). Tabelas em blocos de 60 linhas (uma tabela longa pesa no Dompdf).
 */
use App\Controllers\Purchase\Assembly_batch;

$q = fn($v) => Assembly_batch::qtd($v);
$d = fn($v) => Assembly_batch::data($v);
$plural = fn($n, $um, $varios) => number_format((int) $n, 0, ',', '.') . ' ' . ((int) $n === 1 ? $um : $varios);
$por = $dados->agrupar ?? 'lote';
$pedidoCliente = fn($l) => $l->pedido ? esc($l->pedido) . ($l->emissao ? '<br><small>' . esc($d($l->emissao)) . '</small>' : '') : '—';

// [título, largura, à direita, conteúdo (HTML já escapado), agrupamento em que a coluna sai porque já está no título do grupo]
$colunas = array_values(array_filter([
    ['Lote', '6%', false, fn($l) => esc($l->lote), 'lote'],
    ['Abertura', '8%', false, fn($l) => esc($d($l->data_abertura)), ''],
    ['Situação', '9%', false, fn($l) => esc(Assembly_batch::SITUACOES[$l->situacao] ?? '') . ($d($l->data_fechamento) !== '' ? '<br><small>' . esc($d($l->data_fechamento)) . '</small>' : ''), ''],
    ['Produto', '', false, fn($l) => '<b>' . esc($l->produto . ' - ' . $l->descricao) . '</b>' . ($l->observacao !== '' ? '<br><small>' . esc($l->observacao) . '</small>' : ''), 'produto'],
    ['Quantidade', '9%', true, fn($l) => esc($q($l->quantidade) . ' ' . $l->unidade), ''],
    ['Produzido', '8%', true, fn($l) => esc($q($l->produzido)), ''],
    ['Pedido / emissão', '9%', false, $pedidoCliente, 'pedido'],
    ['Cliente', '19%', false, fn($l) => $l->cliente ? esc($l->cliente . ' - ' . $l->cliente_nome) . ($l->cidade !== '' ? '<br><small>' . esc($l->cidade . ($l->estado !== '' ? '/' . $l->estado : '')) . '</small>' : '') : '—', 'cliente'],
    ['Responsáveis', '12%', false, fn($l) => esc($l->responsaveis ?: '—'), ''],
], fn($c) => $c[4] !== $por));
$posQuantidade = array_search('Quantidade', array_column($colunas, 0), true);

$porGrupo = [];
foreach ($dados->data as $l) $porGrupo[$l->grupo_chave][] = $l;

// Linhas prontas: título do grupo, produtos e, com mais de um produto, o subtotal
$linhas = [];
foreach ($dados->grupos as $g) {
    $linhas[] = '<tr class="grupo"><td colspan="' . count($colunas) . '">' . esc($g->titulo) . '</td></tr>';
    foreach ($porGrupo[$g->chave] ?? [] as $l) {
        $linhas[] = '<tr>' . implode('', array_map(fn($c) => '<td' . ($c[2] ? ' class="direita"' : '') . '>' . $c[3]($l) . '</td>', $colunas)) . '</tr>';
    }
    if ((int) $g->registros > 1) {
        $linhas[] = '<tr class="totais"><td colspan="' . $posQuantidade . '">Subtotal: ' . $plural($g->registros, 'produto', 'produtos')
            . ($por !== 'lote' ? ' em ' . $plural($g->lotes, 'lote', 'lotes') : '') . '</td><td class="direita">' . esc($q($g->quantidade)) . '</td><td class="direita">'
            . esc($q($g->produzido)) . '</td><td colspan="' . (count($colunas) - $posQuantidade - 2) . '"></td></tr>';
    }
}
$cabecalho = '<tr>' . implode('', array_map(fn($c) => '<th' . ($c[2] ? ' class="direita"' : '') . ($c[1] !== '' ? ' style="width: ' . $c[1] . '"' : '') . '>' . $c[0] . '</th>', $colunas)) . '</tr>';
?>
<?php foreach (array_chunk($linhas, 60) as $bloco): ?>
    <table class="lista"><thead><?= $cabecalho ?></thead><tbody><?= implode('', $bloco) ?></tbody></table>
<?php endforeach ?>
<p class="geral">Total geral: <?= $plural($dados->totais->lotes, 'lote', 'lotes') ?> · <?= $plural($dados->totais->registros, 'produto', 'produtos') ?>
    · quantidade <?= esc($q($dados->totais->quantidade)) ?> · produzido <?= esc($q($dados->totais->produzido)) ?></p>

<?php if (isset($dados->componentes)): ?>
    <h2 class="secao" style="page-break-before: always">Componentes somados</h2>
    <?php if (!$dados->componentes): ?><p>Os lotes do filtro não têm componentes gravados.</p><?php endif ?>
    <?php foreach (array_chunk($dados->componentes, 50) as $bloco): ?>
        <table class="lista">
            <thead><tr><th>Componente</th><th class="direita" style="width: 16%">Quantidade</th><th class="direita" style="width: 14%">Montado</th><th class="direita" style="width: 14%">Estoque atual</th></tr></thead>
            <tbody>
                <?php foreach ($bloco as $c): ?>
                    <tr><td><?= esc($c->subproduto . ' - ' . $c->descricao) ?></td><td class="direita"><?= esc($q($c->quantidade) . ' ' . $c->unidade) ?></td>
                        <td class="direita"><?= esc($q($c->montada)) ?></td><td class="direita"><?= esc($q($c->estoque)) ?></td></tr>
                <?php endforeach ?>
            </tbody>
        </table>
    <?php endforeach ?>
<?php endif ?>
