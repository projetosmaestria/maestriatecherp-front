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
                            <h1 class="m-0">Pedido</h1>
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
                            <!-- Card Pedido -->
                            <div class="card card-default">
                                <div class="card-header">
                                    <h3 class="card-title">Pedido #<?=$venda->codigo ?></h3><br>
                                    <h4 class="date-hour"> <?php $agora = date('d/m/Y H:i'); echo $agora; ?></h4>
                                </div>
                                <div class="card-body">
                                    <div class="card card-default">
                                        <div class="card-header">
                                            <h4 class="card-title">Notas</h4>
                                        </div>
                                        <div class="card-body">
                                            <table class="table table-sm table-bordered table-striped">
                                                <thead>
                                                    <tr class="text-center">
                                                        <th>Num. NF</th>
                                                        <th>Valor (R$)</th>
                                                        <th>Emissão</th>
                                                        <th>Chave</th>
                                                        <th></th>
                                                    </td>
                                                </thead>
                                                <tbody>
                                                    <?php foreach($venda->notas as $nota){ ?>
                                                    <tr class="text-right">
                                                        <td><?=$nota->numero_nf?></td>
                                                        <td><?=number_format($nota->total_nf, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                        <td><?=date('d/m/Y', strtotime($nota->data_emissao))?></td>
                                                        <td><?=$nota->chave_nfe?></td>
                                                        <?php if($nota->chave_nfe != ''){ ?>
                                                            <td><a href="https://www.nfe.fazenda.gov.br/portal/consultaRecaptcha.aspx?tipoConsulta=resumo&tipoConteudo=7PhJ+gAVw2g=" target="_blank">Imprimir DANF</a></td>
                                                        <?php }else{ ?>
                                                            <td></td>
                                                        <?php } ?>
                                                    </td>
                                                    <?php } ?>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    <div class="card card-default">
                                        <div class="card-header">
                                            <h4 class="card-title">Parcelas</h4>
                                        </div>
                                        <div class="card-body">
                                            <table class="table table-sm table-bordered table-striped">
                                                <thead>
                                                    <tr class="text-center">
                                                        <th>Parcela</th>
                                                        <th>Valor (R$)</th>
                                                        <th>Desconto (R$)</th>
                                                        <th>Juros (R$)</th>
                                                        <th>Acrécimo (R$)</th>
                                                        <th>Vencimento</th>
                                                        <th>Pago (R$)</th>
                                                        <th>Pagamento</th>
                                                        <th></th>
                                                    </td>
                                                </thead>
                                                <tbody>
                                                    <?php foreach($venda->parcelas as $parcela){ ?>
                                                    <tr class="text-right">
                                                        <td><?=$parcela->parcela?></td>
                                                        <td><?=number_format($parcela->valor, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                        <td><?=number_format($parcela->desconto, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                        <td><?=number_format($parcela->juros, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                        <td><?=number_format($parcela->acrescimo, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                        <td><?=date('d/m/Y', strtotime($parcela->vencimento))?></td>
                                                        <td><?=number_format($parcela->valor_pago?$parcela->valor_pago:0, $venda->filial->decimal_prod_unit_vendas,",",".")?></td>
                                                        <td><?=$parcela->pagamento!=''?date('d/m/Y', strtotime($parcela->pagamento)):''?></td>
                                                        
                                                        <?php if($parcela->valor+$parcela->juros+$parcela->acrescimo-$parcela->desconto > $parcela->valor_pago){ ?>
                                                            <td><a href="">Imprimir boleto</a></td>
                                                        <?php }else{ ?>
                                                            <td></td>
                                                        <?php } ?>
                                                    </td>
                                                    <?php } ?>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                                <div class="overlay d-none">
                                    <i class="fas fa-2x fa-sync fa-spin"></i>
                                </div>
                            </div>
                            <!-- Fim Card Orçamento -->
                        </div>
                        <!-- Inicio cards laterais -->
                        <div class="col-md-2">
                            <div class="card card-default">
                                <div class="card-header">
                                    <h3 class="card-title">Status Pedido</h3>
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