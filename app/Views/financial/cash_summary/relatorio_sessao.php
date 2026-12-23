<?php
/*
 * Corpo dos relatórios de uma sessão de caixa (Cash_summary::relatorio), dentro de includes/relatorio_pdf.php.
 * $d: resposta de GET /caixa_balcao/:id/relatorio; $detalhado: inclui as listas (recebimentos, pagamentos,
 * lançamentos, cheques, cartões e faturamentos); $especies: chave => rótulo dos saldos.
 */
use App\Controllers\Financial\Cash_summary as C;

$s = $d->sessao;
$m = fn($v) => C::moeda($v);
$data = fn($v) => C::data($v);
$situacoes = ['A' => 'Aberto', 'F' => 'Fechado', 'E' => 'Encerrado'];
$texto = fn($v) => trim((string) $v);
$c = $d->contagens ?? (object) [];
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
    <?php if (!empty($s->data_encerramento)): ?>
    <tr>
        <td class="rotulo">Encerramento</td><td colspan="3"><?= esc(C::dataHora($s->data_encerramento, $s->hora_encerramento ?? null)) ?></td>
    </tr>
    <?php endif ?>
</table>

<h2 class="secao">Saldos</h2>
<?php if (empty($d->saldos)): ?>
    <p class="vazio">Os saldos exigem a permissão Visualizar Saldos (156.03) ou Consultar o resumo (155.01).</p>
<?php else: ?>
    <table class="saldos">
        <?php foreach (array_chunk(array_keys($especies), 4) as $grupo): ?>
            <tr>
                <?php foreach ($grupo as $k): ?>
                    <td><small><?= esc($especies[$k]) ?></small><strong class="<?= ($d->saldos->$k ?? 0) < 0 ? 'neg' : '' ?>"><?= $m($d->saldos->$k ?? 0) ?></strong></td>
                <?php endforeach ?>
                <?php if (count($grupo) < 4): ?>
                    <td><small>Total do caixa</small><strong><?= $m($d->saldo_total ?? 0) ?></strong></td>
                <?php endif ?>
            </tr>
        <?php endforeach ?>
    </table>
    <?php if ((float) ($d->transferido_encerramento ?? 0) != 0): ?>
        <p class="sub">Transferido no encerramento: <?= $m($d->transferido_encerramento) ?> · dinheiro antes do encerramento <?= $m($d->dinheiro_antes_encerramento ?? 0) ?></p>
    <?php endif ?>
<?php endif ?>

<h2 class="secao">Resumo do movimento</h2>
<table class="dados">
    <tr>
        <td class="rotulo">Recebimentos</td><td><?= (int) ($c->recebimentos ?? 0) ?> título(s) · <?= $m($c->recebimentos_valor ?? 0) ?></td>
        <td class="rotulo">Pagamentos</td><td><?= (int) ($c->pagamentos ?? 0) ?> título(s) · <?= $m($c->pagamentos_valor ?? 0) ?></td>
    </tr>
    <tr>
        <td class="rotulo">Faturamentos</td><td><?= (int) ($c->faturamentos ?? 0) ?> nota(s) · <?= $m($c->faturamentos_valor ?? 0) ?></td>
        <td class="rotulo">Lançamentos</td><td><?= (int) ($c->lancamentos ?? 0) ?></td>
    </tr>
    <tr>
        <td class="rotulo">Transferências</td><td>entrada <?= $m($d->transferencias->entrada ?? 0) ?> · saída <?= $m($d->transferencias->saida ?? 0) ?></td>
        <td class="rotulo">Vendas a prazo</td><td><?= $m($c->saldo_a_prazo ?? 0) ?></td>
    </tr>
</table>

<?php if (!empty($d->resumo_por_tipo)): ?>
    <table class="lista">
        <thead><tr><th>Espécie do lançamento</th><th class="direita" style="width:20%">Entradas</th><th class="direita" style="width:20%">Saídas</th><th class="direita" style="width:20%">Resultado</th></tr></thead>
        <tbody>
            <?php $te = 0; $ts = 0; foreach ($d->resumo_por_tipo as $t): $te += $t->credito; $ts += $t->debito; ?>
                <tr><td><?= esc($t->tipo_nome) ?></td><td class="direita num"><?= $m($t->credito) ?></td><td class="direita num"><?= $m($t->debito) ?></td><td class="direita num"><?= $m($t->credito - $t->debito) ?></td></tr>
            <?php endforeach ?>
            <tr class="total"><td>Total</td><td class="direita num"><?= $m($te) ?></td><td class="direita num"><?= $m($ts) ?></td><td class="direita num"><?= $m($te - $ts) ?></td></tr>
        </tbody>
    </table>
<?php endif ?>

