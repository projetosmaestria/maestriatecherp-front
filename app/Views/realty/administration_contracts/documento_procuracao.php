<?php
/**
 * Procuração do proprietário, com o texto do modelo do desktop (RELATORIO/arquivos_de_relatorio/
 * relatorioProcuracaoProprietario.fr3). Recurso por empresa (contrato_adm_modelos): o texto nomeia a procuradora.
 * $c contrato, $e empresa administradora, $p proprietário.
 */
$v = fn($t) => esc(trim((string) ($t ?? '')));
$num = fn($n) => number_format((float) $n, 2, ',', '.');

// Identificação do imóvel por extenso, como LiteralPorExtenso (lib_sistema.pas): letras + zeros à esquerda + número
$extenso = function (string $literal): string {
    $numero = preg_replace('/\D/', '', $literal);
    $letras = preg_replace('/[^\p{L}]/u', '', $literal);
    if ($numero === '') {
        return $literal;
    }
    $unidades = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze',
        'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
    $dezenas = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
    $centenas = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
    $ate999 = function (int $n) use ($unidades, $dezenas, $centenas): string {
        if ($n === 100) return 'cem';
        $partes = [];
        if (intdiv($n, 100)) $partes[] = $centenas[intdiv($n, 100)];
        $resto = $n % 100;
        if ($resto && $resto < 20) $partes[] = $unidades[$resto];
        elseif ($resto) {
            $partes[] = $dezenas[intdiv($resto, 10)];
            if ($resto % 10) $partes[] = $unidades[$resto % 10];
        }
        return implode(' e ', $partes);
    };
    $zeros = min(strlen($numero) - strlen(ltrim($numero, '0')), 3);
    $valor = (int) $numero;
    $texto = '';
    if ($valor >= 1000) {
        $mil = intdiv($valor, 1000);
        $texto = ($mil === 1 ? '' : $ate999($mil) . ' ') . 'mil';
        if ($valor % 1000) $texto .= ' e ' . $ate999($valor % 1000);
    } elseif ($valor > 0) {
        $texto = $ate999($valor);
    }
    $prefixo = implode(', ', array_fill(0, $zeros, 'zero'));
    return trim($letras . ' ' . trim($prefixo . ' ' . $texto));
};
?>
<!DOCTYPE html>
<html lang="pt-br">
<head>
<meta charset="utf-8">
<title>Procuração · contrato nº <?= (int) $c->codigo ?></title>
<style>
    @page { margin: 2.5cm 2cm 2.2cm 2.5cm; }
    body { font-family: 'DejaVu Serif', serif; font-size: 11pt; line-height: 1.6; color: #111; }
    p { margin: 0 0 10pt; text-align: justify; }
    .titulo { text-align: center; font-weight: bold; font-size: 13pt; letter-spacing: 1px; margin-bottom: 26pt; }
    .paragrafo { text-indent: 50pt; }
    .assinatura { text-align: center; margin-top: 48pt; page-break-inside: avoid; }
</style>
</head>
<body>
    <p class="titulo">PROCURAÇÃO</p>

    <p class="paragrafo">Por este instrumento particular de procuração o(a) Sr. (a), <b><?= $v($p->nome) ?></b>, brasileiro, residente e domiciliado na
        <?= $v($p->endereco) ?> <?= $v($p->numero) ?> <?= $v($p->bairro) ?>, na cidade de <?= $v($p->cidade_uf) ?>, devidamente inscrito no CPF/CNPJ sob nº
        <?= $v($p->cnpj) ?> e portador da Carteira de Identidade nº <?= $v($p->rg) ?>.</p>

    <p class="paragrafo">Nomeia e constitui sua bastante procuradora a empresa EMPREENDIMENTOS IMOBILIÁRIOS INGÁ LTDA, devidamente inscrita no CNPJ/MF sob o n.º 79.157.889/0001-75, com sede na Avenida Horacio Raccanello Filho, 5145, 1 andar, sala 01, Zona 07, na cidade de Maringá-PR, para fim especial de, com amplos e gerais poderes, administrar o(s) imóvel(eis) de propriedade do outorgante a seguir relacionados(s):</p>

    <p style="margin-left:20pt">&bull;&emsp;<b>LOJA: <?= $v($c->imovel_nome) ?></b> ( <?= esc($extenso((string) $c->imovel_nome)) ?> )&emsp;-&emsp;<b>ÁREA: <?= $num($c->imovel_area ?? 0) ?> m<sup>2</sup></b></p>

    <p><b>LOCALIZAÇÃO:</b> Avenida São Paulo, 743, Zona 09 Shopping Avenida Center, Maringá-Pr.</p>

    <p class="paragrafo">Poderá a outorgada promover a locação do(s) referido(s) imóvel(eis) estipulando o prazo, garantias e alugueis, assinar contrato de locação e fiscalizar o cumprimento dos mesmos, receber os alugueis e, por conta do(a) outorgante, administrar o pagamento de impostos, taxas, e prestações relativas ao (s) imóveis(eis), representar o outorgante perante repartições Públicas Federais e Municipais, nos processos de qualquer natureza, especialmente nos processos de lançamento de impostos e taxas, podendo recorrer ao reclamar dos mesmos quando indevidos, requerer restituições dos aludidos impostos e taxas pagos indevidamente, dar quitação destes recebimento, representar o(a) outorgante em assembléia de condôminos aos quais o(s) imóvel(eis) acima mencionado(s) pertençam, podendo neste caso votar nas referidas assembléias e assinar as respectivas atas, contratar advogados com os poderes de cláusula para o fim especial de mover ações que se fizerem necessárias, contra os inquilinos do (s) citado(s) imóvel(eis) ou a quem de direito, podendo substabelecer.</p>

    <p style="text-align:center; margin-top:24pt"><?= $v($e->cidade) ?>-<?= $v($e->estado) ?>, <?= date('d/m/Y') ?>.</p>

    <div class="assinatura">
        <div>_____________________________________________________</div>
        <div><b><?= $v($p->nome) ?></b></div>
        <div>( PROPRIETÁRIO(A) )</div>
    </div>
</body>
</html>
