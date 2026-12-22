<?php
/**
 * Corpo do PDF "Notas da turma" (App\Controllers\Pedagogia\Avaliacoes::relatorioNotas), dentro de includes/relatorio_pdf.
 * @var array $disciplinas GET /avaliacao/turma/:turma/notas
 * @var array $situacoes   código => texto da situação do aluno
 */
$nota = static fn($v) => $v === null || $v === '' ? '' : number_format((float) $v, 1, ',', '.');
$peso = static fn($v) => rtrim(rtrim(number_format((float) $v, 2, ',', '.'), '0'), ',');
$naTurma = ['TRANSFERIDO' => 'transferido', 'REMOVIDO' => 'removido da turma', 'FORA' => 'fora da turma'];
?>
<?php foreach ($disciplinas as $d): ?>
    <?php
    $minMedia = (float) ($d->minimos->media ?? 0);
    $minFreq = (float) ($d->minimos->frequencia ?? 0);
    ?>
    <div class="nt-disc"><?= esc($d->nome_disciplina) ?></div>
    <div class="nt-info">
        Pesos: <?= $peso($d->soma_pesos) ?> de 10
        · Média mínima: <?= $minMedia > 0 ? $nota($minMedia) : 'sem mínimo' ?>
        · Frequência mínima: <?= $minFreq > 0 ? $peso($minFreq) . '%' : 'sem mínimo' ?>
        · <?= ($d->finalizada ?? 'N') === 'S' ? 'Disciplina encerrada' : 'Disciplina em andamento (a situação final sai quando a disciplina é encerrada nas Pautas de chamada)' ?>
    </div>
    <table class="nt-tab">
        <thead>
            <tr>
                <th style="text-align:left">Aluno</th>
                <?php foreach ($d->avaliacoes as $a): ?>
                    <th class="nt-num"><?= esc($a->nome_tipo) ?><div class="nt-sub">peso <?= $peso($a->peso) ?></div></th>
                <?php endforeach ?>
                <th class="nt-num">Média</th>
                <th class="nt-num">Frequência</th>
                <th style="text-align:left">Situação</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($d->alunos as $al): ?>
                <?php $notas = (array) ($al->notas ?? []); ?>
                <tr>
                    <td><?= esc($al->nome) ?><?= isset($naTurma[$al->situacao_na_turma ?? '']) ? ' <span class="nt-sub">(' . $naTurma[$al->situacao_na_turma] . ')</span>' : '' ?>
                        <div class="nt-sub">Contrato <?= (int) $al->contrato ?></div></td>
                    <?php foreach ($d->avaliacoes as $a): ?>
                        <?php $v = $notas[(string) $a->codigo] ?? null; ?>
                        <td class="nt-num <?= $v === null ? 'nt-pend' : ($minMedia > 0 && (float) $v < $minMedia ? 'nt-baixo' : '') ?>"><?= $v === null ? 'sem nota' : $nota($v) ?></td>
                    <?php endforeach ?>
                    <td class="nt-num <?= $al->media !== null && $minMedia > 0 && (float) $al->media < $minMedia ? 'nt-baixo' : '' ?>"><b><?= $al->media === null ? '—' : $nota($al->media) ?></b></td>
                    <td class="nt-num <?= $al->frequencia !== null && $minFreq > 0 && (float) $al->frequencia < $minFreq ? 'nt-baixo' : '' ?>"><?= $al->frequencia === null ? '—' : $peso($al->frequencia) . '%' ?>
                        <div class="nt-sub"><?= (int) $al->presentes ?> de <?= (int) $al->aulas ?> <?= (int) $al->aulas === 1 ? 'aula' : 'aulas' ?></div></td>
                    <td class="nt-<?= esc($al->situacao, 'attr') ?>"><?= esc($situacoes[$al->situacao] ?? $al->situacao) ?></td>
                </tr>
            <?php endforeach ?>
            <?php if (!$d->alunos): ?>
                <tr><td colspan="<?= count($d->avaliacoes) + 4 ?>">Nenhum aluno.</td></tr>
            <?php endif ?>
        </tbody>
    </table>
<?php endforeach ?>
<div class="nt-legenda">
    Média ponderada pelos pesos das avaliações em que o aluno tem nota: avaliação sem nota não entra na média e o aluno fica com notas pendentes.
    Frequência: aulas com chamada lançada; a falta reposta conta como presença. Mínimos do cadastro do curso.
</div>
