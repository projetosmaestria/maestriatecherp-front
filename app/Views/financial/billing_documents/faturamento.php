<?php
/*
 * Faturamento de nota sem documento fiscal eletrônico (Billing_documents::faturamento), com o conteúdo do impresso do
 * SAX desktop (ImprimirFatur / relatorioNotas80colunas.fr3): emitente, destinatário, itens, serviços, totais,
 * parcelas, transporte, observações e vendedor. Variáveis: $d (GET /faturamentos/:id/documento/faturamento), $logo,
 * $usuario, $emissao.
 */
$n = $d->nota;
$e = $d->emitente;
$p = $d->destinatario;
$t = $d->totais;
$moeda = fn($v) => number_format((float) $v, 2, ',', '.');
$qtd = function ($v, $casas = 3) {
    $txt = number_format((float) $v, max(0, (int) $casas), ',', '.');
    return strpos($txt, ',') !== false ? rtrim(rtrim($txt, '0'), ',') : $txt;
};
$unit = fn($v) => number_format((float) $v, max(2, (int) ($n->casas_unitario ?? 2)), ',', '.');
$data = fn($v) => preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $v, $m) ? "{$m[3]}/{$m[2]}/{$m[1]}" : '';
$juntar = fn(array $partes, string $sep = ', ') => implode($sep, array_filter(array_map(fn($x) => trim((string) $x), $partes), fn($x) => $x !== ''));
$enderecoEmitente = $juntar([$juntar([$e->endereco ?? '', $e->numero ?? ''], ', '), $e->complemento ?? '', $e->bairro ?? '']);
$cidadeEmitente = $juntar([$juntar([$e->cidade ?? '', $e->estado ?? ''], ' - '), !empty($e->cep) ? 'CEP ' . $e->cep : '']);
$enderecoDest = $juntar([$juntar([$p->endereco ?? '', $p->numero ?? ''], ', '), $p->complemento ?? '', $p->bairro ?? '']);
$cidadeDest = $juntar([$juntar([$p->cidade ?? '', $p->estado ?? ''], ' - '), !empty($p->cep) ? 'CEP ' . $p->cep : '']);
$titulo = $n->ent_sai === 'E' ? 'Faturamento de entrada' : 'Faturamento';
?>
<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <title><?= esc($titulo . ' ' . $n->numero) ?></title>
    <?= view('financial/billing_documents/estilos') ?>
