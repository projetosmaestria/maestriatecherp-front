<?php
/*
 * Livro de inventário (Registro de Inventário), como o RelInventario.pas do desktop: cabeçalho em todas as folhas
 * (título, nº do livro, empresa, inscrição estadual e a data dos estoques), itens com código, descrição, NCM, origem, unidade,
 * quantidade, custo e total, separação opcional por grupo e subgrupo (com os totais), total geral, a declaração de
 * exatidão com a assinatura e, opcionalmente, os termos de abertura e de encerramento. A folha (a partir da página
 * inicial) é escrita pelo controller em cada página (Inventories::renderizarLivro).
 *
 * Variáveis: $inventario, $empresa, $itens, $separar, $livro, $paginaInicial, $paginaFinal, $termos, $estilos.
 */
$texto = fn($v) => trim((string) ($v ?? ''));
$data = fn($iso) => $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
$meses = [1 => 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
$porExtenso = function ($iso) use ($meses) {
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $iso, $m)) {
        return '';
    }
    return (int) $m[3] . ' de ' . $meses[(int) $m[2]] . ' de ' . $m[1];
};
$moeda = fn($v) => number_format((float) $v, 2, ',', '.');
// Quantidade e custo com as casas decimais da empresa (Casas decimais da quantidade / do valor unitário), como o
// RelInventario do desktop (FormatoDec); sem elas na resposta, sem os zeros à direita (quantidade até 7 casas, custo 2 a 5)
$casasQtde = isset($empresa->casas_qtde) ? max(0, min(7, (int) $empresa->casas_qtde)) : null;
$casasUnit = isset($empresa->casas_unit) ? max(0, min(7, (int) $empresa->casas_unit)) : null;
$quantidade = function ($v) use ($casasQtde) {
    if ($casasQtde !== null) {
        return number_format((float) $v, $casasQtde, ',', '.');
    }
    $t = number_format((float) $v, 7, ',', '.');
    return rtrim(rtrim($t, '0'), ',');
};
$custo = function ($v) use ($casasUnit) {
    if ($casasUnit !== null) {
        return number_format((float) $v, $casasUnit, ',', '.');
    }
    $t = number_format((float) $v, 5, ',', '.');
    [$inteiro, $decimais] = explode(',', $t);
    return $inteiro . ',' . str_pad(rtrim($decimais, '0'), 2, '0');
};

$razao = $texto($empresa->razao_social ?? $empresa->nome ?? '');
$cnpj = $texto($empresa->cnpj ?? '');
$ie = $texto($empresa->ie ?? $empresa->inscricao_estadual ?? '');
$endereco = implode(', ', array_filter([$texto($empresa->endereco ?? ''), $texto($empresa->numero ?? ''), $texto($empresa->bairro ?? '')]));
$cidadeUf = implode(' - ', array_filter([$texto($empresa->cidade ?? ''), $texto($empresa->uf ?? '')]));
$numeroLivro = str_pad((string) $livro, 6, '0', STR_PAD_LEFT);
$dataFinal = $inventario->data_final ?? '';
$folhas = max(1, $paginaFinal - $paginaInicial + 1);
$totalGeral = 0.0;
foreach ($itens as $r) {
    $totalGeral += (float) ($r->total ?? ((float) $r->quantidade * (float) $r->custo));
}

$identificacao = function () use ($razao, $cnpj, $ie, $endereco, $cidadeUf) {
    return '<div class="dados">'
        . '<div><b>Empresa:</b> ' . esc($razao) . '</div>'
        . ($endereco !== '' ? '<div><b>Endereço:</b> ' . esc($endereco) . '</div>' : '')
        . ($cidadeUf !== '' ? '<div><b>Cidade:</b> ' . esc($cidadeUf) . '</div>' : '')
        . ($cnpj !== '' ? '<div><b>CNPJ:</b> ' . esc($cnpj) . '</div>' : '')
        . ($ie !== '' ? '<div><b>Inscrição estadual:</b> ' . esc($ie) . '</div>' : '')
        . '</div>';
};
$assinatura = function () use ($razao, $cidadeUf, $dataFinal, $porExtenso) {
    return '<p style="text-align:right">' . esc(trim(($cidadeUf !== '' ? $cidadeUf . ', ' : '') . $porExtenso($dataFinal))) . '.</p>'
        . '<div class="assinatura"><div class="linha">' . esc($razao) . '</div></div>';
};
$termo = function (string $titulo, string $verbo, bool $primeiro) use ($folhas, $paginaInicial, $paginaFinal, $numeroLivro, $razao, $identificacao, $assinatura) {
    return '<div class="termo' . ($primeiro ? ' primeiro' : '') . '">'
        . '<h2>' . esc($titulo) . '</h2>'
        . '<p>Contém este livro ' . $folhas . ' folha(s), numeradas de ' . $paginaInicial . ' a ' . $paginaFinal . ', que ' . $verbo
        . ' de Livro Registro de Inventário nº ' . esc($numeroLivro) . ' da empresa ' . esc($razao) . ', abaixo identificada:</p>'
        . $identificacao()
        . $assinatura()
        . '</div>';
};
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>Registro de inventário - livro <?= esc($numeroLivro) ?></title>
    <style><?= $estilos ?></style>
