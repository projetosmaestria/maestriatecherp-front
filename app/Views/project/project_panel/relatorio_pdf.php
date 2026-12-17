<?php
/*
 * Corpo do "Relatório do projeto" em PDF (Projetos > Consultas > Painel do projeto > Exportar), montado por
 * App\Controllers\Project\ProjectPanel::exportar() e encaixado no modelo includes/relatorio_pdf.php (cabeçalho com
 * logo e dados da empresa, filtros, rodapé e numeração). Depois do marcador <!--estilos--> vem o CSS deste corpo.
 * Variáveis: $a (GET /projeto/:id/analise), $blocos (indicadores já formatados), $secoes (cada seção com todos os
 * registros, { bloqueado, mensagem } sem permissão ou { erro }), $titulos, $previsto e $avisos.
 */
use App\Controllers\Project\ProjectPanel as P;

$p = $a->projeto;
$z = $p->prazos ?? (object) [];
$pz = $a->andamento->prazo ?? (object) [];
$vazio = fn($v) => $v === null || $v === '';
$moeda = fn($v) => P::moeda($v);
$data = fn($v) => P::data($v);
$pessoa = fn($x) => $x ? trim((string) (($x->fantasia ?? '') !== '' ? $x->fantasia : ($x->nome ?? $x->descricao ?? ''))) : '';
$sub = fn($t) => $t !== '' && $t !== null ? '<div class="sub">' . esc($t) . '</div>' : '';
// Cor do status gravada pelo desktop (TColor do Delphi, inteiro BGR) em #rrggbb
$cor = function ($c) {
    if ($c === null || $c === '') return null;
    $v = (int) $c;
    return sprintf('#%02x%02x%02x', $v & 0xff, ($v >> 8) & 0xff, ($v >> 16) & 0xff);
};
$corTexto = function ($hex) {
    $h = ltrim((string) $hex, '#');
    if (strlen($h) !== 6) return '#111827';
    return (hexdec(substr($h, 0, 2)) * 299 + hexdec(substr($h, 2, 2)) * 587 + hexdec(substr($h, 4, 2)) * 114) / 1000 > 150 ? '#111827' : '#ffffff';
};
$semPermissao = fn($mensagem, $texto) => '<div class="bloqueio"><strong>' . esc($texto) . '</strong><div class="sub">Para liberar: ' . esc(P::caminho($mensagem)) . '</div></div>';

// Selos da faixa
$selos = [];
$corStatus = $cor($p->status->cor ?? null);
$selos[] = !empty($p->status)
    ? '<span class="selo" style="background:' . esc($corStatus ?: '#e5e7eb', 'attr') . ';color:' . $corTexto($corStatus ?: '#e5e7eb') . '">' . esc($p->status->nome ?? ('Status ' . $p->status->codigo)) . '</span>'
    : '<span class="selo selo-aviso">Sem status</span>';
if (($pz->situacao ?? '') === 'atrasado' || !empty($z->atrasado)) $selos[] = '<span class="selo selo-alerta">Atrasado ' . esc(P::plural($pz->dias_atraso ?? $z->dias_atraso ?? 0, 'dia', 'dias')) . '</span>';
elseif (($pz->situacao ?? '') === 'concluido') $selos[] = '<span class="selo selo-ok">Concluído</span>';
elseif (($pz->situacao ?? '') === 'nao_iniciado') $selos[] = '<span class="selo selo-aviso">Não iniciado</span>';
if (($p->ativo ?? 'S') === 'N') $selos[] = '<span class="selo selo-aviso">Inativo</span>';