</head>
<body>
    <table class="largura caixa">
        <tr>
            <?php if (!empty($logo)): ?>
                <td style="width: 120px; vertical-align: middle;"><img src="<?= $logo ?>" style="max-width: 110px; max-height: 60px;"></td>
            <?php endif; ?>
            <td style="vertical-align: middle;">
                <div class="destaque"><?= esc(($e->razao_social ?? '') ?: ($e->nome_fantasia ?? '')) ?></div>
                <?php if (!empty($e->nome_fantasia) && ($e->nome_fantasia ?? '') !== ($e->razao_social ?? '')): ?><div class="sub"><?= esc($e->nome_fantasia) ?></div><?php endif; ?>
                <div><?= esc($juntar([!empty($e->cnpj) ? 'CNPJ ' . $e->cnpj : '', !empty($e->inscricao) ? 'IE ' . $e->inscricao : ''], ' · ')) ?></div>
                <div><?= esc($enderecoEmitente) ?></div>
                <div><?= esc($juntar([$cidadeEmitente, !empty($e->telefone) ? 'Fone ' . $e->telefone : '', $e->email ?? ''], ' · ')) ?></div>
            </td>
            <td style="width: 180px; text-align: right; vertical-align: top;">
                <h1><?= esc($titulo) ?></h1>
                <div class="destaque">Nº <?= esc($n->numero) ?></div>
                <div>Série <?= esc($n->serie) ?></div>
                <div>Emissão: <?= esc($data($n->data_emissao)) ?></div>
                <div><?= $n->ent_sai === 'E' ? 'Entrada' : 'Saída' ?>: <?= esc(trim($data($n->data_saida) . ' ' . ($n->hora_saida !== '00:00' ? $n->hora_saida : ''))) ?></div>
                <?php if (!empty($n->cancelada)): ?><div><span class="selo selo-alerta">CANCELADA</span></div><?php endif; ?>
                <?php if (!empty($n->reimpressao)): ?><div><span class="selo selo-info">Reimpressão</span></div><?php endif; ?>
            </td>
        </tr>
    </table>

    <table class="largura caixa campos">
        <tr>
            <td style="width: 45%;"><div class="rotulo">Natureza da operação</div><div class="valor"><?= esc($n->natureza ?: $n->transacao) ?></div></td>
            <td style="width: 15%;"><div class="rotulo">CFOP</div><div class="valor"><?= esc($n->cfop ?: '-') ?></div></td>
            <td style="width: 20%;"><div class="rotulo">Forma de pagamento</div><div class="valor"><?= esc($n->forma_pagamento ?: '-') ?></div></td>
            <td style="width: 20%;"><div class="rotulo">Pedido</div><div class="valor"><?= esc($n->pedido ?: '-') ?></div></td>
        </tr>
        <tr>
            <td colspan="2"><div class="rotulo">Vendedor<?= count($d->vendedores ?? []) > 1 ? 'es' : '' ?></div><div class="valor"><?= esc(implode(', ', $d->vendedores ?? []) ?: '-') ?></div></td>
            <td colspan="2"><div class="rotulo">Centro de custo</div><div class="valor"><?= esc($n->centro_custo ?: '-') ?></div></td>
        </tr>
    </table>

    <div class="caixa">
        <div class="caixa-titulo"><?= $p->tipo === 'F' ? 'Fornecedor' : 'Destinatário' ?></div>
        <table class="largura campos">
            <tr>
                <td style="width: 54%;"><div class="destaque"><?= esc(($p->codigo ? $p->codigo . ' - ' : '') . $p->nome) ?></div><?php if (!empty($p->apelido)): ?><div class="sub"><?= esc($p->apelido) ?></div><?php endif; ?></td>
                <td style="width: 26%; white-space: nowrap;"><div class="rotulo">CNPJ/CPF</div><div class="valor"><?= esc($p->documento ?: '-') ?></div></td>
                <td style="width: 20%;"><div class="rotulo">Inscrição estadual</div><div class="valor"><?= esc($p->inscricao ?: '-') ?></div></td>
            </tr>
            <tr>
                <td><div class="rotulo">Endereço</div><div class="valor"><?= esc($enderecoDest ?: '-') ?></div><div class="sub"><?= esc($cidadeDest) ?></div></td>
                <td><div class="rotulo">Telefone</div><div class="valor"><?= esc($p->telefone ?: '-') ?></div></td>
                <td><div class="rotulo">E-mail</div><div class="valor"><?= esc($p->email ?: '-') ?></div></td>
            </tr>
        </table>
    </div>

    <?php if (!empty($d->itens)): ?>
        <table class="grade">
            <thead>
                <tr>
                    <th style="width: 5%;">Item</th>
                    <th style="width: 11%;">Código</th>
                    <th>Descrição</th>
                    <th style="width: 6%;">Un.</th>
                    <th class="num" style="width: 9%;">Qtde.</th>
                    <th class="num" style="width: 11%;">Unitário</th>
                    <th class="num" style="width: 9%;">Desconto</th>
                    <th class="num" style="width: 11%;">Total</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($d->itens as $i): ?>
                    <tr>
                        <td><?= esc($i->item) ?></td>
                        <td><?= esc($i->produto) ?><?php if (!empty($i->referencia)): ?><div class="sub"><?= esc($i->referencia) ?></div><?php endif; ?></td>
                        <td><?= esc($i->descricao) ?><?php if (!empty($i->complemento)): ?><div class="sub"><?= esc($i->complemento) ?></div><?php endif; ?></td>
                        <td><?= esc($i->unidade) ?></td>
                        <td class="num"><?= esc($qtd($i->quantidade, $n->casas_quantidade ?? 3)) ?></td>
                        <td class="num"><?= esc($unit($i->unitario)) ?></td>
                        <td class="num"><?= (float) $i->desconto ? esc($moeda($i->desconto)) : '' ?></td>
                        <td class="num"><?= esc($moeda($i->total)) ?></td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    <?php endif; ?>

    <?php if (!empty($d->servicos)): ?>
        <table class="grade">
            <thead>
                <tr>
                    <th style="width: 5%;">Item</th>
                    <th style="width: 11%;">Código</th>
                    <th>Serviço</th>
                    <th class="num" style="width: 9%;">Qtde.</th>
                    <th class="num" style="width: 11%;">Unitário</th>
                    <th class="num" style="width: 9%;">Desconto</th>
                    <th class="num" style="width: 11%;">Total</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($d->servicos as $s): ?>
                    <tr>
                        <td><?= esc($s->item) ?></td>
                        <td><?= esc($s->servico) ?></td>
                        <td><?= esc($s->descricao) ?><?php if (!empty($s->complemento)): ?><div class="sub"><?= esc($s->complemento) ?></div><?php endif; ?></td>
                        <td class="num"><?= esc($qtd($s->quantidade)) ?></td>
                        <td class="num"><?= esc($moeda($s->unitario)) ?></td>
                        <td class="num"><?= (float) $s->desconto ? esc($moeda($s->desconto)) : '' ?></td>
                        <td class="num"><?= esc($moeda($s->total)) ?></td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    <?php endif; ?>

    <?php
    $totais = array_filter([
        ['Produtos', $t->produtos, true], ['Desconto produtos', $t->desc_prod, false], ['Serviços', $t->servicos, false],
        ['Desconto serviços', $t->desc_serv, false], ['Frete', $t->frete, false], ['Seguro', $t->seguro, false],
        ['Outras despesas', $t->outras, false], ['Base do ICMS', $t->base_icms, false], ['ICMS', $t->icms, false],
        ['Base do ICMS ST', $t->base_st, false], ['ICMS ST', $t->icms_st, false], ['IPI', $t->ipi, false], ['ISS', $t->iss, false],
    ], fn($x) => $x[2] || (float) $x[1] != 0);
    $porLinha = 5;
    ?>
    <div class="caixa">
        <div class="caixa-titulo">Totais</div>
        <table class="largura campos">
            <?php foreach (array_chunk(array_values($totais), $porLinha) as $grupo): ?>
                <tr>
                    <?php foreach ($grupo as [$rotulo, $valor]): ?>
                        <td style="width: <?= 100 / ($porLinha + 1) ?>%;"><div class="rotulo"><?= esc($rotulo) ?></div><div class="valor"><?= esc($moeda($valor)) ?></div></td>
                    <?php endforeach; ?>
                    <?php for ($k = count($grupo); $k < $porLinha; $k++): ?><td></td><?php endfor; ?>
                    <td></td>
                </tr>
            <?php endforeach; ?>
            <tr>
                <td colspan="<?= $porLinha ?>"></td>
                <td style="text-align: right;"><div class="rotulo">Total</div><div class="destaque"><?= esc($moeda($t->total)) ?></div></td>
            </tr>
        </table>
    </div>

    <?php if (!empty($d->parcelas)): ?>
        <div class="caixa">
            <div class="caixa-titulo">Parcelas</div>
            <table class="largura campos">
                <?php foreach (array_chunk($d->parcelas, 4) as $grupo): ?>
                    <tr>
                        <?php foreach ($grupo as $x): ?>
                            <td style="width: 25%;"><span class="rotulo"><?= esc($x->documento ?: 'Parcela ' . $x->parcela) ?></span><br><?= esc($data($x->vencimento)) ?> · <b><?= esc($moeda($x->valor)) ?></b></td>
                        <?php endforeach; ?>
                        <?php for ($k = count($grupo); $k < 4; $k++): ?><td></td><?php endfor; ?>
                    </tr>
                <?php endforeach; ?>
            </table>
        </div>
    <?php endif; ?>

    <?php $vol = $n->volumes; ?>
    <?php if (!empty($d->transportadora) || (float) $vol->quantidade || (float) $vol->peso_bruto || $n->frete_por !== '' || $n->veiculo !== ''): ?>
        <div class="caixa">
            <div class="caixa-titulo">Transporte</div>
            <table class="largura campos">
                <tr>
                    <td style="width: 40%;"><div class="rotulo">Transportadora</div><div class="valor"><?= esc($d->transportadora ? $juntar([$d->transportadora->nome, $d->transportadora->documento], ' · ') : '-') ?></div></td>
                    <td style="width: 15%;"><div class="rotulo">Frete por conta</div><div class="valor"><?= esc($n->frete_por ?: '-') ?></div></td>
                    <td style="width: 15%;"><div class="rotulo">Veículo</div><div class="valor"><?= esc($n->veiculo ?: '-') ?></div></td>
                    <td style="width: 15%;"><div class="rotulo">Volumes</div><div class="valor"><?= esc(trim($qtd($vol->quantidade, 2) . ' ' . $vol->especie)) ?></div></td>
                    <td style="width: 15%;"><div class="rotulo">Peso bruto / líquido</div><div class="valor"><?= esc($qtd($vol->peso_bruto) . ' / ' . $qtd($vol->peso_liquido)) ?></div></td>
                </tr>
            </table>
        </div>
    <?php endif; ?>

    <?php if (trim((string) $n->observacoes) !== '' || !empty($n->dados_adicionais)): ?>
        <div class="caixa">
            <div class="caixa-titulo">Observações</div>
            <?php if (trim((string) $n->observacoes) !== ''): ?><div style="white-space: pre-line;"><?= esc($n->observacoes) ?></div><?php endif; ?>
            <?php foreach ($n->dados_adicionais ?? [] as $linha): ?><div><?= esc($linha) ?></div><?php endforeach; ?>
        </div>
    <?php endif; ?>

    <div class="rodape-doc">Emitido pelo Maestria ERP<?= $usuario ? ' por ' . esc($usuario) : '' ?> em <?= esc($emissao) ?>.</div>
</body>
</html>
