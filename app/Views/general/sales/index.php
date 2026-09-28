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

    /* Previne que dropdowns excedam a largura da tela gerando scrollbar horizontal */
    .dropdown-menu {
        max-width: calc(100vw - 20px);
    }

    /* Estilos para o Modal de Separação de Produtos */
    #sep_produtos_table th,
    #sep_produtos_table td {
        vertical-align: middle !important;
    }
    #sep_produtos_table .input-qtd-separar {
        font-weight: 600;
        font-size: 0.95rem;
    }

    /* Cards de Produto para Visualização Mobile */
    .sep-card-item {
        border-radius: 8px;
        border: 1px solid #e3e6f0;
        background: #fff;
        box-shadow: 0 2px 4px rgba(0,0,0,0.06);
        margin-bottom: 12px;
        transition: border-color 0.2s, box-shadow 0.2s;
        overflow: hidden;
    }
    .sep-card-item.sep-status-complete {
        border-left: 5px solid #28a745 !important;
        background-color: #fbfdfb;
    }
    .sep-card-item.sep-status-partial {
        border-left: 5px solid #ffc107 !important;
        background-color: #fffefb;
    }
    .sep-card-item.sep-status-pending {
        border-left: 5px solid #6c757d !important;
    }
    .sep-card-item.sep-status-faturado {
        border-left: 5px solid #17a2b8 !important;
        background-color: #f7fcfd;
    }
    .table-faturado {
        background-color: #f7fcfd !important;
    }
    .sep-card-header {
        padding: 10px 12px;
        background: rgba(0,0,0,0.02);
        border-bottom: 1px solid #f0f0f0;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 8px;
    }
    .sep-card-body {
        padding: 12px;
    }
    .sep-metric-box {
        background: #f8f9fa;
        border-radius: 6px;
        padding: 6px 4px;
        text-align: center;
        border: 1px solid #edf0f2;
    }
    .sep-metric-title {
        font-size: 0.72rem;
        color: #6c757d;
        text-transform: uppercase;
        font-weight: 600;
        margin-bottom: 2px;
    }
    .sep-metric-value {
        font-size: 0.95rem;
        font-weight: 700;
        color: #333;
    }
    .sep-progress-wrapper {
        height: 6px;
        background-color: #e9ecef;
        border-radius: 3px;
        overflow: hidden;
    }
    .sep-progress-bar {
        height: 100%;
        transition: width 0.3s ease;
    }
    .sep-card-actions {
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px dashed #e5e5e5;
    }

    /* Responsividade do Modal de Separação para Telas Mobile */
    @media (max-width: 767.98px) {
        .modal-sep-dialog {
            margin: 0.25rem !important;
            max-width: calc(100% - 0.5rem) !important;
            width: calc(100% - 0.5rem) !important;
        }
        .modal-sep-dialog .modal-content {
            max-height: calc(100vh - 0.5rem);
            border-radius: 8px;
        }
        .modal-sep-dialog .modal-header {
            padding: 0.75rem 1rem;
        }
        .modal-sep-dialog .modal-title {
            font-size: 1.05rem;
        }
        .modal-sep-dialog .modal-body {
            padding: 0.75rem !important;
        }
        .sep-actions-bar {
            flex-direction: column;
            align-items: stretch !important;
            gap: 8px;
        }
        .sep-btn-group-header {
            width: 100%;
            display: flex;
        }
        .sep-btn-group-header .btn {
            flex: 1 1 auto;
            padding: 6px 10px;
        }
        .w-100-mobile {
            width: 100% !important;
        }
    }

    /* Estilos para Modal de Novo Endereço e Seleção de Endereço */
    #modalNovoEnderecoCliente {
        z-index: 1060 !important;
    }
    .modal-backdrop.novo-endereco-backdrop {
        z-index: 1055 !important;
    }
    .sep-address-highlight {
        transition: all 0.25s ease;
        border-left: 4px solid #007bff !important;
        background: #fdfdfe !important;
    }
    .sep-address-highlight:hover {
        background: #f8faff !important;
    }
    .section-separator {
        border-bottom: 2px solid #e9ecef;
        padding-bottom: 5px;
        margin-bottom: 12px;
        color: #0056b3;
        font-size: 0.85rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }
    #sep_select_endereco {
        height: calc(2.25rem + 2px);
        font-weight: 500;
        cursor: pointer;
    }
    #sep_select_endereco option {
        padding: 6px;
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
                                        <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" data-boundary="window" aria-expanded="false">
                                            <span class="sr-only">Toggle Dropdown</span>
                                        </button>
                                        <div class="dropdown-menu dropdown-menu-right" role="menu" style="">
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
<script>
    document.addEventListener("DOMContentLoaded", function () {
        // Garante que todos os dropdowns abram para a esquerda (cima ou baixo) sem ultrapassar a tela
        $(document).on("show.bs.dropdown", function (e) {
            var $dropdown = $(e.target);
            var $menu = $dropdown.find(".dropdown-menu");
            var $toggle = $dropdown.find('[data-toggle="dropdown"]');
            $menu.addClass("dropdown-menu-right");
            if (!$toggle.attr("data-boundary")) {
                $toggle.attr("data-boundary", "window");
            }
        });
    });
