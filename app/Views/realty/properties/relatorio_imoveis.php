<?php
/*
 * Corpo do relatório "Relação de imóveis" (modelo do desktop relatorioImoveis.fr3), dentro do modelo padrão
 * includes/relatorio_pdf.php. Imóveis agrupados por empresa, com áreas, valor do aluguel, coeficientes (Shopping),
 * ativo e locado; opcionalmente os proprietários de cada imóvel; totais de registros, ativos e locados por empresa.
 * Variáveis: $imoveis (da API /imovel/relatorio), $proprietarios (bool), $coeficientes (bool).
 */
$num = fn($v, $c = 2) => number_format((float) $v, $c, ',', '.');
$moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
$grupos = [];
foreach ($imoveis as $r) {
    $grupos[$r->filial]['nome'] = trim($r->filial . ($r->empresa_nome !== '' ? ' - ' . $r->empresa_nome : ''));
    $grupos[$r->filial]['imoveis'][] = $r;
}
$colunas = 7 + ($coeficientes ? 2 : 0);
$geral = ['total' => 0, 'ativos' => 0, 'locados' => 0];
?>
<?php if (!$imoveis): ?>
    <p>Nenhum imóvel nos filtros escolhidos.</p>
<?php endif ?>
<?php foreach ($grupos as $grupo): ?>
    <?php
    $ativos = count(array_filter($grupo['imoveis'], fn($r) => ($r->ativo ?? 'S') !== 'N'));
    $locados = count(array_filter($grupo['imoveis'], fn($r) => !empty($r->locacao_codigo)));
    $geral['total'] += count($grupo['imoveis']);
    $geral['ativos'] += $ativos;
    $geral['locados'] += $locados;
    ?>
    <div class="grupo">Empresa <?= esc($grupo['nome']) ?></div>
    <?php foreach (array_chunk($grupo['imoveis'], 100) as $bloco): ?>
        <table class="lista agrupada">
            <thead>
                <tr>
                    <th style="width: 7%">Código</th>
                    <th>Identificação</th>
                    <th class="direita" style="width: 10%">Área interna</th>
                    <th class="direita" style="width: 10%">Área frontal</th>
                    <th class="direita" style="width: 13%">Valor aluguel</th>
                    <?php if ($coeficientes): ?>
                        <th class="direita" style="width: 11%">Coef. condomínio</th>
                        <th class="direita" style="width: 11%">Coef. publicidade</th>
                    <?php endif ?>
                    <th style="width: 7%">Ativo</th>
                    <th style="width: 7%">Locado</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($bloco as $r): ?>
                    <tr class="imovel">
                        <td class="num"><?= esc($r->codigo) ?></td>
                        <td><strong><?= esc($r->identificacao) ?></strong><?php if (!empty($r->tipo_admin_nome)): ?> <span class="sub">· <?= esc($r->tipo_admin_nome) ?></span><?php endif ?>
                            <?php if (!empty($r->locatario_nome)): ?><div class="sub">Locatário: <?= esc($r->locatario_nome) ?> (<?= count($r->locacoes ?? []) > 1 ? 'locações ' . esc(implode(' e ', array_column($r->locacoes, 'codigo'))) : 'locação ' . esc($r->locacao_codigo) ?>)</div><?php endif ?></td>
                        <td class="direita num"><?= $num($r->area_interna) ?> m²</td>
                        <td class="direita num"><?= $num($r->area_frontal) ?> m²</td>
                        <td class="direita num"><?= $moeda($r->valor_locacao_sugerido) ?></td>
                        <?php if ($coeficientes): ?>
                            <td class="direita num"><?= $num($r->coef_condominio, 6) ?></td>
                            <td class="direita num"><?= $num($r->coef_publicidade, 6) ?></td>
                        <?php endif ?>
                        <td><?= ($r->ativo ?? 'S') === 'N' ? 'Não' : 'Sim' ?></td>
                        <td><?= !empty($r->locacao_codigo) ? 'Sim' : 'Não' ?></td>
                    </tr>
                    <?php if ($proprietarios): ?>
                        <tr class="socios">
                            <td></td>
                            <td colspan="<?= $colunas - 1 ?>">
                                <?php if (!$r->proprietarios): ?>
                                    <span class="sub">Sem proprietário cadastrado.</span>
                                <?php endif ?>
                                <?php foreach ($r->proprietarios as $p): ?>
                                    <div class="socio">Proprietário <?= esc($p->fornecedor) ?> - <?= esc($p->nome ?: $p->fantasia) ?><?= $p->principal === 'S' ? ' <span class="selo">Principal</span>' : '' ?>
                                        <span class="sub">· Quota <?= $num($p->quota) ?>% · Taxa 13º <?= $num($p->taxa_decimo) ?>%</span></div>
                                <?php endforeach ?>
                            </td>
                        </tr>
                    <?php endif ?>
                <?php endforeach ?>
            </tbody>
        </table>
    <?php endforeach ?>
    <div class="totais">Total de registros: <?= count($grupo['imoveis']) ?> · Ativos: <?= $ativos ?> · Locados: <?= $locados ?></div>
<?php endforeach ?>
<?php if (count($grupos) > 1): ?>
    <div class="totais geral">Total geral: <?= $geral['total'] ?> imóveis · Ativos: <?= $geral['ativos'] ?> · Locados: <?= $geral['locados'] ?></div>
<?php endif ?>
