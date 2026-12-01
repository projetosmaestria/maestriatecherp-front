<?php
/*
 * Corpo dos 4 relatórios de PPCP > Operações/Apontamentos (u_relOperacoes do desktop), dentro do modelo
 * includes/relatorio_pdf.php (cabeçalho com logo, filtros e rodapé). Dados de GET /operacoes/relatorio/:tipo.
 * Variáveis: $tipo (operacoes | producao_final | externa_pendente | externa_pagamentos) e $dados (objeto da API).
 */
$q = fn($v, $casas = 3) => rtrim(rtrim(number_format((float) $v, $casas, ',', '.'), '0'), ',') ?: '0';
$moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
$data = fn($v) => !empty($v) && substr((string) $v, 0, 4) > '1900' ? date(strlen((string) $v) > 10 ? 'd/m/Y H:i' : 'd/m/Y', strtotime($v)) : '';
$situacoes = ['NAO INICIADA' => 'Não iniciada', 'EM ANDAMENTO' => 'Em andamento', 'PAUSADA' => 'Pausada', 'FINALIZADO' => 'Finalizada'];
$saldo = fn($o) => $q($o->saldo ?? 0) . (!empty($o->sinal) ? ' (' . $o->sinal . ')' : '');
?>
<?php if ($tipo === 'operacoes'): ?>
    <?php foreach ($dados->ordens as $o): ?>
        <div class="grupo">
            <table class="cab-grupo">
                <tr>
                    <td><strong>Ordem de produção <?= esc($o->producao) ?></strong><?= !empty($o->cod_producao) && (string) $o->cod_producao !== (string) $o->producao ? ' · Prod. ' . esc($o->cod_producao) : '' ?></td>
                    <td>Produto: <strong><?= esc($o->produto) ?> - <?= esc($o->produto_descricao ?? '') ?></strong></td>
                    <td class="direita">Quantidade: <?= $q($o->quantidade) ?> · <?= esc($o->situacao_op) ?> · Data: <?= $data($o->inicio_op) ?></td>
                </tr>
                <?php foreach ($o->pedidos as $p): ?>
                    <tr class="sub"><td>O.S.: <?= esc($p->ordem_servico) ?></td><td>Cliente: <?= esc($p->cliente ?? '') ?><?= !empty($p->contrato) ? ' · Contrato: ' . esc($p->contrato) : '' ?></td><td class="direita"><?= !empty($p->previsao_entrega) ? 'Previsão de entrega: ' . $data($p->previsao_entrega) : '' ?></td></tr>
                <?php endforeach ?>
            </table>
            <table class="lista">
                <thead><tr><th style="width:8%">Operação</th><th style="width:26%">Descrição</th><th style="width:18%">Célula de trabalho</th><th style="width:12%">Início</th><th style="width:12%">Término</th><th class="direita" style="width:8%">Produzido</th><th class="direita" style="width:7%">Perdido</th><th style="width:9%">Situação</th></tr></thead>
                <tbody>
                <?php foreach ($o->operacoes as $op): ?>
                    <tr>
                        <td class="num"><?= esc($op->operacao_codigo) ?></td>
                        <td><?= esc($op->operacao) ?></td>
                        <td><?= esc($op->celula ?? '') ?></td>
                        <td class="num"><?= $data($op->inicio) ?></td>
                        <td class="num"><?= $data($op->termino) ?></td>
                        <td class="num direita"><?= $q($op->produzido) ?></td>
                        <td class="num direita"><?= $q($op->perdido) ?></td>
                        <td><?= esc($situacoes[$op->situacao] ?? $op->situacao) ?></td>
                    </tr>
                    <?php if (!empty($op->lista_entradas) || !empty($op->lista_saidas)): ?>
                        <tr class="movimentos"><td></td><td colspan="7">
                            <?php if (!empty($op->lista_entradas)): ?>
                                <table class="mini"><tr><th colspan="5">Entradas</th></tr><tr><th>ID</th><th>Código de barras</th><th>Fornecedor</th><th>Data</th><th class="direita">Quantidade</th></tr>
                                <?php foreach ($op->lista_entradas as $e): ?>
                                    <tr><td><?= esc($e->id) ?></td><td><?= esc($e->cod_barras_entrada ?? '') ?></td><td><?= esc($e->fornecedor ?? '') ?></td><td><?= $data($e->data) ?></td><td class="direita"><?= $q($e->quantidade) ?></td></tr>
                                <?php endforeach ?></table>
                            <?php endif ?>
                            <?php if (!empty($op->lista_saidas)): ?>
                                <table class="mini"><tr><th colspan="5">Saídas</th></tr><tr><th>ID</th><th>Código de barras</th><th>Data</th><th class="direita">Quantidade</th><th class="direita">Perdido</th></tr>
                                <?php foreach ($op->lista_saidas as $s): ?>
                                    <tr><td><?= esc($s->id) ?></td><td><?= esc($s->cod_barras_apontamento ?? '') ?></td><td><?= $data($s->data) ?></td><td class="direita"><?= $q($s->produzido) ?></td><td class="direita"><?= $q($s->perdido) ?></td></tr>
                                <?php endforeach ?></table>
                            <?php endif ?>
                        </td></tr>
                    <?php endif ?>
                <?php endforeach ?>
                </tbody>
            </table>
            <div class="totais">Total de entradas: <strong><?= $q($o->entradas) ?></strong> · Total de saídas: <strong><?= $q($o->saidas) ?></strong> · Saldo: <strong><?= $saldo($o) ?></strong> · Perdidos: <strong><?= $q($o->perdidos) ?></strong></div>
        </div>
    <?php endforeach ?>
    <?php if (empty($dados->ordens)): ?><p class="vazio">Nenhuma operação encontrada com os filtros aplicados.</p><?php endif ?>
    <div class="resumo">Total de produções: <strong><?= (int) $dados->totais->producoes ?></strong> · Total geral de entradas: <strong><?= $q($dados->totais->entradas) ?></strong> · Total geral de saídas: <strong><?= $q($dados->totais->saidas) ?></strong> · Saldo: <strong><?= $saldo($dados->totais) ?></strong> · Perdidos: <strong><?= $q($dados->totais->perdidos) ?></strong></div>

