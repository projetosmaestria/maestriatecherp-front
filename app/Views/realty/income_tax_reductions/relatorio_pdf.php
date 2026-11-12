<?php
/*
 * Corpo do relatório "Tabelas de isenção e redução do IR mensal", dentro do modelo padrão
 * includes/relatorio_pdf.php: um bloco por tabela (código, vigência, situação, valor e índice da redução)
 * com as faixas (renda inicial e final e desconto simplificado), como a consulta do desktop.
 * Variáveis: $tabelas (da API /tabela_reducao?com_faixas=1).
 */
$num = fn($v) => number_format((float) $v, 2, ',', '.');
$indice = fn($v) => number_format((float) $v, 6, ',', '.');
$data = fn($d) => !empty($d) && substr($d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr($d, 0, 10))) : '';
$situacoes = ['V' => 'Vigente', 'F' => 'Futura', 'E' => 'Encerrada'];
?>
<?php if (!$tabelas): ?>
    <p>Nenhuma tabela nos filtros escolhidos.</p>
<?php endif ?>
<?php foreach ($tabelas as $t): ?>
    <div class="tabela-ir">
        <span class="tabela-ir-titulo">Tabela <?= esc($t->codigo) ?> · vigência de <?= $data($t->data_vigencia_inicial) ?> a <?= $data($t->data_vigencia_final) ?></span>
        · <?= esc($situacoes[$t->situacao] ?? $t->situacao) ?>
        · redução R$ <?= $num($t->valor_reducao) ?> − renda × <?= $indice($t->indice_reducao) ?>
    </div>
    <table class="lista faixas">
        <thead>
            <tr>
                <th style="width: 12%">Faixa</th>
                <th style="width: 28%">Redução</th>
                <th class="direita" style="width: 20%">Renda inicial (R$)</th>
                <th class="direita" style="width: 20%">Renda final (R$)</th>
                <th class="direita" style="width: 20%">Desconto simplificado (R$)</th>
            </tr>
        </thead>
        <tbody>
            <?php $ultima = count($t->faixas ?? []); ?>
            <?php foreach ($t->faixas ?? [] as $i => $f): ?>
                <tr>
                    <td class="num"><?= (int) $f->faixa ?></td>
                    <td><?= $i === 0 && $ultima > 1 ? 'Total (imposto zerado)' : 'Parcial' ?></td>
                    <td class="direita num"><?= $num($f->renda_inicial) ?></td>
                    <td class="direita num"><?= $num($f->renda_final) ?></td>
                    <td class="direita num"><?= $num($f->desconto_simplificado) ?></td>
                </tr>
            <?php endforeach ?>
            <?php if (empty($t->faixas)): ?>
                <tr><td colspan="5">Tabela sem faixas.</td></tr>
            <?php endif ?>
        </tbody>
    </table>
<?php endforeach ?>
