<?php
/**
 * Relatório de MDF-e em PDF (desktop: relatorioMdfe.fr3): com o agrupamento escolhido (motorista, veículo ou período),
 * cada MDF-e em duas linhas (número, emissão, situação, encerramento, UFs, placa, carga, peso e dias; condutores e
 * documentos transportados) e, no rodapé de cada grupo e no fim, a quantidade, a carga e o peso.
 * Variável: $dados (API /relatorio_mdfe/relatorio).
 */
use App\Controllers\General\Mdfe_report as R;

$blocos = [];
foreach ($dados->linhas as $l) {
    $blocos[$dados->agrupar === 'nenhum' ? '' : $l->grupo][] = $l;
}
// Cada MDF-e numa linha só (tabela interna com as mesmas larguras): o gerador do PDF não parte uma linha entre páginas
$larguras = [6, 8, 11, 10, 11, 10, 10, 12, 10, 6];
$celula = fn(int $i, string $html, string $classe = '') => '<td style="width:' . $larguras[$i] . '%"' . ($classe ? ' class="' . $classe . '"' : '') . '>' . $html . '</td>';
$grupos = [];
foreach ($dados->grupos as $g) {
    $grupos[$g->chave] = $g;
}
?>
<?php foreach ($blocos as $chave => $linhas): $g = $grupos[$chave] ?? null; ?>
    <?php if ($g): ?><div class="mdfe-grupo"><?= esc($g->rotulo) ?></div><?php endif ?>
    <table class="mdfe">
        <thead>
            <tr><?php foreach (['Filial', 'Número', 'Emissão', 'Situação', 'Encerramento', 'UF carreg. / descarreg.', 'Placa / UF', 'Carga (R$)', 'Peso bruto', 'Dias'] as $i => $titulo): ?>
                <th style="width:<?= $larguras[$i] ?>%"<?= $i >= 7 ? ' class="num"' : '' ?>><?= $titulo ?></th>
            <?php endforeach ?></tr>
        </thead>
        <tbody>
        <?php foreach ($linhas as $r): $cls = $r->situacao === 'C' ? ' mdfe-cancelado' : ''; ?>
            <tr class="mdfe-bloco"><td colspan="10" class="mdfe-celula">
                <table class="mdfe-interno">
                    <tr class="mdfe-linha<?= $cls ?>">
                        <?= $celula(0, str_pad((string) $r->empresa, 3, '0', STR_PAD_LEFT)) . $celula(1, (string) (int) $r->numero) . $celula(2, esc(R::dataHora($r->emissao, $r->hora_emissao)))
                            . $celula(3, esc($r->situacao_nome)) . $celula(4, esc(R::dataHora($r->encerramento, $r->hora_encerramento)))
                            . $celula(5, esc($r->uf_carregamento . ' / ' . $r->uf_descarregamento)) . $celula(6, esc(trim($r->placa . ' ' . $r->veiculo_uf)))
                            . $celula(7, R::moeda($r->valor_carga), 'num') . $celula(8, R::peso($r->peso_bruto), 'num') . $celula(9, $r->dias === null ? '' : (string) (int) $r->dias, 'num') ?>
                    </tr>
                    <tr class="mdfe-det<?= $cls ?>">
                        <td colspan="5">Condutor: <?= esc(R::condutores($r->condutores) ?: '—') ?></td>
                        <td colspan="5">Documentos: <?= esc(R::documentos($r->documentos) ?: '—') ?></td>
                    </tr>
                </table>
            </td></tr>
        <?php endforeach ?>
        <?php if ($g): ?>
                <tr class="mdfe-total">
                    <td colspan="7">Total do grupo: <?= (int) $g->quantidade ?> MDF-e</td>
                    <td class="num"><?= R::moeda($g->carga) ?></td><td class="num"><?= R::peso($g->peso) ?></td><td></td>
                </tr>
        <?php endif ?>
        </tbody>
    </table>
<?php endforeach ?>
<?php if (!$blocos): ?>
    <p>Nenhum MDF-e com os filtros escolhidos.</p>
<?php else: ?>
    <table class="mdfe-geral">
        <tr><td>Total geral: <?= (int) $dados->geral->quantidade ?> MDF-e</td><td style="text-align:right">Carga: R$ <?= R::moeda($dados->geral->carga) ?> · Peso bruto: <?= R::peso($dados->geral->peso) ?></td></tr>
    </table>
<?php endif ?>