$periodo = fn($x, $y) => implode(' a ', array_filter([$data($x), $data($y)])) ?: '—';
$cliente = $p->cliente ?? null;
$resp = $p->responsavel ?? null;
$dados = [
    ['Cliente', $cliente ? $pessoa($cliente) : '—', $cliente ? implode(' · ', array_filter([($cliente->fantasia ?? '') !== '' && ($cliente->nome ?? '') !== $cliente->fantasia ? $cliente->nome : '', ($cliente->cidade ?? '') !== '' ? $cliente->cidade . '/' . ($cliente->uf ?? '') : ''])) : ''],
    ['Responsável', $resp ? ($resp->nome ?? 'Colaborador ' . $resp->codigo) : 'Sem responsável', $resp ? implode(' · ', array_filter([$resp->celular ?? '', $resp->email ?? ''])) : ''],
    ['Centro de custo', $pessoa($p->centro_custo ?? null) ?: '—', ''],
    ['Fornecedor', $pessoa($p->fornecedor ?? null) ?: '—', ''],
    ['Prazo estimado', $periodo($z->inicio_estimado ?? null, $z->fim_estimado ?? null), ''],
    ['Prazo real', $periodo($z->inicio_real ?? null, $z->fim_real ?? null), ''],
    ['Cadastro', $data($p->data_cadastro ?? null) ?: '—', ($p->data_aprovacao ?? null) ? 'aprovado em ' . $data($p->data_aprovacao) : ''],
    ['Esforço', P::horas($p->planejamento->esforco_real ?? 0) . ' de ' . P::horas($p->planejamento->esforco_estimado ?? 0), 'real de estimado'],
];
?>
<div class="faixa">
    <div class="faixa-titulo"><?= esc($p->codigo) ?> · <?= esc($p->descricao ?: 'Projeto ' . $p->codigo) ?></div>
    <div class="faixa-selos"><?= implode(' ', $selos) ?></div>
    <table class="dados">
        <?php foreach (array_chunk($dados, 4) as $linha): ?>
            <tr>
                <?php foreach ($linha as [$rotulo, $valor, $detalhe]): ?>
                    <td><div class="rotulo"><?= esc($rotulo) ?></div><div class="valor-dado"><?= esc($valor) ?></div><?= $sub($detalhe) ?></td>
                <?php endforeach ?>
            </tr>
        <?php endforeach ?>
    </table>
    <?php if (($pz->percentual ?? null) !== null): ?>
        <?php
        $largura = max(0, min(100, (float) $pz->percentual));
        $texto = ($pz->situacao ?? '') === 'concluido' ? 'concluído em ' . $data($z->fim_real ?? null)
            : (($pz->situacao ?? '') === 'atrasado' ? P::plural($pz->dias_atraso ?? 0, 'dia', 'dias') . ' além do fim estimado'
            : (($pz->situacao ?? '') === 'nao_iniciado' ? 'ainda não começou' : P::plural($pz->dias_restantes ?? 0, 'dia restante', 'dias restantes')));
        ?>
        <table class="tempo">
            <tr>
                <td class="tempo-texto">Prazo: <strong><?= P::inteiro($pz->dias_decorridos ?? 0) ?></strong> de <?= esc(P::plural($pz->dias_previstos ?? 0, 'dia', 'dias')) ?> (<?= P::pct($pz->percentual) ?>) · <?= esc($texto) ?></td>
                <td class="tempo-datas"><?= esc($data($pz->inicio ?? null)) ?> a <?= esc($data($pz->fim ?? null)) ?></td>
            </tr>
            <tr><td colspan="2"><div class="barra"><div class="barra-cheia<?= ($pz->situacao ?? '') === 'atrasado' ? ' barra-atraso' : '' ?>" style="width: <?= number_format($largura, 1, '.', '') ?>%"></div></div></td></tr>
        </table>
    <?php else: ?>
        <div class="sub">Sem prazo: o cadastro não tem início ou fim estimados.</div>
    <?php endif ?>
</div>

<?php if ($avisos): ?>
    <div class="avisos"><?php foreach ($avisos as $aviso): ?><div><?= esc($aviso) ?></div><?php endforeach ?></div>
<?php endif ?>

<?php foreach ($blocos as $bloco): ?>
    <h2><?= esc($bloco['titulo']) ?> <small>· <?= esc($bloco['sub']) ?></small></h2>
    <table class="kpis">
        <?php foreach (array_chunk($bloco['itens'], 3) as $linha): ?>
            <tr>
                <?php foreach ($linha as $i): ?>
                    <td class="kpi<?= $i['bloqueio'] ? ' kpi-bloqueado' : '' ?>">
                        <div class="rotulo"><?= esc($i['rotulo']) ?></div>
                        <div class="kpi-valor<?= $i['alerta'] ? ' alerta' : '' ?>"><?= esc($i['valor']) ?></div>
                        <?php if ($i['bloqueio']): ?>
                            <div class="sub">Para liberar: <?= esc($i['bloqueio']) ?></div>
                        <?php endif ?>
                        <?php foreach ($i['detalhes'] as $d): ?><div class="kpi-detalhe"><?= esc($d) ?></div><?php endforeach ?>
                    </td>
                <?php endforeach ?>
                <?php for ($k = count($linha); $k < 3; $k++): ?><td class="kpi-vazio"></td><?php endfor ?>
            </tr>
        <?php endforeach ?>
    </table>
<?php endforeach ?>

<?php
// Andamento em detalhe (etapa 6): marcos × linha de base, tarefas atrasadas (só com os nomes) e horas
$listas = $listas ?? [];
$horasAnd = $listas['horas'] ?? null;
$hh = fn($v) => esc(P::numero($v ?? 0, 1) . ' h');
$mh = fn($v) => esc($moeda($v));
?>
<?php if (!empty($listas['marcos'])): ?>
    <?php $temReal = (bool) array_filter(array_column($listas['marcos'], 'real')); ?>
    <h2>Marcos <small>· previsto<?= $temReal ? ' × real' : '' ?> × linha de base<?= ($listas['linha_base'] ?? '') !== '' ? ' ' . esc($listas['linha_base']) : '' ?></small></h2>
    <table class="lista secao">
        <thead><tr><th style="width: 40%">Marco</th><th class="num" style="width: 14%">Previsto</th><?php if ($temReal): ?><th class="num" style="width: 14%">Real</th><?php endif ?><th class="num" style="width: 16%">Linha de base</th><th class="direita num">Desvio</th></tr></thead>
        <tbody>
            <?php foreach ($listas['marcos'] as $mm): ?>
                <tr><td><?= esc($mm['titulo'] ?: '—') ?></td><td class="num"><?= esc($mm['previsto'] ?: '—') ?></td><?php if ($temReal): ?><td class="num"><?= esc($mm['real'] ?: '—') ?></td><?php endif ?>
                    <td class="num"><?= esc($mm['base'] ?: '—') ?></td><td class="direita num<?= (int) $mm['desvio'] > 0 ? ' negativo' : '' ?>"><?= $mm['desvio'] === null ? '—' : esc(P::sinalDias($mm['desvio'])) ?></td></tr>
            <?php endforeach ?>
        </tbody>
    </table>
