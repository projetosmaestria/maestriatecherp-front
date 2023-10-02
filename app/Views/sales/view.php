<!DOCTYPE html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" href="<?= base_url() ?>/dist/img/xkey-05.png">
    <title>SAX ERP | <?= $pagetitle ?></title>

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
                        <img src="<?= base_url() ?>/dist/img/xkey-05.png" alt="XKEY" class="brand-image" style="opacity: .8">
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
                            <h1 class="m-0">Orçamento</h1>
                        </div><!-- /.col -->
                    </div><!-- /.row -->
                </div><!-- /.container-fluid -->
            </div>
            <!-- /.content-header -->
            
            <!-- Main content -->
            <section class="content">
                <div class="container-fluid">
                    <div class="row">
                        <div class="col-md-10">
                            <!-- Card Orçamento -->
                            <div class="card card-default">
                                <div class="card-header">
                                    <h3 class="card-title">Orçamento #<?=$venda->codigo ?></h3><br>
                                    <h4 class="date-hour"> <?php $agora = date('d/m/Y H:i'); echo $agora; ?></h4>
                                </div>
                                <div class="card-body">
                                    <form id="desc-form" class="needs-validation" onSubmit="return false" novalidate>
                                        <!-- Inicio Informações da Empresa -->
                                        <div class="row">
                                            <div class="col-sm-2">
                                                <div class="form-group">
                                                    <label>Código:&nbsp;</label>
                                                    <span><?=$venda->codigo?></span>
                                                </div>
                                            </div>
                                            <div class="col-sm-2">
                                                <div class="form-group">
                                                    <label>Id. Interna:&nbsp;</label>
                                                    <span><?=$venda->id_interna?></span>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label>Empresa:&nbsp;</label>
                                                    <?php if(isset($venda->filial)){ ?>
                                                    <span><?=$venda->filial->codigo.' - '.$venda->filial->razao_social?></span>
                                                    <?php } ?>
                                                </div>
                                            </div>
                                            <div class="col-sm-2">
                                                <div class="form-group">
                                                    <label>Data de Cadastro:&nbsp;</label>
                                                    <?=date_format(date_create($venda->data_cadastro), 'd/m/Y').':'.$venda->hora_cadastro?>
                                                </div>
                                            </div>
                                            <div class="col-sm-2">
                                                <div class="form-group">
                                                    <label>Data de Prev. Entrega:&nbsp;</label>
                                                    <?=date_format(date_create($venda->previsao_entrega), 'd/m/Y')?>
                                                </div>
                                            </div>
                                        </div>
                                        <!-- Final Informações do Empresa -->
                                        <div class="row">
                                            <!-- Cliente -->
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label>Cliente:&nbsp;</label>
                                                    <?php if(isset($venda->cliente)){ ?>
                                                    <span><?=$venda->cliente->codigo.' - '.$venda->cliente->nome?></span>
                                                    <?php } ?>
                                                </div>
                                            </div>
                                            <!-- Contato -->
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label>Contato:&nbsp;</label>
                                                    <span><?=$venda->contato?></span>
                                                </div>
                                            </div>
                                            <!-- Vendedor -->
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label>Vendedor:&nbsp;</label>
                                                    <?php if(isset($venda->vendedor)){ ?>
                                                    <span><?=$venda->vendedor->codigo.' - '.$venda->vendedor->apelido?></span>
                                                    <?php } ?>
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <div class="row">
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label>Setor de estoque:&nbsp;</label>
                                                    <?php if(isset($venda->setor)){ ?>
                                                    <span><?=$venda->setor->codigo.' - '.$venda->setor->nome?></span>
                                                    <?php } ?>
                                                </div>
                                            </div>
                                            
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label>Centro de custo:&nbsp;</label>
                                                    <?php if(isset($venda->centro_custo)){ ?>
                                                    <span><?=$venda->centro_custo->codigo.' - '.$venda->centro_custo->nome?></span>
                                                    <?php } ?>
                                                </div>
                                            </div>
                                            
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label>Tipo de pedido:&nbsp;</label>
                                                    <?php if(isset($venda->tipo_pedido)){ ?>
                                                    <span><?=$venda->tipo_pedido->codigo.' - '.$venda->tipo_pedido->tipo?></span>
                                                    <?php } ?>
                                                </div>
                                            </div>
                                        </div>

                                        <div class="row">
                                            <!-- Tabela de Preços -->
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label>Tabela de Preços:&nbsp;</label>
                                                    <?php if(isset($venda->tabela)){ ?>
                                                    <span><?=$venda->tabela->codigo.' - '.$venda->tabela->descricao?></span>
                                                    <?php } ?>
                                                </div>
                                            </div>
                                            <!-- Dados complementares -->
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label>Dados complementares:&nbsp;</label>
                                                    <span><?=$venda->complemento?></span>
                                                </div>
                                            </div>
                                            <!-- Série -->
                                            <div class="col-sm-2">
                                                <div class="form-group">
                                                    <label>Série:&nbsp;</label>
                                                    <?=$venda->serie?>
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <?php
                                        $total_desconto = 0;
                                        $total_produto = 0;
                                        $total_servico = 0;
                                        ?>

                                        <?php if(isset($venda->produto_cliente)){ ?>
                                        <!-- Collapse Produto Cliente 
                                        <div class="panel-group">
                                            <div class="panel panel-default card">
                                                <div class="panel-heading card-header">
                                                    <h4 class="panel-title"><a data-toggle="collapse" href="#collapseProdutoCliente">Produto do cliente</a></h4>
                                                </div>
                                                <div id="collapseProdutoCliente" class="panel-collapse collapse card-body">
                                                    <div class="panel-body">
                                                        <ul class="timeline" id="timeline">
                                                            <?php 
                                                            $complete = "complete";
                                                            if($venda->status == 0) $complete = '';

                                                            foreach($venda->lista_status as $status){ 
                                                                ?>
                                                                <li class="li <?=$complete?>">
                                                                    <div class="timestamp">
                                                                        <span class="author"><?=$status->descricao?></span>
                                                                    </div>
                                                                    <div class="status"></div>
                                                                </li>
                                                                <?php
                                                                if($venda->status == $status->codigo) $complete = "";
                                                            }
                                                            ?>
                                                        </ul>      


                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Marca:&nbsp;</label>
                                                                    <span><?=$venda->produto_cliente->marca->codigo.' - '.$venda->produto_cliente->marca->descricao?></span>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Descrição:&nbsp;</label>
                                                                    <span><?=$venda->produto_cliente->descricao?></span>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Patrimônio:&nbsp;</label>
                                                                    <span><?=$venda->produto_cliente->patrimonio?></span>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Série:&nbsp;</label>
                                                                    <span><?=$venda->produto_cliente->serie?></span>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Modelo:&nbsp;</label>
                                                                    <span><?=$venda->produto_cliente->modelo?></span>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Voltagem:&nbsp;</label>
                                                                    <span><?=$venda->produto_cliente->voltagem?></span>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Cor:&nbsp;</label>
                                                                    <span><?=$venda->produto_cliente->cor?></span>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Acessório:&nbsp;</label>
                                                                    <span><?=$venda->produto_cliente->acessorio?></span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        
                                                        <div class="row">
                                                            <div class="col-sm-4">
                                                                <div class="form-group">
                                                                    <label>Observação do cliente:&nbsp;</label>
                                                                    <span><?=$venda->produto_cliente->observacao_cliente?></span>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-4">
                                                                <div class="form-group">
                                                                    <label>Observação da oficina:&nbsp;</label>
                                                                    <span><?=$venda->produto_cliente->observacao_oficina?></span>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-4">
                                                                <div class="form-group">
                                                                    <label>Defeito:&nbsp;</label>
                                                                    <span><?=$venda->produto_cliente->defeito?></span>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div id="fotoLaudo">
                                                        <?php foreach($venda->foto_laudo as $foto){ ?>
                                                            <div class="fotoLaudoImg">
                                                                <img src="<?=curl_opts()['baseURI']?>pedido/foto/<?=$foto->foto?>">
                                                            </div>
                                                        <?php } ?>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        -->
                                        <?php } ?>

                                        <!-- Status do pedido 
                                        <div class="panel-group">
                                            <div class="panel panel-default card">
                                                <div class="panel-heading card-header">
                                                    <h4 class="panel-title"><a data-toggle="collapse" href="#collapseStatusPedido">Status do pedido</a></h4>
                                                </div>
                                                <div id="collapseStatusPedido" class="panel-collapse collapse card-body">
                                                    <div class="panel-body">
                                                        <table class="table table-sm table-striped table-bordered">
                                                            <thead>
                                                                <tr>
                                                                    <th>Data</th>
                                                                    <th>Status</th>
                                                                    <th>Usuário</th>
                                                                    <th>Descrição</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                <?php 
                                                                if(count($venda->logStatus) > 0){
                                                                    foreach($venda->logStatus as $status){ ?>
                                                                    <tr>
                                                                        <td><?=$status->data.' '.$status->hora?></td>
                                                                        <td><?=$status->id_status?></td>
                                                                        <td><?=$status->apelido?></td>
                                                                        <td><?=$status->historico?></td>
                                                                    </tr>
                                                                    <?php 
                                                                    }
                                                                }else{
                                                                    ?>
                                                                    <tr>
                                                                        <td colspan='4'>Nenhum registro</td>
                                                                    </tr>
                                                                    <?php 
                                                                } 
                                                                ?>
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            </div>
                                        </div> -->

                                        <!-- Tabela Produtos -->
                                        <?php if(isset($venda->produtos) && count($venda->produtos) > 0){ ?>
                                        <div class="row">    
                                            <div class="col-sm-12">
                                            <h4 class="panel-title">PRODUTOS: </h4>
                                            <hr>
                                                <table class="table table-sm table-bordered table-striped">
                                                    <thead>
                                                        <tr>
                                                            <th></th>
                                                            <th>Sequência</th>
                                                            <th>Código</th>
                                                            <th>Descrição</th>
                                                            <th>Quant.</th>
                                                            <th>Unid.</th>
                                                            <th>Val. Unit.</th>
                                                            <th>% de desc.</th>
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
                                                                    <img class="produto_img" src="<?=$baseURI?>/produto/foto/<?=$produto->codigo?>" width="100%">
                                                                </td>
                                                                <td class="produto_sequencia"><?=$produto->sequencia?></td>
                                                                <td>
                                                                    <span class='produto_span'><?=$produto->codigo?></span>
                                                                </td>
                                                                <td><?=$produto->produto->codigo?> / <?=$produto->produto->descricao?></td>
                                                                <td><span class="produtos_qtd"><?=number_format($produto->quantidade, $venda->filial->decimal_prod_qtde_vendas,",",".")?></span></td>
                                                                <td><?=$produto->unidade?></td>
                                                                <td><span class="produtos_preco"><?=number_format($produto->unitario, $venda->filial->decimal_prod_unit_vendas,",",".")?></span></td>
                                                                <td><span class="produtos_p_desc"></span></td>
                                                                <td>
                                                                    <span class="produtos_desc">
                                                                    <?php
                                                                    $total_desconto += $produto->desconto;
                                                                    echo number_format($produto->desconto, $venda->filial->decimal_prod_unit_vendas,",",".");
                                                                    ?>
                                                                    </span>
                                                                </td>
                                                                <td>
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
                                                            <td>
                                                                <span id="produtos_desc">
                                                                    <?=number_format($total_desconto, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </span>
                                                            </td>
                                                            <td>
                                                                <span id="produtos_total">
                                                                    <?=number_format($total_produto, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    </tfoot>
                                                </table>
                                            </div> 
                                        </div>
                                        <hr>    
                                        <?php } ?>
                                        
                                        <!-- Informação dos produtos -->
                                        <?php if(isset($venda->produto_cliente)){ ?>
                                        <div class="row">    
                                            <div class="col-sm-12">
                                                <h5 class="panel-title">INFORMAÇÕES DO PRODUTO </h5>
                                                <ul class="timeline" id="timeline">
                                                    <?php 
                                                        $complete = "complete";
                                                        if($venda->status == 0) $complete = '';

                                                        foreach($venda->lista_status as $status){ 
                                                    ?>
                                                    <li class="li <?=$complete?>">
                                                        <div class="timestamp">
                                                            <span class="author"><?=$status->descricao?></span>
                                                        </div>
                                                        <div class="status"></div>
                                                    </li>
                                                    <?php
                                                        if($venda->status == $status->codigo) $complete = "";
                                                        }
                                                    ?>
                                                </ul>      
                                                <div class="row">
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Marca:&nbsp;</label>
                                                            <span><?=$venda->produto_cliente->marca->codigo.' - '.$venda->produto_cliente->marca->descricao?></span>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Descrição:&nbsp;</label>
                                                            <span><?=$venda->produto_cliente->descricao?></span>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Patrimônio:&nbsp;</label>
                                                            <span><?=$venda->produto_cliente->patrimonio?></span>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Série:&nbsp;</label>
                                                            <span><?=$venda->produto_cliente->serie?></span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div class="row">
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Modelo:&nbsp;</label>
                                                            <span><?=$venda->produto_cliente->modelo?></span>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Voltagem:&nbsp;</label>
                                                            <span><?=$venda->produto_cliente->voltagem?></span>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Cor:&nbsp;</label>
                                                            <span><?=$venda->produto_cliente->cor?></span>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-3">
                                                        <div class="form-group">
                                                            <label>Acessório:&nbsp;</label>
                                                            <span><?=$venda->produto_cliente->acessorio?></span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div class="row">
                                                    <div class="col-sm-4">
                                                        <div class="form-group">
                                                            <label>Observação do cliente:&nbsp;</label>
                                                            <span><?=$venda->produto_cliente->observacao_cliente?></span>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <div class="form-group">
                                                            <label>Observação da oficina:&nbsp;</label>
                                                            <span><?=$venda->produto_cliente->observacao_oficina?></span>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <div class="form-group">
                                                            <label>Defeito:&nbsp;</label>
                                                            <span><?=$venda->produto_cliente->defeito?></span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div id="fotoLaudo">
                                                    <h4 class="panel-title">Foto do Laudo</h4>
                                                    <?php foreach($venda->foto_laudo as $foto){ ?>
                                                        <div class="fotoLaudoImg">
                                                            <img src="<?=curl_opts()['baseURI']?>pedido/foto/<?=$foto->foto?>">
                                                        </div>
                                                    <?php } ?>
                                                </div>
                                            </div>
                                        </div>
                                        <hr>
                                        <?php } ?> 


                                        <!-- Tabela Serviços -->
                                        <?php if(isset($venda->servicos) && count($venda->servicos) > 0){ ?>
                                        <div class="card card-default">
                                            <div class="card-header">
                                                Serviços
                                            </div>
                                            <div class="card-body">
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
                                                                <td><?=$servico->codigo?></td>
                                                                <td><?=$servico->servico->codigo?> / <?=$servico->servico->aplicacao?></td>
                                                                <td><span class="servicos_qtd"><?=number_format($servico->quantidade, $venda->filial->decimal_prod_qtde_vendas,",",".")?></span></td>
                                                                <td><span class="servicos_preco"><?=number_format($servico->unitario, $venda->filial->decimal_prod_unit_vendas,",",".")?></span></td>
                                                                <td></td>
                                                                <td>
                                                                    <span class="servicos_desc">
                                                                    <?php
                                                                    $total_desconto += $servico->desconto;
                                                                    echo number_format($servico->desconto, $venda->filial->decimal_prod_unit_vendas,",",".");
                                                                    ?>
                                                                    </span>
                                                                </td>
                                                                <td>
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
                                                            <td>
                                                                <span id="servicos_desc">
                                                                    <?=number_format($total_desconto, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </span>
                                                            </td>
                                                            <td>
                                                                <span id="servicos_total">
                                                                    <?=number_format($total_servico, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </span>
                                                            </td>
                                                            <td></td>
                                                        </tr>
                                                    <tfoot>
                                                </table>
                                            </div>
                                        </div>
                                        <?php } ?>
                                        <!-- Observações -->
                                        <div class="row observacao">
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label >Observação (1):</label>
                                                    <p class="word" ><?=$venda->observacoes?></p>
                                                </div>
                                            </div>
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label class="word">Observação (2):&nbsp;</label>
                                                    <pre><?=$venda->observacoes2?></pre>
                                                </div>
                                            </div>
                                            <!-- Indicador de presença -->
                                            <div class="col-sm-4 text-center">
                                                <div class="form-group">
                                                    <label>Indicador de presença do comprador:&nbsp;</label><br>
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
                                                </div>
                                            </div>
                                            <div class="col-sm-4 text-center">
                                                <div class="form-group">
                                                    <label>Marketplace/Intermediador:&nbsp;</label><br>
                                                    <?php if(isset($venda->intermediador_marketplace)){ ?>
                                                    <span><?=$venda->intermediador_marketplace->codigo.' - '.$venda->intermediador_marketplace->nome_fantasia?></span>
                                                    <?php } ?>
                                                </div>
                                            </div>
                                            <div class="col-sm-4 text-center">
                                                <div class="form-group">
                                                    <label>Intermediador de pagamentos:&nbsp;</label><br>
                                                    <?php if(isset($venda->intermediador_pagamento)){ ?>
                                                    <span><?=$venda->intermediador_pagamento->codigo.' - '.$venda->intermediador_pagamento->nome_fantasia?></span>
                                                    <?php } ?>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Collapse Observações 
                                        <div class="panel-group">
                                            <div class="panel panel-default card">
                                                <div class="panel-heading card-header">
                                                    <h4 class="panel-title"><a data-toggle="collapse" href="#collapseObservacoes">Observações</a></h4>
                                                </div>
                                                <div id="collapseObservacoes" class="panel-collapse collapse card-body">
                                                    <div class="panel-body">
                                                        Observações 
                                                        <div class="row">
                                                            <div class="col-sm-6">
                                                                <div class="form-group">
                                                                    <label>Observação (1):&nbsp;</label>
                                                                    <pre><?=$venda->observacoes?></pre>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-6">
                                                                <div class="form-group">
                                                                    <label>Observação (2):&nbsp;</label>
                                                                    <pre><?=$venda->observacoes2?></pre>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        Indicador de presença
                                                        <div class="row">
                                                            <div class="col-sm-4">
                                                                <div class="form-group">
                                                                    <label>Indicador de presença do comprador:&nbsp;</label>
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
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-4">
                                                                <div class="form-group">
                                                                    <label>Marketplace/Intermediador:&nbsp;</label>
                                                                    <?php if(isset($venda->intermediador_marketplace)){ ?>
                                                                    <span><?=$venda->intermediador_marketplace->codigo.' - '.$venda->intermediador_marketplace->nome_fantasia?></span>
                                                                    <?php } ?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-4">
                                                                <div class="form-group">
                                                                    <label>Intermediador de pagamentos:&nbsp;</label>
                                                                    <?php if(isset($venda->intermediador_pagamento)){ ?>
                                                                    <span><?=$venda->intermediador_pagamento->codigo.' - '.$venda->intermediador_pagamento->nome_fantasia?></span>
                                                                    <?php } ?>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div> -->

                                        <!-- collapse Frete 
                                        <div class="panel-group">
                                            <div class="panel panel-default card">
                                                <div class="panel-heading card-header">
                                                    <h3 class="panel-title">
                                                        <a data-toggle="collapse" href="#collapseFrete">Frete</a>
                                                    </h3>
                                                </div>
                                                <div id="collapseFrete" class="panel-collapse collapse card-body">
                                                    <div class="panel-body">
                                                        <div class="row">
                                                            
                                                        
                                                            Modalidade de frete 
                                                            <div class="col-sm-6">
                                                                <div class="row">
                                                                    <div class="col-sm-6">
                                                                        <div class="form-group">
                                                                            <label>Modalidade do frete:&nbsp;</label>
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
                                                                            <label>Transportadora:&nbsp;</label>
                                                                            <?php if(isset($venda->transportadora)){ ?>
                                                                            <span><?=$venda->transportadora->codigo.' - '.$venda->transportadora->nome_fantasia?></span>
                                                                            <?php } ?>
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                <div class="row">
                                                                    <div class="col-sm-5">
                                                                        <div class="row">
                                                                            <div class="col-sm-6">
                                                                                <div class="form-group">
                                                                                    <label>Quantidade:&nbsp;</label>
                                                                                    <?=number_format($venda->quantidade, $venda->filial->decimal_prod_qtde_vendas,",",".")?>
                                                                                </div>
                                                                            </div>
                                                                            <div class="col-sm-6">
                                                                                <div class="form-group">
                                                                                    <label>Qtd/fiscal:&nbsp;</label>
                                                                                    <?=number_format($venda->quantidade_fiscal, $venda->filial->decimal_prod_qtde_vendas,",",".")?>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-7">
                                                                        <div class="row">
                                                                            <div class="col-sm-4">
                                                                                <div class="form-group">
                                                                                    <label>Espécie:&nbsp;</label>
                                                                                    <?=number_format($venda->especie?$venda->especie:0, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                                </div>
                                                                            </div>
                                                                            <div class="col-sm-4">
                                                                                <div class="form-group">
                                                                                    <label>Marca:&nbsp;</label>
                                                                                    <?=number_format($venda->marca?$venda->marca:0, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                                </div>
                                                                            </div>
                                                                            <div class="col-sm-4">
                                                                                <div class="form-group">
                                                                                    <label>Número:&nbsp;</label>
                                                                                    <?=number_format($venda->numero?$venda->numero:0, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                <div class="row">
                                                                    <div class="col-sm-6">
                                                                        <div class="form-group">
                                                                            <label>Valor do frete:&nbsp;</label>
                                                                            R$ <?=number_format($venda->valor_frete, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-6">
                                                                        <div class="form-group">
                                                                            <label>Valor do seguro:&nbsp;</label>
                                                                            R$ <?=number_format($venda->valor_seguro, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            
                                                            Veículo 
                                                            <div class="col-sm-6">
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
                                                                            <td><?=$venda->placa_veiculo?></td>
                                                                            <td><?=$venda->estado_veiculo?></td>
                                                                            <td><?=$venda->rntc_veiculo?></td>
                                                                        </td>
                                                                        <tr>
                                                                            <td><?=$venda->placa_reboque_1?></td>
                                                                            <td><?=$venda->estado_reboque_1?></td>
                                                                            <td><?=$venda->rntc_reboque_1?></td>
                                                                        </td>
                                                                        <tr>
                                                                            <td><?=$venda->placa_reboque_2?></td>
                                                                            <td><?=$venda->estado_reboque_2?></td>
                                                                            <td><?=$venda->rntc_reboque_2?></td>
                                                                        </td>
                                                                    </tbody>
                                                                </table>
                                                            </div>
                                                            
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        -->
                                        
                                        <!-- collapse Totais 
                                        <div class="panel-group">
                                            <div class="panel panel-default card">
                                                <div class="panel-heading card-header">
                                                    <h3 class="panel-title">
                                                        <a data-toggle="collapse" href="#collapseTotais">Totais</a>
                                                    </h3>
                                                </div>
                                                <div id="collapseTotais" class="panel-collapse collapse card-body">
                                                    <div class="panel-body">
                                                        
                                                        Tributos
                                                        <?php if($venda->tributos == 'S'){ ?>
                                                         Tributos Federais 
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Tributos Federais
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Base de IPI:&nbsp;</label>
                                                                            <?= number_format($venda->base_ipi, $venda->filial->decimal_prod_unit_vendas,",",".") ?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Valor de IPI:&nbsp;</label>
                                                                            <?= number_format($venda->total_ipi, $venda->filial->decimal_prod_unit_vendas,",",".") ?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <?php if($venda->subtr_irff == 'S'){
                                                                                echo "<label>Total de IRRF:&nbsp;</label>";
                                                                                number_format($venda->irrf, $venda->filial->decimal_prod_unit_vendas,",",".");
                                                                            } ?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <?php if($venda->subtr_irff == 'S'){
                                                                                echo "<label>Total de INSS:&nbsp;</label>";
                                                                                number_format($venda->inss, $venda->filial->decimal_prod_unit_vendas,",",".");
                                                                            } ?>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Valor de CONFINS:&nbsp;</label>
                                                                            <?=number_format($venda->confins_dest, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Valor de PIS/PASEP:&nbsp;</label>
                                                                            <?=number_format($venda->pis_dest, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Total de CSLL:&nbsp;</label>
                                                                            <?=number_format($venda->csll_dest, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        Tributos Estaduais
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Tributos Estaduais
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Base de ICMS:&nbsp;</label>
                                                                            <?=number_format(0, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Valor de ICMS:&nbsp;</label>
                                                                            <?=number_format(0, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Valor de ICMS/ST:&nbsp;</label>
                                                                            <?=number_format($venda->valor_icms_sub, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Base de ICMS/ST:&nbsp;</label>
                                                                            <?=number_format($venda->base_icms_sub, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Valor de ICMS/Recolhimento:&nbsp;</label>
                                                                            <?=number_format($venda->valor_icms_rec, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Base de FCP:&nbsp;</label>
                                                                            <?=number_format($venda->base_fcp, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>FCP:&nbsp;</label>
                                                                            <?=number_format($venda->valor_fcp, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>DIFAL:&nbsp;</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="valor_difal">
                                                                        </div> 
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                       Tributos Municipais
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Tributos Municipais
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Base de cálculo ISSQN:&nbsp;</label>
                                                                            <?=number_format($venda->base_issqn, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Total de ISSQN:&nbsp;</label>
                                                                            <?=number_format($venda->issqn, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Total de ISSQN retido:&nbsp;</label>
                                                                            <?=number_format($venda->issqn_retido, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <?php } ?>
                                                        
                                                         Despesas
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Despesas
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label for="frete_seguro">Frete + Seguro:&nbsp;</label>
                                                                            R$ <?=number_format($venda->valor_frete+$venda->valor_seguro, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label for="outras_despesas">Outras despesas:&nbsp;</label>
                                                                            R$ <?=number_format($venda->outras_despesas, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                         Produtos 
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Produtos
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Quantidade total:&nbsp;</label>
                                                                            <?=number_format($total_produto, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Total bruto:&nbsp;</label>
                                                                            R$ <?=number_format($venda->total_produtos, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Desconto:&nbsp;</label>
                                                                            <?=number_format($venda->per_desconto_produto, $venda->filial->decimal_prod_unit_vendas,",",".")?>%
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Total de desconto:&nbsp;</label>
                                                                            R$ <?=number_format($venda->desconto_produto, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                         Serviços 
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Serviços
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Quantidade total:&nbsp;</label>
                                                                            <?=number_format($total_servico, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Total bruto:&nbsp;</label>
                                                                            R$ <?=number_format($venda->total_servico, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Desconto:&nbsp;</label>
                                                                            <?=number_format($venda->per_desconto_servico, $venda->filial->decimal_prod_unit_vendas,",",".")?>%
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Total de desconto:&nbsp;</label>
                                                                            R$ <?=number_format($venda->desconto_servico, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                         Orçamento
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Orçamento
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label for="adic_financeiro">Adicional financeiro:&nbsp;</label>
                                                                            R$ <?=number_format($venda->adic_financeiro, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label for="total_geral">Total de orçamento:&nbsp;</label>
                                                                            R$ <?=number_format($venda->total_geral, $venda->filial->decimal_prod_unit_vendas,',','.')?>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        -->
                                        <!-- Collapse Parcelas 
                                        <div class="panel-group">
                                            <div class="panel panel-default card">
                                                <div class="panel-heading card-header">
                                                    <h4 class="panel-title"><a data-toggle="collapse" href="#collapseParcelas">Parcelas</a></h4>
                                                </div>
                                                <div id="collapseParcelas" class="panel-collapse collapse card-body">
                                                    <div class="panel-body">
                                                        <div class="row mb-4">
                                                            <div class="col-sm-6">
                                                                <div class="form-group">
                                                                    <label>Forma de pagamento:&nbsp;</label>
                                                                    <?php isset($venda->forma_pagamento)?$venda->forma_pagamento->codigo.' - '.$venda->forma_pagamento->descricao:''?>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <table class="table table-sm table-bordered table-striped">
                                                            <thead>
                                                                <tr>
                                                                    <th>Parcela</th>
                                                                    <th>Valor</th>
                                                                    <th>Vencimento</th>
                                                                    <th>Dia</th>
                                                                    <th>Prazo</th>
                                                                    <th>Tipo de recebimento</th>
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
                                                                        </tr>
                                                                        <?php 
                                                                        $cnt++;
                                                                    }
                                                                }
                                                                ?>
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        -->
                                        <!-- <ul id="listaProdutos">
                                        <?php foreach($produtos->items as $produto){ ?>
                                            <li class="listaProdutosItem">
                                                <div class="listaProdutosItemImg"><img src="https://loja.chavenco.com.br/pub/media/catalog/product<?=$produto->media_gallery_entries[0]->file?>"></div>
                                                <div class="listaProdutosItemTitulo"><?=$produto->name?></div>
                                                <div class="listaProdutosItemPreco">R$ <?=$produto->price?></div>
                                            </li>
                                        <?php } ?>
                                        </ul> -->
                                    </form>
                                </div>
                                <div class="overlay d-none">
                                    <i class="fas fa-2x fa-sync fa-spin"></i>
                                </div>
                            </div>
                            <!-- Fim Card Orçamento -->
                            <div class="row">
                                <!-- Card Frete -->
                                <div class="col-sm-4">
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
                                                                <label>Modalidade do frete:&nbsp;</label><br>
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
                                                                <label>Transportadora:&nbsp;</label><br>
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
                                                        <!-- <div class="col-sm-5">
                                                            <div class="row">
                                                                <div class="col-sm-6">
                                                                    <div class="form-group">
                                                                        <label>Quantidade:&nbsp;</label>
                                                                        <?=number_format($venda->quantidade, $venda->filial->decimal_prod_qtde_vendas,",",".")?>
                                                                    </div>
                                                                </div>
                                                                <div class="col-sm-6">
                                                                    <div class="form-group">
                                                                        <label>Qtd/fiscal:&nbsp;</label>
                                                                        <?=number_format($venda->quantidade_fiscal, $venda->filial->decimal_prod_qtde_vendas,",",".")?>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div class="col-sm-7">
                                                            <div class="row">
                                                                <div class="col-sm-4">
                                                                    <div class="form-group">
                                                                        <label>Espécie:&nbsp;</label>
                                                                        <?=number_format($venda->especie?$venda->especie:0, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                    </div>
                                                                </div>
                                                                <div class="col-sm-4">
                                                                    <div class="form-group">
                                                                        <label>Marca:&nbsp;</label>
                                                                        <?=number_format($venda->marca?$venda->marca:0, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                    </div>
                                                                </div>
                                                                <div class="col-sm-4">
                                                                    <div class="form-group">
                                                                        <label>Número:&nbsp;</label>
                                                                        <?=number_format($venda->numero?$venda->numero:0, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div> -->
                                                    </div>
                                                    <div class="row text-center">
                                                        <div class="col-sm-6">
                                                            <div class="form-group">
                                                                <label>Valor do frete:&nbsp;</label>
                                                                R$ <?=number_format($venda->valor_frete, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                            </div>
                                                        </div>
                                                        <div class="col-sm-6">
                                                            <div class="form-group">
                                                                <label>Valor do seguro:&nbsp;</label>
                                                                R$ <?=number_format($venda->valor_seguro, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <!-- Veículo -->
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
                                </div>
                                <!-- Fim Card Frete -->
                                <!-- Card Totais -->
                                <div class="col-sm-8">
                                    <div class="card card-default">
                                        <div class="card-header">
                                            <h3 class="card-title">Totais</h3>
                                        </div>
                                        <div class="card-body">
                                            <!-- Tributos -->
                                            <?php if($venda->tributos == 'S'){ ?>
                                                <!-- Tributos Federais  -->
                                                <div class="card">
                                                    <div class="card-header">
                                                        Tributos Federais
                                                    </div>
                                                    <div class="card-body">
                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Base de IPI:&nbsp;</label>
                                                                    <?= number_format($venda->base_ipi, $venda->filial->decimal_prod_unit_vendas,",",".") ?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Valor de IPI:&nbsp;</label>
                                                                    <?= number_format($venda->total_ipi, $venda->filial->decimal_prod_unit_vendas,",",".") ?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <?php if($venda->subtr_irff == 'S'){
                                                                        echo "<label>Total de IRRF:&nbsp;</label>";
                                                                        number_format($venda->irrf, $venda->filial->decimal_prod_unit_vendas,",",".");
                                                                    } ?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <?php if($venda->subtr_irff == 'S'){
                                                                        echo "<label>Total de INSS:&nbsp;</label>";
                                                                        number_format($venda->inss, $venda->filial->decimal_prod_unit_vendas,",",".");
                                                                    } ?>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Valor de CONFINS:&nbsp;</label>
                                                                    <?=number_format($venda->confins_dest, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Valor de PIS/PASEP:&nbsp;</label>
                                                                        <?=number_format($venda->pis_dest, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Total de CSLL:&nbsp;</label>
                                                                    <?=number_format($venda->csll_dest, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <!-- Tributos Estaduais -->
                                                <div class="card">
                                                    <div class="card-header">
                                                        Tributos Estaduais
                                                    </div>
                                                    <div class="card-body">
                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Base de ICMS:&nbsp;</label>
                                                                    <?=number_format(0, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Valor de ICMS:&nbsp;</label>
                                                                    <?=number_format(0, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group">
                                                                    <label>Valor de ICMS/ST:&nbsp;</label>
                                                                    <?=number_format($venda->valor_icms_sub, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Base de ICMS/ST:&nbsp;</label>
                                                                            <?=number_format($venda->base_icms_sub, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Valor de ICMS/Recolhimento:&nbsp;</label>
                                                                            <?=number_format($venda->valor_icms_rec, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Base de FCP:&nbsp;</label>
                                                                            <?=number_format($venda->base_fcp, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>FCP:&nbsp;</label>
                                                                            <?=number_format($venda->valor_fcp, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>DIFAL:&nbsp;</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="valor_difal">
                                                                        </div> 
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <!-- Tributos Municipais -->
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Tributos Municipais
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Base de cálculo ISSQN:&nbsp;</label>
                                                                            <?=number_format($venda->base_issqn, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Total de ISSQN:&nbsp;</label>
                                                                            <?=number_format($venda->issqn, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group">
                                                                            <label>Total de ISSQN retido:&nbsp;</label>
                                                                            <?=number_format($venda->issqn_retido, $venda->filial->decimal_prod_unit_vendas,",",".")?>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                            <?php } ?>           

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
                                                <div class="col-sm-6">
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
                                                </div>
                                                <!-- Orçamento -->
                                                <div class="col-sm-6">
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
                                                <!-- Parcelas  -->
                                                <div class="col-sm-12">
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
                                                </div>
                                            </div>
                                        </div>
                                    </div>                               
                                </div>
                                <!-- Fim Card Totais -->
                            </div>
                        </div>
                        <!-- Inicio cards laterais -->
                        <div class="col-md-2">
                            <div class="card card-default">
                                <div class="card-header">
                                    <h3 class="card-title">Status Orçamento</h3>
                                </div>
                                <div class="card-body">
                                    <div class="progress-steps">
                                        <div class="complete st-or">
                                            <div class="custom-timeline">
                                                <div class="custom-timeline-step">
                                                    <div class="custom-timeline-icon">📦</div>
                                                    <div class="custom-timeline-description">Aberto</div>
                                                </div>
                                                <div class="custom-timeline-line"></div>
                                                <div class="custom-timeline-step">
                                                    <div class="custom-timeline-icon">💰</div>
                                                    <div class="custom-timeline-description">Orçado</div>
                                                </div>
                                                <div class="custom-timeline-line"></div>
                                                <div class="custom-timeline-step">
                                                    <div class="custom-timeline-icon">📝</div>
                                                    <div class="custom-timeline-description">Aguardando Aprovação</div>
                                                </div>
                                                <div class="custom-timeline-line"></div>
                                                <div class="custom-timeline-step">
                                                    <div class="custom-timeline-icon">🔧</div>
                                                    <div class="custom-timeline-description">Aguardando Peça</div>
                                                </div>
                                                <div class="custom-timeline-line"></div>
                                                <div class="custom-timeline-step">
                                                    <div class="custom-timeline-icon">✅</div>
                                                    <div class="custom-timeline-description">Pronto</div>
                                                </div>
                                                <div class="custom-timeline-line"></div>
                                                <div class="custom-timeline-step">
                                                    <div class="custom-timeline-icon">💳</div>
                                                    <div class="custom-timeline-description">Faturado</div>
                                                </div>
                                                <div class="custom-timeline-line"></div>
                                                <div class="custom-last-step">
                                                    <div class="custom-timeline-icon">🚚</div>
                                                    <div class="custom-timeline-description">Enviado</div>
                                                </div>
                                                <div class="custom-timeline-progress"></div>
                                            </div>
                                        </div>
                                    </div>    
                                </div>
                            </div>     
                                <div class="card card-default">
                                    <div class="card-header">
                                        <h3 class="card-title">PROMOÇÕES</h3>
                                    </div>
                                    <div class="card-body">
                                        <ul id="listaProdutos">
                                            <?php foreach($produtos->items as $produto){ ?>
                                                <li class="listaProdutosItem">
                                                    <div class="listaProdutosItemImg"><img src="https://loja.chavenco.com.br/pub/media/catalog/product<?=$produto->media_gallery_entries[0]->file?>"></div>
                                                    <div class="listaProdutosItemTitulo"><?=$produto->name?></div>
                                                    <div class="listaProdutosItemPreco">R$ <?=$produto->price?></div>
                                                </li>
                                            <?php } ?>
                                        </ul>
                                    </div>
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
        <b>XKEY STI</b>
    </div>
</footer>