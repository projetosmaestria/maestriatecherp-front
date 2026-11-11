<?php
/**
 * Instrumento particular de contrato de administração de imóveis, com o texto do modelo do desktop
 * (RELATORIO/arquivos_de_relatorio/relatorioContratoAdministracao.fr3). Recurso por empresa (contrato_adm_modelos).
 * $c contrato, $e empresa administradora com o representante, $proprietarios os que recebem repasse.
 */
$v = fn($t) => esc(trim((string) ($t ?? '')));
$num = fn($n) => number_format((float) $n, 2, ',', '.');
$meses = [1 => 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
$dataExtenso = (int) date('j') . ' de ' . $meses[(int) date('n')] . ' de ' . date('Y');
// Comissão: taxa de administração do proprietário principal; a do 13º é a do contrato ou, sem ela, o dobro (como o modelo)
$principal = null;
foreach ($proprietarios as $p) {
    if ($p->principal === 'S') {
        $principal = $p;
        break;
    }
}
$principal = $principal ?: ($proprietarios[0] ?? null);
$taxa = $principal ? (float) $principal->taxa_adm : 0;
$taxa13 = (float) ($c->perc_taxa_adm13 ?? 0) > 0 ? (float) $c->perc_taxa_adm13 : 2 * $taxa;
$tipoImovel = ($c->tipo_imovel ?? 'B') === 'S' ? 'Sub-box' : 'Box';
?>
<!DOCTYPE html>
<html lang="pt-br">
<head>
<meta charset="utf-8">
<title>Contrato de administração nº <?= (int) $c->codigo ?></title>
<style>
    @page { margin: 2cm 2cm 2.2cm 2.5cm; }
    body { font-family: 'DejaVu Serif', serif; font-size: 10.5pt; line-height: 1.45; color: #111; }
    p { margin: 0 0 7pt; text-align: justify; }
    .titulo { text-align: center; font-weight: bold; text-decoration: underline; margin-bottom: 22pt; }
    .secao { font-weight: bold; text-decoration: underline; margin-top: 12pt; }
    .item { margin-left: 53pt; text-indent: -18pt; }
    .recuo { margin-left: 35pt; }
    .centro { text-align: center; }
    .assinaturas { margin-top: 28pt; page-break-inside: avoid; }
    .assinatura { text-align: center; margin: 26pt 0 0; }
    .assinatura .linha { margin-bottom: 2pt; }
    table.testemunhas { width: 100%; margin-top: 26pt; page-break-inside: avoid; }
    table.testemunhas td { width: 50%; vertical-align: top; padding-right: 18pt; }
</style>
</head>
<body>
    <p class="titulo">INSTRUMENTO PARTICULAR DE CONTRATO DE ADMINISTRAÇÃO DE IMÓVEIS</p>

    <p><b><u>ADMINISTRADORA:</u></b> <b><u><?= $v($e->razao_social) ?></u></b>, pessoa jurídica de direito privado, devidamente inscrita no CNPJ/MF sob nº <u><?= $v($e->cnpj) ?></u>,
        com sede na <u><?= $v($e->endereco) ?>, <?= $v($e->numero) ?></u>, em <u><?= $v($e->cidade) ?>-<?= $v($e->estado) ?></u>, neste ato representada por
        <b><u><?= $v($e->representante ?? '') ?: '____________________' ?></u></b>, brasileiro(a), portadora da C.I.R.G. de nº <u><?= $v($e->representante_rg ?? '') ?: '__________' ?></u>
        e inscrita no CPF/MF sob o nº <u><?= $v($e->representante_cpf ?? '') ?: '__________' ?></u>, residente e domiciliada na cidade de
        <u><?= $v($e->representante_cidade ?? '') ?: '__________' ?></u>-<u><?= $v($e->representante_estado ?? '') ?: '__' ?></u>.</p>

    <p><b><u>PROPRIETÁRIO(A)(S):</u></b> <b><?php foreach ($proprietarios as $i => $p): ?><?= $i + 1 ?>) <?= $v($p->nome) ?> brasileiro(a), residente e domiciliado no endereço <?= $v($p->endereco) ?>, <?= $v($p->numero) ?> na cidade de <?= $v($p->cidade_uf) ?>, inscrito no CPF sob nº <?= $v($p->cnpj) ?> e portador da Carteira de Identidade nº <?= $v($p->rg) ?>. <?php endforeach ?></b></p>

    <p>&emsp;&emsp;Pelo presente instrumento particular de contrato de administração de imóvel, a ADMINISTRADORA e PROPRIETÁRIO(A)(S) acima qualificados convencionam as condições e cláusulas abaixo, para administração do imóvel abaixo:</p>
    <p class="recuo"><b>LOJA: <?= $v($c->imovel_nome) ?> - <?= $tipoImovel ?></b></p>
    <p class="recuo"><b>ÁREA: <?= $num($c->imovel_area ?? 0) ?> m<sup>2</sup></b></p>

    <p><b><u>LOCALIZAÇÃO:</u></b> Avenida São Paulo, 743, Zona 09, CEP 87013-313, Shopping Avenida Center, na cidade de Maringá, Estado do Paraná.</p>

    <p class="secao">DA RESPONSABILIDADE E CONDIÇÕES DA ADMINISTRADORA:</p>
    <p>Conforme procuração que nos é outorgada, exerceremos a administração do(s) imóvel(eis) de sua propriedade, durante o período de contrato em caráter irrevogável por ambas as partes:</p>
    <p><b>1º</b> - O presente instrumento a partir desta data da direito a ADMINISTRADORA de administrar o imóvel em questão e sua vigência se estenderá automaticamente pelo prazo de 05 (cinco) anos a partir da assinatura do primeiro contrato de locação prorrogando-se automaticamente a cada ano caso não haja cancelamento da procuração por vontade expressa de uma das partes.</p>
    <p><b>2º</b> - A ADMINISTRADORA se compromete a prestar os serviços abaixo:</p>
    <p class="item">a) Vistoriar o(s) imóvel(eis) em forma de relatório descrito para determinar o estado de conservação, sempre na entrada e saída dos locatários.</p>
    <p class="item">b) Avaliar o valor do aluguel por preço justo e compatível com o mercado, podendo ceder descontos temporários, quando se justificar, para conquistar ou mesmo para manutenção de um bom locatário.</p>
    <p class="item">c) Locar o imóvel após criteriosa seleção de candidatos, tanto do locatário como do fiador, exigindo dos mesmos as garantias legais e sendo responsável por eventuais inadimplências.</p>
    <p class="item">d) Pagar e controlar os impostos e taxas que incidem sobre o(s) imóvel(eis) locado(s) e administrado(s) e sendo responsável por eventuais faltas de pagamento do locatário.</p>
    <p class="recuo">PARÁGRAFO ÚNICO: A ADMINISTRADORA não se responsabiliza por pagamentos e controles de impostos omitidos ou não informados pelo PROPRIETÁRIO(A), que deverá fornecer o número da indicação fiscal e outros dados de notório conhecimento.</p>
    <p class="item">e) Mediante autorização do PROPRIETÁRIO(A) a ADMINISTRATORA efetuará os consertos e reparações necessárias a conservação do(s) imóvel(eis), exceto em caso de emergência, cujas despesas não serão debitadas na conta corrente do PROPRIETÁRIO(A).</p>
    <p class="item">f) Desconto de aluguel em caso de instalações temporárias em lojas não locadas.</p>
    <p class="item">g) Contratar assessoria jurídica, quando necessário.</p>
    <p><b>3º</b> - Nas locações em que tenha havido seleção do candidato à celebração do contrato pela administradora, esta arcará com as despesas referentes às ações de despejo por falta de pagamento e execuções contra o locatário e fiador, visando à cobrança de alugueis, com exceção de ações que visem à retomada do imóvel, ou revisão judicial de aluguel, quando o PROPRIETÁRIO(A) deverá acertar os honorários advocatícios e despesas processuais diretamente com o profissional.</p>
    <p>PARÁGRAFO ÚNICO: Não haverá vencimento do presente contrato, quando houver locatário com contrato vigente.</p>
    <p><b>4º</b> - A ADMINISTRADORA contratará as locações inicialmente, por 60 (sessenta) meses, com reajustes previstos na forma da lei, ou de conformidade com a autorização, posteriormente efetuará as renovações dos respectivos contratos de locação, na forma da lei vigente, ou ainda, contratará locações com menos prazo limitados a 02 (dois) anos com possíveis renovatórias anuais.</p>
    <p><b>5º</b> - Os alugueis serão cobrados mediante a emissão de título de crédito para cobrança bancária, e creditados na conta do PROPRIETÁRIO(A) após o desconto da comissão devida, que poderá recebê-los até o dia 15 (quinze) de cada mês seguinte ao vencido, por meio de depósito bancário, ficando os dados bancários a serem informados pelo proprietário à administradora.</p>
    <p><b>6º</b> - Pelos valores cobrados nos recibos de aluguel a ADMINISTRADORA debitará a comissão de <b><?= $num($taxa) ?></b> % (***) sobre o aluguel mínimo e <b><?= $num($taxa13) ?></b> % (***) sobre o 13º aluguel de dezembro, quando for o caso. Ao PROPRIETÁRIO(A) não caberá qualquer participação dos alugueis dos espaços em áreas comuns do shopping, assim como, valores adicionais por faturamento do locatário, bem como recebimentos de res sperata e multas.</p>
    <p><b>7º</b> - A ADMINISTRADORA fará pronto pagamento dos alugueis líquidos, descontados da comissão, no dia 15 (quinze) de cada mês ou no dia útil seguinte em caso de feriado ou final de semana, independente do pagamento por parte do locatário somente dos imóveis locados até o vencimento do contrato.</p>

    <p class="secao">DAS OBRIGAÇÕES DO PROPRIETÁRIO(A):</p>
    <p><b>1º</b> - Não tratar de qualquer assunto diretamente com o locatário, sem antes ouvir a ADMINISTRADORA.</p>
    <p><b>2º</b> - Quando locado, as taxas e impostos do(s) imóvel(eis), serão de responsabilidade do locatário, bem como a responsabilidade de seguro do imóvel, esse seguro terá como valor base a reconstrução de qualquer dano, exceto os valores de franquia. Caso haja inadimplência a ADMINISTRADORA recolherá tais impostos que serão descontados nos alugueis subseqüentes.</p>
    <p><b>3º</b> - Conferir junto a ADMINSTRADORA, mensalmente, os documentos referentes à administração do imóvel(eis), a prestação de contas, os respectivos pagamentos e recebimentos que, em caso contrário, serão considerados corretos, sem direito a posterior reclamação.</p>
    <p><b>4º</b> - Deixar a cargo da ADMINISTRADORA a renovação ou prorrogação dos contratos de locação, na forma da lei em vigor, respondendo como locador pelos reajustes estabelecidos na legislação.</p>
    <p><b>5º</b> - Pagar o condomínio, fundo de promoção, IPTU e demais despesas da ADMINISTRADORA referente ao(s) imóvel(is) objeto deste contrato, sempre que a loja estiver sem locação.</p>
    <p><b>6º</b> - O PROPRIETÁRIO(A) fica obrigado a dar quitação plena e total em favor da ADMINISTRADORA, para que esta possa exercitar o seu direito de sub-rogação dos débitos deixados pelo locatário e pagos por ela, com direito a ressarcimento em seu próprio favor, judicial e/ou extrajudicialmente.</p>
    <p>PARÁGRAFO ÚNICO: Em caso de revogação da procuração para a ADMINISTRADORA do imóvel(eis), fica o PROPRIETÁRIO(A) obrigado a conceder uma procuração específica em favor de advogado nomeado pela ADMINISTRADORA, para exercer seus direitos e receber os alugueis devidos pelo locatário e pagos pela ADMINISTRADORA, sob pena de devolução imediata das importâncias adiantadas, acrescidas de juros e correções, e responder judicialmente pela inadimplente.</p>

    <p class="secao">DAS CONDIÇÕES ESPECIAIS E OUTRAS OBRIGAÇÕES:</p>
    <p><b>1º</b> - Fica estipulado que a procuração não poderá ser cancelada durante a vigência de contrato com locatário, a não ser em caso específico onde haja inadimplência no repasse do aluguel, inclusive deverá ser comunicado com antecedência de 07 (sete) meses antes do vencimento do contrato de locação o interesse em deixar de locar a loja, quando então a ADMINISTRADORA, por solicitação do PROPRIETÁRIO(A), procederá as devidas notificações para pedido do imóvel(eis) para uso próprio, de ascendentes, e para venda e outras notificações extrajudiciais, sendo que as despesas para tais fins serão por conta do PROPRIETÁRIO(A).</p>
    <p><b>2º</b> - A ADMINISTRADORA ficará automaticamente isenta de todas as responsabilidades assumidas pelo presente instrumento, caso venha ocorrer uma das seguintes hipóteses:</p>
    <p class="item">a) Procedimentos obstativos por parte do PROPRIETÁRIO(A), dificultando, impedindo ou limitando o exercício normal da ADMINISTRADORA, poderá ensejar a rescisão do presente instrumento.</p>
    <p class="item">b) No caso de ocorrer revoltas, revoluções ou mudanças drásticas no regime político do País, que venham afetar o sistema econômico em geral, ocorrendo atraso de pagamento em massa.</p>
    <p class="item">c) Incêndio, ruína do prédio locado, danos oriundos de terceiros ou outras ocorrências da natureza, ou por graves, agitações sociais ou guerra, sendo que a locatária contratará seguro de garantia de aluguel.</p>
    <p><b>3º</b> - O presente contrato obriga as partes, seus herdeiros e sucessores, ficando eleito o fórum de Maringá-PR, para solução de qualquer litígio dele originado, renunciando os contratantes a qualquer outro, por mais privilegiado que seja.</p>
    <p>&emsp;&emsp;E, por estarem assim justos e contratados, ADMINISTRADORA e PROPRIETÁRIO(A), firmam o presente instrumento em duas vias de igual teor, juntamente com duas testemunhas.</p>

    <div class="assinaturas">
        <p class="centro"><b><?= $v($e->cidade) ?>-<?= $v($e->estado) ?>, <?= $dataExtenso ?>.</b></p>
        <div class="assinatura">
            <div class="linha">___________________________________________________</div>
            <div><b><?= $v($e->razao_social) ?></b></div>
            <?php if (trim((string) ($e->representante ?? '')) !== ''): ?><div><?= $v($e->representante) ?></div><?php endif ?>
            <div>(ADMINISTRADORA)</div>
        </div>
        <?php foreach ($proprietarios as $p): ?>
            <div class="assinatura">
                <div class="linha">_____________________________________________</div>
                <div>PROPRIETÁRIO(A)</div>
                <div><?= $v($p->nome) ?></div>
            </div>
        <?php endforeach ?>
        <table class="testemunhas">
            <tr><td colspan="2"><b>TESTEMUNHAS</b></td></tr>
            <tr>
                <td><br>1)______________________________<br>Nome:<br>CPF:</td>
                <td><br>2)______________________________<br>Nome:<br>CPF:</td>
            </tr>
        </table>
    </div>
</body>
</html>
