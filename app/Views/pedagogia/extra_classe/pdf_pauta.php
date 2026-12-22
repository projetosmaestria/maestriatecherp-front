<?php
/**
 * Pauta de chamada em branco da atividade extra classe (App\Controllers\Pedagogia\ExtraClasse::pauta): uma coluna por
 * data de aula (a chamada é por data), até 8 por página, com as matrículas ativas.
 *
 * @var object      $p    dados de GET /extra_classe/:id/pauta
 * @var string|null $logo data URI da logo
 */
$br = fn($d) => implode('/', array_reverse(explode('-', substr((string) $d, 0, 10))));
$datas = [];
foreach ($p->aulas as $a) {
    $datas[$a->data][] = $a->inicio . '–' . $a->fim . ' ' . $a->nome_sala;
}
$blocos = array_chunk($datas, 8, true) ?: [[]];
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<style>
    @page { margin: 30px 30px 44px; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9px; color: #222; }
    .bloco { page-break-after: always; }
    .bloco:last-child { page-break-after: auto; }
    .cab { width: 100%; border-bottom: 1px solid #c9ced6; margin-bottom: 8px; }
    .cab img { max-height: 42px; max-width: 140px; }
    h1 { font-size: 13px; margin: 0 0 2px; }
    .sub { color: #555; }
    .pauta { width: 100%; border-collapse: collapse; }
    .pauta th, .pauta td { border: 1px solid #aab2bd; padding: 5px 4px; }
    .pauta th { background: #eef1f4; font-size: 8px; }
    .pauta small { font-weight: normal; color: #555; font-size: 7px; }
    .num { width: 4%; text-align: center; }
    .assin { margin-top: 42px; }
    .assin div { border-top: 1px solid #333; width: 280px; padding-top: 3px; }
</style>
</head>
<body>
<?php foreach ($blocos as $bloco): ?>
    <div class="bloco">
        <table class="cab"><tr>
            <?php if ($logo): ?><td style="width:150px"><img src="<?= $logo ?>" alt=""></td><?php endif ?>
            <td><h1>Pauta de chamada: <?= esc($p->descricao) ?></h1>
                <div class="sub"><?= esc(implode(' · ', array_filter([$p->nome_tipo ?? '', 'Responsável: ' . ($p->nome_responsavel ?? ''), $p->empresa->razao_social ?? '', count($p->alunos) . ' matrícula(s) ativa(s)']))) ?></div></td>
        </tr></table>
        <table class="pauta">
            <thead><tr><th class="num">Nº</th><th style="text-align:left">Aluno</th>
                <?php foreach ($bloco as $data => $horarios): ?><th style="width:9%"><?= $br($data) ?><br><small><?= implode('<br>', array_map('esc', $horarios)) ?></small></th><?php endforeach ?>
            </tr></thead>
            <tbody>
                <?php foreach ($p->alunos as $i => $a): ?>
                    <tr><td class="num"><?= $i + 1 ?></td><td><?= esc($a->nome ?: 'Matrícula ' . $a->matricula) ?></td><?= str_repeat('<td></td>', count($bloco)) ?></tr>
                <?php endforeach ?>
                <?php if (!$p->alunos): ?><tr><td colspan="<?= 2 + count($bloco) ?>">Nenhuma matrícula ativa.</td></tr><?php endif ?>
            </tbody>
        </table>
        <div class="assin"><div><?= esc($p->nome_responsavel ?? '') ?><br>Responsável</div></div>
    </div>
<?php endforeach ?>
</body>
</html>
