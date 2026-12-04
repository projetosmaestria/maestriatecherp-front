<?php
/**
 * Impressão do orçamento/pedido de compra (Dompdf, A4 retrato, pensada para enviar ao fornecedor e imprimir em preto e
 * branco). Um orçamento por bloco, cada um começando em página nova. Dados de GET /orcamentos_compra/impressao.
 * Variáveis: $orcamentos, $logos (filial => data URI), $comPrecos, $emissao, $usuario.
 * Mesmas informações dos modelos de impressão "OC"/"PC" do SAX desktop; sem preços, as colunas de valor ficam em
 * branco para o fornecedor preencher (pedido de cotação).
 */
$data = fn($d) => $d ? date('d/m/Y', strtotime($d)) : '';
$moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
// Casas decimais de compras (Empresa > Parâmetros): quantidade sem zeros à direita; unitário com 2 a N casas
$qtd = function ($v, int $casas) {
    $t = number_format((float) $v, max(0, $casas), ',', '.');
    return $casas > 0 ? rtrim(rtrim($t, '0'), ',') : $t;
};
$unitario = function ($v, int $casas) {
    $casas = max(2, $casas);
    $t = number_format((float) $v, $casas, ',', '.');
    [$inteiro, $dec] = explode(',', $t);
    $dec = rtrim($dec, '0');
    return $inteiro . ',' . str_pad($dec, 2, '0');
};
$juntar = fn(array $partes, string $sep = ' · ') => implode($sep, array_filter(array_map(fn($p) => trim((string) $p), $partes), fn($p) => $p !== ''));
?>
<!DOCTYPE html>
<html lang="pt-br">
<head>
<meta charset="utf-8">
<title><?= esc(count($orcamentos) === 1 ? ($orcamentos[0]->tipo === 'pedido' ? 'Pedido de compra ' : 'Orçamento de compra ') . $orcamentos[0]->codigo : 'Orçamentos de compra') ?></title>
<style>
    @page { margin: 12mm 11mm 17mm 11mm; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 8pt; color: #111; }
    .orcamento + .orcamento { page-break-before: always; }
    table { border-collapse: collapse; width: 100%; }
    td, th { vertical-align: top; }

    .cabecalho td { vertical-align: middle; }
    .cabecalho .logo { width: 128px; padding-right: 8px; }
    .cabecalho .logo img { max-width: 120px; max-height: 56px; }
    .empresa-nome { font-size: 11.5pt; font-weight: bold; }
    .empresa-dados { color: #333; line-height: 1.4; font-size: 7.5pt; }
    .documento { width: 168px; border: 1.5px solid #111; text-align: center; padding: 5px 4px; }
    .documento .tipo { font-size: 8pt; font-weight: bold; text-transform: uppercase; letter-spacing: .4px; }
    .documento .numero { font-size: 17pt; font-weight: bold; line-height: 1.15; }
    .documento .data { font-size: 7.5pt; color: #333; }
    .linha-forte { border-bottom: 1.5px solid #111; margin: 6px 0 7px; }

    .aviso-cotacao { border: 1px dashed #111; padding: 5px 7px; margin-bottom: 7px; font-size: 8pt; }

    .quadros td.quadro { width: 50%; border: 1px solid #888; padding: 5px 7px; }
    .quadros td.espaco { width: 8px; border: 0; padding: 0; }
    .rotulo { font-size: 6.5pt; font-weight: bold; text-transform: uppercase; letter-spacing: .4px; color: #444; margin-bottom: 2px; }
    .destaque { font-weight: bold; font-size: 9pt; }
    .dados { line-height: 1.45; }
    .dados b { font-weight: bold; }

    h2 { font-size: 8pt; text-transform: uppercase; letter-spacing: .4px; margin: 9px 0 3px; }
    table.itens { margin-top: 2px; }
    table.itens thead { display: table-header-group; }
    table.itens th { border-top: 1.5px solid #111; border-bottom: 1px solid #111; font-size: 6.8pt; text-transform: uppercase; padding: 3px 3px; text-align: left; }
    table.itens th.num { text-align: right; padding-left: 6px; }
    table.itens th.continua { border: 0; font-size: 6.8pt; font-weight: normal; text-transform: none; color: #444; padding: 0 0 2px; }
    table.itens td { border-bottom: 1px solid #bbb; padding: 3px 3px; }
    table.itens tr { page-break-inside: avoid; }
    .num { text-align: right; white-space: nowrap; }
    table.itens .seq { padding-right: 10px; }
    .centro { text-align: center; }
    .sub { color: #444; font-size: 6.8pt; }
    .preencher { border-left: 1px solid #bbb; }

    .resumo td { padding: 0; }
    .totais { border: 1px solid #888; }
    .totais td { padding: 2px 7px; }
    .totais .geral td { border-top: 1.5px solid #111; font-weight: bold; font-size: 10pt; padding-top: 3px; padding-bottom: 3px; }
    .condicoes { border: 1px solid #888; padding: 5px 7px; line-height: 1.5; }
    .parcelas td, .parcelas th { padding: 1px 4px; font-size: 7.3pt; }
    .parcelas th { text-align: left; border-bottom: 1px solid #888; font-size: 6.5pt; text-transform: uppercase; }

    .observacoes { border: 1px solid #888; padding: 5px 7px; white-space: pre-line; line-height: 1.45; }
    .resumo, .campos-cotacao, .fechamento { page-break-inside: avoid; }
    .assinaturas { margin-top: 16px; page-break-inside: avoid; }
    .nowrap { white-space: nowrap; }
    .assinaturas td { width: 50%; padding: 0 10px; text-align: center; font-size: 7.3pt; }
    .assinaturas .traco { border-top: 1px solid #111; padding-top: 3px; margin-top: 30px; }
    .campos-cotacao td { border: 1px solid #888; padding: 4px 6px; height: 22px; width: 33%; font-size: 6.8pt; color: #444; }

    .rodape { position: fixed; bottom: -11mm; left: 0; right: 0; font-size: 6.8pt; color: #444; border-top: 1px solid #bbb; padding-top: 3px; }
</style>
</head>
<body>
<div class="rodape">Emitido em <?= esc($emissao) ?><?= $usuario ? ' por ' . esc($usuario) : '' ?> · Maestria ERP</div>

<?php foreach ($orcamentos as $o):
    $e = $o->empresa;
    $f = $o->fornecedor;
    $pedido = $o->tipo === 'pedido';
    $tipo = $pedido ? 'Pedido de compra' : 'Orçamento de compra';
    $cq = (int) ($o->casas->quantidade ?? 3);
    $cu = (int) ($o->casas->unitario ?? 2);
    $logo = $logos[$e->codigo] ?? null;
    $temCodigoFornecedor = (bool) array_filter($o->itens, fn($i) => $i->codigo_fornecedor !== '');
    $temDesconto = $comPrecos && array_filter($o->itens, fn($i) => (float) $i->desconto > 0);
    $nomeEmpresa = $e->nome_fantasia ?: $e->razao_social;
    $nomeFornecedor = $f->razao_social ?: $f->nome_fantasia;
    $v = $o->valores;
?>
<div class="orcamento">
    <table class="cabecalho">
        <tr>
            <?php if ($logo): ?>
                <td class="logo"><img src="<?= $logo ?>" alt=""></td>
            <?php endif ?>
            <td>
                <div class="empresa-nome"><?= esc($nomeEmpresa) ?></div>
                <div class="empresa-dados">
                    <?php if ($e->razao_social && $e->razao_social !== $nomeEmpresa): ?><?= esc($e->razao_social) ?><br><?php endif ?>
                    <?= esc($juntar([$e->cnpj ? 'CNPJ ' . $e->cnpj : '', $e->ie ? 'IE ' . $e->ie : ''])) ?><br>
                    <?= esc($juntar([$e->endereco, $e->bairro], ' - ')) ?><br>
                    <?= esc($juntar([$e->cep ? 'CEP ' . $e->cep : '', $juntar([$e->cidade, $e->uf], '/')], ' - ')) ?><br>
                    <?= esc($juntar([$e->telefone ? 'Fone ' . $e->telefone : '', $e->email, $e->site])) ?>
                </div>
            </td>
            <td class="documento">
                <div class="tipo"><?= esc($tipo) ?></div>
                <div class="numero">Nº <?= esc($o->codigo) ?></div>
                <div class="data">Emissão: <?= $data($o->data_cadastro) ?></div>
                <?php if ($pedido && $o->data_pedido): ?><div class="data">Pedido em: <?= $data($o->data_pedido) ?></div><?php endif ?>
            </td>
        </tr>
    </table>
    <div class="linha-forte"></div>

    <?php if (!$comPrecos): ?>
        <div class="aviso-cotacao">
            <b>Solicitação de cotação.</b> Informe o preço unitário e o total de cada item, o prazo de entrega, a validade da proposta
            e as condições de pagamento, e devolva este documento <?= $o->comprador && $o->comprador->email ? 'para ' . esc($o->comprador->email) : 'ao comprador' ?>.
        </div>
    <?php endif ?>

    <table class="quadros">
        <tr>
            <td class="quadro">
                <div class="rotulo">Fornecedor</div>
                <div class="destaque"><?= esc($nomeFornecedor) ?></div>
                <div class="dados">
                    <?php if ($f->nome_fantasia && $f->nome_fantasia !== $nomeFornecedor): ?><?= esc($f->nome_fantasia) ?><br><?php endif ?>
                    <?= esc($juntar(['Código ' . $f->codigo, $f->documento ? (strlen(preg_replace('/\D/', '', $f->documento)) === 11 ? 'CPF ' : 'CNPJ ') . $f->documento : '', $f->ie ? 'IE ' . $f->ie : ''])) ?><br>
                    <?php if ($f->endereco || $f->bairro): ?><?= esc($juntar([$f->endereco, $f->bairro], ' - ')) ?><br><?php endif ?>
                    <?php if ($f->cep || $f->cidade): ?><?= esc($juntar([$f->cep ? 'CEP ' . $f->cep : '', $juntar([$f->cidade, $f->uf], '/')], ' - ')) ?><br><?php endif ?>
                    <?php if ($f->contato): ?><b>Contato:</b> <?= esc($f->contato) ?><br><?php endif ?>
                    <?php if ($f->telefone || $f->celular || $f->fax): ?><b>Fone:</b> <?= esc($juntar([$f->telefone, $f->celular, $f->fax], ' / ')) ?><br><?php endif ?>
                    <?php if ($f->email): ?><b>E-mail:</b> <?= esc($f->email) ?><?php endif ?>
                </div>
            </td>
            <td class="espaco"></td>
            <td class="quadro">
                <div class="rotulo">Dados do <?= $pedido ? 'pedido' : 'orçamento' ?></div>
                <div class="dados">
                    <?php if ($o->comprador): ?>
                        <b>Comprador:</b> <?= esc($o->comprador->nome) ?><br>
                        <?php if ($o->comprador->telefone || $o->comprador->celular || $o->comprador->email): ?>
                            <span class="sub"><?= esc($juntar([$juntar([$o->comprador->telefone, $o->comprador->celular], ' / '), $o->comprador->email])) ?></span><br>
                        <?php endif ?>
                    <?php endif ?>
                    <?php if ($o->solicitante): ?><b>Solicitante:</b> <?= esc($o->solicitante->nome) ?><br><?php endif ?>
                    <?php if ($o->setor): ?><b>Setor:</b> <?= esc($o->setor->nome) ?><br><?php endif ?>
                    <?php if ($o->entrega->data): ?><b>Previsão de entrega:</b> <?= $data($o->entrega->data) ?><?= $o->entrega->hora ? ' às ' . esc($o->entrega->hora) : '' ?><br><?php endif ?>
                    <?php if ($o->numero_pedido_fornecedor): ?><b>Nº do pedido no fornecedor:</b> <?= esc($o->numero_pedido_fornecedor) ?><br><?php endif ?>
                    <b>Situação:</b> <?= esc($o->situacao_nome) ?>
                </div>
            </td>
        </tr>
    </table>

    <h2>Produtos</h2>
    <table class="itens">
        <thead>
            <tr><th class="continua" colspan="<?= 5 + ($temCodigoFornecedor ? 1 : 0) + ($temDesconto ? 1 : 0) + 2 ?>"><?= esc($tipo) ?> nº <?= esc($o->codigo) ?> · <?= esc($nomeFornecedor) ?></th></tr>
            <tr>
                <th class="num seq" style="width: 26px;">Nº</th>
                <th style="width: 44px;">Código</th>
                <?php if ($temCodigoFornecedor): ?><th style="width: 62px;">Cód. fornecedor</th><?php endif ?>
                <th>Descrição</th>
                <th class="centro" style="width: 30px;">Un.</th>
                <th class="num" style="width: 50px;">Quant.</th>
                <th class="num" style="width: 62px;">Unitário</th>
                <?php if ($temDesconto): ?><th class="num" style="width: 52px;">Desconto</th><?php endif ?>
                <th class="num" style="width: 70px;">Total</th>
            </tr>
        </thead>
        <tbody>
        <?php if (!$o->itens): ?>
            <tr><td colspan="9" class="sub">Nenhum produto.</td></tr>
        <?php endif ?>
        <?php foreach ($o->itens as $k => $i):
            $detalhes = $juntar([$i->referencia ? 'Ref. ' . $i->referencia : '', $i->numero_fabricante ? 'Nº fabricante ' . $i->numero_fabricante : '', $i->marca ? 'Marca ' . $i->marca : '']);
        ?>
            <tr>
                <td class="num seq"><?= $k + 1 ?></td>
                <td><?= esc($i->produto) ?></td>
                <?php if ($temCodigoFornecedor): ?><td><?= esc($i->codigo_fornecedor) ?></td><?php endif ?>
                <td>
                    <?= esc($i->descricao) ?>
                    <?php if ($i->complemento): ?><br><span class="sub"><?= esc($i->complemento) ?></span><?php endif ?>
                    <?php if ($detalhes): ?><br><span class="sub"><?= esc($detalhes) ?></span><?php endif ?>
                </td>
                <td class="centro"><?= esc($i->unidade) ?></td>
                <td class="num"><?= $qtd($i->quantidade, $cq) ?></td>
                <?php if ($comPrecos): ?>
                    <td class="num"><?= $unitario($i->unitario, $cu) ?></td>
                    <?php if ($temDesconto): ?><td class="num"><?= (float) $i->desconto > 0 ? number_format((float) $i->desconto, 2, ',', '.') : '' ?></td><?php endif ?>
                    <td class="num"><?= number_format((float) $i->total, 2, ',', '.') ?></td>
                <?php else: ?>
                    <td class="preencher"></td>
                    <td class="preencher"></td>
                <?php endif ?>
            </tr>
        <?php endforeach ?>
        </tbody>
    </table>

    <?php if ($o->servicos): ?>
        <h2>Serviços</h2>
        <table class="itens">
            <thead>
                <tr>
                    <th class="num seq" style="width: 26px;">Nº</th>
                    <th style="width: 44px;">Código</th>
                    <th>Descrição</th>
                    <th class="num" style="width: 50px;">Quant.</th>
                    <th class="num" style="width: 62px;">Unitário</th>
                    <th class="num" style="width: 70px;">Total</th>
                </tr>
            </thead>
            <tbody>
            <?php foreach ($o->servicos as $k => $s): ?>
                <tr>
                    <td class="num seq"><?= $k + 1 ?></td>
                    <td><?= esc($s->servico) ?></td>
                    <td><?= esc($s->descricao) ?></td>
                    <td class="num"><?= $qtd($s->quantidade, $cq) ?></td>
                    <?php if ($comPrecos): ?>
                        <td class="num"><?= $unitario($s->unitario, $cu) ?></td>
                        <td class="num"><?= number_format((float) $s->total, 2, ',', '.') ?></td>
                    <?php else: ?>
                        <td class="preencher"></td>
                        <td class="preencher"></td>
                    <?php endif ?>
                </tr>
            <?php endforeach ?>
            </tbody>
        </table>
    <?php endif ?>

    <div class="bloco-final">
        <table class="resumo" style="margin-top: 9px;">
            <tr>
                <td style="<?= $comPrecos ? 'width: 62%; padding-right: 8px;' : '' ?>">
                    <div class="rotulo">Condições</div>
                    <div class="condicoes">
                        <b>Itens:</b> <?= count($o->itens) ?> <?= count($o->itens) === 1 ? 'produto' : 'produtos' ?><?= $o->servicos ? ' e ' . count($o->servicos) . (count($o->servicos) === 1 ? ' serviço' : ' serviços') : '' ?><br>
                        <b>Forma de pagamento:</b> <?= esc($o->forma_pagamento ?: 'A combinar') ?><br>
                        <b>Frete:</b> <?= esc($o->frete->nome) ?><?php if ($o->frete->placa): ?> · Placa <?= esc($o->frete->placa) ?><?php endif ?><br>
                        <b>Transportadora:</b> <?php if ($t = $o->frete->transportadora): ?><?= esc($t->nome) ?><?= $t->documento ? ' · <span class="nowrap">CNPJ ' . esc($t->documento) . '</span>' : '' ?><?= $t->telefone ? ' · <span class="nowrap">' . esc($t->telefone) . '</span>' : '' ?><?php else: ?>Não informada<?php endif ?><br>
                        <b>Prazo de entrega:</b> <?= $o->entrega->data ? $data($o->entrega->data) . ($o->entrega->hora ? ' às ' . esc($o->entrega->hora) : '') : 'A combinar' ?><br>
                        <b>Local de entrega:</b> <?= esc($juntar([$nomeEmpresa, $e->endereco, $e->bairro, $juntar([$e->cidade, $e->uf], '/')], ', ')) ?><?= $o->setor ? ' (' . esc($o->setor->nome) . ')' : '' ?>
                        <?php if ($o->entrega->info): ?><br><b>Informações da entrega:</b> <?= esc($o->entrega->info) ?><?php endif ?>
                        <?php /* Parcelas e vencimentos só no pedido; no orçamento o fornecedor ainda vai propor as condições */ ?>
                        <?php if ($pedido && $comPrecos && $o->parcelas): ?>
                            <table class="parcelas" style="margin-top: 4px; width: auto;">
                                <tr><th>Parcela</th><th>Vencimento</th><th class="num">Valor</th><th>Tipo</th></tr>
                                <?php foreach ($o->parcelas as $p): ?>
                                    <tr><td><?= esc($p->parcela) ?>/<?= count($o->parcelas) ?></td><td><?= $data($p->vencimento) ?></td><td class="num"><?= $moeda($p->valor) ?></td><td><?= esc($p->tipo) ?></td></tr>
                                <?php endforeach ?>
                            </table>
                        <?php endif ?>
                    </div>
                </td>
                <?php if ($comPrecos): ?>
                    <td style="width: 38%;">
                        <div class="rotulo">Totais</div>
                        <table class="totais">
                            <tr><td>Produtos</td><td class="num"><?= $moeda($v->produtos) ?></td></tr>
                            <?php if ((float) $v->servicos): ?><tr><td>Serviços</td><td class="num"><?= $moeda($v->servicos) ?></td></tr><?php endif ?>
                            <?php if ((float) $v->descontos): ?><tr><td>Descontos</td><td class="num">- <?= $moeda($v->descontos) ?></td></tr><?php endif ?>
                            <tr><td>Frete</td><td class="num"><?= $moeda($v->frete) ?></td></tr>
                            <?php if ((float) $v->seguro): ?><tr><td>Seguro</td><td class="num"><?= $moeda($v->seguro) ?></td></tr><?php endif ?>
                            <tr><td>Outras despesas</td><td class="num"><?= $moeda($v->outras_despesas) ?></td></tr>
                            <?php if ((float) $v->ipi): ?><tr><td>IPI</td><td class="num"><?= $moeda($v->ipi) ?></td></tr><?php endif ?>
                            <?php if ((float) $v->icms_st): ?><tr><td>ICMS ST</td><td class="num"><?= $moeda($v->icms_st) ?></td></tr><?php endif ?>
                            <tr class="geral"><td>Total geral</td><td class="num"><?= $moeda($v->total) ?></td></tr>
                        </table>
                    </td>
                <?php endif ?>
            </tr>
        </table>

        <div class="fechamento">
        <?php if ($o->observacoes !== ''): ?>
            <h2>Observações</h2>
            <div class="observacoes"><?= esc($o->observacoes) ?></div>
        <?php endif ?>

        <?php if (!$comPrecos): ?>
            <h2>Proposta do fornecedor</h2>
            <table class="campos-cotacao">
                <tr><td>Prazo de entrega</td><td>Validade da proposta</td><td>Condição de pagamento</td></tr>
                <tr><td>Frete (CIF/FOB) e valor</td><td>Total da proposta</td><td>Vendedor / contato</td></tr>
            </table>
        <?php endif ?>

        <table class="assinaturas">
            <tr>
                <td><div class="traco"><?= esc($o->comprador ? $o->comprador->nome : 'Comprador') ?><br><?= esc($nomeEmpresa) ?></div></td>
                <td><div class="traco">De acordo do fornecedor: nome, data e assinatura<br><?= esc($nomeFornecedor) ?></div></td>
            </tr>
        </table>
        </div>
    </div>
</div>
<?php endforeach ?>
</body>
</html>
