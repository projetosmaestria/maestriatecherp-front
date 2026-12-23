<?php
/**
 * Corpo do relatório da ordem de produção (dentro do modelo includes/relatorio_pdf.php), como o
 * relatorioModeloOrdemDeProducao do SAX desktop: dados da ordem, componentes, características, roteiro de operações com o
 * código de barras de cada uma, imagens (o PDF anexado é só citado) e o quadro de fechamento para preencher à mão.
 * Variáveis: $op (GET /ordens_producao/:id/relatorio), $situacoes, $barras (fn(texto) => HTML do código de barras).
 */
$q = fn($v) => rtrim(rtrim(number_format((float) $v, 3, ',', '.'), '0'), ',');
$dh = fn($v) => !empty($v) ? date('d/m/Y H:i', strtotime($v)) : '—';
$situacao = ($situacoes[$op->situacao_calc ?? 'A'] ?? '') . (($op->atrasada ?? 'N') === 'S' ? ' (atrasada)' : '') . (($op->urgente ?? 'N') === 'S' ? ' · URGENTE' : '');
?>
<div class="op-bloco">
    <table style="width:100%"><tr>
        <td style="width:62%;vertical-align:top">
            <table class="op-dados">
                <tr><td class="rot">Produto</td><td><strong><?= esc($op->produto_descricao ?? '') ?></strong><br>Cód. <?= esc($op->produto) ?><?= !empty($op->referencia) ? ' · Ref. ' . esc($op->referencia) : '' ?><?= !empty($op->num_fabricante) ? ' · ' . esc($op->num_fabricante) : '' ?></td></tr>
                <tr><td class="rot">Quantidade a produzir</td><td><strong><?= $q($op->quantidade) ?> <?= esc($op->unidade ?? '') ?></strong></td></tr>
                <tr><td class="rot">Situação</td><td><?= esc($situacao) ?></td></tr>
                <tr><td class="rot">Previsão</td><td><?= $dh($op->inicio ?? '') ?> a <?= $dh($op->previsao ?? '') ?><?= ($op->situacao ?? 'A') === 'E' ? ' · término ' . $dh($op->termino ?? '') : '' ?></td></tr>
                <tr><td class="rot">Empresa</td><td><?= esc(($op->empresa_dados->razao_social ?? '') ?: ($op->empresa ?? '')) ?></td></tr>
                <tr><td class="rot">Responsável</td><td><?= esc($op->responsavel_nome ?? '') ?></td></tr>
                <?php if (!empty($op->lote) || !empty($op->lote_producao)): ?>
                    <tr><td class="rot">Lote</td><td><?= esc($op->lote ?? '') ?><?= !empty($op->lote_producao) ? ' · lote de produção ' . esc($op->lote_producao) : '' ?></td></tr>
                <?php endif ?>
                <?php if (!empty($op->setor_acabado_nome)): ?>
                    <tr><td class="rot">Setor do produto acabado</td><td><?= esc($op->setor_acabado_nome) ?></td></tr>
                <?php endif ?>
            </table>
        </td>
        <td style="width:38%;vertical-align:top;text-align:center">
            <div style="font-size:7pt;color:#6c757d">ORDEM DE PRODUÇÃO</div>
            <div style="font-size:18pt;font-weight:bold;color:#3d5170"><?= esc($op->codigo) ?></div>
            <?= ($barras)(str_pad((string) $op->codigo, 6, '0', STR_PAD_LEFT)) ?>
            <div class="barras-texto"><?= esc(str_pad((string) $op->codigo, 6, '0', STR_PAD_LEFT)) ?></div>
        </td>
    </tr></table>
    <?php if (!empty($op->observacoes)): ?>
        <p style="margin:4px 0 0;font-size:7.5pt"><strong>Observações:</strong> <?= nl2br(esc($op->observacoes)) ?></p>
    <?php endif ?>
    <?php if (!empty($op->pedidos)): ?>
        <p style="margin:4px 0 0;font-size:7.5pt"><strong>Pedidos de origem:</strong>
            <?= esc(implode('; ', array_map(fn($p) => 'Pedido ' . ($p->numero ?: $p->pedido) . ' - ' . ($p->cliente_nome ?? '') . ($p->quantidade !== null ? ' (' . $q($p->quantidade) . ')' : ''), $op->pedidos))) ?></p>
    <?php endif ?>
</div>

<div class="op-bloco">
    <h3>Componentes</h3>
    <?php if (empty($op->componentes)): ?>
        <p style="font-size:7.5pt;color:#6c757d">Esta ordem não tem componentes.</p>
    <?php else: ?>
        <table class="op-tabela">
            <thead><tr><th style="width:10%">Código</th><th>Descrição</th><th style="width:16%">Setor</th><th class="num" style="width:12%">Quantidade</th><th style="width:7%">Unid.</th><th class="num" style="width:11%">Utilizado</th><th class="num" style="width:10%">Perdido</th></tr></thead>
            <tbody>
                <?php foreach ($op->componentes as $c): ?>
                    <tr>
                        <td><?= esc($c->produto) ?></td>
                        <td><?= esc($c->descricao ?? '') ?><?= !empty($c->lote) ? ' · lote ' . esc($c->lote) : '' ?></td>
                        <td><?= esc($c->setor_nome ?? '') ?></td>
                        <td class="num"><?= $q($c->previsto) ?></td>
                        <td><?= esc($c->unidade ?? '') ?></td>
                        <td class="num"><?= (float) $c->utilizado ? $q($c->utilizado) : '' ?></td>
                        <td class="num"><?= (float) $c->perdido ? $q($c->perdido) : '' ?></td>
                    </tr>
                <?php endforeach ?>
            </tbody>
        </table>
    <?php endif ?>
