<?php
/*
 * Corpo do PDF do livro fiscal (Accounting\Fiscal_book::exportar), no layout do registro de entradas/saídas do desktop
 * (relatorioLivroFiscal.fr3): uma linha por nota + CFOP + CST + alíquota, com subtotais do agrupamento, totais, as
 * canceladas à parte e os resumos escolhidos. $d = resposta de GET /contabil_livro_fiscal/livro/E|S (todos=1);
 * $resumos = [chave => título] dos resumos marcados na tela.
 */
$m = fn($v) => number_format((float) $v, 2, ',', '.');
$a = fn($v) => (float) $v ? number_format((float) $v, 2, ',', '.') : '';
$data = fn($iso) => $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
$comIss = (float) ($d->totais->iss ?? 0) > 0;
$valores = array_merge(['valor_contabil', 'base_icms', 'icms', 'base_st', 'st', 'ipi', 'outras'], $comIss ? ['iss'] : []);
$colunas = 9 + count($valores);
$somas = fn($s) => implode('', array_map(fn($c) => '<td class="n">' . $m($s->{$c} ?? 0) . '</td>', $valores));
$grupos = [];
foreach ($d->grupos as $g) {
    $grupos[$g->chave] = $g;
}
$agrupado = $d->filtros->agrupar !== 'nenhum';
?>
<?php if ((int) $d->notas_rateadas > 0): ?>
    <div class="aviso">
        <?= number_format((int) $d->notas_rateadas, 0, ',', '.') ?> <?= (int) $d->notas_rateadas === 1 ? 'nota tem' : 'notas têm' ?> itens gravados sem os impostos por item:
        a base e os impostos desses itens foram rateados do total da nota, pelo valor de cada item.
    </div>
<?php endif ?>
<?php if ((int) $d->notas_divergentes > 0): ?>
    <div class="aviso">
        <?= number_format((int) $d->notas_divergentes, 0, ',', '.') ?> <?= (int) $d->notas_divergentes === 1 ? 'nota tem' : 'notas têm' ?> itens que não somam o total da nota
        (impostos ou despesas só no cabeçalho, retenções): o livro segue os itens. Confira essas notas na tela do livro.
    </div>
<?php endif ?>
<table class="livro">
    <thead>
        <tr>
            <th style="width: 5.5%">Data</th>
            <th style="width: 3.5%">Mod.</th>
            <th style="width: 3.5%">Série</th>
            <th style="width: 5%">Número</th>
            <th style="width: 5.5%">Emissão</th>
            <th><?= esc($d->pessoa_rotulo) ?></th>
            <th style="width: 2.5%">UF</th>
            <th style="width: 4%">CFOP</th>
            <th style="width: 3.5%">CST / alíq.</th>
            <th style="width: 7%">Valor contábil</th>
            <th style="width: 6.5%">Base do ICMS</th>
            <th style="width: 6%">ICMS</th>
            <th style="width: 6%">Base do ICMS ST</th>
            <th style="width: 5.5%">ICMS ST</th>
            <th style="width: 5.5%">IPI</th>
            <th style="width: 6.5%">Outras</th>
            <?php if ($comIss): ?><th style="width: 5%">ISS</th><?php endif ?>
        </tr>
    </thead>
    <tbody>
        <?php $grupoAtual = null; $par = false; ?>
        <?php foreach ($d->data as $i => $r): ?>
            <?php if ($agrupado && $r->grupo !== $grupoAtual): ?>
                <?php if ($grupoAtual !== null && isset($grupos[$grupoAtual])): ?>
                    <tr class="subtotal"><td colspan="9">Subtotal de <?= esc($grupos[$grupoAtual]->rotulo) ?> (<?= (int) $grupos[$grupoAtual]->notas ?> notas)</td><?= $somas($grupos[$grupoAtual]) ?></tr>
                <?php endif ?>
                <tr class="grupo"><td colspan="<?= $colunas ?>"><?= esc($d->filtros->agrupar_nome) ?>: <?= esc($r->grupo_rotulo) ?></td></tr>
                <?php $grupoAtual = $r->grupo; $par = false; ?>
            <?php endif ?>
            <tr class="<?= trim(($par ? 'par ' : '') . ($r->cancelada ? 'cancelada' : '')) ?>">
                <td><?= $data($r->data) ?></td>
                <td><?= esc($r->modelo) ?></td>
                <td><?= esc($r->serie) ?></td>
                <td class="n"><?= esc($r->numero) ?></td>
                <td><?= $data($r->emissao) ?></td>
                <td><?= esc($r->pessoa !== '' ? $r->pessoa : '—') ?><?= $r->cancelada ? ' (cancelada)' : '' ?></td>
                <td><?= esc($r->uf) ?></td>
                <td><?= esc($r->cfop) ?></td>
                <td><?= esc($r->cst) ?><?= $a($r->aliquota) !== '' ? ' / ' . $a($r->aliquota) : '' ?></td>
                <?= $somas($r) ?>
            </tr>
            <?php $par = !$par; ?>
        <?php endforeach ?>
        <?php if ($agrupado && $grupoAtual !== null && isset($grupos[$grupoAtual])): ?>
            <tr class="subtotal"><td colspan="9">Subtotal de <?= esc($grupos[$grupoAtual]->rotulo) ?> (<?= (int) $grupos[$grupoAtual]->notas ?> notas)</td><?= $somas($grupos[$grupoAtual]) ?></tr>
        <?php endif ?>
        <?php if (!$d->data): ?>
            <tr><td colspan="<?= $colunas ?>">Nenhuma nota no período com estes filtros.</td></tr>
        <?php endif ?>
        <tr class="total"><td colspan="9">Totais do livro (<?= number_format((int) $d->notas, 0, ',', '.') ?> notas)</td><?= $somas($d->totais) ?></tr>
    </tbody>
