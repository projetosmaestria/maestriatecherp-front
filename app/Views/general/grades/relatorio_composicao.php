<?php
/**
 * Corpo do PDF de grades com composição e serviços (Grades::exportar com composicao=1) e do relatório da estrutura
 * de uma grade (Grades::estrutura, $detalhe = true). Vai dentro de includes/relatorio_pdf.php (cabeçalho, filtros e
 * numeração de páginas do modelo padrão).
 *
 * $grades: linhas da listagem (GET /grade) ou o resumo de uma grade (GET /grade/:id/resumo)
 * $composicoes: [codigo => ['itens' => [...], 'servicos' => [...]]] de GET /grade/composicoes
 */
$e = fn($t) => esc((string) ($t ?? ''));
$qtd = fn($v) => rtrim(rtrim(number_format((float) $v, 4, ',', '.'), '0'), ',');
$detalhe = $detalhe ?? false;
?>
<?php foreach ($grades as $g): ?>
    <?php
    $c = $composicoes[$g->codigo] ?? $composicoes[(string) $g->codigo] ?? ['itens' => [], 'servicos' => []];
    $itens = $c['itens'] ?? [];
    $servicos = $c['servicos'] ?? [];
    $info = array_filter([
        trim((string) ($g->num_original ?? '')) !== '' ? 'Ref. ' . $g->num_original : '',
        $g->grupo_nome ?? $g->grupo ?? '',
        $g->eixos ?? $g->caracteristicas ?? '',
        (int) ($g->qtd_variacoes ?? $g->total_variacoes ?? 0) . ' variação(ões)',
        ($g->ativo ?? 'S') === 'N' ? 'Inativa' : 'Ativa',
    ]);
    ?>
    <div class="grade-bloco">
        <h3><?= $e($g->codigo) ?> - <?= $e($g->descricao) ?> <small>· <?= $e(implode(' · ', $info)) ?></small></h3>
        <?php if ($detalhe): ?>
            <table>
                <tr>
                    <td><b>Marca:</b> <?= $e($g->marca ?? '') ?: '—' ?></td>
                    <td><b>Unidade:</b> <?= $e($g->unidade ?? '') ?: '—' ?></td>
                    <td><b>NCM:</b> <?= $e($g->ncm ?? '') ?: '—' ?></td>
                    <td><b>Tipo:</b> <?= $e($g->tipo_nome ?? '') ?: '—' ?></td>
                </tr>
            </table>
        <?php endif ?>

        <?php if (!$itens && !$servicos): ?>
            <p class="vazio">Sem composição nem serviços.</p>
        <?php endif ?>

        <?php if ($itens): ?>
            <h4>Composição (subprodutos)</h4>
            <table>
                <thead>
                    <tr>
                        <th style="width:6%">Item</th>
                        <th style="width:9%">Código</th>
                        <th>Subproduto</th>
                        <th style="width:7%">Unid.</th>
                        <th class="num" style="width:11%">Quantidade</th>
                        <th class="num" style="width:10%">Perda</th>
                        <th class="num" style="width:13%">Qtde. com perda</th>
                    </tr>
                </thead>
                <tbody>
                    <?php foreach ($itens as $i): ?>
                        <tr>
                            <td><?= $e($i['seq']) ?></td>
                            <td><?= $e($i['produto']) ?></td>
                            <td><?= $e($i['descricao'] ?: 'Produto ' . $i['produto']) ?><?= ($i['ativo'] ?? 'S') === 'N' ? ' (inativo)' : '' ?></td>
                            <td><?= $e($i['unidade']) ?></td>
                            <td class="num"><?= $qtd($i['quantidade']) ?></td>
                            <td class="num"><?= $i['perda'] ? $qtd($i['perda']) : '—' ?></td>
                            <td class="num"><?= $qtd($i['quantidade'] + $i['perda']) ?></td>
                        </tr>
                    <?php endforeach ?>
                </tbody>
            </table>
        <?php endif ?>

        <?php if ($servicos): ?>
            <h4>Serviços</h4>
            <table>
                <thead>
                    <tr>
                        <th style="width:6%">Item</th>
                        <th style="width:9%">Código</th>
                        <th>Serviço</th>
                        <th class="num" style="width:13%">Quantidade</th>
                    </tr>
                </thead>
                <tbody>
                    <?php foreach ($servicos as $s): ?>
                        <tr>
                            <td><?= $e($s['seq']) ?></td>
                            <td><?= $e($s['servico']) ?></td>
                            <td><?= $e($s['descricao']) ?></td>
                            <td class="num"><?= $qtd($s['quantidade']) ?></td>
                        </tr>
                    <?php endforeach ?>
                </tbody>
            </table>
        <?php endif ?>
    </div>
<?php endforeach ?>
