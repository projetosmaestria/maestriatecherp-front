<?php
/*
 * Corpo do Relatório de oportunidades (Oportunidades::relatorio(), dentro do modelo includes/relatorio_pdf.php).
 * Variáveis: $grupos (nome do grupo => oportunidades; '' sem agrupar), $agrupar, $rotuloGrupo, $exibir (produtos,
 * servicos, pedidos), $totais, $quantidade e $f (formatadores do controller: cliente, data, probabilidade, cor, texto).
 */
$moeda = fn($v) => number_format((float) $v, 2, ',', '.');
$qtde = fn($v) => rtrim(rtrim(number_format((float) $v, 5, ',', '.'), '0'), ',');
$colunas = 9;
?>
<?php if (!$quantidade): ?>
    <p style="text-align:center; padding: 16px">Nenhuma oportunidade encontrada com os filtros aplicados.</p>
<?php endif ?>
<?php foreach ($grupos as $nomeGrupo => $lista): ?>
    <?php if ($agrupar !== ''): ?>
        <div class="grupo"><?= esc($rotuloGrupo) ?>: <?= esc($nomeGrupo) ?> (<?= count($lista) ?>)</div>
    <?php endif ?>
    <?php foreach (array_chunk($lista, 80) as $bloco): ?>
    <table class="lista">
        <thead>
            <tr>
                <th style="width: 5%">Cód.</th>
                <th style="width: 25%">Oportunidade / cliente</th>
                <th style="width: 15%">Estratégia / fase</th>
                <th style="width: 10%">Status</th>
                <th style="width: 6%">Prob.</th>
                <th style="width: 13%">Colaborador / responsável</th>
                <th style="width: 9%">Início / término</th>
                <th style="width: 10%" class="direita">Total (R$)</th>
                <th style="width: 7%">Situação</th>
            </tr>
        </thead>
        <tbody>
        <?php foreach ($bloco as $r): ?>
            <tr>
                <td class="num"><?= (int) $r->codigo ?></td>
                <td><?= esc($f['texto']((string) ($r->descricao ?? ''))) ?><div class="sub"><?= esc($f['cliente']($r)) ?><?= !empty($r->cliente_cidade) ? ' · ' . esc(trim($r->cliente_cidade . '/' . ($r->cliente_uf ?? ''), '/')) : '' ?></div></td>
                <td><?= esc(trim((string) ($r->fase_nome ?? '')) ?: '—') ?><div class="sub"><?= esc((string) ($r->estrategia_nome ?? '')) ?></div></td>
                <td><?php if (!empty($r->status_nome)): ?><span class="selo" style="border-color: <?= esc($f['cor']($r->status_cor ?? null), 'attr') ?>"><?= esc($r->status_nome) ?></span><?php endif ?></td>
                <td><?= esc($f['probabilidade']((string) ($r->probabilidade ?? ''))) ?></td>
                <td><?= esc(trim((string) ($r->colaborador_nome ?? ''))) ?><?php if (!empty($r->responsavel_nome)): ?><div class="sub">Resp.: <?= esc(trim($r->responsavel_nome)) ?></div><?php endif ?></td>
                <td class="num"><?= esc($f['data']($r->data_inicio ?? null)) ?><div class="sub"><?= esc($f['data']($r->data_termino ?? null)) ?></div></td>
                <td class="num direita"><?= $moeda($r->total ?? 0) ?></td>
                <td><?= ($r->encerrada ?? 'N') === 'S' ? 'Encerrada' : 'Aberta' ?></td>
            </tr>
            <?php
            $temProdutos = $exibir['produtos'] && !empty($r->produtos);
            $temServicos = $exibir['servicos'] && !empty($r->servicos);
            $temPedidos = $exibir['pedidos'] && !empty($r->pedidos);
            ?>
            <?php if ($temProdutos || $temServicos || $temPedidos): ?>
            <tr class="itens">
                <td></td>
                <td colspan="<?= $colunas - 1 ?>">
                    <?php if ($temProdutos): ?>
                        <div class="rotulo-itens">Produtos</div>
                        <table class="sub">
                            <tr><th style="width: 8%">Código</th><th>Descrição</th><th style="width: 6%">Unid.</th><th style="width: 10%" class="direita">Quantidade</th><th style="width: 12%" class="direita">Unitário</th><th style="width: 10%" class="direita">Desconto</th><th style="width: 12%" class="direita">Total</th></tr>
                            <?php foreach ($r->produtos as $p): ?>
                                <tr><td><?= (int) $p->produto ?></td><td><?= esc((string) ($p->descricao ?? '')) ?></td><td><?= esc((string) ($p->unidade ?? '')) ?></td><td class="direita"><?= $qtde($p->quantidade) ?></td><td class="direita"><?= $moeda($p->valor_unitario) ?></td><td class="direita"><?= $moeda($p->valor_desconto) ?></td><td class="direita"><?= $moeda($p->total) ?></td></tr>
                            <?php endforeach ?>
                        </table>
                    <?php endif ?>
                    <?php if ($temServicos): ?>
                        <div class="rotulo-itens">Serviços</div>
                        <table class="sub">
                            <tr><th style="width: 8%">Código</th><th>Descrição</th><th style="width: 12%" class="direita">Valor</th><th style="width: 10%" class="direita">Desconto</th><th style="width: 12%" class="direita">Total</th></tr>
                            <?php foreach ($r->servicos as $s): ?>
                                <tr><td><?= (int) $s->servico ?></td><td><?= esc((string) ($s->descricao ?? '')) ?></td><td class="direita"><?= $moeda($s->valor_unitario) ?></td><td class="direita"><?= $moeda($s->valor_desconto) ?></td><td class="direita"><?= $moeda($s->total) ?></td></tr>
                            <?php endforeach ?>
                        </table>
                    <?php endif ?>
                    <?php if ($temPedidos): ?>
                        <div class="rotulo-itens">Pedidos gerados</div>
                        <table class="sub">
                            <tr><th style="width: 10%">Número</th><th style="width: 14%">Tipo</th><th style="width: 12%">Cadastro</th><th>Situação</th><th style="width: 12%" class="direita">Total</th></tr>
                            <?php foreach ($r->pedidos as $p): ?>
                                <tr><td><?= (int) $p->codigo ?></td><td><?= esc((string) $p->tipo_texto) ?></td><td><?= esc($f['data']($p->data_cadastro ?? null)) ?></td><td><?= esc((string) ($p->situacao_texto ?? '')) ?></td><td class="direita"><?= $moeda($p->total) ?></td></tr>
                            <?php endforeach ?>
                        </table>
                    <?php endif ?>
                </td>
            </tr>
            <?php endif ?>
        <?php endforeach ?>
        </tbody>
    </table>
    <?php endforeach ?>
    <?php if ($agrupar !== ''): ?>
        <table class="lista"><tr class="subtotal">
            <td style="width: 83%">Subtotal de <?= esc($nomeGrupo) ?>: <?= count($lista) ?> <?= count($lista) === 1 ? 'oportunidade' : 'oportunidades' ?></td>
            <td style="width: 10%" class="num direita"><?= $moeda(array_sum(array_map(fn($r) => (float) ($r->total ?? 0), $lista))) ?></td>
            <td style="width: 7%"></td>
        </tr></table>
    <?php endif ?>
<?php endforeach ?>
<?php if ($quantidade): ?>
    <div class="geral">
        Total geral: <?= number_format($quantidade, 0, ',', '.') ?> <?= $quantidade === 1 ? 'oportunidade' : 'oportunidades' ?>
        · Produtos R$ <?= $moeda($totais->produtos ?? 0) ?> · Serviços R$ <?= $moeda($totais->servicos ?? 0) ?> · Total R$ <?= $moeda($totais->total ?? 0) ?>
    </div>
<?php endif ?>
