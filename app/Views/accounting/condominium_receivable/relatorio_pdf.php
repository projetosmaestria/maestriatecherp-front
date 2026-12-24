<?php
/* Corpo do PDF de Condomínio e publicidade a receber (modelo includes/relatorio_pdf.php). Variável: $dados (API). */
$v = fn($n) => number_format((float) $n, 2, ',', '.');
$varias = count($dados->empresas) > 1;
?>
<table class="lista">
    <thead>
        <tr>
            <th>Situação</th>
            <?php foreach ($dados->empresas as $e): ?>
            <th class="direita"><?= esc($e->filial . ' - ' . $e->nome) ?></th>
            <?php endforeach ?>
            <?php if ($varias): ?><th class="direita">Total</th><?php endif ?>
            <th class="direita">Títulos</th>
        </tr>
    </thead>
    <tbody>
        <?php foreach ($dados->linhas as $l): ?>
        <tr<?= $l->tipo === 'total' ? ' class="total"' : '' ?>>
            <td><?= esc($l->rotulo) ?></td>
            <?php foreach ($dados->empresas as $e): ?>
            <td class="valor"><?= $v($l->valores->{$e->filial} ?? 0) ?></td>
            <?php endforeach ?>
            <?php if ($varias): ?><td class="valor"><?= $v($l->total) ?></td><?php endif ?>
            <td class="valor"><?= number_format($l->titulos, 0, ',', '.') ?></td>
        </tr>
        <?php endforeach ?>
    </tbody>
</table>
<div class="nota">
    Total em aberto: vencido mais a vencer na data da posição. Recebido antecipado: títulos que vencem depois da posição e já estavam pagos; não entram no total.
    Vencido dos últimos 12 meses: a parte do vencido com competência nos 12 meses que terminam no mês.
</div>
