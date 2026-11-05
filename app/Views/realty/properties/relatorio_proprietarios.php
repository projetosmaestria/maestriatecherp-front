<?php
/*
 * Corpo do relatório "Imóveis por proprietário" (modelo do desktop relatorioBoxPorProprietario.fr3), dentro do
 * modelo padrão includes/relatorio_pdf.php. Um bloco por proprietário (código, razão social, fantasia e CPF/CNPJ)
 * com os imóveis dele numerados, a quota e se é o principal em cada imóvel, e o total por proprietário.
 * Imóveis sem proprietário saem num bloco no fim.
 * Variáveis: $imoveis (da API /imovel/relatorio), $proprietario (código para limitar a um proprietário, ou 0).
 */
$num = fn($v, $c = 2) => number_format((float) $v, $c, ',', '.');
$moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
$data = fn($d) => !empty($d) && substr($d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr($d, 0, 10))) : '';

$grupos = [];
$semProprietario = [];
foreach ($imoveis as $r) {
    if (!$r->proprietarios) {
        $semProprietario[] = $r;
        continue;
    }
    foreach ($r->proprietarios as $p) {
        if ($proprietario && (int) $p->fornecedor !== (int) $proprietario) {
            continue;
        }
        $grupos[$p->fornecedor]['proprietario'] = $p;
        $grupos[$p->fornecedor]['imoveis'][] = ['imovel' => $r, 'quota' => $p->quota, 'principal' => $p->principal];
    }
}
uasort($grupos, fn($a, $b) => strcasecmp($a['proprietario']->nome ?: $a['proprietario']->fantasia, $b['proprietario']->nome ?: $b['proprietario']->fantasia));
foreach ($grupos as &$g) {
    usort($g['imoveis'], fn($a, $b) => strnatcasecmp($a['imovel']->identificacao, $b['imovel']->identificacao));
}
unset($g);

$tabela = function (array $linhas, bool $comQuota) use ($num, $moeda, $data) {
    ob_start();
    foreach (array_chunk($linhas, 100, true) as $bloco): ?>
        <table class="lista">
            <thead>
                <tr>
                    <th style="width: 4%">Nº</th>
                    <th style="width: 7%">Código</th>
                    <th>Identificação</th>
                    <th class="direita" style="width: 12%">Valor locação</th>
                    <th class="direita" style="width: 10%">Área interna</th>
                    <th class="direita" style="width: 10%">Área frontal</th>
                    <?php if ($comQuota): ?><th class="direita" style="width: 8%">Quota</th><th style="width: 8%">Principal</th><?php endif ?>
                    <th style="width: 7%">Locado</th>
                    <th style="width: 10%">Cadastro</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($bloco as $i => $l): $r = $l['imovel']; ?>
                    <tr>
                        <td class="num"><?= $i + 1 ?></td>
                        <td class="num"><?= esc($r->codigo) ?></td>
                        <td><strong><?= esc($r->identificacao) ?></strong>
                            <div class="sub"><?= esc(trim($r->filial . ($r->empresa_nome !== '' ? ' - ' . $r->empresa_nome : ''))) ?><?= !empty($r->tipo_admin_nome) ? ' · ' . esc($r->tipo_admin_nome) : '' ?><?= ($r->ativo ?? 'S') === 'N' ? ' · Inativo' : '' ?></div></td>
                        <td class="direita num"><?= $moeda($r->valor_locacao_sugerido) ?></td>
                        <td class="direita num"><?= $num($r->area_interna) ?> m²</td>
                        <td class="direita num"><?= $num($r->area_frontal) ?> m²</td>
                        <?php if ($comQuota): ?>
                            <td class="direita num"><?= $num($l['quota']) ?>%</td>
                            <td><?= $l['principal'] === 'S' ? 'Sim' : 'Não' ?></td>
                        <?php endif ?>
                        <td><?= !empty($r->locacao_codigo) ? 'Sim' : 'Não' ?></td>
                        <td class="num"><?= $data($r->data_cadastro ?? '') ?></td>
                    </tr>
                <?php endforeach ?>
            </tbody>
        </table>
    <?php endforeach;
    return ob_get_clean();
};
?>
<?php if (!$grupos && !$semProprietario): ?>
    <p>Nenhum imóvel nos filtros escolhidos.</p>
<?php endif ?>
<?php foreach ($grupos as $g): $p = $g['proprietario']; ?>
    <?php $soma = array_sum(array_map(fn($l) => (float) $l['imovel']->valor_locacao_sugerido, $g['imoveis'])); ?>
    <div class="proprietario">
        <div class="proprietario-nome">Proprietário: <?= esc($p->fornecedor) ?> - <?= esc($p->nome ?: $p->fantasia) ?></div>
        <div class="sub"><?= $p->fantasia && $p->fantasia !== $p->nome ? 'Fantasia: ' . esc($p->fantasia) . ' · ' : '' ?><?= $p->cnpj ? 'CPF/CNPJ: ' . esc($p->cnpj) : '' ?></div>
    </div>
    <?= $tabela($g['imoveis'], true) ?>
    <div class="totais">Total de imóveis: <?= count($g['imoveis']) ?> · Valor sugerido somado: <?= $moeda($soma) ?></div>
<?php endforeach ?>
<?php if ($semProprietario && !$proprietario): ?>
    <div class="proprietario"><div class="proprietario-nome">Imóveis sem proprietário cadastrado</div></div>
    <?= $tabela(array_map(fn($r) => ['imovel' => $r, 'quota' => 0, 'principal' => 'N'], $semProprietario), false) ?>
    <div class="totais">Total de imóveis: <?= count($semProprietario) ?></div>
<?php endif ?>