<?php elseif ($tipo === 'producao_final'): ?>
    <?php foreach ($dados->produtos as $p): ?>
        <div class="grupo">
            <table class="cab-grupo"><tr>
                <td style="width:15%">Produto <strong><?= esc($p->referencia ?: $p->produto) ?></strong></td>
                <td><strong><?= esc($p->descricao ?? '') ?></strong></td>
                <td class="direita">Quantidade: <strong><?= $q($p->quantidade) ?> <?= esc($p->unidade) ?></strong><?= $p->outra_unidade ? ' · ' . esc($p->outra_unidade) : '' ?></td>
            </tr></table>
            <table class="lista">
                <thead><tr><th style="width:14%">Lote</th><th style="width:12%">O.S.</th><th style="width:24%">Colaborador (recurso)</th><th style="width:34%">Operação</th><th class="direita" style="width:16%">Quantidade produzida</th></tr></thead>
                <tbody>
                <?php foreach ($p->operacoes as $op): ?>
                    <tr><td><?= esc($op->lote) ?></td><td class="num"><?= esc($op->producao) ?></td><td><?= esc($op->recurso) ?></td><td><?= esc($op->operacao) ?></td><td class="num direita"><?= $q($op->produzido) ?></td></tr>
                <?php endforeach ?>
                </tbody>
            </table>
            <div class="totais">Operações: <strong><?= count($p->operacoes) ?></strong> · Total: <strong><?= $q($p->produzido) ?></strong></div>
        </div>
    <?php endforeach ?>
    <?php if (empty($dados->produtos)): ?><p class="vazio">Nenhuma produção encerrada no período com os filtros aplicados.</p><?php endif ?>
    <div class="resumo">Total de produtos: <strong><?= (int) $dados->totais->produtos ?></strong></div>

