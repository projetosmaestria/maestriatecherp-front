<?php
/**
 * Corpo do PDF "Guia de reposição de aula" (App\Controllers\Pedagogia\Pautas::guiaReposicao).
 * @var object $r GET /pauta/reposicao/:id
 */
$data = static fn($v) => $v ? implode('/', array_reverse(explode('-', substr((string) $v, 0, 10)))) : '';
$linhas = [
    'Aluno' => $r->aluno . ' (contrato ' . (int) $r->contrato . ')',
    'Curso' => $r->curso,
    'Aula perdida' => $data($r->data_aula) . ' · ' . $r->disciplina . ' · turma ' . $r->turma,
    'Conteúdos da aula' => $r->conteudos ?: '—',
    'Reposição' => $r->tipo === 'OUTRA_TURMA' ? 'Em outra turma: ' . $r->turma_reposicao : 'Em um dia especial',
    'Data e horário' => $data($r->data) . ', das ' . $r->inicio . ' às ' . $r->fim,
    'Sala' => $r->sala ?: '—',
    'Professor' => $r->professor ?: '—',
    'Observação' => $r->justificativa ?: '—',
];
?>
<table class="pp-tab pp-guia">
    <?php foreach ($linhas as $rotulo => $valor): ?>
        <tr><td class="rot"><?= esc($rotulo) ?></td><td><?= nl2br(esc((string) $valor)) ?></td></tr>
    <?php endforeach ?>
</table>
<p class="pp-legenda">Apresente esta guia ao professor no dia da reposição. A presença na reposição vale como presença na aula perdida.</p>
<table class="pp-assina">
    <tr><td>Aluno</td><td>Coordenação</td></tr>
</table>
