<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .button-text {
        display: inline-block;
        transition: opacity 0.3s ease;
    }

    /* Estilos para cards em dispositivos móveis */
    #cards-view .card {
        box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
        border: 1px solid #e3e6f0;
        border-radius: 0.35rem;
    }


    #cards-view .card-title {
        margin-bottom: 0;
        font-size: 1.1rem;
        color: white;
    }

    #cards-view .card-body {
        padding: 1rem 1.25rem;
    }

    #cards-view .card-body p {
        margin-bottom: 0.5rem;
        font-size: 0.9rem;
        color: #858796;
    }

    #cards-view .card-body p strong {
        color: #5a5c69;
    }

    /* Estilos para a paginação mobile */
    #mobile-pagination {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        justify-content: center;
        padding: 10px 0;
    }

    #mobile-pagination .paginate_button {
        padding: 5px 10px;
        border: 1px solid #dee2e6;
        border-radius: 4px;
        color: #007bff;
        text-decoration: none;
        transition: all 0.3s;
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 36px;
    }

    #mobile-pagination .paginate_button.current {
        background-color: #007bff;
        color: white;
        border-color: #007bff;
    }

    #mobile-pagination .paginate_button.disabled,
    #mobile-pagination .paginate_ellipsis {
        color: #6c757d;
        pointer-events: none;
        opacity: 0.7;
    }

    #mobile-pagination .paginate_button:not(.disabled):not(.current):hover {
        background-color: #f8f9fa;
        border-color: #007bff;
    }

    /* Estilo para as reticências */
    #mobile-pagination .paginate_ellipsis {
        padding: 5px 10px;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    #card-view .card-header {
        padding: 10px 15px;
        border-radius: 5px 5px 0 0;
        border-bottom: 1px solid #eee;
        font-weight: bold;
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    /* Ajustes para telas muito pequenas */
    @media (max-width: 768px) {
        #cards-view .card-body .row>div {
            flex: 0 0 100%;
            max-width: 100%;
        }

        #mobile-pagination {
            gap: 3px;
        }

        #mobile-pagination .paginate_button {
            padding: 5px 8px;
            min-width: 32px;
            font-size: 0.9rem;
        }
        .filtro {
            margin-top: 10px;
        }
        .box {
            left: 0;
            height: 450px;
        }
    }

    #cards-view .card-header {
        transition: background-color 0.2s ease;
    }

    #cards-view .card-header:hover {
        background-color: #0069d9 !important;
    }

    #cards-view .card-header i {
        transition: transform 0.2s ease;
    }

    #cards-view .card-header:hover i {
        transform: translateY(2px);
    }

    
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Vendas</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Vendas</li>
                    <li class="breadcrumb-item active">Listar Status</li>
                </ol>
            </div><!-- /.col -->
        </div><!-- /.row -->
    </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<!-- Main content -->
