<?php
/*
 * Corpo do relatório razão em PDF (Accounting\Ledger::exportar), dentro do modelo includes/relatorio_pdf.php: para cada
 * conta, o cabeçalho (conta, reduzido, empresa, natureza e saldo anterior), os lançamentos com a contrapartida, o
 * histórico e o saldo depois de cada um, e o total da conta; no fim, o total geral. Como o desktop, com a opção de uma
 * conta por página. Variáveis: $dados (resposta de GET /contabil_razao/completo) e $separar.
 */
$valor = fn($v) => number_format((float) $v, 2, ',', '.');
$data = fn($iso) => $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
$natureza = fn($dc) => $dc === 'C' ? 'Credora' : 'Devedora';
?>
<?php foreach ($dados->data as $i => $c): ?>
    <div class="conta<?= $separar && $i > 0 ? ' conta-nova-pagina' : '' ?>">
        <table class="conta-cab">
            <tr>
                <td>
                    <div class="conta-nome"><?= esc(trim($c->cod_contabil . ' - ' . $c->nome, ' -')) ?></div>
                    <div class="sub">Reduzido <?= (int) $c->conta ?> · Empresa <?= esc($c->filial . ($c->empresa_nome !== '' ? ' - ' . $c->empresa_nome : '')) ?> · Conta <?= esc(mb_strtolower($natureza($c->natureza))) ?></div>
                </td>
                <td class="direita" style="width: 34%">
                    Saldo anterior: <strong><?= $valor($c->saldo_anterior) ?> <?= esc($c->saldo_anterior_dc) ?></strong>
                    <div class="sub"><?= esc($c->base_texto ?? '') ?></div>
                </td>
            </tr>
        </table>
        <?php
        // Tabelas de até 100 linhas: o Dompdf consome muita memória numa tabela única com milhares de linhas
        $blocos = $c->lancamentos ? array_chunk($c->lancamentos, 100) : [[]];
        ?>
        <?php foreach ($blocos as $b => $bloco): ?>
            <table class="razao">
                <thead>
                    <tr>
                        <th style="width: 9%">Data</th>
                        <th style="width: 10%">Lote/Lanç.</th>
                        <th style="width: 25%">Contrapartida</th>
                        <th>Histórico</th>
                        <th class="v" style="width: 10%">Débito</th>
                        <th class="v" style="width: 10%">Crédito</th>
                        <th class="v" style="width: 12%">Saldo</th>
                    </tr>
                </thead>
                <tbody>
                    <?php foreach ($bloco as $l): ?>
                        <tr>
                            <td><?= esc($data($l->data_lancamento)) ?></td>
                            <td><?= (int) $l->lote ?>/<?= (int) $l->numero ?></td>
                            <td><?= esc(trim($l->contrapartida->cod_contabil . ' - ' . $l->contrapartida->nome, ' -')) ?><div class="sub">Reduzido <?= (int) $l->contrapartida->codigo ?></div></td>
                            <td><?= esc($l->historico) ?></td>
                            <td class="v"><?= (float) $l->debito ? $valor($l->debito) : '' ?></td>
                            <td class="v"><?= (float) $l->credito ? $valor($l->credito) : '' ?></td>
                            <td class="v"><?= $valor($l->saldo) ?> <?= esc($l->saldo_dc) ?></td>
                        </tr>
                    <?php endforeach ?>
                    <?php if ($b === count($blocos) - 1): ?>
                        <tr class="total">
                            <td colspan="4">Total da conta <?= esc($c->cod_contabil !== '' ? $c->cod_contabil : (string) $c->conta) ?> · <?= number_format((int) $c->quantidade, 0, ',', '.') ?> <?= (int) $c->quantidade === 1 ? 'lançamento' : 'lançamentos' ?></td>
                            <td class="v"><?= $valor($c->debitos) ?></td>
                            <td class="v"><?= $valor($c->creditos) ?></td>
                            <td class="v"><?= $valor($c->saldo_final) ?> <?= esc($c->saldo_final_dc) ?></td>
                        </tr>
                    <?php endif ?>
                </tbody>
            </table>
        <?php endforeach ?>
    </div>
<?php endforeach ?>
<?php if (empty($dados->data)): ?>
    <p style="text-align:center; padding: 16px">Nenhuma conta com lançamentos no período com os filtros aplicados.</p>
<?php else: ?>
    <div class="geral">
        Total geral: <?= number_format((int) $dados->total, 0, ',', '.') ?> <?= (int) $dados->total === 1 ? 'conta' : 'contas' ?> ·
        <?= number_format((int) $dados->quantidade, 0, ',', '.') ?> lançamentos nas contas ·
        Débitos <?= $valor($dados->debitos) ?> · Créditos <?= $valor($dados->creditos) ?>
    </div>
<?php endif ?>
