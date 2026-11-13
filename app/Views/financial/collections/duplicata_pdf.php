<?php
/**
 * Duplicata de venda mercantil (desktop: QRDUPLICATA), duas por página. $paginas = [[duplicata, duplicata?], ...]
 * Cada duplicata vem de POST /cobranca/duplicata. $logos[empresa] = data URI ou null.
 */
$e = fn($t) => esc((string) $t);
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<style>
    @page { margin: 12mm 12mm; }
    body { font-family: "DejaVu Sans", sans-serif; font-size: 8.5px; color: #111; }
    .pagina { page-break-after: always; }
    .pagina:last-child { page-break-after: auto; }
    .dup { border: 1.2px solid #222; padding: 6px 8px; height: 120mm; position: relative; margin-bottom: 6mm; overflow: hidden; }
    .topo { width: 100%; border-collapse: collapse; }
    .topo td { vertical-align: top; }
    .logo { max-height: 48px; max-width: 130px; }
    .emp-nome { font-size: 11px; font-weight: bold; }
    .titulo { text-align: right; font-size: 13px; font-weight: bold; letter-spacing: .5px; }
    .titulo small { display: block; font-size: 8px; font-weight: normal; }
    table.grade { width: 100%; border-collapse: collapse; margin-top: 6px; }
    table.grade th, table.grade td { border: 1px solid #444; padding: 3px 4px; }
    table.grade th { background: #eef1f4; font-size: 7.5px; text-transform: uppercase; font-weight: bold; }
    .num { text-align: right; white-space: nowrap; }
    .rot { font-size: 7px; color: #444; text-transform: uppercase; display: block; }
    .val { font-size: 9px; }
    .extenso { border: 1px solid #444; padding: 4px; margin-top: 6px; font-size: 9px; background: #fafafa; }
    .texto { margin-top: 6px; font-size: 8px; line-height: 1.4; }
    .assin { width: 100%; margin-top: 18px; border-collapse: collapse; }
    .assin td { width: 50%; text-align: center; padding: 0 12px; font-size: 7.5px; }
    .assin .linha { border-top: 1px solid #333; padding-top: 2px; }
    .banco { position: absolute; right: 8px; bottom: 6px; font-size: 7px; color: #666; }
</style>
</head>
<body>
<?php foreach ($paginas as $pagina): ?>
<div class="pagina">
<?php foreach ($pagina as $d): $emp = $d->empresa; $s = $d->sacado; ?>
    <div class="dup">
        <table class="topo">
            <tr>
                <td style="width:140px"><?php if (!empty($logos[$emp->codigo])): ?><img class="logo" src="<?= $logos[$emp->codigo] ?>"><?php endif ?></td>
                <td>
                    <div class="emp-nome"><?= $e($emp->razao_social) ?></div>
                    <div><?= $e(trim($emp->endereco . ($emp->complemento ? ' - ' . $emp->complemento : ''))) ?><?= $emp->bairro ? ' - ' . $e($emp->bairro) : '' ?></div>
                    <div><?= $e(trim($emp->cidade . ($emp->estado ? '-' . $emp->estado : ''))) ?><?= $emp->telefone ? ' · Tel. ' . $e($emp->telefone) : '' ?><?= $emp->cep ? ' · CEP ' . $e($emp->cep) : '' ?></div>
                    <div>CNPJ <?= $e($emp->cnpj) ?><?= $emp->inscricao ? ' · Inscr. estadual ' . $e($emp->inscricao) : '' ?></div>
                </td>
                <td class="titulo">DUPLICATA<small>Data da emissão: <?= $e($dataBr($d->emissao ?? null)) ?></small></td>
            </tr>
        </table>

        <table class="grade">
            <tr>
                <th colspan="2">Fatura / nota fiscal</th>
                <th colspan="2">Duplicata</th>
                <th rowspan="2" style="width:18%">Vencimento</th>
                <th rowspan="2" style="width:20%">Para uso da instituição financeira</th>
            </tr>
            <tr><th>Valor R$</th><th>Número</th><th>Valor R$</th><th>Número</th></tr>
            <tr>
                <td class="num"><?= $d->fatura_valor !== null && $d->fatura_valor > 0 ? $e(number_format((float) $d->fatura_valor, 2, ',', '.')) : '' ?></td>
                <td><?= $e($d->fatura_numero) ?></td>
                <td class="num"><b><?= $e(number_format((float) $d->valor, 2, ',', '.')) ?></b></td>
                <td><?= $e($d->numero) ?></td>
                <td style="text-align:center"><b><?= $e($dataBr($d->vencimento ?? null)) ?></b></td>
                <td></td>
            </tr>
        </table>
        <?php if (!empty($d->documentos)): ?>
            <div class="texto">* Duplicata agrupando os documentos: <?= $e($d->documentos) ?></div>
        <?php endif ?>

        <table class="grade">
            <tr>
                <td colspan="3"><span class="rot">Nome do sacado</span><span class="val"><b><?= $e($s->nome) ?></b></span></td>
                <td><span class="rot">Telefone</span><span class="val"><?= $e($s->telefone) ?></span></td>
            </tr>
            <tr>
                <td colspan="2"><span class="rot">Endereço</span><span class="val"><?= $e($s->endereco) ?></span></td>
                <td colspan="2"><span class="rot">Bairro</span><span class="val"><?= $e($s->bairro) ?></span></td>
            </tr>
            <tr>
                <td><span class="rot">Município</span><span class="val"><?= $e($s->cidade) ?></span></td>
                <td><span class="rot">Estado</span><span class="val"><?= $e($s->estado) ?></span></td>
                <td><span class="rot">CEP</span><span class="val"><?= $e($s->cep) ?></span></td>
                <td><span class="rot">Praça de pagamento</span><span class="val"><?= $e($s->cidade) ?></span></td>
            </tr>
            <tr>
                <td colspan="2"><span class="rot">CNPJ/CPF</span><span class="val"><?= $e($s->documento) ?></span></td>
                <td colspan="2"><span class="rot">Inscrição estadual/RG</span><span class="val"><?= $e($s->inscricao) ?></span></td>
            </tr>
        </table>

        <div class="extenso"><span class="rot">Valor por extenso</span><?= $e(mb_strtoupper((string) $d->valor_extenso)) ?></div>

        <div class="texto">
            Reconheço(emos) a exatidão desta duplicata de venda mercantil, na importância acima, que pagarei(emos) a
            <b><?= $e($emp->razao_social) ?></b>, ou à sua ordem, na praça e no vencimento indicados.
            Na falta de pagamento no vencimento serão cobrados juros legais e despesas bancárias.
            <?php foreach (($d->instrucoes ?? []) as $instrucao): ?><br><?= nl2br($e($instrucao)) ?><?php endforeach ?>
        </div>

        <table class="assin">
            <tr>
                <td><div style="height:22px"></div><div class="linha">Data do aceite</div></td>
                <td><div style="height:22px"></div><div class="linha">Assinatura do sacado</div></td>
            </tr>
        </table>
        <?php if (!empty($d->codigo)): ?><div class="banco">Título <?= $e($d->codigo) ?></div><?php endif ?>
    </div>
<?php endforeach ?>
</div>
<?php endforeach ?>
</body>
</html>
