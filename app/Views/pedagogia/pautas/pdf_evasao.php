<?php
/**
 * Corpo do PDF "Evasão por turma" (App\Controllers\Pedagogia\Pautas::relatorioEvasao), dentro de includes/relatorio_pdf.
 * @var array $turmas GET /pauta/relatorio/evasao
 */
$data = static fn($v) => $v ? implode('/', array_reverse(explode('-', substr((string) $v, 0, 10)))) : '';
$sinal = static fn($v) => (int) $v > 0 ? '+' . (int) $v : (string) (int) $v;
?>
<?php if (!$turmas): ?>
    <p>Nenhuma aula lançada com os filtros escolhidos.</p>
<?php endif ?>
<?php foreach ($turmas as $t): ?>
    <div class="pp-turma"><?= esc($t->nome_turma) ?> <span style="font-weight:normal">· <?= esc($t->nome_curso) ?></span></div>
    <table class="pp-tab">
        <tr>
            <th>Frequentes no início</th><th>Frequentes na última aula</th><th>Perdas</th><th>Ganhos</th><th>Aulas lançadas</th><th>Alunos em evasão</th>
        </tr>
        <tr>
            <td class="pp-num"><?= (int) $t->frequentes_inicio ?></td>
            <td class="pp-num"><?= (int) $t->frequentes_fim ?></td>
            <td class="pp-num pp-neg"><?= (int) $t->perda ?></td>
            <td class="pp-num pp-pos"><?= $sinal($t->ganho) ?></td>
            <td class="pp-num"><?= count($t->aulas) ?></td>
            <td class="pp-num"><?= count($t->alunos_evasao) ?></td>
        </tr>
    </table>
    <table class="pp-tab">
        <thead>
            <tr><th style="width:11%">Aula</th><th>Disciplina</th><th>Professor</th><th style="width:9%">Alunos</th><th style="width:9%">Presentes</th><th style="width:9%">Frequentes</th><th style="width:9%">Evasão</th></tr>
        </thead>
        <tbody>
            <?php foreach ($t->aulas as $a): ?>
                <tr>
                    <td><?= $data($a->data) ?></td>
                    <td><?= esc($a->nome_disciplina) ?></td>
                    <td><?= esc($a->nome_professor) ?></td>
                    <td class="pp-num"><?= (int) $a->alunos ?></td>
                    <td class="pp-num"><?= (int) $a->presentes ?></td>
                    <td class="pp-num"><?= (int) $a->frequente ?></td>
                    <td class="pp-num <?= (int) $a->evasao < 0 ? 'pp-neg' : ((int) $a->evasao > 0 ? 'pp-pos' : '') ?>"><?= $sinal($a->evasao) ?></td>
                </tr>
            <?php endforeach ?>
        </tbody>
    </table>
    <?php if ($t->alunos_evasao): ?>
        <table class="pp-tab">
            <thead><tr><th>Aluno em evasão</th><th style="width:10%">Contrato</th><th style="width:14%">Faltas seguidas</th><th style="width:14%">Última aula</th><th style="width:22%">Status do contrato</th></tr></thead>
            <tbody>
                <?php foreach ($t->alunos_evasao as $al): ?>
                    <tr>
                        <td><?= esc($al->nome) ?></td>
                        <td class="pp-num"><?= (int) $al->contrato ?></td>
                        <td class="pp-num pp-neg"><?= (int) $al->faltas_consecutivas ?></td>
                        <td><?= $data($al->ultima_aula) ?></td>
                        <td><?= esc($al->nome_status) ?></td>
                    </tr>
                <?php endforeach ?>
            </tbody>
        </table>
    <?php endif ?>
<?php endforeach ?>
<p class="pp-legenda">Frequentes: alunos da chamada com status que conta frequência. Evasão: diferença de frequentes para a aula anterior da turma (negativo = perda de alunos). Aluno em evasão: faltas seguidas no limite dos parâmetros do Pedagógico da empresa.</p>
