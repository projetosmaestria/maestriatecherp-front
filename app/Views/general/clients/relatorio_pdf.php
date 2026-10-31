<?php
/*
 * Corpo do relatório de clientes em PDF (App\Libraries\RelatorioClientes), dentro do modelo
 * includes/relatorio_pdf.php (cabeçalho com a empresa, filtros e rodapé).
 * Variáveis: $tipo (simples|detalhada|ficha|contatos), $clientes (GET /cliente/relatorio), $opcoes (agrupar, fantasia, tabela).
 */
use App\Libraries\RelatorioClientes as R;

$t = fn($v) => esc(R::texto($v));
$moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
$numero = fn($v, $casas = 2) => number_format((float) $v, $casas, ',', '.');
$nomePrincipal = function ($c) use ($opcoes) {
    $fantasia = R::texto($c->apelido ?? '');
    return $opcoes['fantasia'] && $fantasia ? [$fantasia, $c->nome !== $fantasia ? $c->nome : ''] : [$c->nome, $fantasia && $fantasia !== $c->nome ? $fantasia : ''];
};
$endereco = function ($c, $s = '') {
    $rua = implode(', ', array_filter([R::texto($c->{'endereco' . $s} ?? ''), R::texto($c->{'numero' . $s} ?? '')]));
    $compl = R::texto($c->{'complemento' . $s} ?? '');
    $local = implode(' · ', array_filter([R::texto($c->{'bairro' . $s} ?? ''), trim(R::texto($c->{'cidade' . $s} ?? '') . (R::texto($c->{'cidade' . $s} ?? '') && !empty($c->{'estado' . $s}) ? ' - ' . $c->{'estado' . $s} : '')), preg_match('/[1-9]/', (string) ($c->{'cep' . $s} ?? '')) ? 'CEP ' . $c->{'cep' . $s} : '']));
    return trim($rua . ($compl ? ' — ' . $compl : '') . ($local ? ($rua ? ' · ' : '') . $local : ''));
};
$telefones = fn($c) => implode(' · ', array_filter([R::telefone($c->telefone ?? ''), R::telefone($c->celular ?? ''), R::telefone($c->telefone_res ?? '')]));
// Vários e-mails no mesmo campo (separados por ; ou ,) ganham espaço para quebrar a linha na coluna
$email = fn($e) => esc(preg_replace('/\s*[;,]\s*/', '; ', trim((string) $e)));

// Quebra por cidade ou vendedor, com a quantidade de clientes do grupo
$chaveGrupo = fn($c) => $opcoes['agrupar'] === 'cidade' ? (R::cidadeUf($c) ?: '(sem cidade)') : ($opcoes['agrupar'] === 'vendedor' ? (string) ($c->vendedor ?? '') : '');
$quantidades = [];
foreach ($clientes as $c) {
    $k = $chaveGrupo($c);
    $quantidades[$k] = ($quantidades[$k] ?? 0) + 1;
}
$rotuloGrupo = fn($k) => ($opcoes['agrupar'] === 'cidade' ? 'Cidade: ' : 'Vendedor: ') . $k . ' · ' . $quantidades[$k] . ($quantidades[$k] === 1 ? ' cliente' : ' clientes');
// Mesmas larguras em todas as tabelas da ficha (dados, crédito, contatos)
$colunasFicha = '<colgroup><col style="width: 18%"><col style="width: 32%"><col style="width: 18%"><col style="width: 32%"></colgroup>';
$selos = fn($c) => (($c->ativo ?? 'S') === 'N' ? ' <span class="selo">Inativo</span>' : '') . (($c->bloqueado ?? '') === 'S' ? ' <span class="selo bloq">Bloqueado</span>' : '');

