<?php
/*
 * Corpo do Relatório de Pesagem em PDF (frxReport do TfrmRelPesagem do desktop), usado por Weighing::exportar():
 * as pesagens agrupadas pelo dia da entrada, com o total pesado de cada dia e o total geral. $pesagens vem em ordem
 * de entrada. O peso líquido só soma as finalizadas (o desktop somava a entrada das que ainda estavam em aberto).
 */
$kg = fn($v) => number_format((float) $v, 0, ',', '.');
$ouVazio = fn($v) => (float) $v != 0.0 ? $kg($v) : '';
$dataHora = fn($d, $h) => $d ? date('d/m/y', strtotime($d)) . ($h ? ' ' . $h : '') : '';
$finalizada = fn($r) => $r->situacao === 'ENTRADA_SAIDA';
$somar = fn($lista) => [
    array_sum(array_map(fn($r) => (float) $r->peso_1, $lista)),
    array_sum(array_map(fn($r) => (float) $r->peso_2, $lista)),
    array_sum(array_map(fn($r) => $finalizada($r) ? (float) $r->peso_liquido : 0, $lista)),
];
$dias = [];
foreach ($pesagens as $r) {
    $dias[$r->data_ent ?: ''][] = $r;
}
$colunas = [['Ticket', '5%', 'num'], ['Placa', '7%', ''], ['Nota', '7%', ''], ['Origem/destino', '15%', ''], ['Produto', '14%', ''], ['Entrada', '8%', 'num'],
    ['Peso ent.', '6%', 'direita'], ['Saída', '8%', 'num'], ['Peso sai.', '6%', 'direita'], ['Líquido', '6%', 'direita'], ['Peso nota', '6%', 'direita'],
    ['Dif.', '5%', 'direita'], ['Temp.', '3%', 'direita'], ['Traço', '4%', ''], ['Revisão', '4%', '']];
$linhaTotal = function (string $rotulo, array $t) use ($kg) {
    return '<tr class="total"><td colspan="6">' . esc($rotulo) . '</td><td class="direita">' . $kg($t[0]) . '</td><td></td><td class="direita">' . $kg($t[1])
        . '</td><td class="direita">' . $kg($t[2]) . '</td><td colspan="5"></td></tr>';
};
$abrir = function (bool $cabecalho = true) use ($colunas) {
    if (!$cabecalho) {
        return '<table class="lista"><tbody><tr>' . implode('', array_map(fn($c) => '<td style="width: ' . $c[1] . '; padding: 0 4px; border: 0; font-size: 1px; line-height: 1px">&nbsp;</td>', $colunas)) . '</tr>';
    }
    $th = implode('', array_map(fn($c) => '<th style="width: ' . $c[1] . '"' . ($c[2] === 'direita' ? ' class="direita"' : '') . '>' . esc($c[0]) . '</th>', $colunas));
    return '<table class="lista"><thead><tr>' . $th . '</tr></thead><tbody>';
};
?>
<?php if (!$pesagens): ?>
    <p style="text-align:center; padding: 16px">Nenhuma pesagem encontrada com os filtros aplicados.</p>
<?php endif ?>
<?php foreach ($dias as $dia => $lista): ?>
    <?php // Dia curto não é partido entre as páginas (o total ficava sozinho na seguinte) ?>
    <div<?= count($lista) <= 12 ? ' style="page-break-inside: avoid"' : '' ?>>
    <div class="dia"><?= $dia !== '' ? 'Data da pesagem: ' . date('d/m/Y', strtotime($dia)) : 'Sem a pesagem de entrada' ?></div>
    <?php $blocos = array_chunk($lista, 100); // tabelas curtas: o Dompdf gasta memória demais numa tabela única ?>
    <?php foreach ($blocos as $i => $bloco): ?>
        <?= $abrir() ?>
        <?php foreach ($bloco as $r): ?>
            <?php $obs = trim((string) $r->observacao); ?>
            <tr<?= $obs !== '' ? ' class="com-obs"' : '' ?>>
                <td class="num"><?= (int) $r->id ?></td>
                <td class="num"><?= esc($r->placa) ?></td>
                <td><?= esc($r->numero_nf ?: $r->nota) ?></td>
                <td><?= esc($r->contato_nome ?: $r->cliente_nome) ?></td>
                <td><?= esc($r->produto_nome) ?></td>
                <td class="num"><?= esc($dataHora($r->data_ent, $r->hora_ent)) ?></td>
                <td class="direita"><?= $ouVazio($r->peso_1) ?></td>
                <td class="num"><?= esc($dataHora($r->data_sai, $r->hora_sai)) ?></td>
                <td class="direita"><?= $ouVazio($r->peso_2) ?></td>
                <td class="direita"><?= $finalizada($r) ? $kg($r->peso_liquido) : esc($r->situacao === 'TARA' ? 'tara' : 'em aberto') ?></td>
                <td class="direita"><?= $ouVazio($r->peso_nota) ?></td>
                <td class="direita"><?= (float) $r->peso_nota && $finalizada($r) ? $kg($r->diferenca) : '' ?></td>
                <td class="direita"><?= (float) $r->temperatura ? esc(str_replace('.', ',', (string) (float) $r->temperatura)) : '' ?></td>
                <td><?= esc($r->traco) ?></td>
                <td><?= esc($r->revisao) ?></td>
            </tr>
            <?php if ($obs !== ''): ?>
                <tr class="obs"><td></td><td colspan="14">Obs.: <?= nl2br(esc(mb_strimwidth($obs, 0, 600, '…'))) ?></td></tr>
            <?php endif ?>
        <?php endforeach ?>
        <?= $i === count($blocos) - 1 ? $linhaTotal(($dia !== '' ? 'Total pesado no dia · ' : 'Total pesado · ') . count($lista) . (count($lista) === 1 ? ' pesagem' : ' pesagens'), $somar($lista)) : '' ?>
        </tbody></table>
    <?php endforeach ?>
    </div>
<?php endforeach ?>
<?php if (count($dias) > 1): ?>
    <div class="dia">Total geral</div>
    <?= $abrir(false) ?><?= $linhaTotal(number_format(count($pesagens), 0, ',', '.') . ' pesagens', $somar($pesagens)) ?></tbody></table>
<?php endif ?>
