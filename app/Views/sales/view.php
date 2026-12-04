<!DOCTYPE html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" href="<?= base_url() ?>/maestriatech-icone.png">
    <title>Maestria ERP | <?= $pagetitle ?></title>

    <!-- Google Font: Source Sans Pro -->
    <link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,400i,700&display=fallback">
    <!-- Font Awesome Icons -->
    <link rel="stylesheet" href="<?= base_url() ?>/plugins/fontawesome-free/css/all.min.css">
    <!-- IonIcons -->
    <link rel="stylesheet" href="https://code.ionicframework.com/ionicons/2.0.1/css/ionicons.min.css">
    <!-- Theme style -->
    <link rel="stylesheet" href="<?= base_url() ?>/plugins/select2/css/select2.min.css">
    <link rel="stylesheet" href="<?= base_url() ?>/dist/css/adminlte.min.css">
    <link rel="stylesheet" href="<?= base_url() ?>/dist/css/styles.css">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.5.0/font/bootstrap-icons.min.css">

    <!-- Datatables -->
    <link rel="stylesheet" href="/plugins/datatables-bs4/css/dataTables.bootstrap4.min.css">
    <link rel="stylesheet" href="/plugins/datatables-responsive/css/responsive.bootstrap4.min.css">
    <link rel="stylesheet" href="/plugins/datatables-buttons/css/buttons.bootstrap4.min.css">
    <link rel="stylesheet" href="/plugins/bootstrap-datepicker/css/bootstrap-datepicker.min.css">

    <!-- Sweet Alert 2 -->
    <link href=" https://cdn.jsdelivr.net/npm/sweetalert2@11.7.5/dist/sweetalert2.min.css " rel="stylesheet">

    <link rel="stylesheet" href="/plugins/bs-stepper/css/bs-stepper.min.css">
    <link rel="stylesheet" href="/css/view.css">

    <script src="https://cdn.jsdelivr.net/npm/jquery@3.6.4/dist/jquery.slim.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/popper.js@1.16.1/dist/umd/popper.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@4.6.2/dist/js/bootstrap.bundle.min.js"></script>
    
    <!-- Owl Stylesheets -->
    <link rel="stylesheet" href="/owlcarousel/assets/owl.carousel.min.css">
    <link rel="stylesheet" href="/owlcarousel/assets/owl.theme.default.min.css">

    <script src="/owlcarousel/owl.carousel.js"></script>

    <?php
        if(isset($styles))
        {
            foreach($styles as $style)
            {
                echo '<link rel="stylesheet" href="'.base_url($style).'">';
            }
        }
    ?>
    <script>var base_url = '<?= base_url() ?>';</script>
</head>
<!--
`body` tag options:

    Apply one or more of the following classes to to the body tag
    to get the desired effect

    * sidebar-collapse
    * sidebar-mini
