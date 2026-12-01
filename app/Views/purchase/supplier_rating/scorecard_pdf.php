<?php
/**
 * Corpo do scorecard do fornecedor (Supplier_rating::scorecard), dentro do modelo includes/relatorio_pdf.php.
 * $r = GET /avaliacao_fornecedor/:fornecedor/resumo; $recebimentos (até 25 da janela), $ocorrencias (até 20 ou null
 * sem permissão), $homologacao (ou null), $cores e $classes do controller.
 */
$e = fn($t) => esc((string) ($t ?? ''));
$num = fn($v, $c = 1) => $v === null || $v === '' ? '—' : number_format((float) $v, $c, ',', '.');
$pct = fn($v) => $v === null || $v === '' ? '—' : number_format((float) $v, 1, ',', '.') . '%';
$data = fn($d) => $d ? implode('/', array_reverse(explode('-', substr((string) $d, 0, 10)))) : '—';
$f = $r->fornecedor;
$g = $r->geral ?? null;
$classe = $g ? ((string) ($g->classe ?? '') !== '' ? $g->classe : ((($g->situacao ?? '') === 'O') ? 'O' : '')) : '';
$det = $g->detalhe ?? null;
?>
<table class="sc-topo" style="width:100%">
    <tr>
        <td style="width:60%">
            <div style="font-size:14px;font-weight:bold"><?= $e($f->nome) ?></div>
            <div class="sc-muted">Cód. <?= $e($f->codigo) ?><?= trim((string) ($f->razao ?? '')) !== '' && $f->razao !== $f->nome ? ' · ' . $e($f->razao) : '' ?></div>
            <div class="sc-muted"><?= $e(implode(' · ', array_filter([(string) ($f->documento ?? ''), implode('/', array_filter([(string) ($f->cidade ?? ''), (string) ($f->uf ?? '')]))]))) ?></div>
            <div class="sc-muted">Avaliação de <?= $e($mes) ?><?= $det && isset($det->janela) ? ' · janela de ' . $data($det->janela->inicio) . ' a ' . $data($det->janela->fim) : '' ?></div>
        </td>
        <td style="width:40%;text-align:right">
            <?php if ($g): ?>
                <span class="sc-iqf"><?= $num($g->iqf) ?></span> <span class="sc-muted">IQF</span><br>
                <?php if ($classe !== ''): ?>
                    <span class="sc-selo" style="background:<?= $cores[$classe] ?? '#6c757d' ?>"><?= $classe === 'O' ? 'Em observação' : 'Classe ' . $e($classe) ?></span>
                    <div class="sc-muted"><?= $e($classes[$classe] ?? '') ?></div>
                <?php endif ?>
                <div class="sc-muted"><?= (int) $g->recebimentos ?> recebimento(s) na janela</div>
            <?php else: ?>
                <span class="sc-muted">Sem avaliação neste mês (nenhum recebimento na janela).</span>
            <?php endif ?>
        </td>
    </tr>
</table>

<?php if ($g && !empty($g->eliminatorio)): ?>
    <div class="sc-alerta"><b>Critério eliminatório:</b> <?= $e($g->eliminatorio) ?>. O fornecedor fica na classe D enquanto a ocorrência estiver na janela de cálculo.</div>
<?php endif ?>

<?php
// A conta por critério fica em cada categoria de compra; o geral é a média das categorias ponderada pelos recebimentos
$calculos = array_values(array_filter($r->categorias ?? [], fn($c) => !empty($c->detalhe->criterios)));
if (!$calculos && $det && !empty($det->criterios)) {
    $calculos = [$g];
}
?>
<?php if ($g && count($r->categorias ?? []) > 1): ?>
<div class="sc-bloco">
    <h3>Por categoria de compra</h3>
    <table class="sc-tab">
        <thead><tr><th>Categoria</th><th class="sc-num">Recebimentos</th><th class="sc-num">IQF</th><th>Classe</th></tr></thead>
        <tbody>
        <?php foreach ($r->categorias as $c): $cc = (string) ($c->classe ?? '') !== '' ? $c->classe : ((($c->situacao ?? '') === 'O') ? 'O' : ''); ?>
            <tr><td><?= $e($c->categoria) ?></td><td class="sc-num"><?= (int) $c->recebimentos ?></td><td class="sc-num"><?= $num($c->iqf) ?></td><td><?= $cc === 'O' ? 'Em observação' : $e($cc) ?></td></tr>
        <?php endforeach ?>
        </tbody>
    </table>
    <p class="sc-muted" style="margin:3px 0 0">O IQF geral é a média dos IQF das categorias, ponderada pelo número de recebimentos de cada uma.</p>
