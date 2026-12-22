<?php
/*
 * Corpo do relatório de extras do Shopping (Shopping_extras::relatorio), na ordem do modelo (box, serviço, locatário ou
 * proprietário). $grupos: rótulo => [linhas da API]; sem agrupar, um grupo só com o rótulo vazio.
 */
use App\Controllers\Realty\Shopping_extras as X;

$mostra = fn(string $coluna) => !$agrupar || $modelo !== $coluna;
$antesDosValores = 5 + count(array_filter(['box', 'servico', 'locatario'], $mostra)) + ($modelo === 'proprietario' && !$agrupar ? 1 : 0);
?>
<?php if (!$grupos): ?>
    <p class="vazio">Nenhum extra com as opções escolhidas.</p>
<?php endif ?>
<?php foreach ($grupos as $rotulo => $linhas):
    $debitos = array_sum(array_map(fn($r) => $r->deb_cre === 'C' ? 0 : $r->valor, $linhas));
    $creditos = array_sum(array_map(fn($r) => $r->deb_cre === 'C' ? $r->valor : 0, $linhas));
?>
    <?php // Grupo pequeno não é partido entre duas páginas ?>
    <div<?= $agrupar && count($linhas) <= 10 ? ' style="page-break-inside: avoid"' : '' ?>>
    <?php if ($agrupar): ?>
        <h2 class="secao"><?= esc($rotulo_modelo) ?>: <?= esc($rotulo) ?></h2>
    <?php endif ?>
    <table class="lista">
        <thead>
            <tr>
                <th style="width:8%">Vencimento</th>
                <?php if ($mostra('box')): ?><th style="width:10%">Box</th><?php endif ?>
                <?php if ($mostra('locatario')): ?><th style="width:17%">Locatário</th><?php endif ?>
                <?php if ($modelo === 'proprietario' && !$agrupar): ?><th style="width:14%">Proprietário</th><?php endif ?>
                <?php if ($mostra('servico')): ?><th>Serviço</th><?php endif ?>
                <th style="width:8%">Tipo</th>
                <th style="width:12%">Empresa</th>
                <th style="width:5%" class="direita">Parc.</th>
                <th style="width:9%">Situação</th>
                <th style="width:8%" class="direita">Débito</th>
                <th style="width:8%" class="direita">Crédito</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($linhas as $r): ?>
                <tr>
                    <td class="num"><?= X::data($r->vencimento) ?: 'Sem data' ?></td>
                    <?php if ($mostra('box')): ?><td><?= esc($r->box_nome) ?></td><?php endif ?>
                    <?php if ($mostra('locatario')): ?><td><?= esc($r->locatario_nome ?: 'Sem locatário atual') ?></td><?php endif ?>
                    <?php if ($modelo === 'proprietario' && !$agrupar): ?><td><?= esc($r->proprietario_nome) ?></td><?php endif ?>
                    <?php if ($mostra('servico')): ?><td><?= esc($r->servico_nome) ?></td><?php endif ?>
                    <td><?= esc(X::tipo($r)) ?></td>
                    <td><?= esc($r->empresa_nome) ?></td>
                    <td class="num direita"><?= (int) $r->parcela ?></td>
                    <td><?= esc(X::situacao($r)) ?></td>
                    <td class="num direita"><?= $r->deb_cre === 'C' ? '' : X::valor($r->valor) ?></td>
                    <td class="num direita"><?= $r->deb_cre === 'C' ? X::valor($r->valor) : '' ?></td>
                </tr>
            <?php endforeach ?>
            <?php if ($agrupar): ?>
                <tr class="total">
                    <td colspan="<?= $antesDosValores ?>">Total: <?= count($linhas) ?> <?= count($linhas) === 1 ? 'extra' : 'extras' ?> · saldo R$ <?= X::valor($debitos - $creditos) ?></td>
                    <td class="num direita"><?= X::valor($debitos) ?></td>
                    <td class="num direita"><?= X::valor($creditos) ?></td>
                </tr>
            <?php endif ?>
        </tbody>
    </table>
    </div>
<?php endforeach ?>
<?php if ($grupos): ?>
    <h2 class="secao">Total: <?= $quantidade ?> <?= $quantidade === 1 ? 'extra' : 'extras' ?> · débitos R$ <?= X::valor($totais->debitos) ?> · créditos R$ <?= X::valor($totais->creditos) ?> · saldo R$ <?= X::valor($totais->saldo) ?></h2>
<?php endif ?>