<div class="content">
    <div class="container-fluid">
        <?= !empty(session()->getFlashdata('msg')) ? session()->getFlashdata('msg') : '' ?>
        <div class="row">
            <div class="col-12">
                <div class="card">
                    <div class="card-header">
                        <div class="mb-7">
                            <div class="d-flex align-items-center justify-content-between flex-wrap">
                                <div class="d-flex align-items-center flex-wrap mr-1 mb-sm-1">
                                    <a href="<?= base_url('general/sales/type') ?>" class="btn btn-default mr-2">
                                        <i class="fas fa-plus"></i> Novo
                                    </a>
                                    <div class="btn-group">
                                        <button type="button" class="btn btn-default">Outras Opções</button>
                                        <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">
                                            <span class="sr-only">Toggle Dropdown</span>
                                        </button>
                                        <div class="dropdown-menu" role="menu" style="">
                                            <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalColumns">Colunas</button>
                                            <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalDelete">Remover</button>
                                        </div>
                                    </div>
                                </div>
                                <div class="d-flex align-items-center buttons-grade">
                                    <button type="button" class="btn btn-default mr-2 filtro" data-toggle="modal" data-target="#modalFiltroList">
                                        <i class="fas fa-filter"></i> Filtro (F8)
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <!-- /.card-header -->
                    <div class="card-body">
                        <div class="datatable-container" id="datatable-list-sales"></div>
                        <!-- Cards View for Mobile -->
                        <div id="cards-view" class="d-none">
                            <div class="row" id="cards-container">
                                <!-- Cards will be dynamically inserted here -->
                            </div>
                            <div class="row mt-3">
                                <div class="col-12">
                                    <div class="dataTables_paginate paging_simple_numbers" id="cards-pagination">
                                        <!-- Pagination will be inserted here -->
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <!-- /.card-body -->
                </div>
                <!-- /.card -->

                <div class="button-open"><i class="fa fa-chevron-up"></i></div>

                <div class="box">
                    <div class="button-close"><i class="fa fa-chevron-down"></i></div>

                    <div class="row">
                        <div class="col-sm-12">
                            <div class="card card-primary card-outline card-outline-tabs">
                                <div class="card-header p-0 border-bottom-0">
                                    <ul class="nav nav-tabs" id="custom-tabs-four-tab" role="tablist">
                                        <li class="nav-item">
                                            <a class="nav-link active" id="custom-tabs-four-home-tab" data-toggle="pill" href="#custom-tabs-four-home" role="tab" aria-controls="custom-tabs-four-home" aria-selected="true">Resumo</a>
                                        </li>
                                        <li class="nav-item">
                                            <a class="nav-link" id="custom-tabs-four-profile-tab" data-toggle="pill" href="#custom-tabs-four-profile" role="tab" aria-controls="custom-tabs-four-profile" aria-selected="false">Produtos</a>
                                        </li>
                                        <li class="nav-item">
                                            <a class="nav-link" id="custom-tabs-four-messages-tab" data-toggle="pill" href="#custom-tabs-four-messages" role="tab" aria-controls="custom-tabs-four-messages" aria-selected="false">Parcelas</a>
                                        </li>
                                        <li class="nav-item">
                                            <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#custom-tabs-four-settings" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Ordem de Serviço</a>
                                        </li>
                                    </ul>
                                </div>
                                <div class="card-body">
                                    <div class="tab-content" id="custom-tabs-four-tabContent">
                                        <!-- Informações Gerais -->
                                        <div class="tab-pane fade show active" id="custom-tabs-four-home" role="tabpanel" aria-labelledby="custom-tabs-four-home-tab">
                                            <div class="overlay-wrapper">
                                                <div class="overlay"><i class="fas fa-3x fa-sync-alt fa-spin"></i>
                                                    <div class="text-bold pt-2">Carregando...</div>
                                                </div>
                                                <div class="row">
                                                    <div class="col-sm-4">
                                                        <label>Pedido: </label>
                                                        <span id="box_codigo_pedido"></span>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <label>Data de Cadastro: </label>
                                                        <span id="box_data_cadastro"></span>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <label>Previsão de Entrega: </label>
                                                        <span id="box_previsao_entrega"></span>
                                                    </div>
                                                </div>
                                                <div class="row">
                                                    <div class="col-sm-6">
                                                        <label>Cliente: </label>
                                                        <span id="box_cliente"></span>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <label id="box_tipo"></label>
                                                        <span id="box_doc"></span>
                                                    </div>
                                                    <div class="col-sm-2">
                                                        <label>Telefone: </label>
                                                        <span id="box_cliente_telefone"></span>
                                                    </div>
                                                </div>
                                                <div class="row">
                                                    <div class="col-sm-4">
                                                        <label>Vendedor: </label>
                                                        <span id="box_vendedor"></span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <!-- Produtos -->
                                        <div class="tab-pane fade" id="custom-tabs-four-profile" role="tabpanel" aria-labelledby="custom-tabs-four-profile-tab">
                                            <div class="overlay-wrapper">
                                                <div class="overlay"><i class="fas fa-3x fa-sync-alt fa-spin"></i>
                                                    <div class="text-bold pt-2">Carregando...</div>
                                                </div>
                                                <table class="table table-sm table-bordered table-striped">
                                                    <thead>
                                                        <tr>
                                                            <th>Código</th>
                                                            <th>Descrição</th>
                                                            <th>Quantidade</th>
                                                            <th>Valor Unitário</th>
                                                            <th>Valor Total</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody id="box_itens_pedido">
                                                        <tr>
                                                            <td colspan="4" class="text-center">Nenhum item</td>
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                        <!-- Parcelas -->
                                        <div class="tab-pane fade" id="custom-tabs-four-messages" role="tabpanel" aria-labelledby="custom-tabs-four-messages-tab">
                                            <div class="row">
                                                <div class="col-sm-4">
                                                    <label>Forma de Pagamento: </label>
                                                    <span id="box_tipo_receb"></span>
                                                </div>
                                            </div>
                                            <table class="table table-sm table-bordered table-striped">
                                                <thead>
                                                    <tr>
                                                        <th>Nª Parcela</th>
                                                        <th>Código</th>
                                                        <th>Data de Vencimento</th>
                                                        <th>Valor</th>
                                                        <th>Faturado?</th>
                                                    </tr>
                                                </thead>
                                                <tbody id="box_parcelas">
                                                    <tr>
                                                        <td colspan="4" class="text-center">Nenhum item</td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div>
                                        <div class="tab-pane fade" id="custom-tabs-four-settings" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                            Pellentesque vestibulum commodo nibh nec blandit. Maecenas neque magna, iaculis tempus turpis ac, ornare sodales tellus. Mauris eget blandit dolor. Quisque tincidunt venenatis vulputate. Morbi euismod molestie tristique. Vestibulum consectetur dolor a vestibulum pharetra. Donec interdum placerat urna nec pharetra. Etiam eget dapibus orci, eget aliquet urna. Nunc at consequat diam. Nunc et felis ut nisl commodo dignissim. In hac habitasse platea dictumst. Praesent imperdiet accumsan ex sit amet facilisis.
                                        </div>
                                    </div>
                                </div>
                                <!-- /.card -->
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    </div>
</div>
<!-- Modal Filtro-->
<div class="modal fade" id="modalFiltroList" tabindex="-1" role="dialog" aria-labelledby="staticBackdrop" aria-hidden="true">
    <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="exampleModalLabel">Filtro</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <i aria-hidden="true" class="ki ki-close"></i>
                </button>
            </div>
            <div class="modal-body" style="height: 300px;">

                <div class="row">
                    <div class="col-xl-12">
                        <div class="kt-section kt-section--first">
                            <div class="kt-section__body">

                                <div class="row">
                                    <div class="form-group validated col-sm-12 col-lg-12">
                                        <label class="col-form-label">Buscar</label>
                                        <div class="">
                                            <input type="text" class="form-control" name="qtxt" value="">
                                        </div>
                                    </div>
                                </div>

                                <div class="row">
                                    <div class="form-group validated col-sm-12 col-lg-12">
                                        <label class="col-form-label">Situação</label>
                                        <div class="">
                                            <select id="situacao" name="situacao" class="form-control select2" multiple="multiple">
                                                <?php foreach ($situacoes as $key_sit => $value_sit): ?>
                                                    <option value="<?= $key_sit ?>"
                                                        <?php if ($key_sit != "BM" && $key_sit != "CA" && $key_sit != "RE" && $key_sit != "FI" && $key_sit != "AP"): ?>
                                                        selected
                                                        <?php endif ?>><?= $value_sit ?></option>
                                                <?php endforeach; ?>
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div class="row">
                                    <div class="form-group validated col-sm-12 col-lg-12">
                                        <label class="col-form-label">Tipo</label>
                                        <div class="">
                                            <select id="tipo" name="tipo" class="form-control select2" multiple="multiple">
                                                <?php foreach ($tipos as $key_tip => $value_tip): ?>
                                                    <option value="<?= $key_tip ?>"
                                                        <?php if ($key_tip == "1"): ?>
                                                        selected
                                                        <?php endif ?>><?= $value_tip ?></option>
                                                <?php endforeach; ?>
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div class="row">

                                    <div class="form-group col-sm-12 col-lg-6">
                                        <label class="col-form-label">Data Inicial</label>
                                        <div class="">
                                            <div class="input-group">
                                                <div class="input-group-prepend">
                                                    <span class="input-group-text"><i class="far fa-calendar-alt"></i></span>
                                                </div>
                                                <input type="text" id="data_inicial" name="data_inicial" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="form-group col-sm-12 col-lg-6">
                                        <label class="col-form-label">Data Final</label>
                                        <div class="">
                                            <div class="input-group">
                                                <div class="input-group-prepend">
                                                    <span class="input-group-text"><i class="far fa-calendar-alt"></i></span>
                                                </div>
                                                <input type="text" id="data_final" name="data_final" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                                            </div>
                                        </div>
                                    </div>

                                </div>

                            </div>

                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" id="btnLimparBusca" class="btn btn-light-primary font-weight-bold" data-dismiss="modal">Limpar</button>
                <button type="button" id="btnBuscar" class="btn btn-primary font-weight-bold" data-dismiss="modal">Buscar</button>
            </div>
        </div>
    </div>
