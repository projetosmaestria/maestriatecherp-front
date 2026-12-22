<?php
/*
 * Corpo do relatório de locações do Shopping (Shopping_leases::relatorio): uma linha por box, na ordem do modelo (box,
 * locatário ou proprietário). $grupos: rótulo => [linhas da API]; sem agrupar, um grupo só com o rótulo vazio.
 */
use App\Controllers\Realty\Shopping_leases as X;
?>
<?php if (!$grupos): ?>
    <p class="vazio">Nenhuma locação com as opções escolhidas.</p>
<?php endif ?>
<?php foreach ($grupos as $rotulo => $linhas):
    $qtd = count(array_unique(array_map(fn($r) => $r->codigo, $linhas)));
?>
    <?php // Grupo pequeno não é partido entre duas páginas ?>
    <div<?= $agrupar && count($linhas) <= 10 ? ' style="page-break-inside: avoid"' : '' ?>>
    <?php if ($agrupar): ?>
        <h2 class="secao"><?= esc(['box' => 'Box', 'locatario' => 'Locatário', 'proprietario' => 'Proprietário'][$modelo]) ?>: <?= esc($rotulo) ?></h2>
    <?php endif ?>
    <table class="lista">
        <thead>
            <tr>
                <?php if (!$agrupar || $modelo !== 'box'): ?><th style="width:11%">Box</th><?php endif ?>
                <?php if (!$agrupar || $modelo !== 'locatario'): ?><th>Locatário</th><?php endif ?>
                <?php if (!$agrupar || $modelo !== 'proprietario'): ?><th style="width:20%">Proprietário</th><?php endif ?>
                <th style="width:6%" class="direita">Locação</th>
                <th style="width:15%">Empresa</th>
                <th style="width:8%">Início</th>
                <th style="width:8%">Término</th>
                <th style="width:8%">Cadastro</th>
                <th style="width:7%">Situação</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($linhas as $r): ?>
                <tr>
                    <?php if (!$agrupar || $modelo !== 'box'): ?><td><?= esc($r->box_nome !== '' ? $r->box_nome : 'Sem box') ?></td><?php endif ?>
                    <?php if (!$agrupar || $modelo !== 'locatario'): ?><td><?= esc(X::locatario($r)) ?><div class="sub"><?= esc($r->locatario_documento) ?></div></td><?php endif ?>
                    <?php if (!$agrupar || $modelo !== 'proprietario'): ?><td><?= esc($r->proprietario_nome) ?></td><?php endif ?>
                    <td class="num direita"><?= (int) $r->codigo ?></td>
                    <td><?= esc($r->empresa_nome) ?></td>
                    <td class="num"><?= X::data($r->inicio) ?></td>
                    <td class="num"><?= X::data($r->termino) ?></td>
                    <td class="num"><?= X::data($r->data_cadastro) ?></td>
                    <td><?= $r->ativo === 'S' ? 'Ativa' : 'Inativa' ?></td>
                </tr>
            <?php endforeach ?>
            <?php if ($agrupar): ?>
                <tr class="total"><td colspan="8">Total: <?= $qtd ?> <?= $qtd === 1 ? 'locação' : 'locações' ?></td></tr>
            <?php endif ?>
        </tbody>
    </table>
    </div>
<?php endforeach ?>
<?php if ($grupos):
    $boxes = count(array_unique(array_filter(array_map(fn($r) => (int) $r->box, array_merge(...array_values($grupos))))));
?>
    <h2 class="secao">Total: <?= $locacoes ?> <?= $locacoes === 1 ? 'locação' : 'locações' ?> em <?= $boxes ?> <?= $boxes === 1 ? 'box' : 'boxes' ?></h2>
<?php endif ?>