</div>
<?php endif ?>

<?php foreach ($calculos as $cat): $dc = $cat->detalhe; ?>
<div class="sc-bloco">
    <h3>Como foi calculado<?= count($calculos) > 1 || count($r->categorias ?? []) > 0 ? ' · ' . $e($cat->categoria ?? 'Geral') : '' ?></h3>
    <table class="sc-tab">
        <thead><tr><th>Critério</th><th class="sc-num">Nota (0 a 100)</th><th></th><th class="sc-num">Peso configurado</th><th class="sc-num">Peso efetivo</th><th class="sc-num">Contribuição</th></tr></thead>
        <tbody>
        <?php foreach ($dc->criterios as $c): ?>
            <tr>
                <td><?= $e($c->rotulo) ?></td>
                <td class="sc-num"><?= !empty($c->sem_dados) ? '<span class="sc-muted">sem dados</span>' : $num($c->nota) ?></td>
                <td><?php if (empty($c->sem_dados)): ?><span class="sc-fundo"><span class="sc-barra" style="width:<?= max(0, min(60, round((float) $c->nota * 0.6))) ?>px"></span></span><?php endif ?></td>
                <td class="sc-num"><?= $num($c->peso, 0) ?>%</td>
                <td class="sc-num"><?= !empty($c->sem_dados) ? '—' : $num($c->peso_efetivo) . '%' ?></td>
                <td class="sc-num"><?= !empty($c->sem_dados) ? '—' : $num($c->contribuicao, 2) ?></td>
            </tr>
        <?php endforeach ?>
            <tr><td colspan="5"><b>IQF da categoria</b> (soma das contribuições; critério sem dados tem o peso redistribuído entre os demais)</td><td class="sc-num"><b><?= $num($cat->iqf, 2) ?></b></td></tr>
        </tbody>
    </table>
    <?php $i = $dc->indicadores ?? (object) []; ?>
    <table class="sc-tab" style="margin-top:4px">
        <tbody>
            <tr><td>Entregas no prazo (OTD)</td><td class="sc-num"><?= $pct($i->otd ?? null) ?></td><td>No prazo e completas (OTIF)</td><td class="sc-num"><?= $pct($i->otif ?? null) ?></td></tr>
            <tr><td>Atraso médio</td><td class="sc-num"><?= ($i->atraso_medio ?? null) === null ? '—' : $num($i->atraso_medio) . ' dia(s)' ?></td><td>Aceitação (sem devolução)</td><td class="sc-num"><?= $pct($i->aceitacao ?? null) ?></td></tr>
            <tr><td>Preço pago (líquido) em % da referência</td><td class="sc-num"><?= $pct($i->preco_relativo ?? null) ?></td><td>Recebimentos sem divergência com o pedido</td><td class="sc-num"><?= $pct($i->sem_divergencia ?? null) ?></td></tr>
            <tr><td>Avarias na conferência</td><td class="sc-num"><?= (int) ($i->avarias ?? 0) ?></td><td>Notas de atendimento / da entrega</td><td class="sc-num"><?= (int) ($i->notas_atendimento ?? 0) ?> / <?= (int) ($i->notas_conformidade ?? 0) ?></td></tr>
        </tbody>
    </table>
</div>
<?php endforeach ?>
<?php if ($calculos): ?>
    <p class="sc-muted" style="margin:0 0 8px">Entrega = data da conferência do recebimento (ou, sem conferência, a entrada da nota). Recebimento sem previsão de entrega não conta no prazo. Atraso justificado como causado pela empresa conta como no prazo.</p>
<?php endif ?>

<?php if (!empty($r->evolucao)): ?>
<div class="sc-bloco">
    <h3>Evolução do IQF</h3>
    <table class="sc-tab">
        <thead><tr><?php foreach ($r->evolucao as $ev): ?><th class="sc-num"><?= $e(substr($ev->periodo, 5, 2) . '/' . substr($ev->periodo, 2, 2)) ?></th><?php endforeach ?></tr></thead>
        <tbody><tr><?php foreach ($r->evolucao as $ev): $ce = (string) ($ev->classe ?? '') !== '' ? $ev->classe : ((($ev->situacao ?? '') === 'O') ? 'obs.' : ''); ?>
            <td class="sc-num"><?= $num($ev->iqf, 0) ?><br><span class="sc-muted"><?= $e($ce) ?></span></td>
        <?php endforeach ?></tr></tbody>
    </table>
</div>
<?php endif ?>

