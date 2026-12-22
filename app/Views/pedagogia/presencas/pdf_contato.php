<?php
/**
 * Corpo do PDF "Faltas para contato" (App\Controllers\Pedagogia\Cadastros::exportar, cadastro presencas): as linhas dos
 * filtros da listagem agrupadas por aluno e contrato, com os telefones do aluno e do responsável financeiro, para a
 * secretaria ligar. Os grupos seguem a ordem em que o aluno aparece primeiro na grid.
 * @var array $linhas    GET /presenca (limit -1)
 * @var array $situacoes FALTA|JUSTIFICADA|... => rótulo
 */
$data = static fn($v) => $v ? implode('/', array_reverse(explode('-', substr((string) $v, 0, 10)))) : '';
$grupos = [];
foreach ($linhas as $r) {
    $grupos[(int) ($r->contrato ?? 0) . '-' . (int) ($r->aluno ?? 0)][] = $r;
}
?>
<?php if (!$linhas): ?>
    <p>Nenhuma falta ou presença encontrada com os filtros aplicados.</p>
<?php endif ?>
<?php foreach ($grupos as $lista): ?>
    <?php $a = $lista[0]; ?>
    <?php // Nome, telefones e as faltas do aluno juntos (sem quebrar a página entre eles quando cabem) ?>
    <div style="page-break-inside: avoid">
    <div class="ag-dia"><?= esc($a->nome_aluno ?? '') ?> <span style="font-weight:normal">· contrato <?= (int) ($a->contrato ?? 0) ?><?= !empty($a->status_contrato) ? ' · ' . esc($a->status_contrato) : '' ?><?= ($a->evasao ?? '') === 'S' && mb_stripos((string) ($a->status_contrato ?? ''), 'evas') === false ? ' · em evasão' : '' ?></span></div>
    <div class="ag-sub" style="font-size:8.5px;margin-bottom:3px">
        Telefone: <?= esc(($a->telefone ?? '') !== '' ? $a->telefone : 'sem telefone no cadastro') ?>
        <?php if (!empty($a->nome_responsavel)): ?> · Responsável financeiro: <?= esc($a->nome_responsavel) ?><?= !empty($a->telefone_responsavel) ? ', ' . esc($a->telefone_responsavel) : '' ?><?php endif ?>
    </div>
    <table class="ag-tab">
        <thead>
            <tr><th style="width:14%">Aula</th><th style="width:30%">Turma e disciplina</th><th style="width:20%">Professor</th><th style="width:16%">Situação</th><th style="width:10%">Faltas seguidas</th><th style="width:10%">Contato</th></tr>
        </thead>
        <tbody>
            <?php foreach ($lista as $r): ?>
                <tr>
                    <td><?= esc($data($r->data ?? '') . ' ' . ($r->hora ?? '')) ?></td>
                    <td><?= esc($r->nome_disciplina ?? '') ?><div class="ag-sub"><?= esc($r->nome_turma ?? '') ?></div></td>
                    <td><?= esc($r->nome_professor ?? '') ?></td>
                    <td><?= esc($situacoes[$r->situacao ?? ''] ?? '') ?><?php if (($r->situacao ?? '') === 'JUSTIFICADA' && !empty($r->justificativa)): ?><div class="ag-sub"><?= esc($r->justificativa) ?></div><?php endif ?></td>
                    <td><?= (int) ($r->faltas_consecutivas ?? 0) ?: '' ?></td>
                    <td><?= ($r->situacao ?? '') === 'PRESENTE' ? '' : (($r->contato ?? '') === 'S' ? 'Efetuado' : 'Pendente') ?></td>
                </tr>
            <?php endforeach ?>
        </tbody>
    </table>
    </div>
<?php endforeach ?>
