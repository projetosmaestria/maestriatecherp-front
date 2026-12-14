<?php
/*
 * Corpo do Relatório de leads (Leads::relatorio(), dentro do modelo includes/relatorio_pdf.php).
 * Variáveis: $grupos (nome do grupo => leads; '' sem agrupar), $agrupar, $rotuloGrupo, $exibir (notas, historico,
 * tarefas, compromissos, indicacoes; todos falsos no tipo simples), $quantidade e $f (formatadores do controller: data, dataHora,
 * probabilidade, cor).
 */
$colunas = 8;
$texto = fn($v) => trim((string) ($v ?? ''));
?>
<?php if (!$quantidade): ?>
    <p style="text-align:center; padding: 16px">Nenhum lead encontrado com os filtros aplicados.</p>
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
                <th style="width: 22%">Lead / contato</th>
                <th style="width: 13%">Evento / mídia</th>
                <th style="width: 15%">Estratégia / fase</th>
                <th style="width: 10%">Situação</th>
                <th style="width: 6%">Prob.</th>
                <th style="width: 17%">Vendedor / operador / captador</th>
                <th style="width: 12%">Cadastro / vencimento</th>
            </tr>
        </thead>
        <tbody>
        <?php foreach ($bloco as $r): ?>
            <?php
            $contato = implode(' · ', array_filter([$texto($r->telefone ?? ''), $texto($r->email ?? '')]));
            $local = trim($texto($r->cidade ?? '') . '/' . $texto($r->uf ?? ''), '/');
            $pessoas = array_filter(['Op.: ' . $texto($r->operador ?? ''), 'Capt.: ' . $texto($r->captador ?? '')], fn($p) => !preg_match('/: $/', $p));
            ?>
            <tr>
                <td class="num"><?= (int) $r->codigo ?></td>
                <td>
                    <?= esc($texto($r->nome ?? '')) ?><?= !empty($r->convertido) ? ' <span class="selo">(convertido)</span>' : '' ?>
                    <?php if ($contato !== ''): ?><div class="sub"><?= esc($contato) ?></div><?php endif ?>
                    <?php if ($local !== '' || $texto($r->cpf_cnpj ?? '') !== ''): ?><div class="sub"><?= esc(implode(' · ', array_filter([$texto($r->cpf_cnpj ?? ''), $local]))) ?></div><?php endif ?>
                    <?php if ($texto($r->indicado_por ?? '') !== ''): ?><div class="sub">Indicado por <?= esc($texto($r->indicado_por)) ?></div><?php endif ?>
                </td>
                <td><?= esc($texto($r->evento ?? '') ?: '—') ?><div class="sub"><?= esc($texto($r->midia ?? '')) ?></div></td>
                <td><?= esc($texto($r->fase ?? '') ?: '—') ?><div class="sub"><?= esc($texto($r->estrategia ?? '')) ?></div></td>
                <td><?php if ($texto($r->situacao ?? '') !== ''): ?><span class="selo" style="border-color: <?= esc($f['cor']($r->situacao_cor ?? null), 'attr') ?>"><?= esc($r->situacao) ?></span><?php endif ?></td>
                <td><?= esc($f['probabilidade']((string) ($r->probabilidade ?? ''))) ?></td>
                <td><?= esc($texto($r->vendedor ?? '')) ?><?php if ($pessoas): ?><div class="sub"><?= esc(implode(' · ', $pessoas)) ?></div><?php endif ?></td>
                <td class="num"><?= esc($f['data']($r->data_cadastro ?? null)) ?><div class="sub"><?= esc($f['data']($r->vencimento ?? null)) ?><?= !empty($r->vencido) && empty($r->convertido) ? ' (vencido)' : '' ?></div></td>
            </tr>
            <?php
            $notas = $exibir['notas'] ? ($r->notas ?? []) : [];
            $historico = $exibir['historico'] ? ($r->historico ?? []) : [];
            $tarefas = $exibir['tarefas'] ? ($r->tarefas ?? []) : [];
            $compromissos = !empty($exibir['compromissos']) ? ($r->compromissos ?? []) : [];
            $indicacoes = $exibir['indicacoes'] ? ($r->indicacoes ?? []) : [];
            ?>
            <?php if ($notas || $historico || $tarefas || $compromissos || $indicacoes): ?>
            <tr class="itens">
                <td></td>
                <td colspan="<?= $colunas - 1 ?>">
                    <?php if ($notas): ?>
                        <div class="rotulo-itens">Notas</div>
                        <table class="sub">
                            <tr><th style="width: 12%">Data</th><th style="width: 14%">Usuário</th><th>Nota</th></tr>
                            <?php foreach ($notas as $n): ?>
                                <tr><td><?= esc(trim($f['data']($n->data ?? null) . ' ' . ($n->hora ?? ''))) ?></td><td><?= esc($texto($n->usuario ?? '')) ?></td><td><?= nl2br(esc($texto($n->mensagem ?? ''))) ?><?= ($n->contato_telefonico ?? 'N') === 'S' ? ' <span class="selo">(contato telefônico)</span>' : '' ?></td></tr>
                            <?php endforeach ?>
                        </table>
                    <?php endif ?>
                    <?php if ($historico): ?>
                        <div class="rotulo-itens">Histórico de situação</div>
                        <table class="sub">
                            <tr><th style="width: 12%">Data</th><th style="width: 14%">Usuário</th><th>O que mudou</th></tr>
                            <?php foreach ($historico as $h): ?>
                                <tr><td><?= esc(trim($f['data']($h->data ?? null) . ' ' . ($h->hora ?? ''))) ?></td><td><?= esc($texto($h->usuario ?? '')) ?></td><td><?= nl2br(esc($texto($h->mensagem ?? ''))) ?></td></tr>
                            <?php endforeach ?>
                        </table>
                    <?php endif ?>
                    <?php if ($tarefas): ?>
                        <div class="rotulo-itens">Tarefas</div>
                        <table class="sub">
                            <tr><th>Tarefa</th><th style="width: 16%">Responsável</th><th style="width: 10%">Prazo</th><th style="width: 12%">Situação</th></tr>
                            <?php foreach ($tarefas as $t): ?>
                                <tr><td><?= esc($texto($t->titulo ?? '')) ?><?= !empty($t->antiga) ? ' <span class="selo">(SAX desktop)</span>' : '' ?></td><td><?= esc($texto($t->responsavel ?? '')) ?></td><td><?= esc($f['data']($t->prazo ?? null)) ?></td><td><?= esc($texto($t->situacao_nome ?? '')) ?></td></tr>
                            <?php endforeach ?>
                        </table>
                    <?php endif ?>
                    <?php if ($compromissos): ?>
                        <div class="rotulo-itens">Compromissos</div>
                        <table class="sub">
                            <tr><th style="width: 16%">Início</th><th>Assunto</th><th style="width: 16%">Responsável</th><th style="width: 20%">Local</th></tr>
                            <?php foreach ($compromissos as $c): ?>
                                <tr><td><?= esc($f['dataHora'](str_replace('T', ' ', (string) ($c->inicio ?? '')))) ?></td><td><?= esc($texto($c->assunto ?? '')) ?></td><td><?= esc($texto($c->responsavel_nome ?? '')) ?></td><td><?= esc($texto($c->local ?? '')) ?></td></tr>
                            <?php endforeach ?>
                        </table>
                    <?php endif ?>
                    <?php if ($indicacoes): ?>
                        <div class="rotulo-itens">Indicações</div>
                        <table class="sub">
                            <tr><th style="width: 8%">Código</th><th>Lead indicado</th><th style="width: 25%">E-mail</th><th style="width: 12%">Cadastro</th></tr>
                            <?php foreach ($indicacoes as $i): ?>
                                <tr><td><?= (int) $i->codigo ?></td><td><?= esc($texto($i->nome ?? '')) ?></td><td><?= esc($texto($i->email ?? '')) ?></td><td><?= esc($f['data']($i->data_cadastro ?? null)) ?></td></tr>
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
            <td>Subtotal de <?= esc($nomeGrupo) ?>: <?= count($lista) ?> <?= count($lista) === 1 ? 'lead' : 'leads' ?></td>
        </tr></table>
    <?php endif ?>
<?php endforeach ?>
<?php if ($quantidade): ?>
    <div class="geral">Total geral: <?= number_format($quantidade, 0, ',', '.') ?> <?= $quantidade === 1 ? 'lead' : 'leads' ?></div>
<?php endif ?>
