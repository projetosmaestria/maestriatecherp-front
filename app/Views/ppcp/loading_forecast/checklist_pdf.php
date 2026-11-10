<?php
/**
 * Corpo do checklist de carregamento (PDF no modelo includes/relatorio_pdf.php, um pedido por página):
 * cabeçalho do pedido, itens carregáveis e insumos com caixa de conferência, observações e assinaturas.
 * $pedidos: GET /previsao_carregamento/checklist (data); $situacoes: código => texto.
 */
$dataBr = fn($v) => !empty($v) && substr((string) $v, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
$qtd = fn($v) => rtrim(rtrim(number_format((float) $v, 3, ',', '.'), '0'), ',');
$feito = fn($v) => $dataBr($v) !== '' ? '<span class="ck-ok">&#10003; ' . esc($dataBr($v)) . '</span>' : '<span class="ck-pend">Pendente</span>';
$cores = ['carregado' => '#0069d9', 'concluido' => '#15803d', 'aguardando' => '#b45309', 'pendente' => '#b42318'];
?>
<?php foreach ($pedidos as $p): ?>
    <div class="ck-pedido">
        <table class="ck-cab">
            <tr>
                <td colspan="2"><span class="ck-rot">Cliente</span><span class="ck-val"><?= esc(trim((string) $p->cliente_nome)) ?></span><?= !empty($p->cliente_apelido) && trim((string) $p->cliente_apelido) !== trim((string) $p->cliente_nome) ? '<br><span class="sub">' . esc($p->cliente_apelido) . '</span>' : '' ?></td>
                <td><span class="ck-rot">Dealer / marca</span><span class="ck-val"><?= esc($p->dealer ?? '—') ?></span></td>
                <td><span class="ck-rot">Pedido</span><span class="ck-val"><?= esc($p->pedido_numero) ?></span><?= (string) $p->pedido_numero !== (string) $p->pedido ? '<br><span class="sub">Código ' . esc($p->pedido) . '</span>' : '' ?></td>
            </tr>
            <tr>
                <td><span class="ck-rot">Cidade / UF</span><span class="ck-val"><?= esc(trim(($p->cidade ?? '') . (!empty($p->uf) ? ' / ' . $p->uf : ''), ' /') ?: '—') ?></span></td>
                <td><span class="ck-rot">Região</span><span class="ck-val"><?= esc($p->regiao ?? '—') ?></span></td>
                <td><span class="ck-rot">Data do pedido</span><span class="ck-val"><?= esc($dataBr($p->data_pedido ?? '') ?: '—') ?></span></td>
                <td><span class="ck-rot">Empresa</span><span class="ck-val"><?= esc($p->empresa ?? '—') ?></span></td>
            </tr>
            <tr>
                <td><span class="ck-rot">Projeto</span><span class="ck-val"><?= esc($p->projeto ?? 'Sem projeto') ?></span></td>
                <td><span class="ck-rot">Visita técnica (VT)</span><span class="ck-val"><?= $feito($p->data_vt ?? '') ?></span></td>
                <td><span class="ck-rot">Survey</span><span class="ck-val"><?= $feito($p->data_survey ?? '') ?></span></td>
                <td><span class="ck-rot">Projeto concluído</span><span class="ck-val"><?= $feito($p->data_projeto ?? '') ?></span></td>
            </tr>
        </table>

        <div class="ck-titulo">Itens carregáveis <small>· <?= count($p->itens) ?> <?= count($p->itens) === 1 ? 'item' : 'itens' ?></small></div>
        <table class="ck-lista">
            <thead>
                <tr>
                    <th style="width:4%">OK</th><th style="width:5%">Item</th><th style="width:8%">Código</th><th style="width:11%">Tipo</th>
                    <th>Descrição</th><th style="width:5%">UM</th><th style="width:7%" class="num">Qtd.</th>
                    <th style="width:9%">Programada</th><th style="width:11%">Situação</th><th style="width:16%">Observações</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($p->itens as $i): ?>
                    <tr>
                        <td><span class="ck-caixa"></span></td>
                        <td><?= esc($i->sequencia) ?></td>
                        <td><?= esc($i->produto) ?></td>
                        <td><?= esc($i->tipo ?? '') ?></td>
                        <td><?= esc($i->descricao ?? '') ?><?= !empty($i->complemento) ? '<br><span class="sub">' . esc($i->complemento) . '</span>' : '' ?><?= !empty($i->ops_lista) ? '<br><span class="sub">OP ' . esc($i->ops_lista) . '</span>' : '' ?></td>
                        <td><?= esc($i->unidade ?? '') ?></td>
                        <td class="num"><?= esc($qtd($i->quantidade)) ?></td>
                        <td><?= esc($dataBr($i->data_programada ?? '')) ?></td>
                        <td><span class="ck-selo" style="color: <?= $cores[$i->situacao] ?? '#374151' ?>"><?= esc($situacoes[$i->situacao] ?? '') ?></span></td>
                        <td><div class="ck-obs"></div></td>
                    </tr>
                <?php endforeach ?>
            </tbody>
        </table>

        <div class="ck-titulo">Insumos <small>· <?= count($p->insumos) ?> <?= count($p->insumos) === 1 ? 'insumo empenhado' : 'insumos empenhados' ?> nas ordens de produção do pedido</small></div>
        <?php if ($p->insumos): ?>
            <table class="ck-lista">
                <thead>
                    <tr><th style="width:4%">OK</th><th style="width:5%">Nº</th><th style="width:9%">Código</th><th>Descrição</th><th style="width:6%">UM</th><th style="width:9%" class="num">Qtd.</th><th style="width:22%">Observações</th></tr>
                </thead>
                <tbody>
                    <?php foreach ($p->insumos as $n => $x): ?>
                        <tr>
                            <td><span class="ck-caixa"></span></td>
                            <td><?= $n + 1 ?></td>
                            <td><?= esc($x->produto) ?></td>
                            <td><?= esc($x->descricao ?? '') ?></td>
                            <td><?= esc($x->unidade ?? '') ?></td>
                            <td class="num"><?= esc($qtd($x->quantidade)) ?></td>
                            <td><div class="ck-obs"></div></td>
                        </tr>
                    <?php endforeach ?>
                </tbody>
            </table>
        <?php else: ?>
            <p class="sub">Nenhum insumo empenhado nas ordens de produção deste pedido.</p>
        <?php endif ?>

        <div class="ck-data"><strong>Data do carregamento:</strong> ____ / ____ / ________ &nbsp;&nbsp; <strong>Veículo / placa:</strong> ______________________</div>
        <table class="ck-assinaturas">
            <tr>
                <td><div class="linha">Responsável pelo carregamento</div></td>
                <td><div class="linha">Motorista / transportador</div></td>
                <td><div class="linha">Conferente (origem)</div></td>
                <td><div class="linha">Conferente (destino)</div></td>
            </tr>
        </table>
    </div>
<?php endforeach ?>