</div>

<script src='/dist/js/pages/sales.js' type='module'></script>

<!-- Modal Impressão -->
<div class="modal fade" id="printModal" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="exampleModalLabel">Configuração da impressão</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <form id="form-sale-print" action="<?= site_url('sales/print') ?>" method="post" target="_blank">
                <input type="hidden" id="sale_id" name="sale_id" value="">
                <div class="modal-body">

                </div>
                <div class="modal-footer">
                    <!-- <button type="button" class="btn btn-secondary" data-dismiss="modal">Close</button> -->
                    <button type="submit" class="btn btn-primary" id="printButton">
                        <span class="button-text">Imprimir</span>
                    </button>
                </div>
            </form>
            <div class="overlay">
                <i class="fas fa-2x fa-sync fa-spin"></i>
            </div>
        </div>
    </div>
</div>

<div class="modal" id="modalStatus">
    <div class="modal-dialog">
        <div class="modal-content">
            <div class="modal-header">
                <h4 class="modal-title">Alterar Status</h4>
                <button type="button" class="close" data-dismiss="modal">&times;</button>
            </div>
            <div class="modal-body">
                <div class="input-group mb-4">
                    <form id="mc_form" class="form-inline">
                        <div class="input-group-append">
                            <button class="btn btn-primary" type="button" id="buscarStatus">Buscar</button>
                        </div>
                    </form>
                </div>
                <div class="form-group mb-4">
                    <label for="status_pedido">Status Atual</label>
                    <input type="search" class="form-control" id="status_pedido" name="status_pedido" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                </div>
                <div class="form-group mb-4">
                    <label for="status">Novo Status</label>
                    <input type="hidden" name="status_id" value="">
                    <input type="search" class="form-control" id="status" name="status" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                </div>
            </div>
            <div class="modal-footer">
                <button type="submit" class="btn btn-info" id="AlterarStatus">Alterar</button>
            </div>
        </div>
    </div>
