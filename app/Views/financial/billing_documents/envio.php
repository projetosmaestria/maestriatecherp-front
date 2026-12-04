<?php
/*
 * Declaração de conteúdo para envio (Billing_documents::envio), com o layout do declaracaoDeEnvio.fr3 do SAX desktop:
 * remetente (empresa da nota), destinatário, identificação dos bens (descrição, quantidade, peso com a unidade do
 * parâmetro DEFINICAO_KILO_GRAMA e valor), a declaração do remetente e as observações legais.
 * Variáveis: $d (GET /faturamentos/:id/documento/envio), $logo, $usuario, $emissao.
 */
$moeda = fn($v) => number_format((float) $v, 2, ',', '.');
$qtd = function ($v, $casas = 3) {
    $txt = number_format((float) $v, $casas, ',', '.');
    return strpos($txt, ',') !== false ? rtrim(rtrim($txt, '0'), ',') : $txt;
};
$juntar = fn(array $partes, string $sep = ' ') => implode($sep, array_filter(array_map(fn($x) => trim((string) $x), $partes), fn($x) => $x !== ''));
$r = $d->remetente;
$p = $d->destinatario;
$unidade = $d->unidade_peso ? ' ' . $d->unidade_peso : '';
?>
<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <title>Declaração de conteúdo - faturamento <?= esc($d->nota->numero) ?></title>
    <?= view('financial/billing_documents/estilos') ?>
    <style>
        body { font-size: 9pt; }
        table.bloco { width: 100%; border: 1px solid #374151; margin-bottom: 8px; }
        table.bloco td { padding: 4px 6px; border-bottom: 1px solid #d1d5db; }
        table.bloco td.r { width: 110px; font-weight: bold; font-size: 7.5pt; }
        table.bens { width: 100%; border: 1px solid #374151; margin-bottom: 8px; }
        table.bens th, table.bens td { border: 1px solid #9ca3af; padding: 4px 6px; }
        table.bens th { background: #e6eef5; font-size: 7.5pt; }
        .secao { font-weight: bold; text-align: center; background: #e6eef5; border: 1px solid #374151; border-bottom: none; padding: 4px; font-size: 8.5pt; }
        .texto { border: 1px solid #374151; padding: 8px 10px; margin-bottom: 8px; text-align: justify; line-height: 1.45; }
    </style>
</head>
<body>
    <table class="largura" style="margin-bottom: 10px;">
        <tr>
            <?php if (!empty($logo)): ?><td style="width: 130px;"><img src="<?= $logo ?>" style="max-width: 120px; max-height: 60px;"></td><?php endif; ?>
            <td style="text-align: center;"><h1 style="font-size: 15pt;">DECLARAÇÃO DE CONTEÚDO</h1></td>
            <?php if (!empty($logo)): ?><td style="width: 130px;"></td><?php endif; ?>
        </tr>
    </table>

    <div class="secao">REMETENTE</div>
    <table class="bloco">
        <tr><td class="r">REMETENTE:</td><td><?= esc($r->razao_social ?? '') ?></td></tr>
        <tr><td class="r">CPF/CNPJ:</td><td><?= esc($r->cnpj ?? '') ?></td></tr>
        <tr><td class="r">ENDEREÇO:</td><td><?= esc($juntar([$r->endereco ?? '', $r->numero ?? '', $r->complemento ?? '', $r->bairro ?? ''])) ?></td></tr>
        <tr><td class="r">CIDADE/UF:</td><td><?= esc($juntar([$r->cidade ?? '', $r->estado ?? ''], '-')) ?><?= !empty($r->cep) ? ' · CEP ' . esc($r->cep) : '' ?></td></tr>
    </table>

    <div class="secao">DESTINATÁRIO</div>
    <table class="bloco">
        <tr><td class="r">DESTINATÁRIO:</td><td><?= esc(($p->nome ?? '') ?: ($p->apelido ?? '')) ?></td></tr>
        <tr><td class="r">CPF/CNPJ:</td><td><?= esc($p->documento ?? '') ?></td></tr>
        <tr><td class="r">ENDEREÇO:</td><td><?= esc($juntar([$p->endereco ?? '', $p->numero ?? '', $p->complemento ?? '', $p->bairro ?? ''])) ?></td></tr>
        <tr><td class="r">CIDADE/UF:</td><td><?= esc($juntar([$p->cidade ?? '', $p->estado ?? ''], '-')) ?><?= !empty($p->cep) ? ' · CEP ' . esc($p->cep) : '' ?></td></tr>
    </table>

    <div class="secao">IDENTIFICAÇÃO DOS BENS</div>
    <table class="bens">
        <thead>
            <tr>
                <th style="text-align: left;">DISCRIMINAÇÃO DO CONTEÚDO</th>
                <th class="num" style="width: 14%;">QUANTIDADE</th>
                <th class="num" style="width: 14%;">PESO</th>
                <th class="num" style="width: 14%;">VALOR</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($d->itens as $i): ?>
                <tr>
                    <td><?= esc($i->descricao) ?></td>
                    <td class="num"><?= esc($qtd($i->quantidade)) ?></td>
                    <td class="num"><?= esc($qtd($i->peso) . $unidade) ?></td>
                    <td class="num"><?= esc($moeda($i->total)) ?></td>
                </tr>
            <?php endforeach; ?>
            <tr>
                <td><b>TOTAL</b></td>
                <td class="num"><b><?= esc($qtd($d->totais->quantidade)) ?></b></td>
                <td class="num"><b><?= esc($qtd($d->totais->peso) . $unidade) ?></b></td>
                <td class="num"><b><?= esc($moeda($d->totais->total)) ?></b></td>
            </tr>
        </tbody>
    </table>

    <div class="secao">DECLARAÇÃO</div>
    <div class="texto">
        <p style="margin-top: 0;">Declaro, não ser pessoa física ou jurídica, que realize, com habitualidade ou em volume que caracterize intuito comercial, operações de circulação de mercadoria, ainda que estas se iniciem no exterior, que o conteúdo declarado não está sujeito à tributação, e que sou o único responsável por eventuais penalidades ou danos decorrentes de informações inverídicas.</p>
        <p>Declaro ainda que não estou postando conteúdo inflamável, explosivo, causador de combustão espontânea, tóxico, corrosivo, gás ou qualquer outro conteúdo que constitua perigo, conforme o art. 13 da Lei Postal nº 6.538/78.</p>
        <table class="largura" style="margin-top: 24px;">
            <tr>
                <td style="width: 55%; white-space: nowrap;">____________________, ____ de ____________ de ______</td>
                <td style="width: 45%; padding-left: 20px;"><div class="linha-assinatura" style="margin-top: 14px;">Assinatura do Declarante/Remetente</div></td>
            </tr>
        </table>
    </div>

    <div class="texto">
        <b>OBSERVAÇÕES:</b>
        <p>I. É Contribuinte de ICMS qualquer pessoa física ou jurídica, que realize, com habitualidade ou em volume que caracterize intuito comercial, operações de circulação de mercadoria ou prestações de serviços de transportes interestadual e intermunicipal e de comunicação, ainda que as operações e prestações se iniciem no exterior (Lei Complementar nº 87/96 Art. 4º).</p>
        <p style="margin-bottom: 0;">II. Constitui crime contra a ordem tributária suprimir ou reduzir tributo, ou contribuição social e qualquer acessório (Lei 8.137/90 Art. 1º, V).</p>
    </div>
    <div class="sub"><b>Atenção:</b> O declarante/remetente é responsável exclusivamente pelas informações declaradas.</div>
    <div class="rodape-doc">Faturamento nº <?= esc($d->nota->numero) ?> (série <?= esc($d->nota->serie) ?>) · Emitido pelo Maestria ERP<?= $usuario ? ' por ' . esc($usuario) : '' ?> em <?= esc($emissao) ?>.</div>
</body>
</html>
