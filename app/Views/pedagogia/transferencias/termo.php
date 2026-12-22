<?php
/**
 * Termo aditivo de transferência ao contrato (App\Controllers\Pedagogia\Transferencias::termo): o texto do desktop
 * (u_dm_turma, frxRelTransferencia), uma página por transferência. Correções em relação ao desktop: o bairro do
 * contratante e o da empresa saem certos, e o quadro do aluno mostra o aluno (no desktop repetia o contratante).
 *
 * @var array $termos dados de GET /turma_transferencia/:id/termo
 * @var array $logos  filial => data URI da logo (ou null)
 */
$data = fn($v) => $v ? implode('/', array_reverse(explode('-', substr((string) $v, 0, 10)))) : '';
$doc = function ($v) {
    $n = preg_replace('/\D/', '', (string) $v);
    if (strlen($n) === 11) {
        return preg_replace('/(\d{3})(\d{3})(\d{3})(\d{2})/', '$1.$2.$3-$4', $n);
    }
    if (strlen($n) === 14) {
        return preg_replace('/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/', '$1.$2.$3/$4-$5', $n);
    }
    return trim((string) $v);
};
$cep = fn($v) => strlen(preg_replace('/\D/', '', (string) $v)) === 8 ? preg_replace('/(\d{5})(\d{3})/', '$1-$2', preg_replace('/\D/', '', (string) $v)) : trim((string) $v);
// Telefone de preenchimento ("(00)0000-0000", "(  )    -") não aparece
$fone = fn($v) => preg_match('/[1-9]/', (string) $v) ? trim((string) $v) : '';
$meses = [1 => 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
$quadro = function ($titulo, $p) use ($data, $doc, $cep, $fone) {
    $p = $p ?: (object) [];
    $c = fn($rotulo, $valor, $largura = '') => '<td class="rot"' . ($largura ? ' style="width:' . $largura . '"' : '') . '>' . $rotulo . '</td><td>' . esc(trim((string) $valor)) . '</td>';
    return '<table class="quadro"><tr><td class="tit" colspan="6">' . $titulo . '</td></tr>'
        . '<tr><td class="rot">Nome:</td><td colspan="3">' . esc(trim((string) ($p->nome ?? ''))) . '</td>' . $c('Data do nasc.:', $data($p->nascimento ?? ''), '14%') . '</tr>'
        . '<tr>' . $c('Endereço:', $p->endereco ?? '') . $c('Bairro:', $p->bairro ?? '', '8%') . $c('CEP:', $cep($p->cep ?? '')) . '</tr>'
        . '<tr>' . $c('Cidade:', $p->cidade ?? '') . $c('Estado:', $p->uf ?? '') . $c('Fone:', $fone($p->telefone ?? '')) . '</tr>'
        . '<tr>' . $c('RG:', $p->rg ?? '') . $c('CPF/CNPJ:', $doc($p->cpf ?? '')) . '<td colspan="2"></td></tr></table>';
};
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<style>
    @page { margin: 36px 42px 48px; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9.5px; color: #222; }
    .termo { page-break-after: always; }
    .termo:last-child { page-break-after: auto; }
    .cab { width: 100%; border-bottom: 1px solid #c9ced6; margin-bottom: 10px; }
    .cab td { vertical-align: middle; }
    .cab img { max-height: 46px; max-width: 150px; }
    .empresa { font-size: 10px; font-weight: bold; }
    .empresa small { display: block; font-weight: normal; color: #555; font-size: 8px; }
    h1 { font-size: 12px; text-align: center; margin: 6px 0 12px; }
    p { text-align: justify; line-height: 1.45; margin: 0 0 8px; }
    .quadro { width: 100%; border-collapse: collapse; margin: 0 0 10px; }
    .quadro td { border: 1px solid #c9ced6; padding: 3px 4px; }
    .quadro .tit { background: #eef1f4; font-weight: bold; }
    .quadro .rot { color: #555; white-space: nowrap; width: 9%; }
    .local { margin: 18px 0 30px; text-align: right; }
    .assin { width: 100%; margin-top: 10px; }
    .assin td { width: 50%; text-align: center; vertical-align: top; padding: 26px 14px 0; font-size: 8.5px; }
    .linha { border-top: 1px solid #333; padding-top: 3px; }
</style>
</head>
<body>
<?php foreach ($termos as $t): ?>
    <?php
    $e = $t->empresa ?? (object) [];
    $logo = $logos[(int) ($e->codigo ?? 0)] ?? null;
    $hoje = (int) date('d') . ' de ' . $meses[(int) date('n')] . ' de ' . date('Y');
    ?>
    <div class="termo">
        <table class="cab"><tr>
            <?php if ($logo): ?><td style="width:160px"><img src="<?= $logo ?>" alt=""></td><?php endif ?>
            <td class="empresa"><?= esc($e->razao_social ?? '') ?><small>CNPJ <?= esc($doc($e->cnpj ?? '')) ?><?= !empty($e->cidade) ? ' · ' . esc($e->cidade) . (!empty($e->uf) ? '/' . esc($e->uf) : '') : '' ?></small></td>
        </tr></table>

        <h1>TERMO ADITIVO DE TRANSFERÊNCIA AO CONTRATO Nº <?= (int) $t->contrato ?></h1>

        <p>Pelo presente Contrato de Prestação de Serviços, que fazem entre si, de um lado, <b><?= esc($e->razao_social ?? '') ?></b>, pessoa jurídica de Direito Privado,
            inscrita no CNPJ sob o número <?= esc($doc($e->cnpj ?? '')) ?>, com sede na cidade de <?= esc(trim(($e->cidade ?? '') . (!empty($e->uf) ? '/' . $e->uf : ''))) ?>,
            situada <?= esc($e->endereco ?? '') ?>, doravante denominada simplesmente CONTRATADA, e, de outro lado:</p>

        <?= $quadro('Aluno', $t->aluno) ?>
        <?= $quadro('Contratante (maior de 18 anos)' . (($t->contratante_e_aluno ?? 'N') === 'S' ? ' — o próprio aluno' : ''), $t->contratante) ?>

        <p>O aluno ou seu responsável legal é doravante denominado CONTRATANTE e têm as partes por justo e contratado o quanto segue:</p>
        <p>Resolvem as partes de comum acordo aditar o contrato em anexo de acordo com as seguintes cláusulas e condições abaixo, a saber:</p>
        <p><b>Cláusula 1ª.:</b> O CONTRATANTE, matriculado na turma <b><?= esc($t->turma_origem) ?></b><?= !empty($t->curso) ? ' do curso ' . esc($t->curso) : '' ?>,
            irá a partir de <?= esc($data($t->data)) ?> frequentar a turma <b><?= esc($t->turma_destino) ?></b>.</p>
        <p>E por estarem assim justas e contratadas, as partes firmam o presente instrumento em 02 (duas) vias de igual forma e teor, todas devidamente rubricadas,
            na presença de 02 (duas) testemunhas abaixo assinadas.</p>

        <p class="local"><?= esc(trim(($e->cidade ?? '') !== '' ? $e->cidade . ', ' : '')) ?> <?= $hoje ?>.</p>

        <table class="assin">
            <tr>
                <td><div class="linha"><?= esc($e->razao_social ?? '') ?><br>CNPJ <?= esc($doc($e->cnpj ?? '')) ?><br>CONTRATADA</div></td>
                <td><div class="linha"><?= esc($t->contratante->nome ?? '') ?><br>CONTRATANTE / RESPONSÁVEL</div></td>
            </tr>
            <tr>
                <td><div class="linha" style="text-align:left">Testemunha 1<br>Nome:<br>RG:</div></td>
                <td><div class="linha" style="text-align:left">Testemunha 2<br>Nome:<br>RG:</div></td>
            </tr>
        </table>
    </div>
<?php endforeach ?>
</body>
</html>