</script>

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

<!-- Modal Separação de Produtos -->
<div class="modal fade" id="modalSepProdutos" tabindex="-1" role="dialog" aria-labelledby="modalSepProdutosLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable modal-sep-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header bg-primary text-white">
                <h5 class="modal-title font-weight-bold" id="modalSepProdutosLabel">
                    <i class="fas fa-boxes mr-2"></i>Separação de Produtos - Pedido <span id="sep_pedido_id"></span>
                </h5>
                <button type="button" class="close text-white" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <!-- Loading -->
                <div id="sep_loading" class="text-center py-5">
                    <div class="spinner-border text-primary" role="status" style="width: 3rem; height: 3rem;">
                        <span class="sr-only">Carregando produtos...</span>
                    </div>
                    <div class="mt-3 font-weight-bold text-muted">Carregando produtos do pedido...</div>
                </div>

                <!-- Conteúdo -->
                <div id="sep_conteudo" style="display: none;">
                    <!-- Aviso de Liberação Pendente (quando exigir liberação) -->
                    <div id="sep_aviso_liberacao" class="alert alert-warning d-none">
                        <h5><i class="icon fas fa-exclamation-triangle"></i> Atenção!</h5>
                        Existem <strong id="sep_aviso_liberacao_qtd">0</strong> separação(ões) aguardando liberação neste pedido.
                    </div>

                    <!-- Cabeçalho de informações do pedido -->
                    <div class="card card-outline card-info mb-3">
                        <div class="card-body p-2 p-md-3">
                            <div class="row align-items-center">
                                <div class="col-md-7 col-12 mb-2 mb-md-0">
                                    <span class="text-muted"><i class="fas fa-user mr-1"></i> Cliente:</span>
                                    <strong id="sep_cliente" class="text-dark ml-1"></strong>
                                </div>
                                <div class="col-md-5 col-12 text-md-right">
                                    <span class="text-muted"><i class="fas fa-calendar-alt mr-1"></i> Data:</span>
                                    <strong id="sep_data" class="text-dark ml-1"></strong>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Seleção de Endereço de Separação / Entrega -->
                    <div class="card card-outline card-primary mb-3 shadow-sm" id="sep_card_endereco">
                        <div class="card-header py-2 px-3 bg-light">
                            <div class="d-flex justify-content-between align-items-center w-100">
                                <div class="font-weight-bold text-dark" style="font-size: 0.95rem;">
                                    <i class="fas fa-map-marked-alt text-primary mr-2" style="font-size: 1.1rem;"></i>
                                    <span>Endereço para Separação / Entrega</span>
                                </div>
                                <button type="button" class="btn btn-sm btn-primary shadow-sm font-weight-bold" id="btnNovoEnderecoSep">
                                    <i class="fas fa-plus-circle mr-1"></i> Novo Endereço
                                </button>
                            </div>
                        </div>
                        <div class="card-body p-2 p-md-3">
                            <div class="row align-items-stretch">
                                <div class="col-lg-5 col-md-6 col-12 mb-2 mb-md-0 d-flex flex-column justify-content-center">
                                    <label for="sep_select_endereco" class="font-weight-bold mb-1 text-secondary small text-uppercase">
                                        <i class="fas fa-list-ul mr-1"></i> Selecionar Endereço do Cliente:
                                    </label>
                                    <select class="form-control custom-select" id="sep_select_endereco" style="width: 100%;">
                                        <option value="padrao">Carregando endereços...</option>
                                    </select>
                                </div>
                                <div class="col-lg-7 col-md-6 col-12">
                                    <div class="p-2 px-3 border rounded bg-white shadow-sm h-100 sep-address-highlight" id="sep_box_endereco_detalhes" style="font-size: 0.88rem; min-height: 70px;">
                                        <div class="text-muted py-2"><i class="fas fa-spinner fa-spin mr-1 text-primary"></i> Carregando detalhes do endereço...</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Barra de Ações Rápidas -->
                    <div class="d-flex justify-content-between align-items-center flex-wrap mb-2 sep-actions-bar">
                        <div id="sep_resumo_itens" class="mb-2 mb-md-0 text-muted"></div>
                        <div class="btn-group sep-btn-group-header">
                            <button type="button" class="btn btn-sm btn-outline-success" id="btnSepTudoGeral" title="Marcar todos os produtos como totalmente separados">
                                <i class="fas fa-check-double mr-1"></i>Separar Todos
                            </button>
                            <button type="button" class="btn btn-sm btn-outline-secondary" id="btnRestaurarOriginal" title="Restaurar quantidades para o estado original">
                                <i class="fas fa-undo mr-1"></i>Restaurar
                            </button>
                        </div>
                    </div>

                    <!-- Visualização em Tabela para Desktop e Tablets -->
                    <div class="table-responsive d-none d-md-block" id="sep_desktop_table_wrapper">
                        <table class="table table-bordered table-hover table-striped mb-0" id="sep_produtos_table">
                            <thead class="thead-light">
                                <tr>
                                    <th style="width: 10%;" class="text-center">Código</th>
                                    <th style="width: 35%;">Descrição</th>
                                    <th style="width: 10%;" class="text-center">Quantidade</th>
                                    <th style="width: 15%;" class="text-center">Qtd. Separada</th>
                                    <th style="width: 10%;" class="text-center">Qtd. Faturada</th>
                                    <th style="width: 20%;" class="text-center">Separação / Ações</th>
                                </tr>
                            </thead>
                            <tbody id="sep_produtos_tbody">
                            </tbody>
                        </table>
                    </div>

                    <!-- Visualização em Cards para Dispositivos Móveis -->
                    <div class="d-block d-md-none" id="sep_produtos_cards">
                    </div>
                </div>
            </div>
            <div class="modal-footer justify-content-end">
                <button type="button" class="btn btn-secondary mr-2" data-dismiss="modal">Fechar</button>
                <button type="button" class="btn btn-success" id="btnSalvarSeparacao">
                    <i class="fas fa-check mr-1"></i>Confirmar Separação
                </button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Separar Produto (Solicitação de Separação - Idêntico à Expedição) -->