<?php else: $f = $dados->fornecedor; $pagamentos = $tipo === 'externa_pagamentos'; ?>
    <table class="cab-grupo fornecedor">
        <tr><td><strong>Fornecedor: <?= esc($f->codigo_original ?? $f->codigo) ?> - <?= esc($f->razao_social) ?></strong><?= !empty($f->nome_fantasia) && $f->nome_fantasia !== $f->razao_social ? ' (' . esc($f->nome_fantasia) . ')' : '' ?><?= !empty($f->cnpj) ? ' · CNPJ ' . esc($f->cnpj) : '' ?></td></tr>
        <tr class="sub"><td>Telefone: <?= esc($f->telefone ?? '') ?> · Endereço: <?= esc(trim(($f->endereco ?? '') . ', ' . ($f->cidade ?? '') . ' - ' . ($f->estado ?? ''), ' ,-')) ?></td></tr>
        <?php if (!empty($f->observacoes) || !empty($f->observacoes2)): ?><tr class="sub"><td>Observações: <?= esc(trim(($f->observacoes ?? '') . ' ' . ($f->observacoes2 ?? ''))) ?></td></tr><?php endif ?>
    </table>
    <table class="lista">
        <thead><tr>
            <th style="width:9%">Ordem de produção</th><th style="width:25%">Produto / operação</th><th class="direita" style="width:7%">Quantidade</th><th style="width:8%">Situação</th><th style="width:8%">Data início</th>
            <th class="direita" style="width:8%">Entradas</th><th class="direita" style="width:8%">Saídas</th><th class="direita" style="width:8%"><?= $pagamentos ? 'Saldo' : 'Pendente' ?></th><th class="direita" style="width:7%">Perdido</th>
        </tr></thead>
        <tbody>
        <?php foreach ($dados->linhas as $l): ?>
            <tr>
                <td class="num"><?= esc($l->producao) ?></td>
                <td><?= esc($l->produto) ?> - <?= esc($l->produto_descricao ?? '') ?><div class="sub"><?= esc($l->prioridade) ?>. <?= esc($l->operacao) ?><?= !empty($l->celula) ? ' · ' . esc($l->celula) : '' ?> · <?= esc($situacoes[$l->situacao] ?? $l->situacao) ?></div></td>
                <td class="num direita"><?= $q($l->quantidade) ?></td>
                <td><?= esc($l->situacao_op) ?></td>
                <td class="num"><?= $data($l->inicio_op) ?></td>
                <td class="num direita"><?= $q($l->entradas) ?></td>
                <td class="num direita"><?= $q($l->produzido) ?></td>
                <td class="num direita"><?= $pagamentos ? $saldo($l) : $q($l->pendente) ?></td>
                <td class="num direita"><?= $q($l->perdido) ?></td>
            </tr>
            <?php if ($pagamentos && !empty($l->pagamentos)): ?>
                <tr class="movimentos"><td></td><td colspan="8">
                    <table class="mini"><tr><th>Código</th><th>Documento</th><th>Vencimento</th><th class="direita">Valor</th><th>Pagamento</th><th class="direita">Valor pago</th><th>Lote</th><th class="direita">Quantidade</th><th>Competência</th><th>Parcial?</th></tr>
                    <?php foreach ($l->pagamentos as $c): ?>
                        <tr><td><?= esc($c->codigo) ?></td><td><?= esc($c->documento ?? '') ?></td><td><?= $data($c->vencimento) ?></td><td class="direita"><?= $moeda($c->valor) ?></td><td><?= $data($c->pagamento) ?></td><td class="direita"><?= $moeda($c->valor_pago) ?></td><td><?= esc($c->lote_producao ?? '') ?></td><td class="direita"><?= $q($c->produzido) ?></td><td><?= esc($c->competencia ?? '') ?></td><td><?= ($c->parcial ?? 'N') === 'S' ? 'Sim' : 'Não' ?></td></tr>
                    <?php endforeach ?></table>
                </td></tr>
            <?php endif ?>
        <?php endforeach ?>
        <?php if (empty($dados->linhas)): ?><tr><td colspan="9" class="vazio"><?= $pagamentos ? 'Nenhuma operação com movimento deste fornecedor.' : 'Nada pendente com este fornecedor.' ?></td></tr><?php endif ?>
        </tbody>
    </table>
    <div class="resumo">Operações: <strong><?= (int) $dados->totais->operacoes ?></strong> · Entradas: <strong><?= $q($dados->totais->entradas) ?></strong> · Saídas: <strong><?= $q($dados->totais->saidas) ?></strong> ·
        <?= $pagamentos ? 'Saldo: <strong>' . $saldo($dados->totais) . '</strong>' : 'Pendente: <strong>' . $q($dados->totais->pendente) . '</strong>' ?> · Perdidos: <strong><?= $q($dados->totais->perdidos) ?></strong>
        <?php if ($pagamentos): ?> · Total: <strong><?= $moeda($dados->totais->valor) ?></strong> · Pago: <strong><?= $moeda($dados->totais->pago) ?></strong><?php endif ?></div>
<?php endif ?>
