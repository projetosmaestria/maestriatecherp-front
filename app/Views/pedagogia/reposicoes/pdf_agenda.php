<?php
/**
 * Corpo do PDF "Agenda de reposições" (App\Controllers\Pedagogia\Cadastros::exportar, cadastro reposicoes): as reposições
 * dos filtros da listagem agrupadas por dia, na ordem da grid, para o professor saber quem vem repor aula.
 * @var array $linhas    GET /reposicao (limit -1)
 * @var array $tipos     OUTRA_TURMA|DIA_ESPECIAL => rótulo
 * @var array $presencas AGUARDANDO|COMPARECEU|FALTOU => rótulo
 */
$data = static fn($v) => $v ? implode('/', array_reverse(explode('-', substr((string) $v, 0, 10)))) : '';
$semana = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
$dias = [];
foreach ($linhas as $r) {
    $dias[(string) ($r->data ?? '')][] = $r;
}
?>
<?php if (!$linhas): ?>
    <p>Nenhuma reposição encontrada com os filtros aplicados.</p>
<?php endif ?>
<?php foreach ($dias as $dia => $lista): ?>
    <div class="ag-dia"><?= esc($data($dia)) ?><?= $dia ? ' · ' . $semana[(int) date('w', strtotime($dia))] : '' ?> <span style="font-weight:normal">(<?= count($lista) ?> <?= count($lista) === 1 ? 'reposição' : 'reposições' ?>)</span></div>
    <table class="ag-tab">
        <thead>
            <tr><th style="width:10%">Horário</th><th style="width:24%">Aluno</th><th style="width:24%">Aula perdida</th><th style="width:16%">Onde</th><th style="width:16%">Professor e sala</th><th style="width:10%">Presença</th></tr>
        </thead>
        <tbody>
            <?php foreach ($lista as $r): ?>
                <tr>
                    <td><?= esc(($r->hora_inicio ?? '') . ' às ' . ($r->hora_fim ?? '')) ?></td>
                    <td><?= esc($r->nome_aluno ?? '') ?><div class="ag-sub">Contrato <?= (int) ($r->contrato ?? 0) ?></div></td>
                    <td><?= esc($data($r->data_aula ?? '')) ?> · <?= esc($r->nome_disciplina ?? '') ?><div class="ag-sub"><?= esc($r->nome_turma ?? '') ?></div></td>
                    <td><?= esc($tipos[$r->tipo ?? ''] ?? '') ?><?php if (!empty($r->nome_turma_reposicao)): ?><div class="ag-sub"><?= esc($r->nome_turma_reposicao) ?></div><?php endif ?></td>
                    <td><?= esc($r->nome_professor ?? '') ?><div class="ag-sub"><?= esc($r->nome_sala ?? '') ?></div></td>
                    <td><?= esc($presencas[$r->presenca ?? ''] ?? '') ?></td>
                </tr>
            <?php endforeach ?>
        </tbody>
    </table>
<?php endforeach ?>