<div class="modal fade" id="modalQuantidadeSepararSales" tabindex="-1" role="dialog" aria-labelledby="modalQuantidadeSepararSalesLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg border-warning">
            <div class="modal-header bg-warning text-dark">
                <h5 class="modal-title font-weight-bold" id="modalQuantidadeSepararSalesLabel">
                    <i class="fas fa-boxes mr-2"></i>Separar Produto
                </h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <form id="formQuantidadeSepararSales">
                    <input type="hidden" id="modalSepIdx">
                    <input type="hidden" id="modalSepProOrcaId">
                    <input type="hidden" id="modalSepProdutoId">
                    <input type="hidden" id="modalSepSequenciaProOrca">
                    <input type="hidden" id="modalSepMaxQuantidade">

                    <div class="form-group">
                        <label for="modalSepDescricao">Produto:</label>
                        <input type="text" class="form-control" id="modalSepDescricao" readonly>
                    </div>
                    <div class="form-group">
                        <label for="modalSepQtdDisponivel">Quantidade Disponível:</label>
                        <input type="text" class="form-control text-right font-weight-bold" id="modalSepQtdDisponivel" readonly>
                    </div>
                    <div class="form-group">
                        <label for="modalSepQtdJaSeparada">Quantidade Já Separada (Liberada):</label>
                        <input type="text" class="form-control text-right" id="modalSepQtdJaSeparada" readonly>
                    </div>
                    <div class="form-group">
                        <label for="modalSepQtdEmEspera">Quantidade Já em Espera:</label>
                        <input type="text" class="form-control text-right text-info font-weight-bold" id="modalSepQtdEmEspera" readonly>
                    </div>
                    <div class="form-group">
                        <label for="modalSepQtdSolicitar">Quantidade a Separar <span class="text-danger">*</span></label>
                        <input type="number" step="any" min="0.0001" class="form-control text-right font-weight-bold" id="modalSepQtdSolicitar" required>
                        <small class="form-text text-muted" id="modalSepInfo">A quantidade a separar não pode ser maior que o saldo disponível.</small>
                    </div>
                </form>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary font-weight-bold" id="btnConfirmarSolicitacaoSeparacao">
                    <i class="fas fa-check mr-1"></i>Confirmar Separação
                </button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Cadastro de Novo Endereço / Contato (cli_cont) -->