<?php endif ?>
<?php if (!empty($listas['atrasadas'])): ?>
    <h2>Tarefas atrasadas <small>· <?= esc(P::plural(count($listas['atrasadas']), 'item', 'itens')) ?></small></h2>
    <table class="lista secao">
        <thead><tr><th style="width: 56%">Tarefa ou marco</th><th style="width: 12%">Tipo</th><th class="num" style="width: 16%">Fim previsto</th><th class="direita num">Atraso</th></tr></thead>
        <tbody>
            <?php foreach ($listas['atrasadas'] as $tt): ?>
                <tr><td><?= esc($tt['titulo'] ?: '—') ?></td><td><?= esc($tt['tipo']) ?></td><td class="num"><?= esc($tt['fim'] ?: '—') ?></td><td class="direita num negativo"><?= esc(P::plural($tt['dias'], 'dia', 'dias')) ?></td></tr>
            <?php endforeach ?>
        </tbody>
    </table>
<?php elseif (!empty($listas['atrasadas_sem_nome'])): ?>
    <div class="sub">Tarefas atrasadas: sem permissão para ver os nomes das tarefas deste projeto (a contagem está no bloco Andamento).</div>
<?php endif ?>
<?php if ($horasAnd): ?>
    <h2>Horas apontadas <small>· por pessoa<?= is_array($horasAnd->por_tarefa ?? null) ? ' e por tarefa principal' : '' ?></small></h2>
    <?php if (!empty($horasAnd->bloqueado)): ?>
        <?= $semPermissao($horasAnd->mensagem ?? '', 'Sem permissão para ver as horas apontadas.') ?>
    <?php else: ?>
        <?php $verCusto = !empty($horasAnd->ver_custo); ?>
        <?php if (empty($horasAnd->pessoas)): ?>
            <div class="vazio">Nenhuma hora apontada<?= !empty($a->periodo) ? ' no período escolhido' : '' ?>.</div>
        <?php else: ?>
            <table class="lista secao">
                <thead><tr><th style="width: 32%">Colaborador</th><th class="direita num" style="width: 12%">Horas</th><th class="direita num" style="width: 12%">Aprovadas</th><th class="direita num" style="width: 12%">Faturáveis</th><th class="direita num" style="width: 16%">Custo</th><th class="num">Último lançamento</th></tr></thead>
                <tbody>
                    <?php foreach ($horasAnd->pessoas as $pp): ?>
                        <tr><td><?= esc($pp->nome ?? ('Cód. ' . ($pp->codigo ?? ''))) ?></td><td class="direita num"><?= $hh($pp->horas ?? 0) ?></td><td class="direita num"><?= $hh($pp->aprovadas ?? 0) ?></td>
                            <td class="direita num"><?= $hh($pp->faturaveis ?? 0) ?></td><td class="direita num"><?= $verCusto ? $mh($pp->custo ?? 0) : '<span class="sub">sem permissão</span>' ?></td><td class="num"><?= esc($data($pp->ultimo_lancamento ?? null)) ?></td></tr>
                    <?php endforeach ?>
                </tbody>
            </table>
        <?php endif ?>
        <?php if (is_array($horasAnd->por_tarefa ?? null) && $horasAnd->por_tarefa): ?>
            <table class="lista secao" style="margin-top: 6px">
                <thead><tr><th style="width: 46%">Tarefa principal</th><th class="direita num" style="width: 13%">Previstas</th><th class="direita num" style="width: 13%">Apontadas</th><th class="direita num" style="width: 12%">% apontado</th><th class="direita num">Custo</th></tr></thead>
                <tbody>
                    <?php foreach ($horasAnd->por_tarefa as $tt): ?>
                        <?php [$prev, $apon] = P::horasTarefa($tt); ?>
                        <tr><td><?= esc(P::tituloTarefa($tt)) ?></td><td class="direita num"><?= $prev > 0 ? $hh($prev) : '—' ?></td><td class="direita num<?= $prev > 0 && $apon > $prev ? ' negativo' : '' ?>"><?= $hh($apon) ?></td>
                            <td class="direita num"><?= $prev > 0 ? esc(P::pct($apon / $prev * 100)) : '—' ?></td><td class="direita num"><?= $verCusto ? $mh($tt->custo ?? 0) : '<span class="sub">sem permissão</span>' ?></td></tr>
                    <?php endforeach ?>
                </tbody>
            </table>
        <?php endif ?>
        <?php if (!$verCusto): ?><div class="sub">Custo das horas: sem permissão para ver (Ver custo, 1046.04).</div><?php endif ?>
    <?php endif ?>