<div class="sc-bloco">
    <h3>Recebimentos avaliados<?= $totalReceb > count($recebimentos) ? ' (os ' . count($recebimentos) . ' mais recentes de ' . $totalReceb . ')' : '' ?></h3>
    <?php if (!$recebimentos): ?>
        <p class="sc-muted">Nenhum recebimento na janela de cálculo.</p>
    <?php else: ?>
    <table class="sc-tab">
        <thead><tr><th>Pedido</th><th>Categoria</th><th>Previsão</th><th>Entrega</th><th>Prazo</th><th class="sc-num">Recebido</th><th>Divergências</th><th class="sc-num">Preço (% ref.)</th></tr></thead>
        <tbody>
        <?php foreach ($recebimentos as $x):
            $dias = (int) $x->dias_atraso;
            $prazo = !$x->prevista ? 'sem previsão' : ($x->atraso_empresa === 'S' && $dias > 0 ? $dias . ' dia(s), justificado' : ($dias <= 0 ? 'no prazo' : $dias . ' dia(s) de atraso'));
            $div = array_filter([(int) $x->divergentes ? $x->divergentes . ' divergente(s)' : '', (int) $x->fora_pedido ? $x->fora_pedido . ' fora do pedido' : '', (int) $x->avarias ? $x->avarias . ' avaria(s)' : '', $x->completo === 'N' ? 'incompleta' : '']);
        ?>
            <tr>
                <td><?= $e($x->pedido) ?></td><td><?= $e($x->categoria) ?></td><td><?= $data($x->prevista) ?></td><td><?= $data($x->entrega) ?></td>
                <td><?= $e($prazo) ?></td>
                <td class="sc-num"><?= $num($x->qtd_recebida, 2) ?> de <?= $num($x->qtd_pedida, 2) ?></td>
                <td><?= $div ? $e(implode(', ', $div)) : '<span class="sc-muted">nenhuma</span>' ?></td>
                <td class="sc-num"><?= $x->preco_relativo === null ? '—' : $num($x->preco_relativo) . '%' ?></td>
            </tr>
        <?php endforeach ?>
        </tbody>
    </table>
    <?php endif ?>
</div>

<?php if ($ocorrencias !== null): ?>
<div class="sc-bloco">
    <h3>Ocorrências recentes</h3>
    <?php if (!$ocorrencias): ?>
        <p class="sc-muted">Nenhuma ocorrência registrada.</p>
    <?php else: ?>
    <table class="sc-tab">
        <thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th>Situação</th></tr></thead>
        <tbody>
        <?php foreach ($ocorrencias as $o): ?>
            <tr><td><?= $data($o->data) ?></td><td><?= $e($o->tipo_rotulo) ?><?= !empty($o->gravidade_rotulo) ? ' (' . $e($o->gravidade_rotulo) . ')' : '' ?></td>
                <td><?= $e($o->descricao_resumo ?? $o->descricao ?? '') ?></td><td><?= $e($o->situacao_rotulo) ?></td></tr>
        <?php endforeach ?>
        </tbody>
    </table>
    <?php endif ?>
</div>
<?php endif ?>

<?php if ($homologacao): ?>
<div class="sc-bloco">
    <h3>Homologação</h3>
    <p style="margin:0 0 3px"><b><?= $e($homologacao->situacao_rotulo ?? '') ?></b><?= !empty($homologacao->data_situacao) ? ' desde ' . $data($homologacao->data_situacao) : '' ?><?= !empty($homologacao->observacao) ? ' · ' . $e($homologacao->observacao) : '' ?></p>
    <?php if (!empty($homologacao->documentos)): ?>
    <table class="sc-tab">
        <thead><tr><th>Documento</th><th>Validade</th><th>Situação</th></tr></thead>
        <tbody>
        <?php $sit = ['em_dia' => 'em dia', 'vence' => 'vence logo', 'vencido' => 'vencido', 'sem_validade' => 'sem validade']; ?>
        <?php foreach ($homologacao->documentos as $d): ?>
            <tr><td><?= $e($d->documento) ?></td><td><?= $data($d->validade) ?></td><td><?= $e($sit[$d->validade_situacao] ?? '') ?></td></tr>
        <?php endforeach ?>
        </tbody>
    </table>
    <?php endif ?>
    <?php if (!empty($homologacao->pendencias)): ?>
        <div class="sc-alerta">Pendências: <?= $e(implode('; ', array_map(fn($p) => $p->nome . ' (' . $p->motivo . ')', $homologacao->pendencias))) ?></div>
    <?php endif ?>
</div>
<?php endif ?>
