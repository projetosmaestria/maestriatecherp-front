<?php
/**
 * Corpo do PDF "Pauta da turma" (App\Controllers\Pedagogia\Pautas::relatorioPauta), dentro de includes/relatorio_pdf.
 * @var array $blocos aulas em grupos de até 18 (uma tabela por grupo)
 * @var array $alunos GET /pauta/relatorio/pauta/:turma (alunos com marcas por aula)
 * @var array $aulas  todas as aulas, para a lista de conteúdos
 * @var array $marcas legenda
 */
$data = static fn($v) => $v ? implode('/', array_reverse(explode('-', substr((string) $v, 0, 10)))) : '';
$curta = static fn($v) => $v ? substr($v, 8, 2) . '/' . substr($v, 5, 2) : '';
?>
<?php foreach ($blocos as $i => $bloco): ?>
    <table class="pp-tab"<?= $i ? ' style="page-break-before:always"' : '' ?>>
        <thead>
            <tr>
                <th style="width:24%">Aluno</th>
                <?php foreach ($bloco as $a): ?>
                    <th class="pp-centro pp-vert"><?= $curta($a->data) ?><br><?= esc($a->sigla_disciplina ?: mb_substr($a->nome_disciplina, 0, 4)) ?></th>
                <?php endforeach ?>
                <?php if ($i === count($blocos) - 1): ?>
                    <th class="pp-centro" style="width:5%">P</th><th class="pp-centro" style="width:5%">F</th><th class="pp-centro" style="width:5%">J</th><th class="pp-centro" style="width:6%">%</th>
                <?php endif ?>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($alunos as $al): ?>
                <tr>
                    <td><?= esc($al->nome) ?> <span style="color:#777">(<?= (int) $al->contrato ?>)</span></td>
                    <?php foreach ($bloco as $a): $m = $al->marcas->{$a->codigo} ?? ''; ?>
                        <td class="pp-centro pp-<?= esc($m, 'attr') ?>"><?= esc($m) ?></td>
                    <?php endforeach ?>
                    <?php if ($i === count($blocos) - 1): ?>
                        <td class="pp-num"><?= (int) $al->presencas + (int) $al->reposicoes ?></td>
                        <td class="pp-num"><?= (int) $al->faltas ?></td>
                        <td class="pp-num"><?= (int) $al->justificadas ?></td>
                        <td class="pp-num"><?= $al->perc_presenca === null ? '' : number_format((float) $al->perc_presenca, 1, ',', '.') ?></td>
                    <?php endif ?>
                </tr>
            <?php endforeach ?>
        </tbody>
    </table>
<?php endforeach ?>
<p class="pp-legenda"><?php foreach ($marcas as $sigla => $texto): ?><b><?= $sigla ?></b> <?= esc($texto) ?> &nbsp; <?php endforeach ?> · % de presença: presenças e reposições sobre as aulas com chamada (falta justificada não conta).</p>

<?php if ($aulas): ?>
    <table class="pp-tab" style="page-break-before:always">
        <thead><tr><th style="width:10%">Aula</th><th style="width:16%">Disciplina</th><th style="width:16%">Professor</th><th>Conteúdos e diário de classe</th></tr></thead>
        <tbody>
            <?php foreach ($aulas as $a): ?>
                <tr>
                    <td><?= $data($a->data) ?> <?= esc($a->hora) ?><?= $a->situacao !== 'LANCADA' ? '<br><i>prevista</i>' : '' ?></td>
                    <td><?= esc($a->nome_disciplina) ?></td>
                    <td><?= esc($a->nome_professor) ?></td>
                    <td><?= esc($a->conteudos ?? '') ?><?= trim((string) $a->diario) !== '' ? (($a->conteudos ?? '') !== '' ? '<br>' : '') . '<span style="color:#555">' . nl2br(esc(mb_strimwidth($a->diario, 0, 600, '…'))) . '</span>' : '' ?></td>
                </tr>
            <?php endforeach ?>
        </tbody>
    </table>
<?php endif ?>
