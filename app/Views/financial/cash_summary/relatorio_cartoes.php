<?php
/*
 * Corpo do relatório "Operações de cartão do caixa" em A4 (Cash_summary::relatorioCartoes), dentro de
 * includes/relatorio_pdf.php: por cartão/bandeira de cada conta, cada operação com data, forma, NSU, autorização,
 * cliente e título, valor; subtotais e total geral. $d: GET /caixa_balcao/:id/cartoes.
 */
use App\Controllers\Financial\Cash_summary as C;

$s = $d->sessao;
$m = fn($v) => C::moeda($v);
$situacoes = ['A' => 'Aberto', 'F' => 'Fechado', 'E' => 'Encerrado'];
$titulos = function ($o) {
    $partes = [];
    foreach ($o->titulos ?? [] as $t) {
        $doc = trim((string) ($t->documento ?? '')) ?: (string) $t->codigo;
        $partes[] = trim($doc . (trim((string) ($t->cliente_nome ?? '')) !== '' ? ' · ' . trim($t->cliente_nome) : ''));
    }
    return implode('; ', $partes);
};
?>
<h2 class="secao">Caixa</h2>
<table class="dados">
    <tr>
        <td class="rotulo">Sessão</td><td><strong><?= esc($s->id ?? '') ?></strong> · <?= esc($s->caixa ?? '') ?> - <?= esc($s->caixa_nome ?? '') ?></td>
        <td class="rotulo">Situação</td><td><?= esc($situacoes[$s->situacao] ?? '') ?></td>
    </tr>
    <tr>
        <td class="rotulo">Operador</td><td><?= esc(trim(($s->operador ?? '') . ' - ' . ($s->operador_nome ?? ''), ' -')) ?></td>
        <td class="rotulo">Empresa</td><td><?= esc(trim(($d->empresa->filial ?? '') . ' - ' . ($d->empresa->nome_fantasia ?? $d->empresa->razao_social ?? ''), ' -')) ?></td>
    </tr>
    <tr>
        <td class="rotulo">Abertura</td><td><?= esc(C::dataHora($s->data_abertura ?? null, $s->hora_abertura ?? null)) ?></td>
        <td class="rotulo">Fechamento</td><td><?= esc(($s->situacao ?? '') !== 'A' ? (C::dataHora($s->data_fechamento ?? null, $s->hora_fechamento ?? null) ?: '—') : 'em aberto') ?></td>
    </tr>
</table>

<h2 class="secao">Totais</h2>
<table class="saldos">
    <tr>
        <td><small>Débito</small><strong><?= $m($d->por_tipo->debito ?? 0) ?></strong></td>
        <td><small>Crédito</small><strong><?= $m($d->por_tipo->credito ?? 0) ?></strong></td>
        <td><small>Operações</small><strong><?= (int) ($d->quantidade ?? 0) ?></strong></td>
        <td><small>Total em cartões</small><strong><?= $m($d->total ?? 0) ?></strong></td>
    </tr>
</table>
<?php if ((int) ($d->sem_nsu ?? 0) > 0): ?>
    <p class="vazio"><?= (int) $d->sem_nsu ?> <?= (int) $d->sem_nsu === 1 ? 'operação está' : 'operações estão' ?> sem NSU: confira com o comprovante da maquininha.</p>
<?php endif ?>

<?php if (empty($d->grupos)): ?>
    <p class="vazio">Nenhuma operação de cartão neste caixa.</p>
<?php endif ?>
<?php foreach ($d->grupos ?? [] as $g): ?>
    <h2 class="secao"><?= esc($g->cartao_nome) ?> · <?= $g->tipo === 'D' ? 'Débito' : 'Crédito' ?><?= trim((string) $g->conta_nome) !== '' ? ' · ' . esc($g->conta_nome) : '' ?></h2>
    <table class="lista">
        <thead><tr>
            <th style="width:10%">Data</th><th style="width:13%">Forma</th><th style="width:13%">NSU</th><th style="width:12%">Autorização</th>
            <th>Título · cliente</th><th class="direita" style="width:13%">Valor</th>
        </tr></thead>
        <tbody>
            <?php foreach ($g->operacoes as $o): ?>
                <tr>
                    <td class="num"><?= esc(C::data($o->data)) ?></td>
                    <td><?= esc($o->forma) ?></td>
                    <td class="num"><?= $o->nsu !== '' ? esc($o->nsu) : '<span class="neg">não informado</span>' ?></td>
                    <td class="num"><?= esc($o->autorizacao) ?></td>
                    <td><?= esc($titulos($o)) ?></td>
                    <td class="direita num"><?= $m($o->valor) ?></td>
                </tr>
            <?php endforeach ?>
            <tr class="total"><td colspan="5"><?= (int) $g->quantidade ?> <?= (int) $g->quantidade === 1 ? 'operação' : 'operações' ?></td><td class="direita num"><?= $m($g->total) ?></td></tr>
        </tbody>
    </table>
<?php endforeach ?>