$colunas = [
    'simples'   => [['Cód.', '6%'], ['Cliente', '30%'], ['CPF/CNPJ', '14%'], ['Cidade/UF', '16%'], ['Telefone', '12%'], ['Vendedor', '12%'], ['Últ. compra', '10%']],
    'detalhada' => [['Cód.', '6%'], ['Cliente', '24%'], ['Endereço', '28%'], ['Contato', '20%'], ['Comercial', '22%']],
    'contatos'  => [['Contato', '24%'], ['Setor', '14%'], ['Telefone', '16%'], ['Celular', '14%'], ['E-mail', '22%'], ['Nascimento', '10%']],
][$tipo] ?? [];
?>
<style>
    tr.grupo td { background: #e5eaf1 !important; color: #1f2937; font-weight: bold; font-size: 8.5pt; border-bottom: 1px solid #c4ccd8; }
    tr.cliente-contatos td { background: #f3f6fa !important; font-weight: bold; }
    td.produtos { padding: 2px 6px 8px 30px; background: #fff !important; }
    table.itens { width: 100%; border-collapse: collapse; font-size: 7pt; }
    table.itens th { background: #eef1f5; color: #374151; text-align: left; padding: 3px 4px; font-weight: bold; text-transform: none; letter-spacing: 0; }
    table.itens td { padding: 2px 4px; border-bottom: 1px solid #eef1f5; background: #fff !important; }
    .selo.bloq { border-color: #dc3545; color: #dc3545; }
    .ficha { border: 1px solid #c4ccd8; margin-bottom: 10px; page-break-inside: avoid; }
    .ficha-titulo { background: #3d5170; color: #fff; padding: 5px 8px; font-size: 9.5pt; font-weight: bold; }
    .ficha-titulo span { font-weight: normal; font-size: 8pt; }
    .ficha table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    .ficha td { padding: 3px 8px; vertical-align: top; border-bottom: 1px solid #eef1f5; word-wrap: break-word; }
    .ficha td.rot { color: #6b7280; }
    .ficha h3 { margin: 0; padding: 4px 8px; background: #f3f6fa; font-size: 8pt; color: #3d5170; text-transform: uppercase; letter-spacing: .3px; }
    .vazio { text-align: center; padding: 16px; }
    table.lista { table-layout: fixed; }
    table.lista td { word-wrap: break-word; }
</style>

<?php if (!$clientes): ?>
    <p class="vazio">Nenhum cliente encontrado com os filtros aplicados.</p>
<?php elseif ($tipo === 'ficha'): ?>
    <?php $grupoAtual = null; ?>
    <?php foreach ($clientes as $c): [$nome, $outro] = $nomePrincipal($c); ?>
        <?php if ($opcoes['agrupar'] && $chaveGrupo($c) !== $grupoAtual): $grupoAtual = $chaveGrupo($c); ?>
            <h2 style="font-size: 10pt; color: #3d5170; margin: 8px 0 6px;"><?= esc($rotuloGrupo($grupoAtual)) ?></h2>
        <?php endif ?>
        <div class="ficha">
            <div class="ficha-titulo"><?= esc($nome) ?> <span>· Cód. <?= (int) $c->codigo ?><?= $outro ? ' · ' . esc($outro) : '' ?></span></div>
            <table><?= $colunasFicha ?>
                <tr>
                    <td class="rot"><?= ($c->tipo ?? '') === 'F' ? 'CPF' : 'CNPJ' ?></td><td><?= esc($c->doc ?? '') ?></td>
                    <td class="rot"><?= ($c->tipo ?? '') === 'F' ? 'RG' : 'Inscrição estadual' ?></td><td><?= $t($c->rg ?? '') ?></td>
                </tr>
                <tr>
                    <td class="rot">Situação</td><td><?= ($c->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo' ?><?= ($c->bloqueado ?? '') === 'S' ? ' · Bloqueado' : '' ?></td>
                    <td class="rot"><?= ($c->tipo ?? '') === 'F' ? 'Nascimento' : 'Fundação' ?></td><td><?= R::data($c->data_nasc ?? '') ?></td>
                </tr>
                <tr><td class="rot">Endereço</td><td colspan="3"><?= esc($endereco($c)) ?></td></tr>
                <?php if ($endereco($c, '_c') !== '' && $endereco($c, '_c') !== $endereco($c)): ?><tr><td class="rot">Cobrança</td><td colspan="3"><?= esc($endereco($c, '_c')) ?></td></tr><?php endif ?>
                <?php if ($endereco($c, '_e') !== '' && $endereco($c, '_e') !== $endereco($c)): ?><tr><td class="rot">Entrega</td><td colspan="3"><?= esc($endereco($c, '_e')) ?></td></tr><?php endif ?>
                <tr>
                    <td class="rot">Telefones</td><td><?= esc($telefones($c)) ?></td>
                    <td class="rot">E-mail</td><td><?= esc($c->email ?? '') ?><?= R::texto($c->email_fiscal ?? '') && ($c->email_fiscal ?? '') !== ($c->email ?? '') ? '<br>NF-e: ' . esc($c->email_fiscal) : '' ?></td>
                </tr>
                <tr>
                    <td class="rot">Vendedor</td><td><?= esc($c->vendedor ?? '') ?></td>
                    <td class="rot">Rede/grupo</td><td><?= esc($c->rede_grupo ?? '') ?></td>
                </tr>
                <tr>
                    <td class="rot">Atividade</td><td><?= esc($c->atividade ?? '') ?></td>
                    <td class="rot">Forma de pagamento</td><td><?= esc($c->forma_pagamento ?? '') ?></td>
                </tr>
                <tr>
                    <td class="rot">Cadastro</td><td><?= R::data($c->data_cadastro ?? '') ?></td>
                    <td class="rot">Limite de crédito</td><td><?= $moeda($c->credito ?? 0) ?></td>
                </tr>
                <tr>
                    <td class="rot">Primeira compra</td><td><?= R::data($c->primeira_compra ?? '') ?></td>
                    <td class="rot">Última compra</td><td><?= R::data($c->ultima_compra ?? '') ?></td>
                </tr>
                <?php if (R::texto($c->observacoes ?? '')): ?><tr><td class="rot">Observações</td><td colspan="3"><?= nl2br(esc(trim($c->observacoes))) ?></td></tr><?php endif ?>
            </table>
            <?php if (!empty($c->consulta_credito)): $cr = $c->consulta_credito; ?>
                <h3>Consultas de crédito</h3>
                <table><?= $colunasFicha ?>
                    <tr>
                        <td class="rot">Serasa atualizado em</td><td><?= R::data($cr->serasa_atualizado ?? '') ?></td>
                        <td class="rot">Monitorado até</td><td><?= R::data($cr->monitorado_ate ?? '') ?></td>
                    </tr>
                    <tr>
                        <td class="rot">Pontualidade</td><td><?= $numero($cr->perc_pontual ?? 0) ?>% em <?= (int) ($cr->qtde_pontual ?? 0) ?> títulos</td>
                        <td class="rot">Maior acúmulo</td><td><?= $moeda($cr->maior_acumulo ?? 0) ?><?= R::data($cr->dt_maior_acumulo ?? '') ? ' em ' . R::data($cr->dt_maior_acumulo) : '' ?></td>
                    </tr>
                    <tr>
                        <td class="rot">Empréstimos debitados</td><td><?= R::texto($cr->banco_emprest ?? '') ? 'Banco ' . esc($cr->banco_emprest) . ' · ' : '' ?><?= (int) ($cr->qtde_emprest ?? 0) ?> · <?= $moeda($cr->emprest ?? 0) ?></td>
                        <td class="rot">Cheques devolvidos</td><td>Nesta empresa: <?= (int) ($cr->qtde_cheq_devol_empresa ?? 0) ?> · <?= $moeda($cr->cheq_devol_empresa ?? 0) ?><br>Outras: <?= (int) ($cr->qtde_cheq_devol_outros ?? 0) ?> · <?= $moeda($cr->cheq_devol_outros ?? 0) ?></td>
                    </tr>
                    <tr>
                        <td class="rot">Protestos</td><td>Nesta empresa: <?= (int) ($cr->qtde_protestos_empresa ?? 0) ?> · <?= $moeda($cr->protestos_empresa ?? 0) ?><br>Outras: <?= (int) ($cr->qtde_protestos_outros ?? 0) ?> · <?= $moeda($cr->protestos_outros ?? 0) ?></td>
                        <td class="rot">Títulos pagos em cartório</td><td>Nesta empresa: <?= (int) ($cr->qtde_titulos_empresa ?? 0) ?> · <?= $moeda($cr->titulos_empresa ?? 0) ?><br>Outras: <?= (int) ($cr->qtde_titulos_outros ?? 0) ?> · <?= $moeda($cr->titulos_outros ?? 0) ?></td>
                    </tr>
                    <?php if (R::texto($cr->historico ?? '')): ?><tr><td class="rot">Histórico</td><td colspan="3"><?= esc($cr->historico) ?></td></tr><?php endif ?>
                </table>
            <?php endif ?>
            <?php if (!empty($c->contatos)): ?>
                <h3>Contatos</h3>
                <table><?= $colunasFicha ?>
                    <?php foreach ($c->contatos as $ct): ?>
                        <tr><td colspan="4"><b><?= esc($ct->nome) ?></b><?= R::texto($ct->setor ?? '') ? ' · ' . esc($ct->setor) : '' ?><?= ($x = implode(' · ', array_filter([R::telefone($ct->telefone ?? ''), R::telefone($ct->celular ?? ''), $ct->email ?? '']))) ? ' · ' . esc($x) : '' ?></td></tr>
                    <?php endforeach ?>
                </table>
            <?php endif ?>
            <?php if (!empty($c->veiculos)): ?>
                <h3>Veículos</h3>
                <table><?= $colunasFicha ?><tr><td colspan="4"><?= esc(implode(' · ', array_map(fn($v) => trim(implode(' / ', array_filter([$v->placa ?? '', $v->modelo ?? '', R::texto($v->ano ?? '')]))), $c->veiculos))) ?></td></tr></table>
            <?php endif ?>
        </div>
    <?php endforeach ?>
<?php else: ?>
    <?php
    // Tabelas de até 100 clientes: o Dompdf consome muita memória numa tabela única com milhares de linhas
    $blocos = array_chunk($clientes, 100);
    $grupoAtual = null;
    ?>
    <?php foreach ($blocos as $bloco): ?>
    <table class="lista">
        <thead><tr><?php foreach ($colunas as [$titulo, $largura]): ?><th style="width: <?= $largura ?>"><?= $titulo ?></th><?php endforeach ?></tr></thead>
        <tbody>
        <?php foreach ($bloco as $c): [$nome, $outro] = $nomePrincipal($c); ?>
            <?php if ($opcoes['agrupar'] && $chaveGrupo($c) !== $grupoAtual): $grupoAtual = $chaveGrupo($c); ?>
                <tr class="grupo"><td colspan="<?= count($colunas) ?>"><?= esc($rotuloGrupo($grupoAtual)) ?></td></tr>
            <?php endif ?>
            <?php if ($tipo === 'simples'): ?>
                <tr>
                    <td class="num"><?= (int) $c->codigo ?></td>
                    <td><?= esc($nome) ?><?= $selos($c) ?><?php if ($outro): ?><div class="sub"><?= esc($outro) ?></div><?php endif ?></td>
                    <td class="num"><?= esc($c->doc ?? '') ?></td>
                    <td><?= esc(R::cidadeUf($c)) ?></td>
                    <td class="num"><?= esc(R::telefone($c->telefone ?? '') ?: (R::telefone($c->celular ?? '') ?: R::telefone($c->telefone_res ?? ''))) ?></td>
                    <td><?= esc($c->vendedor ?? '') ?></td>
                    <td class="num"><?= R::data($c->ultima_compra ?? '') ?></td>
                </tr>
                <?php if (isset($c->produtos)): ?>
                    <tr><td colspan="7" class="produtos">
                        <?php if (!$c->produtos): ?>
                            <span class="sub">Nenhum produto comprado no período.</span>
                        <?php else: ?>
                            <table class="itens">
                                <tr><th style="width: 9%">Produto</th><th>Descrição</th><th style="width: 11%">Referência</th><th class="direita" style="width: 9%">Qtde</th><th class="direita" style="width: 10%">Preço médio</th><th class="direita" style="width: 10%">Total</th><th style="width: 9%">Última</th><?= $opcoes['tabela'] ? '<th class="direita" style="width: 10%">Preço tabela</th>' : '' ?></tr>
                                <?php foreach ($c->produtos as $p): ?>
                                    <tr>
                                        <td><?= (int) $p->produto ?></td><td><?= esc($p->descricao ?? '') ?></td><td><?= esc($p->referencia ?? '') ?></td>
                                        <td class="direita"><?= $numero($p->quantidade, 3) ?></td><td class="direita"><?= $numero($p->unitario) ?></td>
                                        <td class="direita"><?= $numero($p->total) ?></td><td><?= R::data($p->ultima ?? '') ?></td>
                                        <?= $opcoes['tabela'] ? '<td class="direita">' . $numero($p->preco_tabela ?? 0) . '</td>' : '' ?>
                                    </tr>
                                <?php endforeach ?>
                            </table>
                        <?php endif ?>
                    </td></tr>
                <?php endif ?>
            <?php elseif ($tipo === 'detalhada'): ?>
                <tr>
                    <td class="num"><?= (int) $c->codigo ?></td>
                    <td><?= esc($nome) ?><?= $selos($c) ?><div class="sub"><?= $outro ? esc($outro) . '<br>' : '' ?><?= esc($c->doc ?? '') ?><?= R::texto($c->rg ?? '') ? ' · ' . (($c->tipo ?? '') === 'F' ? 'RG ' : 'IE ') . esc($c->rg) : '' ?></div></td>
                    <td><?= esc($endereco($c)) ?></td>
                    <td><?= esc($telefones($c)) ?><?php if (!empty($c->email)): ?><div class="sub"><?= $email($c->email) ?></div><?php endif ?></td>
                    <td><?= esc($c->vendedor ?? '') ?><div class="sub"><?= esc(implode(' · ', array_filter([$c->rede_grupo ?? '', $c->atividade ?? '', R::data($c->data_cadastro ?? '') ? 'cadastro ' . R::data($c->data_cadastro) : '', R::data($c->ultima_compra ?? '') ? 'última compra ' . R::data($c->ultima_compra) : '']))) ?></div></td>
                </tr>
                <?php if (!empty($c->contatos)): ?>
                    <tr><td></td><td colspan="4" class="sub"><?= esc(implode(' · ', array_map(fn($ct) => trim($ct->nome . (R::texto($ct->setor ?? '') ? ' (' . $ct->setor . ')' : '') . ' ' . (R::telefone($ct->celular ?? '') ?: R::telefone($ct->telefone ?? ''))), $c->contatos))) ?></td></tr>
                <?php endif ?>
            <?php else: ?>
                <tr class="cliente-contatos">
                    <td colspan="6"><?= esc($nome) ?> <span class="sub">· Cód. <?= (int) $c->codigo ?><?= R::cidadeUf($c) ? ' · ' . esc(R::cidadeUf($c)) : '' ?><?= $telefones($c) ? ' · ' . esc($telefones($c)) : '' ?></span></td>
                </tr>
                <?php if (empty($c->contatos)): ?>
                    <tr><td colspan="6" class="sub">Nenhum contato cadastrado.</td></tr>
                <?php endif ?>
                <?php foreach ($c->contatos ?? [] as $ct): ?>
                    <tr>
                        <td><?= esc($ct->nome) ?></td><td><?= $t($ct->setor ?? '') ?></td>
                        <td class="num"><?= esc(R::telefone($ct->telefone ?? '')) ?><?= R::texto($ct->ramal ?? '') ? ' r. ' . esc($ct->ramal) : '' ?></td>
                        <td class="num"><?= esc(R::telefone($ct->celular ?? '')) ?></td><td><?= esc($ct->email ?? '') ?></td><td class="num"><?= R::data($ct->data_nasc ?? '') ?></td>
                    </tr>
                <?php endforeach ?>
            <?php endif ?>
        <?php endforeach ?>
        </tbody>
    </table>
    <?php endforeach ?>
<?php endif ?>