</head>
<body>
<?php if ($termos): ?>
    <?php // O termo de abertura é a primeira folha do livro: sai com o cabeçalho fixo (livro e folha), como as demais ?>
    <?= $termo('TERMO DE ABERTURA', 'servirá', true) ?>
    <div style="page-break-after: always;"></div>
<?php endif ?>

<div class="topo">
    <h1>REGISTRO DE INVENTÁRIO</h1>
    <div class="livro">Livro: <?= esc($numeroLivro) ?></div>
    <table>
        <tr>
            <td class="empresa">
                <div><b>Empresa:</b> <?= esc($razao) ?></div>
                <div><b>CNPJ:</b> <?= esc($cnpj) ?> &nbsp; <b>Inscrição estadual:</b> <?= esc($ie) ?></div>
                <div><b>Estoques existentes em</b> <?= esc($data($dataFinal)) ?></div>
            </td>
        </tr>
    </table>
</div>

<table class="itens">
    <thead>
        <tr>
            <th style="width:8%">Código</th>
            <th>Descrição do produto</th>
            <th style="width:9%">NCM</th>
            <th style="width:15%">Origem</th>
            <th style="width:5%">Unid.</th>
            <th style="width:10%" class="num">Quant.</th>
            <th style="width:10%" class="num">Custo</th>
            <th style="width:11%" class="num">Total</th>
        </tr>
    </thead>
    <tbody>
    <?php
    $grupoAtual = null;
    $subgrupoAtual = null;
    $totalGrupo = 0.0;
    $totalSubgrupo = 0.0;
    $nome = fn($codigo, $nome) => trim(((int) $codigo) . '/' . $texto($nome), '/');
    $fecharSubgrupo = function () use (&$totalSubgrupo, $moeda) {
        echo '<tr class="subtotal"><td colspan="7" class="num">Total do subgrupo</td><td class="num">' . $moeda($totalSubgrupo) . '</td></tr>';
    };
    $fecharGrupo = function () use (&$totalGrupo, $moeda) {
        echo '<tr class="subtotal"><td colspan="7" class="num">Total do grupo</td><td class="num">' . $moeda($totalGrupo) . '</td></tr>';
    };
    foreach ($itens as $r):
        $valor = (float) ($r->total ?? ((float) $r->quantidade * (float) $r->custo));
        if ($separar):
            $grupo = (int) ($r->grupo ?? 0);
            $subgrupo = (int) ($r->subgrupo ?? 0);
            if ($grupoAtual !== $grupo || $subgrupoAtual !== $subgrupo):
                if ($subgrupoAtual !== null) {
                    $fecharSubgrupo();
                }
                if ($grupoAtual !== null && $grupoAtual !== $grupo) {
                    $fecharGrupo();
                }
                if ($grupoAtual !== $grupo) {
                    $totalGrupo = 0.0;
                }
                $totalSubgrupo = 0.0;
                $grupoAtual = $grupo;
                $subgrupoAtual = $subgrupo;
                ?>
                <tr class="grupo"><td colspan="8">Grupo: <?= esc($nome($grupo, $r->grupo_nome ?? '')) ?> &nbsp;&nbsp; Subgrupo: <?= esc($nome($subgrupo, $r->subgrupo_nome ?? '')) ?></td></tr>
            <?php
            endif;
            $totalGrupo += $valor;
            $totalSubgrupo += $valor;
        endif;
        ?>
        <tr>
            <td><?= esc((string) $r->produto) ?></td>
            <td><?= esc($texto($r->descricao ?? '')) ?></td>
            <td><?= esc($texto($r->ncm ?? '')) ?></td>
            <td><?= esc($texto($r->origem ?? '')) ?></td>
            <td><?= esc($texto($r->unidade ?? '')) ?></td>
            <td class="num"><?= $quantidade($r->quantidade) ?></td>
            <td class="num"><?= $custo($r->custo ?? 0) ?></td>
            <td class="num"><?= $moeda($valor) ?></td>
        </tr>
    <?php endforeach ?>
    <?php
    if ($separar && $grupoAtual !== null) {
        $fecharSubgrupo();
        $fecharGrupo();
    }
    ?>
    <?php if (!$itens): ?>
        <tr><td colspan="8" style="text-align:center; padding:12px;">Nenhum item no inventário com as opções escolhidas.</td></tr>
    <?php endif ?>
        <tr class="total"><td colspan="7" class="num">Total geral</td><td class="num"><?= $moeda($totalGeral) ?></td></tr>
    </tbody>
</table>

<div class="declaracao">
    Reconhecemos a exatidão do presente Inventário de Mercadorias, procedidas do Balancete de Verificação, efetuado em
    <?= esc($data($dataFinal)) ?>, perfazendo um total de R$ <?= $moeda($totalGeral) ?>, para o qual damos nossa inteira fé
    em todos os termos e pormenores.
</div>
<?= $assinatura() ?>

<?php if ($termos): ?>
    <?= $termo('TERMO DE ENCERRAMENTO', 'serviu', false) ?>
<?php endif ?>
</body>
</html>
