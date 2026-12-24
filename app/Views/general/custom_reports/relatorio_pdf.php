<?php
/*
 * Corpo do PDF de um relatório montado em Meus relatórios (o mesmo desenho de custom_reports/utils/resultado.js).
 * Variáveis: $r (resposta de POST /relatorios_personalizados/executar), $formatar (fn valor, tipo, total) e $numerico (fn tipo).
 */
$totais = function (array $valores) use ($r, $formatar): string {
    $partes = [];
    foreach ($r->totais as $i => $t) {
        $partes[] = esc($t->rotulo) . ': <b>' . esc($formatar($valores[$i], $t->tipo, true) ?: '–') . '</b>';
    }
    return implode(' &nbsp; ', $partes);
};
$registros = fn($n) => number_format($n, 0, ',', '.') . ($n == 1 ? ' registro' : ' registros');
$niveis = count($r->grupos);
$classe = fn($tipo) => $numerico($tipo) ? ' class="direita num"' : '';

if ($r->detalhe):
    $largura = count($r->colunas);
    $cabecalho = '<table class="lista"><thead><tr>' . implode('', array_map(fn($c) => '<th' . ($numerico($c->tipo) ? ' class="direita"' : '') . '>' . esc($c->rotulo) . '</th>', $r->colunas)) . '</tr></thead><tbody>';
    $htmlLinha = function ($l) use ($r, $formatar, $classe): string {
        $html = '<tr>';
        foreach ($l->valores as $i => $v) {
            $html .= '<td' . $classe($r->colunas[$i]->tipo) . '>' . esc($formatar($v, $r->colunas[$i]->tipo, false)) . '</td>';
        }
        return $html . '</tr>';
    };
    $trs = [];
    if ($niveis) {
        $porGrupo = [];
        foreach ($r->linhas as $l) {
            $porGrupo[json_encode($l->grupos)][] = $l;
        }
        foreach ($r->subtotais as $s) {
            $trs[] = '<tr class="grupo n' . (int) $s->nivel . '"><td colspan="' . $largura . '"><span class="rotulo">' . esc($r->grupos[$s->nivel - 1]->rotulo) . '</span> <b>' . esc($s->textos[$s->nivel - 1]) . '</b>'
                . '<div class="totais">' . ($totais($s->totais) ?: $registros($s->quantidade)) . '</div></td></tr>';
            if ($s->nivel === $niveis) {
                array_push($trs, ...array_map($htmlLinha, $porGrupo[json_encode($s->chaves)] ?? []));
            }
        }
    } else {
        $trs = array_map($htmlLinha, $r->linhas);
    }
    // Tabelas de até 100 linhas: o Dompdf consome muita memória numa tabela única com milhares de linhas
    foreach (array_chunk($trs, 100) as $bloco) {
        echo $cabecalho, implode('', $bloco), '</tbody></table>';
    }
else:
    $cabecalho = '<table class="lista"><thead><tr><th>' . esc(implode(' / ', array_column($r->grupos, 'rotulo'))) . '</th>' . implode('', array_map(fn($t) => '<th class="direita">' . esc($t->rotulo) . '</th>', $r->totais)) . '</tr></thead><tbody>';
    foreach (array_chunk($r->subtotais, 100) as $bloco):
        echo $cabecalho;
        foreach ($bloco as $s): ?>
            <tr<?= $s->nivel < $niveis ? ' class="grupo n' . (int) $s->nivel . '"' : '' ?>>
                <td style="padding-left: <?= 6 + ($s->nivel - 1) * 14 ?>px"><?= esc($s->textos[$s->nivel - 1]) ?></td>
                <?php foreach ($s->totais as $i => $v): ?><td class="direita num"><?= esc($formatar($v, $r->totais[$i]->tipo, true) ?: '–') ?></td><?php endforeach ?>
            </tr>
        <?php endforeach;
        echo '</tbody></table>';
    endforeach;
endif ?>
<div class="geral">Total geral · <?= $registros($r->geral->quantidade) ?><?= $r->totais ? ' &nbsp; ' . $totais($r->geral->totais) : '' ?></div>