-->
<body>
    <div class="wrapper">
        <!-- Navbar -->
        <nav class="main-header navbar navbar-expand navbar-white navbar-light" style="margin-left:0">
            <!-- Left navbar links -->
            <ul class="navbar-nav">
                <li class="nav-item">
                    <div id="logo">
                        <img src="<?= base_url() ?>/dist/img/maestriatech-icone-branco.png" alt="MaestriaTech" class="brand-image" style="opacity: .8">
                        <span class="font-weight"> Serviços</span>
                    </div>
                </li>
            </ul>
        </nav>
        <!-- /.navbar -->

        <!-- Content Wrapper. Contains page content -->
        <div class="content-wrapper" style="margin-left:0">
            <div class="content-header">
                <div class="container-fluid">
                    <div class="row mb-2">
                        <div class="col-sm-6">
                            <h1 class="m-0">Orçamento #<?=$venda->codigo ?></h1>
                            <h4 class="date-hour"> <?php $agora = date('d/m/Y H:i'); echo $agora; ?></h4>
                        </div><!-- /.col -->
                    </div><!-- /.row -->
                </div><!-- /.container-fluid -->
            </div>
            <!-- /.content-header -->
            
            <!-- Main content -->
            <section class="content">
                <div class="container-fluid">
                    <!-- Card Orçamento -->
                    <div class="card card-default">
                        <div class="card-body">
                            <form id="desc-form" class="needs-validation" onSubmit="return false" novalidate>


                                <ul class="timeline" id="timeline">
                                    <?php foreach($lista_status->data as $status){ ?>
                                        <li id="li_<?=$status->codigo?>" class="li">
                                            <div class="status">
                                                <span><?=$status->descricao?></span>
                                            </div>
                                        </li>
                                    <?php } ?>
                                </ul> 


                                <!-- Inicio Informações da Empresa -->
                                <div class="row">
                                    <div class="col-sm-5">
                                        <div class="form-group">
                                            <label>Empresa:</label>
                                            <?php if(isset($venda->filial)){ ?>
                                            <span class="form-control form-control-sm"><?=$venda->filial->codigo.' - '.$venda->filial->razao_social?></span>
                                            <?php } ?>
                                        </div>
                                    </div>
                                    <!-- Cliente -->
                                    <div class="col-sm-5">
                                        <div class="form-group">
                                            <label>Cliente:</label>
                                            <span class="form-control form-control-sm">
                                            <?php if(isset($venda->cliente)){ ?>
                                            <?=$venda->cliente->codigo.' - '.$venda->cliente->nome?>
                                            <?php } ?>
                                            </span>
                                        </div>
                                    </div>
                                    <div class="col-sm-2">
                                        <div class="form-group">
                                            <label>Data de Cadastro:</label>
                                            <span class="form-control form-control-sm"><?=date_format(date_create($venda->data_cadastro), 'd/m/Y').':'.$venda->hora_cadastro?></span>
                                        </div>
                                    </div>
                                </div>
                                <!-- Final Informações do Empresa -->
                                <div class="row">
                                    <!-- Contato -->
                                    <div class="col-sm-5">
                                        <div class="form-group">
                                            <label>Contato:</label>
                                            <span class="form-control form-control-sm"><?=$venda->contato?></span>
                                        </div>
                                    </div>
                                    <!-- Vendedor -->
                                    <div class="col-sm-5">
                                        <div class="form-group">
                                            <label>Vendedor:</label>
                                            <?php if(isset($venda->vendedor)){ ?>
                                            <span class="form-control form-control-sm"><?=$venda->vendedor->codigo.' - '.$venda->vendedor->apelido?></span>
                                            <?php } ?>
                                        </div>
                                    </div>
                                    <?php if($venda->previsao_entrega != '1899-12-30'){ ?>
                                    <div class="col-sm-2">
                                        <div class="form-group">
                                            <label>Data de Prev. Entrega:</label>
                                            <span class="form-control form-control-sm"><?=date_format(date_create($venda->previsao_entrega), 'd/m/Y')?></span>
                                        </div>
                                    </div>
                                    <?php } ?>
                                </div>
                                
                                <?php
                                $total_desconto = 0;
                                $total_produto = 0;
                                $total_servico = 0;
                                ?>

                                <!-- Informação dos produtos -->
                                <?php if(isset($venda->produto_cliente)){ ?>
                                <div class="row">
                                    <div class="col-sm-3">
                                        <div class="form-group">
                                            <label>Marca:</label>
                                            <span class="form-control form-control-sm"><?=$venda->produto_cliente->marca->codigo.' - '.$venda->produto_cliente->marca->descricao?></span>
                                        </div>
                                    </div>
                                    <div class="col-sm-3">
                                        <div class="form-group">
                                            <label>Descrição:</label>
                                            <span class="form-control form-control-sm"><?=$venda->produto_cliente->descricao?></span>
                                        </div>
                                    </div>
                                    <div class="col-sm-3">
                                        <div class="form-group">
                                            <label>Patrimônio:</label>
                                            <span class="form-control form-control-sm"><?=$venda->produto_cliente->patrimonio?></span>
                                        </div>
                                    </div>
                                    <div class="col-sm-3">
                                        <div class="form-group">
                                            <label>Série:</label>
                                            <span class="form-control form-control-sm"><?=$venda->produto_cliente->serie?></span>
                                        </div>
                                    </div>
                                </div>
                                <div class="row">
                                    <div class="col-sm-3">
                                        <div class="form-group">
                                            <label>Modelo:</label>
                                            <span class="form-control form-control-sm"><?=$venda->produto_cliente->modelo?></span>
                                        </div>
                                    </div>
                                    <div class="col-sm-3">
                                        <div class="form-group">
                                            <label>Voltagem:</label>
                                            <span class="form-control form-control-sm"><?=$venda->produto_cliente->voltagem?></span>
                                        </div>
                                    </div>
                                    <div class="col-sm-3">
                                        <div class="form-group">
                                            <label>Cor:</label>
                                            <span class="form-control form-control-sm"><?=$venda->produto_cliente->cor?></span>
                                        </div>
                                    </div>
                                    <div class="col-sm-3">
                                        <div class="form-group">
                                            <label>Acessório:</label>
                                            <span class="form-control form-control-sm"><?=$venda->produto_cliente->acessorio?></span>
                                        </div>
                                    </div>
                                </div>
                                <div class="row">
                                    <div class="col-sm-4">
                                        <div class="form-group">
                                            <label>Observação do cliente:</label>
                                            <span class="form-control form-control-sm"><?=$venda->produto_cliente->observacao_cliente?></span>
                                        </div>
                                    </div>
                                    <div class="col-sm-4">
                                        <div class="form-group">
                                            <label>Observação da oficina:</label>
                                            <span class="form-control form-control-sm"><?=$venda->produto_cliente->observacao_oficina?></span>
                                        </div>
                                    </div>
                                    <div class="col-sm-4">
                                        <div class="form-group">
                                            <label>Defeito:</label>
                                            <span class="form-control form-control-sm"><?=$venda->produto_cliente->defeito?></span>
                                        </div>
                                    </div>
                                </div>
                                <div class="fotoLaudo">
                                    <h4 class="panel-title">Fotos do Equipamento</h4>
                                    <?php 
                                    foreach($venda->foto_laudo as $foto){
                                        if(substr(strtolower($foto->descricao),0,11) == 'equipamento'){
                                            ?>
                                        <div class="fotoLaudoImg">
                                            <a href="javascript:void(0)" onclick="ModalFoto('<?= api_url_empresa(true) ?>/pedido/foto/<?=$foto->foto?>')"><img src="<?= api_url_empresa(true) ?>/pedido/foto/<?=$foto->foto?>"></a>
                                        </div>
                                    <?php }} ?>
                                </div>
                                <div class="fotoLaudo">
                                    <h4 class="panel-title">Fotos das peças</h4>
                                    <?php 
                                    foreach($venda->foto_laudo as $foto){
                                        if(substr(strtolower($foto->descricao),0,11) != 'equipamento'){
                                            ?>
                                        <div class="fotoLaudoImg">
                                            <a href="javascript:void(0)" onclick="ModalFoto('<?= api_url_empresa(true) ?>/pedido/foto/<?=$foto->foto?>')"><img src="<?= api_url_empresa(true) ?>/pedido/foto/<?=$foto->foto?>"></a>
                                        </div>
                                    <?php }} ?>
                                </div>
                                <hr>
                                <?php } ?> 

                                <!-- Tabela Produtos -->
                                <?php if(isset($venda->produtos) && count($venda->produtos) > 0){ ?>
                                
                                <h4 class="panel-title">Produtos</h4>
                                <table class="table table-sm table-bordered table-striped">
                                    <thead>
                                        <tr>
                                            <th></th>
                                            <th>Sequência</th>
                                            <th>Código</th>
                                            <th>Descrição</th>
                                            <th>Quant.</th>
                                            <th>Unid.</th>
                                            <th style="min-width: 80px;">Val. Unit.</th>
                                            <th style="min-width: 90px;">% de desc.</th>
                                            <th>Desconto</th>
                                            <th>Total</th>
                                        </tr>
                                    </thead>
                                    <tbody id="datatable-produtos">
                                        <?php 
                                        foreach($venda->produtos as $produto){
                                            ?>
                                            <tr class="produto_tr" id="<?=$produto->produto->codigo?>">
                                                <td width="60px">
                                                    <img class="produto_img" src="<?=$baseURI?>/produto/foto/<?=isset($produto->produto->codigo) ? $produto->produto->codigo : $produto->codigo?>" width="100%">
                                                </td>
                                                <td class="produto_sequencia"><?=$produto->sequencia?></td>
                                                <td class="text-right">
                                                    <span class='produto_span'><?=$produto->codigo?></span>
                                                </td>
                                                <td><?=$produto->produto->codigo?> / <?=$produto->produto->descricao?></td>
                                                <td class="text-right"><span class="produtos_qtd"><?=number_format($produto->quantidade, 2,",",".")?></span></td>
                                                <td><?=$produto->unidade?></td>
                                                <td class="text-right"><span class="produtos_preco"><?=number_format($produto->unitario, $venda->filial->decimal_prod_unit_vendas,",",".")?></span></td>
                                                <td class="text-right"><span class="produtos_p_desc"></span></td>
                                                <td class="text-right">
                                                    <span class="produtos_desc">
                                                    <?php
                                                    $total_desconto += $produto->desconto;
                                                    echo number_format($produto->desconto, $venda->filial->decimal_prod_unit_vendas,",",".");
                                                    ?>
                                                    </span>
                                                </td>
                                                <td class="text-right">
                                                    <span class="produtos_total">
                                                    <?php
                                                    $total_produto += $produto->total_liq*$produto->quantidade;
                                                    echo number_format($produto->total_liq, $venda->filial->decimal_prod_unit_vendas,",",".");
                                                    ?>
                                                    </span>
                                                </td>
                                            </tr>
                                        <?php } ?>
                                    </tbody>
                                    <tfoot>
                                        <tr>
                                            <td colspan="8" class="text-right">TOTAL:</td>
                                            <td class="text-right">
                                                <span id="produtos_desc">
                                                    <?=number_format($total_desconto, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                </span>
                                            </td>
                                            <td class="text-right">
                                                <span id="produtos_total">
                                                    <?=number_format($total_produto, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                </span>
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                                <hr>    
                                <?php } ?>
                                

                                <!-- Tabela Serviços -->
                                <?php if(isset($venda->servicos) && count($venda->servicos) > 0){ ?>

                                <h4 class="panel-title">Serviços</h4>
                                <table class="table table-sm table-bordered table-striped">
                                    <thead>
                                        <tr>
                                            <th>Sequência</th>
                                            <th>Código</th>
                                            <th>Descrição</th>
                                            <th>Quant.</th>
                                            <th>Val. Unit.</th>
                                            <th>% de desc.</th>
                                            <th>Desconto</th>
                                            <th>Total</th>
                                        </tr>
                                    </thead>
                                    <tbody id="datatable-servicos">
                                        <?php
                                        foreach($venda->servicos as $servico){
                                        ?>
                                            <tr class="servico_tr" id="<?=$servico->sequencia?>">
                                                <td class="servico_sequencia"><?=$servico->sequencia?></td>
                                                <td class="text-right"><?=$servico->codigo?></td>
                                                <td><?=$servico->servico->codigo?> / <?=$servico->servico->aplicacao?></td>
                                                <td class="text-right"><span class="servicos_qtd"><?=number_format($servico->quantidade, $venda->filial->decimal_prod_qtde_vendas,",",".")?></span></td>
                                                <td class="text-right"><span class="servicos_preco"><?=number_format($servico->unitario, $venda->filial->decimal_prod_unit_vendas,",",".")?></span></td>
                                                <td></td>
                                                <td class="text-right">
                                                    <span class="servicos_desc">
                                                    <?php
                                                    $total_desconto += $servico->desconto;
                                                    echo number_format($servico->desconto, $venda->filial->decimal_prod_unit_vendas,",",".");
                                                    ?>
                                                    </span>
                                                </td>
                                                <td class="text-right">
                                                    <span class="servicos_total">
                                                    <?php
                                                    $total_servico += $servico->unitario-$servico->desconto*$servico->quantidade;
                                                    echo number_format($servico->unitario-$servico->desconto*$servico->quantidade, $venda->filial->decimal_prod_unit_vendas,",",".");
                                                    ?>
                                                    </span>
                                                </td>
                                            </tr>
                                        <?php } ?>
                                    </tbody>
                                    <tfoot>
                                        <tr>
                                            <td colspan="6" class="text-right">TOTAL:</td>
                                            <td class="text-right">
                                                <span id="servicos_desc">
                                                    <?=number_format($total_desconto, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                </span>
                                            </td>
                                            <td class="text-right">
                                                <span id="servicos_total">
                                                    <?=number_format($total_servico, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                </span>
                                            </td>
                                            <td></td>
                                        </tr>
                                    <tfoot>
                                </table>
                                <?php } ?>

                                <!-- Observações -->
                                <div class="row observacao">
                                    <div class="col-sm-6">
                                        <div class="form-group">
                                            <label >Observação (1):</label>
                                            <span class="form-control form-control-sm">
                                                <p class="word" ><?=$venda->observacoes?></p>
                                            </span>
                                        </div>
                                    </div>
                                    <div class="col-sm-6">
                                        <div class="form-group">
                                            <label>Observação (2):</label>
                                            <span class="form-control form-control-sm">
                                                <pre><?=$venda->observacoes2?></pre>
                                            </span>
                                        </div>
                                    </div>
                                    <!-- Indicador de presença -->
                                    <div class="col-sm-4">
                                        <div class="form-group">
                                            <label>Indicador de presença do comprador:</label>
                                            <span class="form-control form-control-sm">
                                            <?php
                                                switch($venda->indicador_presenca){
                                                case "1": echo "Operação presencial"; break;
                                                case "2": echo "Operação não presencial, pela internet"; break;
                                                case "3": echo "Operação não presencial, Teleatendimento"; break;
                                                case "4": echo "NFC-e em operação com entrega a domicílio"; break;
                                                case "5": echo "Operação presencial, fora do estabelecimento"; break;
                                                case "9": echo "Operação não presenvial, outros"; break;
                                                default: echo "Não se aplica";
                                            } ?>
                                            </span>
                                        </div>
                                    </div>
                                    <div class="col-sm-4">
                                        <div class="form-group">
                                            <label>Marketplace/Intermediador:</label><br>
                                            <span class="form-control form-control-sm">
                                            <?php if(isset($venda->intermediador_marketplace)){ ?>
                                            <?=$venda->intermediador_marketplace->codigo.' - '.$venda->intermediador_marketplace->nome_fantasia?>
                                            <?php } ?>
                                            </span>
                                        </div>
                                    </div>
                                    <div class="col-sm-4">
                                        <div class="form-group">
                                            <label>Intermediador de pagamentos:</label>
                                            <span class="form-control form-control-sm">
                                            <?php if(isset($venda->intermediador_pagamento)){ ?>
                                            <?=$venda->intermediador_pagamento->codigo.' - '.$venda->intermediador_pagamento->nome_fantasia?>
                                            <?php } ?>
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                        <div class="overlay d-none">
                            <i class="fas fa-2x fa-sync fa-spin"></i>
                        </div>
                    </div>
                    <!-- Fim Card Orçamento -->
                    <div class="row">
                        <!-- Card Frete -->
                        <!-- <div class="col-sm-4">
                            <div class="card card-default">
                                <div class="card-header">
                                    <h3 class="card-title">Frete</h3>
                                </div>
                                <div class="card-body">
                                    <div class="row frete">
                                        <div class="col-sm-12">
                                            <div class="row text-center">
                                                <div class="col-sm-6">
                                                    <div class="form-group">
                                                        <label>Modalidade do frete:</label><br>
                                                        <?php
                                                        switch($venda->frete){
                                                        case "C": echo "Por conta do Emitente (C.I.F.)"; break;
                                                        case "F": echo "Por conta do destinatário (F.O.B.)"; break;
                                                        case "T": echo "Por conta de terceiros"; break;
                                                        case "R": echo "Pelo próprio rementente"; break;
                                                        case "D": echo "Pelo próprio destinatário"; break;
                                                        default: echo "Sem frete";
                                                        }?>
                                                    </div>
                                                </div>
                                                <div class="col-sm-6">
                                                    <div class="form-group">
                                                        <label>Transportadora:</label><br>
                                                        <?php if(isset($venda->transportadora)){ ?>
                                                        <span><?=$venda->transportadora->codigo.' - '.$venda->transportadora->nome_fantasia?></span>
                                                        <?php } ?>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="row">
                                                <div class="col-sm-12">
                                                    <table class="table table-sm table-bordered table-striped">
                                                        <thead>
                                                            <tr class="text-center">
                                                                <th>Quantidade</th>
                                                                <th>Qtd/Fiscal</th>
                                                                <th>Espécie</th>
                                                                <th>Marca</th>
                                                                <th>Número</th>
                                                            </td>
                                                        </thead>
                                                        <tbody>
                                                            <tr class="text-right">
                                                                <td><?=number_format($venda->quantidade, $venda->filial->decimal_prod_qtde_vendas,",",".")?></td>
                                                                <td><?=number_format($venda->quantidade_fiscal, $venda->filial->decimal_prod_qtde_vendas,",",".")?></td>
                                                                <td><?=number_format($venda->especie?$venda->especie:0, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                                <td><?=number_format($venda->marca?$venda->marca:0, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                                <td><?=number_format($venda->numero?$venda->numero:0, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                            </td>
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                            <div class="row text-center">
                                                <div class="col-sm-6">
                                                    <div class="form-group">
                                                        <label>Valor do frete:</label>
                                                        R$ <?=number_format($venda->valor_frete, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                    </div>
                                                </div>
                                                <div class="col-sm-6">
                                                    <div class="form-group">
                                                        <label>Valor do seguro:</label>
                                                        R$ <?=number_format($venda->valor_seguro, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <div class="col-sm-12">
                                            <label>Veículo</label>
                                            <table class="table table-sm table-bordered table-striped">
                                                <thead>
                                                    <tr>
                                                        <th>Placa</th>
                                                        <th>Estado</th>
                                                        <th>RNTC (ANTT)</th>
                                                    </td>
                                                </thead>
                                                <tbody>
                                                    <tr>
                                                        <td><?=$venda->placa_veiculo?>TESTE</td>
                                                        <td><?=$venda->estado_veiculo?>TESTE</td>
                                                        <td><?=$venda->rntc_veiculo?>TESTE</td>
                                                    </td>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div> -->
                        <!-- Fim Card Frete -->
                        
                        <!-- Card Totais -->
                        <div class="col-sm-12">
                            <div class="card card-default">
                                <div class="card-header">
                                    <h3 class="card-title">Totais</h3>
                                </div>
                                <div class="card-body">
                                    <!-- Tributos -->
                                    <?php /*if($venda->tributos == 'S'){ ?>
                                        
                                        <div class="card">
                                            <div class="card-header">
                                                Tributos Federais
                                            </div>
                                            <div class="card-body">
                                                <div class="row">
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Base de IPI:</label>
                                                            <?= number_format($venda->base_ipi, $venda->filial->decimal_prod_unit_vendas,",",".") ?>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Valor de IPI:</label>
                                                            <?= number_format($venda->total_ipi, $venda->filial->decimal_prod_unit_vendas,",",".") ?>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <?php if($venda->subtr_irff == 'S'){
                                                                echo "<label>Total de IRRF:</label>";
                                                                number_format($venda->irrf, $venda->filial->decimal_prod_unit_vendas,",",".");
                                                            } ?>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <?php if($venda->subtr_irff == 'S'){
                                                                echo "<label>Total de INSS:</label>";
                                                                number_format($venda->inss, $venda->filial->decimal_prod_unit_vendas,",",".");
                                                            } ?>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div class="row">
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Valor de CONFINS:</label>
                                                            <?=number_format($venda->confins_dest, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Valor de PIS/PASEP:</label>
                                                                <?=number_format($venda->pis_dest, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Total de CSLL:</label>
                                                            <?=number_format($venda->csll_dest, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <div class="card">
                                            <div class="card-header">
                                                Tributos Estaduais
                                            </div>
                                            <div class="card-body">
                                                <div class="row">
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Base de ICMS:</label>
                                                            <?=number_format(0, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Valor de ICMS:</label>
                                                            <?=number_format(0, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Valor de ICMS/ST:</label>
                                                            <?=number_format($venda->valor_icms_sub, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Base de ICMS/ST:</label>
                                                                    <?=number_format($venda->base_icms_sub, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Valor de ICMS/Recolhimento:</label>
                                                                    <?=number_format($venda->valor_icms_rec, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Base de FCP:</label>
                                                                    <?=number_format($venda->base_fcp, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>FCP:</label>
                                                                    <?=number_format($venda->valor_fcp, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>DIFAL:</label>
                                                                    <input type="text" class="form-control decimalUnitVendas" id="valor_difal">
                                                                </div> 
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                
                                                <div class="card">
                                                    <div class="card-header">
                                                        Tributos Municipais
                                                    </div>
                                                    <div class="card-body">
                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Base de cálculo ISSQN:</label>
                                                                    <?=number_format($venda->base_issqn, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Total de ISSQN:</label>
                                                                    <?=number_format($venda->issqn, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Total de ISSQN retido:</label>
                                                                    <?=number_format($venda->issqn_retido, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                    <?php }*/ ?>           

                                    <div class="row">
                                        <!-- Produtos -->
                                        <div class="col-sm-6">
                                            <label>Produtos</label>
                                            <table class="table table-sm table-bordered table-striped">
                                                <thead>
                                                    <tr class="text-center">
                                                        <th>Quantidade Total</th>
                                                        <th>Total Bruto</th>
                                                        <th>Desconto</th>
                                                        <th>Total de Desconto</th>
                                                    </td>
                                                </thead>
                                                <tbody>
                                                    <tr class="text-right">
                                                        <td><?=number_format($total_produto, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                        <td>R$ <?=number_format($venda->total_produtos, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                        <td><?=number_format($venda->per_desconto_produto, $venda->filial->decimal_prod_unit_vendas,",",".")?>%</td>    
                                                        <td>R$ <?=number_format($venda->desconto_produto, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>    
                                                    </td>
                                                </tbody>
                                            </table>
                                        </div>
                                        <!-- Serviços -->
                                        <div class="col-sm-6">
                                            <label>Serviços</label>
                                            <table class="table table-sm table-bordered table-striped">
                                                <thead>
                                                    <tr class="text-center">
                                                        <th>Quantidade Total</th>
                                                        <th>Total Bruto</th>
                                                        <th>Desconto</th>
                                                        <th>Total de Desconto</th>
                                                    </td>
                                                </thead>
                                                <tbody>
                                                    <tr class="text-right">
                                                        <td><?=number_format($total_servico, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                        <td>R$ <?=number_format($venda->total_servico, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                        <td><?=number_format($venda->per_desconto_servico, $venda->filial->decimal_prod_unit_vendas,",",".")?>%</td>
                                                        <td>R$ <?=number_format($venda->desconto_servico, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                    </td>
                                                </tbody>
                                            </table>
                                        </div>
                                        <!-- Despesas -->
                                        <!-- <div class="col-sm-6">
                                            <label>Despesas</label>
                                            <table class="table table-sm table-bordered table-striped">
                                                <thead>
                                                    <tr class="text-center">
                                                        <th>Frete + Seguro</th>
                                                        <th>Outras Despesas</th>
                                                    </td>
                                                </thead>
                                                <tbody>
                                                    <tr class="text-right">
                                                        <td>R$ <?=number_format($venda->valor_frete+$venda->valor_seguro, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                        <td>R$ <?=number_format($venda->outras_despesas, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                    </td>
                                                </tbody>
                                            </table>
                                        </div> -->
                                        <!-- Parcelas  -->
                                        <!-- <div class="col-sm-12">
                                            <label>Parcelas</label>
                                            <table class="table table-sm table-bordered table-striped">
                                                <thead>
                                                    <tr>
                                                        <th>Parcela</th>
                                                        <th>Valor</th>
                                                        <th>Vencimento</th>
                                                        <th>Dia</th>
                                                        <th>Prazo</th>
                                                        <th>Tipo de recebimento</th>
                                                        <th>Forma de pagamento</th>
                                                    </tr>
                                                </thead>
                                                <tbody id="tb_parcelas">
                                                    <?php
                                                    if(isset($venda) && count($venda->parcelas) > 0){
                                                        $semana = ['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];

                                                        $cnt = 0;
                                                        foreach($venda->parcelas as $parcela){
                                                            $data_inicio = new DateTime();
                                                            $data_fim = new DateTime($parcela->vencimento);
                                                            $dateInterval = $data_inicio->diff($data_fim);
                                                            ?>
                                                            <tr>
                                                                <td>
                                                                    <?=$parcela->parcela?>
                                                                </td>
                                                                <td><?=number_format($parcela->valor, $venda->filial->decimal_prod_unit_vendas,',','.')?></td>
                                                                <td><?=date_format(date_create($parcela->vencimento), 'd/m/Y')?></td>
                                                                <td><?=$semana[date('w', strtotime($parcela->vencimento))]?></td>
                                                                <td><?=$dateInterval->days+1?></td>
                                                                <td><?=$parcela->tipo_receb->nome?></td>
                                                                <td><?php isset($venda->forma_pagamento)?$venda->forma_pagamento->codigo.' - '.$venda->forma_pagamento->descricao:''?></td>
                                                            </tr>
                                                            <?php 
                                                            $cnt++;
                                                        }
                                                    }
                                                    ?>
                                                </tbody>
                                            </table>
                                        </div> -->
                                    </div>
                                    
                                    <!-- Orçamento -->
                                    <div class="mt-4">
                                        <label>Orçamento</label>
                                        <table class="table table-sm table-bordered table-striped">
                                            <thead>
                                                <tr class="text-center">
                                                    <th>Adicional Financeiro</th>
                                                    <th>Total do Orçamento</th>
                                                </td>
                                            </thead>
                                            <tbody>
                                                <tr class="text-right">
                                                    <td>R$ <?=number_format($venda->adic_financeiro, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                    <td>R$ <?=number_format($venda->total_geral, $venda->filial->decimal_prod_unit_vendas,',','.')?></td>
                                                </td>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>                               
                        </div>
                        <!-- Fim Card Totais -->
                    </div>
                
                    <div class="card card-default">
                        <div class="card-body">
                            <div class="owl-carousel owl-theme">
                            <?php /*
                                foreach($produtos->items as $produto){ 
                                    $url = "https://loja.chavenco.com.br/";
                                    foreach($produto->custom_attributes as $attr){
                                        if($attr->attribute_code == 'url_key'){
                                            $url .= $attr->value.'.html';
                                        }
                                    }
                                    ?>
                                    <div class="item listaProdutosItem">
                                        <div class="listaProdutosItemImg"><a href="<?=$url?>" target="_blank"><img src="https://loja.chavenco.com.br/pub/media/catalog/product<?=$produto->media_gallery_entries[0]->file?>"></a></div>
                                        <div class="listaProdutosItemTitulo"><a href="<?=$url?>" target="_blank"><?=$produto->name?></a></div>
                                        <div class="listaProdutosItemPreco"><a href="<?=$url?>" target="_blank">R$ <?=$produto->price?></a></div>
                                    </div>
                                <?php }*/ ?>
                            </div>

                        </div>
                        <!-- Fim cards laterais -->
                    </div>
                </div>
                <!-- /.container-fluid -->
            </section>
            <!-- /.container -->
        
    </div>
<footer class="main-footer" style="margin-left:0">
    <strong>Copyright &copy; <?= date('Y') ?>.</strong>
    All rights reserved.
    <div class="float-right d-none d-sm-inline-block">
        <b>MaestriaTech</b>
    </div>
</footer>

<!-- Foto -->
<div class="modal" id="modalFoto">
    <div class="modal-dialog modal-lg">
        <div class="modal-content">

            <!-- Modal body -->
            <div class="modal-body">
                <img id="imgModalFoto" style="width:100%">
            </div>

            <!-- Modal footer -->
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-dismiss="modal">OK</button>
            </div>

        </div>
    </div>
</div>

<script>
function ModalFoto(foto){
    $('#imgModalFoto').attr('src', foto)
    $('#modalFoto').modal('show')
}

document.addEventListener('DOMContentLoaded',()=>{
    let itens = $('.li')
    let found = false
    for(let i = itens.length-1; i >= 0; i--){
        if(itens[i].id.split('_')[1] == <?=$venda->status?> || found){
            found = true
            itens[i].className += ' complete'
        }
    }
    
    var owl = $('.owl-carousel');
    owl.owlCarousel({
        slideSpeed: 300,
        paginationSpeed: 400,
        singleItem: true,
        items: 6,
        loop: true,
        margin: 10,
        autoplay: true,
        autoPlaySpeed: 5000,
        autoplayTimeout: 2000,
        autoplayHoverPause: true
    });

    $('.play').on('click', function() {
        owl.trigger('play.owl.autoplay', [2000])
    })

    $('.stop').on('click', function() {
        owl.trigger('stop.owl.autoplay')
    })
})
</script>