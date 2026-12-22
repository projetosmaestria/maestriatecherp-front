<?php
/**
 * Certificados de participação em atividade extra classe (App\Controllers\Pedagogia\ExtraClasse::certificados): o texto
 * do desktop, uma página por matrícula. A carga horária é a soma de todas as aulas da atividade.
 *
 * @var array $certificados dados de GET /extra_classe_matricula/certificados/:ids
 * @var array $logos        filial => data URI da logo (ou null)
 */
$meses = [1 => 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
$hoje = (int) date('d') . ' de ' . $meses[(int) date('n')] . ' de ' . date('Y');
$horas = fn($m) => intdiv((int) $m, 60) . ((int) $m % 60 ? ':' . sprintf('%02d', (int) $m % 60) : '');
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<style>
    @page { margin: 30px; }
    body { font-family: 'DejaVu Sans', sans-serif; color: #222; margin: 0; }
    .cert { border: 3px solid #1e1d3f; padding: 34px 60px 0; height: 640px; text-align: center; page-break-after: always; }
    .cert:last-child { page-break-after: auto; }
    .logo { height: 80px; }
    .logo img { max-height: 76px; max-width: 260px; }
    h1 { font-size: 34px; letter-spacing: 6px; color: #1e1d3f; margin: 26px 0 44px; font-weight: normal; }
    .texto { font-size: 18px; line-height: 1.8; margin: 0 0 44px; }
    .data { font-size: 13px; margin: 0 0 84px; }
    .linha { border-top: 1px solid #333; width: 340px; margin: 0 auto; padding-top: 5px; font-size: 11px; }
    .linha small { color: #555; }
</style>
</head>
<body>
<?php foreach ($certificados as $c): ?>
    <?php
    $e = $c->empresa ?? (object) [];
    $logo = $logos[(int) ($e->codigo ?? 0)] ?? null;
    $local = trim(($e->cidade ?? '') . (!empty($e->uf) ? '-' . $e->uf : ''));
    ?>
    <div class="cert">
        <div class="logo"><?php if ($logo): ?><img src="<?= $logo ?>" alt=""><?php endif ?></div>
        <h1>CERTIFICADO</h1>
        <p class="texto">Certificamos que <b><?= esc($c->nome) ?></b> participou do <b><?= esc($c->nome_atividade) ?></b> - carga horária total de <b><?= $horas($c->carga_minutos) ?>h</b>.</p>
        <p class="data"><?= $local !== '' ? esc($local) . ', ' : '' ?><?= $hoje ?>.</p>
        <div class="linha"><?= esc($e->razao_social ?? '') ?></div>
    </div>
<?php endforeach ?>
</body>
</html>