<?php endif ?>

<?php
$maximo = max(1, ...array_map(fn($x) => abs((float) $x[1]), $previsto));
?>
<h2>Previsto × realizado <small>· projeto inteiro</small></h2>
<table class="lista previsto">
    <thead><tr><th style="width: 24%">Item</th><th class="direita" style="width: 18%">Valor</th><th>Comparação</th></tr></thead>
    <tbody>
        <?php foreach ($previsto as [$rotulo, $valor, $grupo]): ?>
            <tr>
                <td><?= esc($rotulo) ?></td>
                <td class="direita num"><?= $valor === null ? '<span class="sub">' . (str_ends_with($rotulo, 'estimad' . ($grupo === 'receita' ? 'a' : 'o')) ? 'não informado' : 'sem permissão') . '</span>' : esc($moeda($valor)) ?></td>
                <td><?php if ($valor !== null && (float) $valor > 0): ?><div class="barra-pr barra-<?= $grupo ?>" style="width: <?= number_format(max(0.5, abs((float) $valor) / $maximo * 100), 1, '.', '') ?>%"></div><?php endif ?></td>
            </tr>
        <?php endforeach ?>
    </tbody>
</table>

<?php
// ---------- Seções ----------
$tabela = function (array $cabecalho, array $linhas, ?array $total = null) {
    $html = '';
    foreach ($linhas ? array_chunk($linhas, 100) : [[]] as $n => $bloco) {
        $html .= '<table class="lista secao"><thead><tr>';
        foreach ($cabecalho as [$titulo, $classe, $largura]) {
            $html .= '<th' . ($classe ? ' class="' . $classe . '"' : '') . ($largura ? ' style="width:' . $largura . '"' : '') . '>' . esc($titulo) . '</th>';
        }
        $html .= '</tr></thead><tbody>';
        foreach ($bloco as $linha) {
            $html .= '<tr>';
            foreach ($linha as $k => $celula) {
                $html .= '<td' . ($cabecalho[$k][1] ? ' class="' . $cabecalho[$k][1] . '"' : '') . '>' . $celula . '</td>';
            }
            $html .= '</tr>';
        }
        $ultimo = $n === intdiv(max(count($linhas) - 1, 0), 100);
        if ($total && $ultimo) {
            $html .= '<tr class="total">';
            foreach ($total as $k => $celula) {
                $html .= '<td' . ($cabecalho[$k][1] ? ' class="' . $cabecalho[$k][1] . '"' : '') . '>' . $celula . '</td>';
            }
            $html .= '</tr>';
        }
        $html .= '</tbody></table>';
    }
    return $html;
};
$m = fn($v) => esc($moeda($v));
?>
<?php foreach ($secoes as $chave => $s): ?>
    <?php
    $itens = $s->itens ?? [];
    $contagem = isset($s->total) ? ' <small>· ' . esc(P::plural($s->total, 'registro', 'registros')) . '</small>' : '';
    ?>
    <div class="secao-bloco">
    <h2><?= esc($titulos[$chave]) ?><?= empty($s->bloqueado) && empty($s->erro) ? $contagem : '' ?></h2>
    <?php if (!empty($s->bloqueado)): ?>
        <?= $semPermissao($s->mensagem ?? '', 'Sem permissão para ver ' . mb_strtolower($titulos[$chave]) . '.') ?>
    <?php elseif (!empty($s->erro)): ?>
        <div class="vazio">Não foi possível carregar esta seção agora.</div>
    <?php elseif ($chave === 'equipe'): ?>
        <?php
        $contato = fn($x) => implode(' · ', array_filter([$x->celular ?? '', $x->telefone ?? '', $x->email ?? '']));
        $grupos = [
            'Responsável' => !empty($s->responsavel) ? [[$s->responsavel->nome ?? '', $contato($s->responsavel)]] : [],
            'Cliente' => !empty($s->cliente) ? [[$pessoa($s->cliente), trim(($s->cliente->cidade ?? '') . '/' . ($s->cliente->uf ?? ''), '/')]] : [],
            'Interessados' => array_map(fn($i) => [($i->nome ?? $i->apelido ?? '') . (($i->existe ?? 'S') === 'N' ? ' (não encontrado)' : (($i->ativo ?? 'S') === 'N' ? ' (inativo)' : '')), $contato($i)], $s->interessados ?? []),
            'Clientes vinculados' => array_map(fn($c) => [$c->apelido ?? $c->nome ?? '', ($c->apelido ?? '') !== '' && ($c->nome ?? '') !== ($c->apelido ?? '') ? ($c->nome ?? '') : ''], $s->clientes_vinculados ?? []),
            'Cidades' => array_map(fn($c) => [($c->nome ?? '') !== '' ? $c->nome . '/' . ($c->uf ?? '') : 'IBGE ' . ($c->codigo_ibge ?? ''), ''], $s->cidades ?? []),
        ];
        $linhas = [];
        foreach ($grupos as $papel => $pessoas) {
            foreach ($pessoas ?: [['—', '']] as [$nome, $detalhe]) {
                $linhas[] = [esc($papel), esc($nome), esc($detalhe)];
            }
        }
        ?>
        <?= $tabela([['Papel', '', '22%'], ['Nome', '', '38%'], ['Contato / detalhe', '', '']], $linhas) ?>
    <?php elseif (!$itens): ?>
        <div class="vazio">Nenhum registro<?= !empty($a->periodo) ? ' no período escolhido' : '' ?>.</div>
    <?php elseif ($chave === 'recebimentos' || $chave === 'pagamentos'): ?>
        <?php
        $receber = $chave === 'recebimentos';
        $t = $s->totais ?? (object) [];
        $linhas = array_map(function ($x) use ($receber, $pessoa, $data, $m, $sub) {
            $extras = implode(' · ', array_filter([(float) ($x->desconto ?? 0) ? 'desc. ' . P::moeda($x->desconto) : '', (float) ($x->acrescimos ?? 0) ? 'juros ' . P::moeda($x->acrescimos) : '']));
            $sit = $x->situacao ?? '';
            return [
                esc(($x->documento ?? '') . (($x->parcela ?? '') !== '' ? '/' . $x->parcela : '')) . $sub(trim((string) ($x->historico ?? ''))),
                esc($pessoa($x->pessoa ?? null) ?: '—'),
                $x->atividade ? esc($x->atividade) : '<span class="sub">Sem atividade</span>',
                esc($data($x->vencimento ?? null)),
                $m($x->valor ?? 0),
                (float) ($x->valor_pago ?? 0) ? $m($x->valor_pago) . $sub(implode(' · ', array_filter([$data($x->data_pagamento ?? null), $extras]))) : '—',
                '<span class="selo ' . ($sit === 'pago' ? 'selo-ok' : ($sit === 'vencido' ? 'selo-alerta' : 'selo-neutro')) . '">' . esc(P::situacaoTitulo($sit, $receber)) . '</span>',
            ];
        }, $itens);
        ?>
        <?= $tabela([['Documento', '', '17%'], [$receber ? 'Cliente' : 'Fornecedor', '', '16%'], ['Atividade', '', '14%'], ['Vencimento', 'num', '12%'], ['Valor', 'direita num', '12%'], [$receber ? 'Recebido' : 'Pago', 'direita num', '16%'], ['Situação', '', '13%']],
            $linhas, ['<strong>Total</strong>', '', '', '', '<strong>' . $m($t->valor ?? 0) . '</strong>', '<strong>' . $m($t->pago ?? 0) . '</strong>', '']) ?>
        <div class="sub">Em aberto <?= $m($t->aberto ?? 0) ?><?= (float) ($t->vencido ?? 0) ? ' · vencido ' . $m($t->vencido) : '' ?></div>
        <?php if (!empty($s->so_os_seus)): ?><div class="sub">Só os títulos em que você é o vendedor (sem a permissão 102.14).</div><?php endif ?>
    <?php elseif ($chave === 'orcamentos_pedidos'): ?>
        <?php
        $t = $s->totais ?? (object) [];
        $classes = ['CA' => 'selo-alerta', 'RE' => 'selo-aviso', 'FI' => 'selo-ok', 'FP' => 'selo-ok'];
        $linhas = array_map(fn($o) => [
            esc($o->numero) . $sub(implode(' · ', array_filter([$o->tipo_nome ?? '', ($o->vinculo ?? '') === 'projeto_servico' ? 'projeto de serviço' : '']))),
            esc($pessoa($o->cliente ?? null) ?: '—'),
            esc($o->vendedor->nome ?? '—'),
            esc($data($o->data ?? null)),
            '<span class="selo ' . ($classes[$o->situacao ?? ''] ?? 'selo-neutro') . '">' . esc($o->situacao_nome ?? $o->situacao ?? '') . '</span>',
            $m($o->valor ?? 0),
            (float) ($o->valor_faturado ?? 0) ? $m($o->valor_faturado) . $sub(implode(' · ', array_filter([$o->notas ?? '', $data($o->data_faturamento ?? null)]))) : '—',
            (float) ($o->custo ?? 0) ? $m($o->custo) . ($vazio($o->diferenca ?? null) ? '' : $sub('diferença ' . P::moeda($o->diferenca))) : '—',
        ], $itens);
        ?>
        <?= $tabela([['Número', '', '11%'], ['Cliente', '', '19%'], ['Vendedor', '', '13%'], ['Data', 'num', '9%'], ['Situação', '', '11%'], ['Valor', 'direita num', '12%'], ['Faturado', 'direita num', '13%'], ['Custo', 'direita num', '']],
            $linhas, ['<strong>Total</strong>', '', '', '', '', '<strong>' . $m($t->valor ?? 0) . '</strong>', '', '']) ?>
    <?php elseif ($chave === 'ops'): ?>
        <?php
        $linhas = array_map(fn($o) => [
            esc($o->op) . (($o->pedidos ?? '') !== '' && $o->pedidos !== null ? $sub('Pedido ' . $o->pedidos) : ''),
            esc($o->produto ?? '—') . $sub((string) ($o->produto_codigo ?? '')),
            esc(P::numero($o->quantidade ?? 0, (float) ($o->quantidade ?? 0) == (int) ($o->quantidade ?? 0) ? 0 : 2)),
            esc($data($o->inicio ?? null)),
            esc($data($o->previsao ?? null)) . (($o->termino ?? null) ? $sub('terminou ' . $data($o->termino)) : ''),
            '<span class="selo selo-neutro">' . esc($o->situacao_nome ?? $o->situacao ?? '') . '</span>' . (!empty($o->atrasada) ? ' <span class="selo selo-alerta">Atrasada</span>' : ''),
            (int) ($o->operacoes ?? 0) ? esc(P::inteiro($o->operacoes_finalizadas ?? 0) . ' de ' . P::inteiro($o->operacoes) . ' (' . P::pct($o->percentual_operacoes ?? 0) . ')') : '—',
        ], $itens);
        ?>
        <?= $tabela([['OP', '', '10%'], ['Produto', '', '32%'], ['Qtde.', 'direita num', '7%'], ['Início', 'num', '10%'], ['Previsão', 'num', '11%'], ['Situação', '', '15%'], ['Operações', '', '']], $linhas) ?>
    <?php elseif ($chave === 'atividades'): ?>
        <?php
        $bloq = (array) ($s->bloqueios ?? []);
        $fin = fn($v, $b) => isset($bloq[$b]) ? '<span class="sub">sem permissão</span>' : $m($v);
        $andamento = ['concluida' => ['Concluída', 'selo-ok'], 'em_andamento' => ['Em andamento', 'selo-neutro'], 'nao_iniciada' => ['Não iniciada', 'selo-aviso']];
        $soma = ['receita' => 0.0, 'custo' => 0.0, 'entrada' => 0.0, 'saida' => 0.0, 'saldo' => 0.0];
        $linhas = array_map(function ($x) use ($andamento, $fin, $m, $data, $sub, $bloq, &$soma) {
            $zz = $x->prazos ?? (object) [];
            $an = $andamento[$x->andamento ?? ''] ?? [$x->andamento ?? '—', 'selo-neutro'];
            $soma['receita'] += (float) ($x->previsto->receita ?? 0);
            $soma['custo'] += (float) ($x->previsto->custo ?? 0);
            $soma['entrada'] += (float) ($x->entrada ?? 0);
            $soma['saida'] += (float) ($x->saida ?? 0);
            $soma['saldo'] += (float) ($x->saldo ?? 0);
            return [
                esc($x->descricao ?? '') . $sub((string) ($x->tipo ?? '')),
                esc(implode(' a ', array_filter([$data($zz->inicio_estimado ?? null), $data($zz->fim_estimado ?? null)])) ?: '—')
                    . (($zz->inicio_real ?? null) || ($zz->fim_real ?? null) ? $sub('real ' . implode(' a ', array_filter([$data($zz->inicio_real ?? null), $data($zz->fim_real ?? null)]))) : ''),
                '<span class="selo ' . $an[1] . '">' . esc($an[0]) . '</span>' . (!empty($x->vencida) ? $sub(P::plural($x->dias_atraso ?? 0, 'dia', 'dias') . ' de atraso') : ''),
                $m($x->previsto->receita ?? null) . $sub('custo ' . P::moeda($x->previsto->custo ?? null)),
                $fin($x->entrada ?? null, 'receber') . (!isset($bloq['receber']) && (float) ($x->a_receber ?? 0) ? $sub('a receber ' . P::moeda($x->a_receber)) : ''),
                $fin($x->saida ?? null, 'pagar') . (!isset($bloq['pagar']) && (float) ($x->a_pagar ?? 0) ? $sub('a pagar ' . P::moeda($x->a_pagar)) : ''),
                ($x->saldo ?? null) === null ? '—' : '<span class="' . ((float) $x->saldo < 0 ? 'negativo' : '') . '">' . $m($x->saldo) . '</span>',
            ];
        }, $itens);
        ?>
        <?= $tabela([['Atividade', '', '20%'], ['Prazo estimado', '', '16%'], ['Andamento', '', '13%'], ['Previsto (receita)', 'direita num', '14%'], ['Entrada', 'direita num', '14%'], ['Saída', 'direita num', '12%'], ['Saldo', 'direita num', '11%']],
            $linhas, ['<strong>Total</strong>', '', '', '<strong>' . $m($soma['receita']) . '</strong>' . $sub('custo ' . P::moeda($soma['custo'])),
                isset($bloq['receber']) ? '' : '<strong>' . $m($soma['entrada']) . '</strong>', isset($bloq['pagar']) ? '' : '<strong>' . $m($soma['saida']) . '</strong>',
                isset($bloq['receber']) || isset($bloq['pagar']) ? '' : '<strong>' . $m($soma['saldo']) . '</strong>']) ?>
        <?php foreach (['receber' => 'Entradas', 'pagar' => 'Saídas'] as $b => $nome): ?>
            <?php if (isset($bloq[$b])): ?><div class="sub"><?= esc($nome) ?>: sem permissão (para liberar: <?= esc(P::caminho($bloq[$b]->mensagem ?? '')) ?>)</div><?php endif ?>
        <?php endforeach ?>
    <?php elseif ($chave === 'vendas_vendedor'): ?>
        <?php
        $com = $s->comissoes ?? (object) [];
        $bloqCom = !empty($com->bloqueado);
        $c = fn($v) => $bloqCom ? '<span class="sub">sem permissão</span>' : $m($v ?? 0);
        $t = $s->totais ?? (object) [];
        $linhas = array_map(fn($v) => [
            esc($v->vendedor->nome ?? '—'),
            esc(P::inteiro($v->pedidos ?? 0)) . ((int) ($v->faturados ?? 0) ? $sub(P::inteiro($v->faturados) . ' faturado(s)') : ''),
            $m($v->valor_vendido ?? 0), $m($v->valor_faturados ?? 0), $m($v->valor_a_faturar ?? 0),
            $c($v->base_comissao ?? null), $c($v->comissao ?? null) . ($bloqCom ? '' : $sub('paga ' . P::moeda($v->comissao_paga ?? 0) . ' · liberada ' . P::moeda($v->comissao_liberada ?? 0))),
        ], $itens);
        ?>
        <?php if ($bloqCom): ?>
            <?= $semPermissao($com->mensagem ?? '', 'Comissões: sem permissão para ver (Relatório de comissões).') ?>
        <?php else: ?>
            <div class="sub"><?= ($com->modo ?? '') === 'faturamento' ? 'Comissão sobre o faturamento (notas de venda).' : 'Comissão sobre o pedido.' ?> Vendedor só com comissão (sem pedido próprio) aparece com 0 pedidos.</div>
        <?php endif ?>
        <?= $tabela([['Vendedor', '', '19%'], ['Pedidos', 'direita num', '8%'], ['Vendido', 'direita num', '12%'], ['Faturado', 'direita num', '12%'], ['A faturar', 'direita num', '12%'], ['Base comissão', 'direita num', '13%'], ['Comissão', 'direita num', '24%']],
            $linhas, ['<strong>Total</strong>', '<strong>' . esc(P::inteiro($t->pedidos ?? 0)) . '</strong>', '<strong>' . $m($t->valor_vendido ?? 0) . '</strong>', '', '',
                $bloqCom ? '' : '<strong>' . $m($t->base_comissao ?? 0) . '</strong>',
                $bloqCom ? '' : '<strong>' . $m($t->comissao ?? 0) . '</strong>' . $sub('paga ' . P::moeda($t->comissao_paga ?? 0) . ' · liberada ' . P::moeda($t->comissao_liberada ?? 0))]) ?>
    <?php elseif ($chave === 'retrabalhos'): ?>
        <?php
        $t = $s->totais ?? (object) [];
        $classes = ['A' => 'selo-alerta', 'P' => 'selo-aviso', 'R' => 'selo-ok'];
        $linhas = array_map(function ($x) use ($data, $m, $sub, $classes) {
            $c = $x->custos ?? (object) [];
            return [
                esc($x->codigo) . $sub($data($x->data ?? null)),
                esc($x->pedido_numero ?? '—'),
                esc(mb_strimwidth((string) ($x->descricao ?? ''), 0, 160, '…')) . $sub(implode(' · ', array_filter([$x->produto ?? '', $x->classificacao ?? '']))),
                '<span class="selo ' . ($classes[$x->situacao ?? ''] ?? 'selo-neutro') . '">' . esc($x->situacao_nome ?? '') . '</span>',
                $m($c->material ?? 0), $m($c->mao_obra ?? 0), $m($c->despesas ?? 0), $m($c->total ?? 0),
            ];
        }, $itens);
        $lancamentos = array_map(fn($x) => [
            esc($x->retrabalho),
            esc(P::TIPOS_CUSTO[$x->tipo ?? ''] ?? '') . $sub($x->situacao_nome ?? ''),
            esc($x->descricao ?? '') . $sub(implode(' · ', array_filter([$x->fornecedor ?? '', ($x->documento ?? '') !== '' ? 'doc. ' . $x->documento : '', ($x->base ?? '') === 'previsto' ? 'quantidade prevista' : '']))),
            esc($data($x->data ?? null) ?: '—'),
            ($x->quantidade ?? null) === null ? '—' : esc(number_format((float) $x->quantidade, 2, ',', '.')) . (($x->tipo ?? '') === 'mao_obra' ? ' h' : ''),
            ($x->custo_unitario ?? null) === null ? '—' : $m($x->custo_unitario),
            $m($x->valor ?? 0),
        ], $s->custos ?? []);
        ?>
        <?= $tabela([['Nº', '', '11%'], ['Pedido', '', '10%'], ['O que aconteceu', '', '23%'], ['Situação', '', '13%'], ['Material', 'direita num', '11%'], ['Mão de obra', 'direita num', '10%'], ['Despesas', 'direita num', '11%'], ['Custo total', 'direita num', '11%']],
            $linhas, ['<strong>Total</strong>', '', '', '', '<strong>' . $m($t->material ?? 0) . '</strong>', '<strong>' . $m($t->mao_obra ?? 0) . '</strong>', '<strong>' . $m($t->despesas ?? 0) . '</strong>', '<strong>' . $m($t->total ?? 0) . '</strong>']) ?>
        <?php if ($lancamentos): ?>
            <div class="sub" style="margin: 6px 0 3px"><strong>Custos dos retrabalhos</strong></div>
            <?= $tabela([['Retrab.', '', '10%'], ['Tipo', '', '15%'], ['Descrição', '', '30%'], ['Data', 'num', '10%'], ['Quantidade', 'direita num', '11%'], ['Custo unitário', 'direita num', '12%'], ['Valor', 'direita num', '12%']],
                $lancamentos, ['<strong>Total</strong>', '', '', '', '', '', '<strong>' . $m($t->total ?? 0) . '</strong>']) ?>
        <?php endif ?>
    <?php endif ?>
    </div>
