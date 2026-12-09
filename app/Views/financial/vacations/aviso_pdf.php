<?php
/*
 * PDF do aviso de férias (Dompdf, App\Controllers\Financial\Vacations::aviso), no layout do relatorioAvisoFerias.fr3 do
 * SAX desktop: empresa, colaborador (código, CTPS, departamento, função, salário e admissão), o comunicado, o quadro com
 * os períodos aquisitivo, de gozo, o retorno e o abono pecuniário, local e data, as assinaturas e o "Dar aviso até"
 * (30 dias antes do início do gozo). Duas vias na mesma folha (empresa e colaborador), como o desktop imprime.
 * Variáveis: $f (resposta de GET /ferias/:id/aviso), $logo e $emissao.
 */
$e = fn($t) => esc((string) $t);
$data = fn($v) => preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $v, $m) ? "$m[3]/$m[2]/$m[1]" : '';
$periodo = fn($i, $fim) => $i ? $data($i) . ' a ' . $data($fim) : '';
$documento = function ($doc) {
    $d = preg_replace('/\D/', '', (string) $doc);
    if (strlen($d) === 11) return preg_replace('/(\d{3})(\d{3})(\d{3})(\d{2})/', '$1.$2.$3-$4', $d);
    if (strlen($d) === 14) return preg_replace('/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/', '$1.$2.$3/$4-$5', $d);
    return trim((string) $doc);
};
$empresa = $f->empresa ?? null;
$ctps = trim(($f->ctps_num ?? '') . (($f->ctps_serie ?? '') !== '' ? ' / ' . $f->ctps_serie : ''));
$salario = $f->remuneracao === null ? '' : number_format((float) $f->remuneracao, 2, ',', '.');
$comAbono = !empty($f->abono_inicial);
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>Aviso de férias</title>
<style>
    @page { margin: 22px 30px 40px 30px; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9.5px; color: #111827; }
    .via { page-break-inside: avoid; }
    .corte { border-top: 1px dashed #9ca3af; margin: 10px 0 14px; text-align: center; color: #9ca3af; font-size: 7.5px; }
    .topo { border-bottom: 1.5px solid #1e1d3f; padding-bottom: 5px; margin-bottom: 8px; }
    .topo table { width: 100%; border-collapse: collapse; }
    .topo img { max-height: 38px; max-width: 120px; }
    .razao { font-size: 12px; font-weight: bold; }
    .titulo { font-size: 14px; font-weight: bold; text-align: right; color: #1e1d3f; letter-spacing: .5px; }
    .via-nome { text-align: right; font-size: 8px; color: #6b7280; }
    table.dados { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
    table.dados td { padding: 2px 4px 2px 0; vertical-align: top; }
    .rot { color: #4b5563; white-space: nowrap; }
    .nome { font-size: 11px; font-weight: bold; }
    .texto { margin: 6px 0; line-height: 1.45; text-align: justify; }
    table.periodos { width: 100%; border-collapse: collapse; margin: 6px 0; }
    table.periodos th { background: #eef2f6; border: 1px solid #9ca3af; padding: 4px; font-size: 8.5px; }
    table.periodos td { border: 1px solid #9ca3af; padding: 5px 4px; text-align: center; font-size: 10px; }
    .local { margin-top: 8px; }
    table.assinaturas { width: 100%; border-collapse: collapse; margin-top: 30px; }
    table.assinaturas td { width: 50%; text-align: center; padding: 0 12px; vertical-align: top; }
    .linha { border-top: 1px solid #111827; padding-top: 3px; }
    .aviso { margin-top: 10px; font-size: 8.5px; color: #374151; }
    .aviso b { color: #b45309; }
</style>
</head>
<body>
<?php foreach (['Via da empresa', 'Via do colaborador'] as $i => $via): ?>
    <?php if ($i > 0): ?><div class="corte">✂ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -</div><?php endif ?>
    <div class="via">
        <div class="topo">
            <table><tr>
                <?php if ($logo): ?><td style="width:130px"><img src="<?= $logo ?>" alt=""></td><?php endif ?>
                <td>
                    <div class="razao"><?= $e($empresa->razao_social ?? '') ?></div>
                    <?php if (!empty($empresa->cnpj)): ?><div>CNPJ: <?= $e($documento($empresa->cnpj)) ?></div><?php endif ?>
                </td>
                <td><div class="titulo">AVISO DE FÉRIAS</div><div class="via-nome"><?= $e($via) ?></div></td>
            </tr></table>
        </div>

        <table class="dados">
            <tr>
                <td style="width:62%"><span class="rot">Colaborador</span><br><span class="nome"><?= $e(str_pad((string) $f->colaborador, 6, '0', STR_PAD_LEFT)) ?> - <?= $e($f->colaborador_nome) ?></span></td>
                <td><span class="rot">CTPS</span><br><?= $e($ctps !== '' ? $ctps : '—') ?></td>
            </tr>
            <tr>
                <td><span class="rot">Função</span><br><?= $e($f->funcao !== '' ? $f->funcao : '—') ?></td>
                <td><span class="rot">Departamento</span><br><?= $e($f->departamento !== '' ? $f->departamento : '—') ?></td>
            </tr>
            <tr>
                <td><span class="rot">Admissão</span><br><?= $e($data($f->contratacao) ?: '—') ?></td>
                <td><?php if ($salario !== ''): ?><span class="rot">Salário</span><br>R$ <?= $e($salario) ?><?php endif ?></td>
            </tr>
        </table>

        <div class="texto">Pelo presente comunicamos-lhe, nos termos da legislação em vigor, a concessão de férias de acordo com o demonstrativo abaixo:</div>

        <table class="periodos">
            <thead><tr>
                <th>Período aquisitivo</th><th>Período de gozo</th><th>Retorno</th>
                <?php if ($comAbono): ?><th>Período de abono pecuniário</th><?php endif ?>
            </tr></thead>
            <tbody><tr>
                <td><?= $e($periodo($f->aquisicao_inicial, $f->aquisicao_final)) ?></td>
                <td><?= $e($periodo($f->ferias_inicial, $f->ferias_final)) ?><br><small><?= (int) $f->dias_ferias ?> dia<?= (int) $f->dias_ferias === 1 ? '' : 's' ?></small></td>
                <td><?= $e($data($f->retorno)) ?></td>
                <?php if ($comAbono): ?><td><?= $e($periodo($f->abono_inicial, $f->abono_final)) ?><br><small><?= (int) $f->dias_abono ?> dia<?= (int) $f->dias_abono === 1 ? '' : 's' ?></small></td><?php endif ?>
            </tr></tbody>
        </table>

        <div class="texto">Solicitamos apresentar a sua Carteira de Trabalho e Previdência Social ao Departamento Pessoal para as anotações necessárias.</div>

        <div class="local"><?= $e(trim(($empresa->cidade ?? '') . (!empty($empresa->estado) ? ' - ' . $empresa->estado : ''))) ?>, ______ de ___________________________ de ____________</div>

        <table class="assinaturas"><tr>
            <td><div class="linha"><?= $e($empresa->razao_social ?? 'Empresa') ?><?php if (!empty($empresa->cnpj)): ?><br>CNPJ: <?= $e($documento($empresa->cnpj)) ?><?php endif ?></div></td>
            <td><div class="linha"><?= $e($f->colaborador_nome) ?><?php if (!empty($f->cpf)): ?><br>CPF: <?= $e($documento($f->cpf)) ?><?php endif ?></div></td>
        </tr></table>

        <div class="aviso">Dar aviso até <b><?= $e($data($f->avisar_ate)) ?></b> (30 dias antes do início do gozo) · Emitido em <?= $e($emissao) ?></div>
    </div>
<?php endforeach ?>
</body>
</html>
