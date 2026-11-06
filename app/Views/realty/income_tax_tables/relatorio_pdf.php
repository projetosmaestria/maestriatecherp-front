<?php
/*
 * Corpo do relatório "Tabelas do imposto de renda - pessoa física", dentro do modelo padrão
 * includes/relatorio_pdf.php: um bloco por tabela (código, vigência, situação e dedução por dependente)
 * com as faixas (base inicial e final, alíquota e parcela a deduzir), como a consulta do desktop.
 * Variáveis: $tabelas (da API /tabela_irpf?com_faixas=1).
 */
$num = fn($v) => number_format((float) $v, 2, ',', '.');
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
        · dedução por dependente R$ <?= $num($t->deducao_dependente) ?>
    </div>
    <table class="lista faixas">
        <thead>
            <tr>
                <th style="width: 10%">Faixa</th>
                <th class="direita" style="width: 22%">Base de cálculo inicial (R$)</th>
                <th class="direita" style="width: 22%">Base de cálculo final (R$)</th>
                <th class="direita" style="width: 18%">Alíquota (%)</th>
                <th class="direita" style="width: 28%">Parcela a deduzir (R$)</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($t->faixas ?? [] as $f): ?>
                <tr>
                    <td class="num"><?= (int) $f->faixa ?></td>
                    <td class="direita num"><?= $num($f->valor_inicial) ?></td>
                    <td class="direita num"><?= $num($f->valor_final) ?></td>
                    <td class="direita num"><?= (float) $f->aliquota > 0 ? $num($f->aliquota) : 'Isento' ?></td>
                    <td class="direita num"><?= $num($f->deducao) ?></td>
                </tr>
            <?php endforeach ?>
            <?php if (empty($t->faixas)): ?>
                <tr><td colspan="5">Tabela sem faixas.</td></tr>
            <?php endif ?>
        </tbody>
    </table>
<?php endforeach ?>
