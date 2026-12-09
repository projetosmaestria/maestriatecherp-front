<?php
/**
 * Corpo do relatório de conferência dos lotes contábeis (dentro de includes/relatorio_pdf.php): um bloco por lote com
 * os lançamentos e o total, os totais por empresa e o total geral e, com $comResumo, o resumo por conta a débito e a
 * crédito (como a página "Resumo" do relatorioConferenciaLoteContabilPeriodo.fr3 do desktop).
 *
 * $lotes: GET /contabil_lote/conferencia (data); $comHistorico: mostra o complemento de cada lançamento.
 */
$moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
$data = fn($iso) => $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
$conta = function ($c) {
    if (!$c || empty($c->codigo)) {
        return ['Diversos', ''];
    }
    return [trim(($c->cod_contabil ?: '') . ' ' . ($c->nome ?? '')) ?: (string) $c->codigo, 'Reduzido ' . $c->codigo];
};
$empresa = fn($l) => $l->filial ? $l->filial . ($l->empresa_nome ? ' - ' . $l->empresa_nome : '') : 'Sem empresa';

$porEmpresa = [];
$debitos = [];
$creditos = [];
$geral = 0.0;
?>
<?php foreach ($lotes as $l): ?>
    <?php
    $chave = $empresa($l);
    $porEmpresa[$chave] = ($porEmpresa[$chave] ?? ['lotes' => 0, 'total' => 0.0]);
    $porEmpresa[$chave]['lotes']++;
    $porEmpresa[$chave]['total'] += (float) $l->total;
    $geral += (float) $l->total;
    $origem = $l->origem_nome . ($l->integracao && $l->titulo ? ' · título ' . $l->titulo : '') . ($l->integracao && $l->cod_baixa ? ' · baixa ' . $l->cod_baixa : '');
    $situacao = $l->situacao === 'E' ? 'Encerrado' : ($l->competencia_encerrada ? 'Aberto (competência encerrada)' : 'Aberto');
    ?>
    <div class="lote">
        <div class="lote-topo">
            <b>Lote <?= (int) $l->numero ?></b> · Competência <?= esc($l->competencia) ?> · <?= esc($chave) ?>
            · Lançamento <?= esc($data($l->data_lancamento)) ?> · <?= esc($origem) ?> · <?= esc($situacao) ?>
            <div class="lote-hist"><?= esc(trim(preg_replace('/\s+/', ' ', (string) $l->historico))) ?></div>
        </div>
        <table class="mvtos">
            <thead>
                <tr>
                    <th style="width:24%">Débito</th>
                    <th style="width:24%">Crédito</th>
                    <?php if ($comHistorico): ?><th>Histórico</th><?php endif ?>
                    <th style="width:12%">Título / documento</th>
                    <th class="num" style="width:10%">Valor</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($l->lancamentos as $m): ?>
                    <?php
                    [$deb, $debSub] = $conta($m->conta_debito);
                    [$cre, $creSub] = $conta($m->conta_credito);
                    $debitos[$deb] = ($debitos[$deb] ?? 0) + (float) $m->valor;
                    $creditos[$cre] = ($creditos[$cre] ?? 0) + (float) $m->valor;
                    $historico = trim(($m->historico_codigo ? $m->historico_codigo . ' - ' . $m->historico_nome . ': ' : '') . $m->complemento);
                    $documento = $m->documento ?: (isset($m->titulo_info->documento) ? $m->titulo_info->documento : '');
                    ?>
                    <tr>
                        <td><?= esc($deb) ?><div class="sub"><?= esc($debSub) ?><?= empty($m->debito_no_plano) && $m->conta_debito && $m->conta_debito->codigo ? ' · <span class="alerta">fora do plano financeiro</span>' : '' ?></div></td>
                        <td><?= esc($cre) ?><div class="sub"><?= esc($creSub) ?><?= empty($m->credito_no_plano) && $m->conta_credito && $m->conta_credito->codigo ? ' · <span class="alerta">fora do plano financeiro</span>' : '' ?></div></td>
                        <?php if ($comHistorico): ?><td><?= esc($historico) ?></td><?php endif ?>
                        <td><?= $m->titulo ? esc((string) $m->titulo) : '' ?><?= $documento ? '<div class="sub">' . esc($documento) . '</div>' : '' ?></td>
                        <td class="num"><?= $moeda($m->valor) ?></td>
                    </tr>
                <?php endforeach ?>
                <tr class="total">
                    <td colspan="<?= $comHistorico ? 4 : 3 ?>">
                        Total do lote (<?= count($l->lancamentos) ?> lançamento<?= count($l->lancamentos) === 1 ? '' : 's' ?>)
                        <?php if (abs((float) $l->total_informado - (float) $l->total) >= 0.005): ?>
                            <span class="alerta"> · total gravado no lote: <?= $moeda($l->total_informado) ?></span>
                        <?php endif ?>
                    </td>
                    <td class="num"><?= $moeda($l->total) ?></td>
                </tr>
            </tbody>
        </table>
    </div>
<?php endforeach ?>

<h2 class="secao">Totais</h2>
<table class="mvtos">
    <thead><tr><th>Empresa</th><th class="num" style="width:12%">Lotes</th><th class="num" style="width:16%">Total</th></tr></thead>
    <tbody>
        <?php foreach ($porEmpresa as $nome => $t): ?>
            <tr><td><?= esc($nome) ?></td><td class="num"><?= (int) $t['lotes'] ?></td><td class="num"><?= $moeda($t['total']) ?></td></tr>
        <?php endforeach ?>
        <tr class="total"><td>Total geral</td><td class="num"><?= count($lotes) ?></td><td class="num"><?= $moeda($geral) ?></td></tr>
    </tbody>
</table>

<?php if ($comResumo): ?>
    <?php ksort($debitos); ksort($creditos); ?>
    <h2 class="secao">Resumo por conta</h2>
    <table class="duas">
        <tr>
            <?php foreach (['Débitos' => $debitos, 'Créditos' => $creditos] as $titulo => $lista): ?>
                <td class="metade">
                    <table class="mvtos">
                        <thead><tr><th><?= $titulo ?> por conta</th><th class="num" style="width:30%">Valor</th></tr></thead>
                        <tbody>
                            <?php foreach ($lista as $nome => $valor): ?>
                                <tr><td><?= esc($nome) ?></td><td class="num"><?= $moeda($valor) ?></td></tr>
                            <?php endforeach ?>
                            <tr class="total"><td>Total</td><td class="num"><?= $moeda(array_sum($lista)) ?></td></tr>
                        </tbody>
                    </table>
                </td>
            <?php endforeach ?>
        </tr>
    </table>
<?php endif ?>