<?php foreach (['clientes' => 'Créditos de clientes', 'fornecedores' => 'Créditos com fornecedores'] as $chave => $rotulo): ?>
    <?php $lista = $d->creditos_por_pessoa->$chave ?? []; if (!$lista) continue; ?>
    <h2 class="secao"><?= $rotulo ?></h2>
    <table class="lista">
        <thead><tr><th>Nome</th><th class="direita" style="width:18%">Crédito</th><th class="direita" style="width:18%">Débito</th><th class="direita" style="width:18%">Saldo</th></tr></thead>
        <tbody>
            <?php foreach ($lista as $p): ?>
                <tr><td><?= esc(trim($p->codigo . ' - ' . $texto($p->nome), ' -')) ?></td><td class="direita num"><?= $m($p->credito) ?></td><td class="direita num"><?= $m($p->debito) ?></td><td class="direita num"><?= $m($p->saldo) ?></td></tr>
            <?php endforeach ?>
        </tbody>
    </table>
<?php endforeach ?>

<?php if ($detalhado): ?>
    <?php foreach (['recebimentos' => ['Recebimentos', 'Cliente'], 'pagamentos' => ['Pagamentos', 'Fornecedor']] as $chave => [$rotulo, $pessoa]): ?>
        <h2 class="secao"><?= $rotulo ?></h2>
        <?php if (empty($d->$chave)): ?>
            <p class="vazio">Nenhum título <?= $chave === 'recebimentos' ? 'recebido' : 'pago' ?> neste caixa.</p>
        <?php else: ?>
            <table class="lista">
                <thead><tr><th style="width:8%">Título</th><th style="width:13%">Documento</th><th><?= $pessoa ?></th><th style="width:10%">Vencimento</th><th class="direita" style="width:11%">Valor</th><th class="direita" style="width:11%">Desc./juros</th><th class="direita" style="width:11%">Pago</th><th style="width:14%">Baixa</th></tr></thead>
                <tbody>
                    <?php $tp = 0; foreach ($d->$chave as $t): $tp += $t->valor_pago; ?>
                        <tr>
                            <td class="num"><?= esc($t->codigo) ?></td>
                            <td><?= esc($t->documento) ?><?= ($t->parcial ?? '') === 'S' ? '<div class="sub">parcial</div>' : '' ?></td>
                            <td><?= esc($texto($t->pessoa_nome) ?: $t->pessoa) ?></td>
                            <td class="num"><?= $data($t->vencimento) ?></td>
                            <td class="direita num"><?= $m($t->valor) ?></td>
                            <td class="direita num"><?= $m($t->juros + $t->multa - $t->desconto) ?></td>
                            <td class="direita num"><?= $m($t->valor_pago) ?></td>
                            <td><?= esc(implode(', ', array_map(fn($x) => $x->tipo_nome . ' ' . $m($x->valor), $t->detalhes ?? []))) ?></td>
                        </tr>
                    <?php endforeach ?>
                    <tr class="total"><td colspan="6">Total <?= $chave === 'recebimentos' ? 'recebido' : 'pago' ?></td><td class="direita num"><?= $m($tp) ?></td><td></td></tr>
                </tbody>
            </table>
        <?php endif ?>
    <?php endforeach ?>

    <h2 class="secao">Lançamentos do caixa</h2>
    <?php if (empty($d->lancamentos)): ?>
        <p class="vazio">Nenhum lançamento.</p>
    <?php else: ?>
        <table class="lista">
            <thead><tr><th style="width:8%">Código</th><th style="width:18%">Espécie</th><th>Histórico</th><th class="direita" style="width:13%">Entrada</th><th class="direita" style="width:13%">Saída</th></tr></thead>
            <tbody>
                <?php foreach ($d->lancamentos as $l): ?>
                    <tr>
                        <td class="num"><?= esc($l->codigo) ?></td>
                        <td><?= esc($l->tipo_nome) ?><?= !empty($l->transferencia) ? '<div class="sub">transferência</div>' : '' ?></td>
                        <td><?= esc($texto($l->historico)) ?></td>
                        <td class="direita num"><?= $l->credito_debito === 'C' ? $m($l->valor) : '' ?></td>
                        <td class="direita num"><?= $l->credito_debito === 'D' ? $m($l->valor) : '' ?></td>
                    </tr>
                <?php endforeach ?>
            </tbody>
        </table>
    <?php endif ?>

    <?php if (!empty($d->cheques_recebidos) || !empty($d->cheques_emitidos)): ?>
        <h2 class="secao">Cheques</h2>
        <table class="lista">
            <thead><tr><th style="width:12%">Tipo</th><th style="width:12%">Número</th><th>Emitente / conta</th><th style="width:16%">Banco / agência</th><th style="width:11%">Vencimento</th><th class="direita" style="width:12%">Valor</th></tr></thead>
            <tbody>
                <?php foreach ($d->cheques_recebidos ?? [] as $ch): ?>
                    <tr><td>Recebido</td><td><?= esc($ch->numero) ?></td><td><?= esc($ch->emitente) ?></td><td><?= esc(trim($ch->banco . ' / ' . $ch->agencia, ' /')) ?></td><td class="num"><?= $data($ch->vencimento) ?></td><td class="direita num"><?= $m($ch->valor) ?></td></tr>
                <?php endforeach ?>
                <?php foreach ($d->cheques_emitidos ?? [] as $ch): ?>
                    <tr><td>Emitido</td><td><?= esc($ch->numero) ?></td><td><?= esc($ch->conta_nome) ?></td><td><?= esc(trim($ch->banco . ' / ' . $ch->agencia, ' /')) ?></td><td class="num"><?= $data($ch->vencimento) ?></td><td class="direita num"><?= $m($ch->valor) ?></td></tr>
                <?php endforeach ?>
            </tbody>
        </table>
    <?php endif ?>

    <?php if (!empty($d->cheques_usados)): ?>
        <h2 class="secao">Cheques recebidos usados em pagamentos</h2>
        <table class="lista">
            <thead><tr><th style="width:12%">Número</th><th>Emitente</th><th style="width:22%">Fornecedor pago</th><th style="width:16%">Banco / agência</th><th style="width:11%">Vencimento</th><th class="direita" style="width:12%">Valor</th></tr></thead>
            <tbody>
                <?php $tu = 0; foreach ($d->cheques_usados as $ch): $tu += $ch->valor; ?>
                    <tr><td><?= esc($ch->numero) ?></td><td><?= esc($ch->emitente) ?></td><td><?= esc($ch->fornecedor) ?></td><td><?= esc(trim($ch->banco . ' / ' . $ch->agencia, ' /')) ?></td><td class="num"><?= $data($ch->vencimento) ?></td><td class="direita num"><?= $m($ch->valor) ?></td></tr>
                <?php endforeach ?>
                <tr class="total"><td colspan="5">Total em cheques usados</td><td class="direita num"><?= $m($tu) ?></td></tr>
            </tbody>
        </table>
    <?php endif ?>

    <?php if (!empty($d->cartoes->por_cartao) || (float) ($d->cartoes->debito ?? 0) + (float) ($d->cartoes->credito_loja ?? 0) + (float) ($d->cartoes->credito_adm ?? 0) > 0): ?>
        <h2 class="secao">Cartões</h2>
        <table class="lista">
            <thead><tr><th>Conta</th><th>Cartão</th><th class="direita" style="width:12%">Parcelas</th><th class="direita" style="width:14%">Total</th></tr></thead>
            <tbody>
                <?php foreach ($d->cartoes->por_cartao ?? [] as $ct): ?>
                    <tr><td><?= esc($ct->conta) ?></td><td><?= esc($ct->cartao) ?></td><td class="direita num"><?= (int) $ct->parcelas ?></td><td class="direita num"><?= $m($ct->total) ?></td></tr>
                <?php endforeach ?>
                <tr class="total"><td colspan="4">Débito <?= $m($d->cartoes->debito) ?> · Crédito loja <?= $m($d->cartoes->credito_loja) ?> · Crédito administradora <?= $m($d->cartoes->credito_adm) ?></td></tr>
            </tbody>
        </table>
    <?php endif ?>

    <h2 class="secao">Faturamentos</h2>
    <?php if (empty($d->faturamentos)): ?>
        <p class="vazio">Nenhuma nota fiscal ligada a este caixa.</p>
    <?php else: ?>
        <table class="lista">
            <thead><tr><th style="width:10%">Nota</th><th style="width:10%">Emissão</th><th>Cliente / fornecedor</th><th style="width:18%">Forma de pagamento</th><th style="width:16%">Vendedor</th><th class="direita" style="width:12%">Total</th></tr></thead>
            <tbody>
                <?php $tf = 0; foreach ($d->faturamentos as $f): $tf += $f->total; ?>
                    <tr>
                        <td class="num"><?= esc($f->numero) ?><div class="sub"><?= ($f->entrada_saida ?? '') === 'E' ? 'entrada' : 'saída' ?></div></td>
                        <td class="num"><?= $data($f->data_emissao) ?></td>
                        <td><?= esc($texto($f->pessoa_nome) ?: $f->pessoa) ?></td>
                        <td><?= esc($f->forma_pagamento) ?></td>
                        <td><?= esc($f->vendedor_nome) ?></td>
                        <td class="direita num"><?= $m($f->total) ?></td>
                    </tr>
                <?php endforeach ?>
                <tr class="total"><td colspan="5">Total faturado</td><td class="direita num"><?= $m($tf) ?></td></tr>
            </tbody>
        </table>
    <?php endif ?>
<?php endif ?>