<div class="modal fade" id="modalNovoEnderecoCliente" tabindex="-1" role="dialog" aria-labelledby="modalNovoEnderecoLabel" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
        <div class="modal-content shadow-lg border-primary">
            <div class="modal-header bg-primary text-white">
                <h5 class="modal-title font-weight-bold" id="modalNovoEnderecoLabel">
                    <i class="fas fa-map-marker-alt mr-2"></i>Cadastrar Novo Endereço / Contato
                </h5>
                <button type="button" class="close text-white" id="btnFecharNovoEnderecoHeader" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3 p-md-4">
                <form id="formNovoEnderecoCliente" novalidate>
                    <input type="hidden" id="cli_cont_cliente_id" name="cliente_id" value="">
                    <input type="hidden" id="cli_cont_sequencia" name="sequencia" value="0">
                    <input type="hidden" id="cli_cont_sincronizado" name="sincronizado" value="0">

                    <!-- Alerta de Cliente Vinculado -->
                    <div class="alert alert-light border mb-3 py-2 px-3 d-flex align-items-center">
                        <i class="fas fa-user-circle text-primary mr-2 fa-lg"></i>
                        <div>
                            <span class="text-muted small d-block">Cliente Vinculado:</span>
                            <strong id="cli_cont_cliente_nome_info" class="text-dark"></strong>
                        </div>
                    </div>



                    <div class="form-row">
                        <div class="form-group col-md-4 col-sm-6 col-12">
                            <label for="cli_cont_cep" class="font-weight-bold">
                                CEP <span class="text-danger">*</span>
                            </label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="cli_cont_cep" name="cep" placeholder="00000-000" maxlength="9" required>
                                <div class="input-group-append">
                                    <button class="btn btn-outline-secondary" type="button" id="btnBuscarCepManual" title="Buscar CEP">
                                        <i class="fas fa-search" id="iconBuscarCep"></i>
                                        <i class="fas fa-spinner fa-spin text-primary d-none" id="iconBuscarCepLoading"></i>
                                    </button>
                                </div>
                            </div>
                            <small class="form-text text-muted" id="cli_cont_cep_help">Digite o CEP para buscar o endereço automaticamente.</small>
                        </div>

                        <div class="form-group col-md-8 col-sm-6 col-12">
                            <label for="cli_cont_endereco" class="font-weight-bold">
                                Logradouro / Endereço <span class="text-danger">*</span>
                            </label>
                            <input type="text" class="form-control" id="cli_cont_endereco" name="endereco" placeholder="Rua, Avenida, Estrada..." maxlength="100" required>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group col-md-3 col-sm-4 col-12">
                            <label for="cli_cont_numero" class="font-weight-bold">
                                Número <span class="text-danger">*</span>
                            </label>
                            <input type="text" class="form-control" id="cli_cont_numero" name="numero" placeholder="Nº ou S/N" maxlength="10" required>
                        </div>

                        <div class="form-group col-md-5 col-sm-8 col-12">
                            <label for="cli_cont_complemento">Complemento</label>
                            <input type="text" class="form-control" id="cli_cont_complemento" name="complemento" placeholder="Apto, Sala, Bloco, Galpão..." maxlength="255">
                        </div>

                        <div class="form-group col-md-4 col-sm-6 col-12">
                            <label for="cli_cont_bairro" class="font-weight-bold">
                                Bairro <span class="text-danger">*</span>
                            </label>
                            <input type="text" class="form-control" id="cli_cont_bairro" name="bairro" placeholder="Bairro" maxlength="100" required>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group col-md-4 col-sm-6 col-12">
                            <label for="cli_cont_cidade" class="font-weight-bold">
                                Cidade <span class="text-danger">*</span>
                            </label>
                            <input type="text" class="form-control" id="cli_cont_cidade" name="cidade" placeholder="Cidade" maxlength="50" required>
                        </div>

                        <div class="form-group col-md-2 col-sm-3 col-6">
                            <label for="cli_cont_estado" class="font-weight-bold">
                                UF <span class="text-danger">*</span>
                            </label>
                            <input type="text" class="form-control text-uppercase" id="cli_cont_estado" name="estado" placeholder="UF" maxlength="2" required>
                        </div>

                        <div class="form-group col-md-3 col-sm-4 col-6">
                            <label for="cli_cont_codigo_cidade_ibge">Cód. IBGE</label>
                            <input type="text" class="form-control" id="cli_cont_codigo_cidade_ibge" name="codigo_cidade_ibge" placeholder="IBGE">
                        </div>

                        <div class="form-group col-md-3 col-sm-5 col-12">
                            <label for="cli_cont_pais">País</label>
                            <input type="text" class="form-control" id="cli_cont_pais" name="pais" value="1058" maxlength="4">
                        </div>
                    </div>



                    <div class="form-row">
                        <div class="form-group col-md-6 col-12">
                            <label for="cli_cont_identificador" class="font-weight-bold">
                                Identificador / Apelido do Endereço
                            </label>
                            <input type="text" class="form-control" id="cli_cont_identificador" name="identificador" placeholder="Ex: Galpão 02, Obra Centro, Matriz, Entrega Secundária..." maxlength="100">
                            <small class="form-text text-muted">Facilita a identificação rápida deste endereço no pedido.</small>
                        </div>

                        <div class="form-group col-md-6 col-12">
                            <label for="cli_cont_nome" class="font-weight-bold">
                                Nome do Contato / Responsável <span class="text-danger">*</span>
                            </label>
                            <input type="text" class="form-control" id="cli_cont_nome" name="nome" placeholder="Nome da pessoa ou departamento" maxlength="50" required>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group col-md-6 col-sm-6 col-12">
                            <label for="cli_cont_setor">Setor</label>
                            <input type="text" class="form-control" id="cli_cont_setor" name="setor" placeholder="Ex: Logística, Compras..." maxlength="20">
                        </div>

                        <div class="form-group col-md-6 col-sm-6 col-12">
                            <label for="cli_cont_ativo" class="font-weight-bold">Status do Registro</label>
                            <select class="form-control custom-select" id="cli_cont_ativo" name="ativo">
                                <option value="S" selected>Ativo</option>
                                <option value="N">Inativo</option>
                            </select>
                        </div>
                    </div>



                    <div class="form-row">
                        <div class="form-group col-md-4 col-sm-6 col-12">
                            <label for="cli_cont_telefone">Telefone</label>
                            <input type="text" class="form-control" id="cli_cont_telefone" name="telefone" placeholder="(00) 0000-0000" maxlength="15">
                        </div>

                        <div class="form-group col-md-2 col-sm-3 col-6">
                            <label for="cli_cont_ramal">Ramal</label>
                            <input type="text" class="form-control" id="cli_cont_ramal" name="ramal" placeholder="Ramal" maxlength="5">
                        </div>

                        <div class="form-group col-md-3 col-sm-6 col-6">
                            <label for="cli_cont_celular">Celular</label>
                            <input type="text" class="form-control" id="cli_cont_celular" name="celular" placeholder="(00) 00000-0000" maxlength="15">
                        </div>

                        <div class="form-group col-md-3 col-sm-6 col-12">
                            <label for="cli_cont_fax">Fax</label>
                            <input type="text" class="form-control" id="cli_cont_fax" name="fax" placeholder="(00) 0000-0000" maxlength="15">
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group col-md-6 col-12">
                            <label for="cli_cont_email">E-mail Principal</label>
                            <input type="email" class="form-control" id="cli_cont_email" name="email" placeholder="contato@empresa.com.br" maxlength="200">
                        </div>

                        <div class="form-group col-md-6 col-12">
                            <label for="cli_cont_email_endereco">E-mail para Envio / NFe do Endereço</label>
                            <input type="email" class="form-control" id="cli_cont_email_endereco" name="email_endereco" placeholder="xml.nfe@empresa.com.br" maxlength="100">
                        </div>
                    </div>

                    <!-- Observações -->
                    <div class="form-group mt-3">
                        <label for="cli_cont_observacoes" class="font-weight-bold">
                            <i class="fas fa-sticky-note mr-1 text-primary"></i> Observações do Endereço / Contato
                        </label>
                        <textarea class="form-control" id="cli_cont_observacoes" name="observacoes" rows="2" placeholder="Informações adicionais, horários de recebimento, pontos de referência..." maxlength="255"></textarea>
                    </div>
                </form>
            </div>
            <div class="modal-footer justify-content-between bg-light">
                <button type="button" class="btn btn-secondary font-weight-bold" id="btnCancelarNovoEndereco">
                    <i class="fas fa-times mr-1"></i> Cancelar
                </button>
                <button type="button" class="btn btn-success font-weight-bold" id="btnSalvarNovoEndereco">
                    <i class="fas fa-save mr-1" id="iconSalvarEndereco"></i>
                    <i class="fas fa-spinner fa-spin mr-1 d-none" id="iconSalvarEnderecoLoading"></i>
                    Salvar Endereço
                </button>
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