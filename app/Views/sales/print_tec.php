<!DOCTYPE html>
<html>
<head>
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
    <link rel="icon" href="<?= base_url() ?>/maestriatech-icone.png">
    <title>Impressão OS</title>
</head>
<body>
    <div style="margin: 0 auto;display: block;width: 90%;">

        <h3>Ficha Técnica OS.: <?= $venda->codigo ?></h3>

        <table width="100%" border="1">
            <tr>
                <td>Filial:</td>
                <td><?= $venda->filial->codigo ?> / <?= $venda->filial->razao_social ?></td>
            </tr>
            <tr>
                <td>Cliente:</td>
                <td><?= $venda->cliente->codigo ?> / <?= $venda->cliente->nome ?></td>
            </tr>
            <tr>
                <td>Vendedor:</td>
                <td><?= $venda->vendedor->codigo ?> / <?= $venda->vendedor->nome ?></td>
            </tr>
            <?php if($venda->tecnico_orcamento_os_id): ?>
                <tr>
                    <td>Técnico Orçamento:</td>
                    <td><?= $venda->tecnico_orcamento->codigo ?> / <?= $venda->tecnico_orcamento->nome ?></td>
                </tr>
            <?php endif ?>
            <?php if($venda->tecnico_execucao_os_id): ?>
                <tr>
                    <td>Técnico Execução:</td>
                    <td><?= $venda->tecnico_execucao->codigo ?> / <?= $venda->tecnico_execucao->nome ?></td>
                </tr>
            <?php endif ?>
        </table>
        <br><hr>

        <h4>Produtos</h4>
        <table width="100%" border="1">
            <tr>
                <th>Código</th>
                <th>Descrição</th>
                <th>Qtd.</th>
                <th>Preço</th>
                <th>Subtotal</th>
            </tr>
            <?php foreach($venda->produtos as $produto) { ?>
                <tr>
                    <td><?= $produto->produto->codigo ?></td>
                    <td><?= $produto->produto->descricao ?></td>
                    <td><?= number_format($produto->quantidade, 0) ?></td>
                    <td><?= number_format($produto->unitario, 2, ",", ".") ?></td>
                    <td><?= number_format($produto->total_liq, 2, ",", ".") ?></td>
                </tr>
            <?php } ?>
        </table>

        <h4>Serviços    </h4>
        <table width="100%" border="1">
            <tr>
                <th>Código</th>
                <th>Descrição</th>
                <th>Qtd.</th>
                <th>Preço</th>
                <th>Subtotal</th>
            </tr>
            <?php foreach($venda->servicos as $servico) { ?>
                <tr>
                    <td><?= $servico->servico->codigo ?></td>
                    <td><?= $servico->servico->aplicacao ?></td>
                    <td><?= number_format($servico->quantidade, 0) ?></td>
                    <td><?= number_format($servico->unitario, 2, ",", ".") ?></td>
                    <td><?= number_format(($servico->unitario * $servico->quantidade) - $servico->desconto, 2, ",", ".") ?></td>
                </tr>
            <?php } ?>
        </table>

        <br><hr>

        <p>Observação 1:</p>
        <?= $venda->observacoes ?>

        <br>

        <p>Observação 2:</p>
        <?= $venda->observacoes2 ?>
    </div>
</body>
</html>