</table>
<?php if ($d->canceladas): ?>
    <p>Notas canceladas (fora dos totais): <?= number_format((int) $d->canceladas->notas, 0, ',', '.') ?> · valor contábil <?= $m($d->canceladas->valor_contabil) ?>
        · ICMS <?= $m($d->canceladas->icms) ?> · ICMS ST <?= $m($d->canceladas->st) ?></p>
<?php endif ?>

<?php foreach ($resumos as $chave => $titulo): ?>
    <?php
    $lista = $d->resumos->{$chave} ?? [];
    $chaves = ['cfop' => ['CFOP', 'Natureza da operação'], 'cst' => ['CST', 'CFOP', 'Alíquota'], 'uf' => ['UF', 'CST', 'CFOP', 'Alíquota']][$chave];
    ?>
    <h2 class="resumo"><?= esc($titulo) ?></h2>
    <table class="livro">
        <thead>
            <tr>
                <?php foreach ($chaves as $c): ?><th><?= esc($c) ?></th><?php endforeach ?>
                <th>Notas</th>
                <th>Valor contábil</th><th>Base do ICMS</th><th>ICMS</th><th>Base do ICMS ST</th><th>ICMS ST</th><th>IPI</th><th>Outras</th>
                <?php if ($comIss): ?><th>ISS</th><?php endif ?>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($lista as $i => $r): ?>
                <tr class="<?= $i % 2 ? 'par' : '' ?>">
                    <?php if ($chave === 'uf'): ?><td><?= esc($r->uf !== '' ? $r->uf : '—') ?></td><?php endif ?>
                    <?php if ($chave !== 'cfop'): ?><td><?= esc($r->cst !== '' ? $r->cst : '—') ?></td><?php endif ?>
                    <td><?= esc($r->cfop) ?></td>
                    <?php if ($chave === 'cfop'): ?><td><?= esc(($r->descricao ?? '') !== '' ? $r->descricao : '—') ?></td><?php endif ?>
                    <?php if ($chave !== 'cfop'): ?><td class="n"><?= $a($r->aliquota) ?></td><?php endif ?>
                    <td class="n"><?= (int) $r->notas ?></td>
                    <?= $somas($r) ?>
                </tr>
            <?php endforeach ?>
            <?php if (!$lista): ?>
                <tr><td colspan="<?= count($chaves) + 1 + count($valores) ?>">Sem notas no período.</td></tr>
            <?php endif ?>
        </tbody>
    </table>
<?php endforeach ?>