<?php endforeach ?>

<p class="nota">Recebido e pago: valor efetivamente pago dos títulos baixados (juros e descontos à parte); em aberto: títulos sem pagamento, de qualquer vencimento. Vendido: pedidos aprovados e faturados; faturado: notas de venda dos pedidos do projeto. Custo e receita estimados vêm do planejamento do cadastro ou, quando vazios, da soma das atividades. O período filtra só "No período" e as seções; a faixa, o andamento, o resultado e o previsto × realizado são do projeto inteiro. Só entra o movimento das empresas liberadas para o usuário, e cada bloco exige a permissão da tela de origem. O custo dos retrabalhos (material e horas da OP de retrabalho e despesas não recusadas) não entra no pago nem nas margens, só na margem com retrabalho.</p>
<!--estilos-->
h2 { page-break-after: avoid; font-size: 10pt; color: #3d5170; margin: 12px 0 5px; padding-bottom: 2px; border-bottom: 1px solid #dde2e8; }
h2 small { font-size: 7.5pt; color: #6b7280; font-weight: normal; }
.faixa { border: 1px solid #dde2e8; padding: 7px 9px; margin-bottom: 6px; }
.faixa-titulo { font-size: 13pt; font-weight: bold; color: #111827; }
.faixa-selos { margin: 4px 0 6px; }
table.dados { width: 100%; border-collapse: collapse; }
table.dados td { width: 25%; vertical-align: top; padding: 3px 6px 3px 0; }
.rotulo { font-size: 6.5pt; text-transform: uppercase; letter-spacing: .3px; color: #6b7280; }
.valor-dado { font-weight: bold; color: #1f2937; }
table.tempo { width: 100%; border-collapse: collapse; margin-top: 5px; }
.tempo-texto { color: #374151; }
.tempo-datas { text-align: right; color: #6b7280; }
.barra { height: 6px; background: #e5e9ef; margin-top: 2px; }
.barra-cheia { height: 6px; background: #1e1d3f; }
.barra-atraso { background: #b42318; }
.selo { padding: 1px 5px; border: 1px solid #c4c9d0; font-weight: bold; font-size: 6.5pt; white-space: nowrap; }
.selo-ok { background: #e7f4ec; color: #1e6b3c; border-color: #b7dcc5; }
.selo-alerta { background: #fdecea; color: #b42318; border-color: #f5c2bd; }
.selo-aviso { background: #fff6e0; color: #8a5a00; border-color: #f1d9a0; }
.selo-neutro { background: #eef2f6; color: #374151; }
.avisos { margin: 6px 0; padding: 5px 8px; background: #eef5fb; border: 1px solid #c9dcec; color: #1f4b6e; }
table.kpis { width: 100%; border-collapse: separate; border-spacing: 4px; margin: 0 -4px; }
td.kpi { width: 33.3%; vertical-align: top; border: 1px solid #dde2e8; padding: 5px 7px; page-break-inside: avoid; }
td.kpi-vazio { width: 33.3%; }
td.kpi-bloqueado { background: #f6f7f9; }
.kpi-valor { font-size: 11pt; font-weight: bold; color: #111827; margin: 1px 0 2px; }
.kpi-bloqueado .kpi-valor { color: #6b7280; font-size: 9.5pt; }
.kpi-valor.alerta, .negativo { color: #b42318; }
.kpi-detalhe { color: #4b5563; font-size: 7pt; line-height: 1.35; }
table.previsto td { padding: 3px 6px; }
.barra-pr { height: 8px; }
.barra-receita { background: #1e1d3f; }
.barra-custo { background: #c07a4f; }
table.secao { font-size: 7.5pt; table-layout: fixed; }
table.secao td { word-wrap: break-word; }
table.secao td { padding: 4px 5px; }
table.secao th { padding: 4px 5px; white-space: normal; }
table.secao .sub { white-space: normal; }
table.secao tr.total td { background: #e8edf3; border-top: 1px solid #3d5170; }
.secao-bloco { page-break-inside: auto; }
.bloqueio { padding: 6px 8px; background: #f6f7f9; border: 1px dashed #c4c9d0; color: #374151; }
.vazio { padding: 6px 8px; color: #6b7280; background: #f9fafb; border: 1px solid #eef0f3; }
.nota { margin-top: 12px; font-size: 6.5pt; color: #6b7280; }