</div>

<!-- Section Colunas -->
<?= $this->section('columns_content') ?>
<div class="row">
    <div class="form-group">
        <div class="form-check">
            <input id="codigo" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
            <label for="codigo" class="form-check-label">Código</label>
        </div>
        <div class="form-check">
            <input id="id_interno" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
            <label for="id_interno" class="form-check-label">Cód. Interno</label>
        </div>
        <div class="form-check">
            <input id="data_cadastro" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
            <label for="data_cadastro" class="form-check-label">Data</label>
        </div>
        <div class="form-check">
            <input id="situacao" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
            <label for="situacao" class="form-check-label">Cliente</label>
        </div>
        <div class="form-check">
            <input id="situacao" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
            <label for="situacao" class="form-check-label">Vendedor</label>
        </div>
        <div class="form-check">
            <input id="situacao" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
            <label for="situacao" class="form-check-label">Produtos</label>
        </div>
        <div class="form-check">
            <input id="situacao" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
            <label for="situacao" class="form-check-label">Serviços</label>
        </div>
        <div class="form-check">
            <input id="situacao" class="form-check-input toggle-vis" type="checkbox" data-column="8" checked>
            <label for="situacao" class="form-check-label">Desconto</label>
        </div>
        <div class="form-check">
            <input id="situacao" class="form-check-input toggle-vis" type="checkbox" data-column="9" checked>
            <label for="situacao" class="form-check-label">Total Geral</label>
        </div>
        <div class="form-check">
            <input id="situacao" class="form-check-input toggle-vis" type="checkbox" data-column="10" checked>
            <label for="situacao" class="form-check-label">Situação</label>
        </div>
        <div class="form-check">
            <input id="situacao" class="form-check-input toggle-vis" type="checkbox" data-column="11" checked>
            <label for="situacao" class="form-check-label">Status</label>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/columns') ?>

<!-- Section Delete Itens -->
<?= $this->section('delete_content') ?>
<div class="row col-sm-12">
    <p>Deseja realmente remover o(s) item(ns) selecionado(s)?</p>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/delete') ?>

<?= $this->endSection() ?>