</div>

<?php if (!empty($op->caracteristicas)): ?>
<div class="op-bloco">
    <h3>Características</h3>
    <table class="op-tabela">
        <tbody>
            <?php foreach (array_chunk($op->caracteristicas, 3) as $grupo): ?>
                <tr>
                    <?php foreach (array_pad($grupo, 3, null) as $c): ?>
                        <?php $valor = $c === null ? '' : (($c->tipo ?? '') === 'TEXTO' ? (string) $c->valor : rtrim(rtrim(number_format((float) $c->valor, 7, ',', '.'), '0'), ',')); ?>
                        <td style="width:33%"><?php if ($c !== null): ?><span style="color:#6c757d"><?= esc($c->descricao) ?>:</span> <strong><?= esc(trim($valor . ' ' . ($c->unidade ?? ''))) ?></strong><?php endif ?></td>
                    <?php endforeach ?>
                </tr>
            <?php endforeach ?>
        </tbody>
    </table>
</div>
<?php endif ?>

<div class="op-bloco">
    <h3>Roteiro de operações</h3>
    <?php if (empty($op->operacoes)): ?>
        <p style="font-size:7.5pt;color:#6c757d">Esta ordem não tem operações.</p>
    <?php else: ?>
        <table class="op-tabela">
            <thead><tr><th style="width:5%">Seq.</th><th>Operação</th><th style="width:10%">Tempo previsto</th><th style="width:29%;text-align:center">Código de barras</th><th style="width:13%">Início real</th><th style="width:13%">Fim real</th></tr></thead>
            <tbody>
                <?php foreach ($op->operacoes as $o): ?>
                    <tr>
                        <td><?= esc($o->sequencia) ?></td>
                        <td><strong><?= esc($o->descricao) ?></strong><br><span style="color:#6c757d"><?= esc(implode(' · ', array_filter([$o->recurso ?? '', !empty($o->celula) ? 'Célula ' . $o->celula : '']))) ?></span></td>
                        <td><?= esc($o->tempo_previsto ?? '') ?></td>
                        <td style="text-align:center"><?php if (!empty($o->cod_barras)): ?><?= ($barras)($o->cod_barras) ?><div class="barras-texto"><?= esc($o->cod_barras) ?></div><?php endif ?></td>
                        <td style="border-left:1px solid #e3e7ec"></td>
                        <td style="border-left:1px solid #e3e7ec"></td>
                    </tr>
                <?php endforeach ?>
            </tbody>
        </table>
    <?php endif ?>
</div>

<?php
$imagens = array_values(array_filter($op->imagens ?? [], fn($i) => !empty($i->imagem)));
$soCitadas = array_values(array_filter($op->imagens ?? [], fn($i) => empty($i->imagem)));
?>
<?php if ($imagens || $soCitadas): ?>
<div class="op-bloco">
    <h3>Imagens</h3>
    <?php foreach (array_chunk($imagens, 2) as $par): ?>
        <table style="width:100%;page-break-inside:avoid"><tr>
            <?php foreach (array_pad($par, 2, null) as $i): ?>
                <td style="width:50%;text-align:center;vertical-align:top;padding:4px">
                    <?php if ($i !== null): ?>
                        <img src="<?= esc($i->imagem, 'attr') ?>" alt="" style="max-width:250pt;max-height:200pt">
                        <div style="font-size:7pt;color:#6c757d"><?= esc($i->descricao ?: 'Imagem ' . $i->seq) ?></div>
                    <?php endif ?>
                </td>
            <?php endforeach ?>
        </tr></table>
    <?php endforeach ?>
    <?php if ($soCitadas): ?>
        <p style="margin:4px 0 0;font-size:7.5pt"><strong>Arquivos anexados na ordem (ver no Maestria ERP):</strong>
            <?= esc(implode('; ', array_map(fn($i) => ($i->descricao ?: 'Item ' . $i->seq) . ($i->tipo === 'PDF' ? ' (PDF)' : ''), $soCitadas))) ?></p>
    <?php endif ?>
</div>
<?php endif ?>

<div class="op-bloco" style="page-break-inside:avoid">
    <h3>Fechamento da produção</h3>
    <table class="op-preencher" style="width:100%;border-collapse:collapse">
        <tr><td style="width:25%">Quantidade produzida</td><td style="width:25%">Quantidade perdida</td><td style="width:25%">Perda do produto</td><td style="width:25%">Perda total do processo</td></tr>
        <tr><td colspan="2">Amostras para o controle de qualidade</td><td colspan="2">Observações</td></tr>
    </table>
    <table style="width:100%;margin-top:28pt"><tr>
        <td style="width:30%"><div class="assinatura">Responsável pela produção</div></td><td style="width:5%"></td>
        <td style="width:30%"><div class="assinatura">Controle de qualidade</div></td><td style="width:5%"></td>
        <td style="width:30%"><div class="assinatura">Data</div></td>
    </tr></table>
</div>
