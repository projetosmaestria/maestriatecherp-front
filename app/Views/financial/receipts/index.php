<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Recebimentos</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Recebimentos</li>
                    <li class="breadcrumb-item active">Lançamentos/Baixas - Recebimentos</li>
                </ol>
            </div><!-- /.col -->
        </div><!-- /.row -->
    </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<style>
    /* Cards para mobile */
    .receipts-cards-container {
        display: none;
    }

    .receipt-card {
        border: 1px solid #dee2e6;
        border-radius: 0.25rem;
        margin-bottom: 15px;
        background-color: #fff;
        transition: all 0.3s ease;
    }

    .receipt-card:hover {
        box-shadow: 0 0 11px rgba(33, 33, 33, .2);
    }

    .receipt-card-header {
        background-color: #f8f9fa;
        padding: 10px 15px;
        border-bottom: 1px solid #dee2e6;
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-radius: 0.25rem 0.25rem 0 0;
    }

    .receipt-card-body {
        padding: 15px;
    }

    .receipt-card-row {
        display: flex;
        margin-bottom: 8px;
        align-items: flex-start;
    }

    .receipt-card-label {
        font-weight: bold;
        min-width: 120px;
        color: #495057;
        font-size: 0.9rem;
    }

    .receipt-card-value {
        flex: 1;
        color: #212529;
        font-size: 0.9rem;
        word-break: break-word;
    }

    .receipt-card-actions {
        display: flex;
        gap: 5px;
        flex-wrap: wrap;
        margin-top: 15px;
        padding-top: 15px;
        border-top: 1px solid #dee2e6;
    }

    /* Badges para cards */
    .receipt-card-badge {
        display: inline-block;
        padding: 0.25em 0.6em;
        font-size: 75%;
        font-weight: 700;
        line-height: 1;
        text-align: center;
        white-space: nowrap;
        vertical-align: baseline;
        border-radius: 10rem;
    }

    .receipt-card-badge-success {
        color: #fff;
        background-color: #28a745;
    }

    .receipt-card-badge-danger {
        color: #fff;
        background-color: #dc3545;
    }

    .receipt-card-badge-warning {
        color: #212529;
        background-color: #ffc107;
    }

    .receipt-card-badge-secondary {
        color: #fff;
        background-color: #6c757d;
    }

    /* Paginação para cards mobile */
    .receipts-cards-pagination {
        display: flex;
        justify-content: center;
        align-items: center;
        margin-top: 20px;
        padding: 10px;
        gap: 10px;
    }

    .receipts-cards-pagination .btn {
        padding: 5px 15px;
    }

    .receipts-cards-pagination .page-info {
        margin: 0 15px;
        font-size: 14px;
    }

    .header-actions {
        flex-direction: column !important;
        align-items: stretch !important;
        gap: 10px;
    }

    .header-actions>div {
        width: 100% !important;
    }

    .header-actions .buttons-grade {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-top: 5px !important;
    }

    .header-actions .buttons-grade>* {
        width: 100% !important;
        margin-right: 0 !important;
        margin-bottom: 5px;
    }

    .header-actions .input-group {
        width: 100% !important;
    }

    .header-actions a {
        width: 100% !important;
        margin-right: 0 !important;
        margin-bottom: 5px;
    }

    .header-actions .btn-group {
        width: 100%;
    }

    .header-actions .btn-group .btn {
        flex: 1;
    }

    .filtro-situacao.active {
        background-color: #007bff;
        border-color: #007bff;
        color: #fff;
    }

    #badgeFiltrosAtivos {
        position: absolute;
        top: -6px;
        right: -6px;
    }

    /* Botões de exportação do DataTables movidos para o dropdown "Outras Opções" */
    .dataTables_wrapper .dt-buttons {
        display: none !important;
    }

    /* Responsividade */
    @media (max-width: 768px) {
        .datatable-container table {
            display: none !important;
        }

        .receipts-cards-container {
            display: block !important;
        }

        .receipt-card-row {
            flex-direction: column;
            margin-bottom: 10px;
        }

        .receipt-card-label {
            min-width: auto;
            margin-bottom: 3px;
        }
    }
</style>

<!-- Main content -->
<div class="content">
    <div class="container-fluid">
        <div class="row">
            <div class="col-12">
                <div class="card">
                    <div class="card-header">
                        <div class="mb-7">
                            <div class="d-flex align-items-center justify-content-between flex-wrap">
                                <div class="d-flex align-items-center flex-wrap mr-1 mb-sm-1">
                                    <a href="<?= base_url('financial/receipts/create') ?>" class="btn btn-default mr-2">
                                        <i class="fas fa-plus"></i> Novo
                                    </a>
                                    <div class="btn-group">
                                        <button type="button" class="btn btn-default">Outras Opções</button>
                                        <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">
                                            <span class="sr-only">Toggle Dropdown</span>
                                        </button>
                                        <div class="dropdown-menu" id="menuOutrasOpcoes" role="menu" style="">
                                            <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalColumns">Colunas</button>
                                            <div class="dropdown-divider"></div>
                                            <div id="exportButtonsContainer"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="d-flex align-items-center flex-wrap buttons-grade">
                                    <button type="button" class="btn btn-default mr-2 mb-1 filtro-situacao active" data-situacao="pendentes" id="btnFiltroRapidoPendentes">Pendentes</button>
                                    <button type="button" class="btn btn-default mr-2 mb-1 filtro-situacao" data-situacao="recebidos" id="btnFiltroRapidoRecebidos">Recebidos</button>
                                    <button type="button" class="btn btn-default mr-2 mb-1 filtro-situacao" data-situacao="todos" id="btnFiltroRapidoTodos">Todos</button>
                                    <button type="button" class="btn btn-default mr-2 mb-1 position-relative" data-toggle="modal" data-target="#modalFiltroList">
                                        <i class="fas fa-filter"></i> Filtro (F8)
                                        <span id="badgeFiltrosAtivos" class="badge badge-primary" style="display:none;">0</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <!-- /.card-header -->
                    <div class="card-body">
                        <div class="datatable-container" id="datatable-list-receipt"></div>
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
                                            <a class="nav-link active" id="custom-tabs-four-home-tab" data-toggle="pill" href="#custom-tabs-four-home" role="tab" aria-controls="custom-tabs-four-home" aria-selected="true">Dados</a>
                                        </li>
                                        <li class="nav-item">
                                            <a class="nav-link" id="custom-tabs-four-profile-tab" data-toggle="pill" href="#custom-tabs-four-profile" role="tab" aria-controls="custom-tabs-four-profile" aria-selected="false">Dados Financeiros</a>
                                        </li>
                                    </ul>
                                </div>
                                <div class="card-body">
                                    <div class="tab-content" id="custom-tabs-four-tabContent">
                                        <!-- Dados -->
                                        <div class="tab-pane fade show active" id="custom-tabs-four-home" role="tabpanel" aria-labelledby="custom-tabs-four-home-tab">
                                            <div class="overlay-wrapper">
                                                <div class="row">
                                                    <div class="col-sm-4">
                                                        <label>Código: </label>
                                                        <span id="box_codigo"></span>
                                                    </div>
                                                    <div class="col-sm-6">
                                                        <label>Empresa: </label>
                                                        <span id="box_filial"></span>
                                                    </div>
                                                </div>
                                                <div class="row">
                                                    <div class="col-sm-4">
                                                        <label>Documento: </label>
                                                        <span id="box_documento"></span>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <label>Número Bloqueto: </label>
                                                        <span id="box_num_bloqueto"></span>
                                                    </div>
                                                </div>
                                                <div class="row">
                                                    <div class="col-sm-6">
                                                        <label>Cliente: </label>
                                                        <span id="box_cliente"></span>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <label>Vendedor: </label>
                                                        <span id="box_vendedor"></span>
                                                    </div>
                                                </div>
                                                <div class="row">
                                                    <div class="col-sm-4">
                                                        <label>Data de Vencimento: </label>
                                                        <span id="box_vencimento"></span>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <label>Data de Lançamento: </label>
                                                        <span id="box_lancamento"></span>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <label>Data de Pagamento: </label>
                                                        <span id="box_pagamento"></span>
                                                    </div>
                                                </div>
                                                <div class="row">
                                                    <div class="col-sm-4">
                                                        <label>Competência: </label>
                                                        <span id="box_competencia"></span>
                                                    </div>
                                                </div>
                                                <div class="row">
                                                    <div class="col-sm-4">
                                                        <label>Valor: R$</label>
                                                        <span id="box_valor"></span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <!-- Dados Financeiros -->
                                        <div class="tab-pane fade" id="custom-tabs-four-profile" role="tabpanel" aria-labelledby="custom-tabs-four-profile-tab">
                                            <div class="row">
                                                <div class="col-sm-2">
                                                    <label>Série: </label>
                                                    <span id="box_serie"></span>
                                                </div>
                                                <div class="col-sm-4">
                                                    <label>Tipo de Recebimento: </label>
                                                    <span id="box_tipo_recebimento"></span>
                                                </div>
                                            </div>
                                            <div class="row">
                                                <div class="col-sm-4">
                                                    <label>Acréscimo: </label>
                                                    <span id="box_acrescimo"></span>
                                                </div>
                                                <div class="col-sm-4">
                                                    <label>Juros: </label>
                                                    <span id="box_juros"></span>
                                                </div>
                                                <div class="col-sm-4">
                                                    <label>Desconto: </label>
                                                    <span id="box_desconto"></span>
                                                </div>
                                            </div>
                                            <div class="row">
                                                <div class="col-sm-4">
                                                    <label>Valor + Acréscimo: R$</label>
                                                    <span id="box_valor_acrescimo"></span>
                                                </div>
                                            </div>
                                            <div class="row">
                                                <div class="col-sm-6">
                                                    <label>Plano Financeiro: </label>
                                                    <span id="box_plano_financeiro"></span>
                                                </div>
                                                <div class="col-sm-4">
                                                    <label>Centro de Custo: </label>
                                                    <span id="box_centro_custo"></span>
                                                </div>
                                            </div>
                                            <div class="row">
                                                <div class="col-sm-6">
                                                    <label>Projeto: </label>
                                                    <span id="box_projeto"></span>
                                                </div>
                                                <div class="col-sm-6">
                                                    <label>Atividade: </label>
                                                    <span id="box_atividade"></span>
                                                </div>
                                            </div>
                                            <div class="row">
                                                <div class="col-sm-12">
                                                    <label>Histórico: </label>
                                                    <span id="box_historico"></span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <!-- /.card -->
                            </div>
                        </div>
                    </div>

                </div>

            </div>
            <!-- /.col -->
        </div>
        <!-- /.row -->
    </div>
    <!-- /.container-fluid -->
</div>
<!-- /.container -->

<!-- Modal Filtro-->
<div class="modal fade" id="modalFiltroList" tabindex="-1" role="dialog" aria-labelledby="staticBackdrop" aria-hidden="true">
    <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="exampleModalLabel">Filtro</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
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
                                            <input type="text" class="form-control" name="qtxt" value="" placeholder="Cliente, documento ou nº do bloqueto">
                                        </div>
                                    </div>
                                </div>
                                <div class="row">

                                    <div class="form-group col-sm-12 col-lg-6">
                                        <label class="col-form-label">Vencimento Inicial</label>
                                        <div class="">
                                            <div class="input-group">
                                                <input type="date" id="data_inicial" name="data_inicial" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="form-group col-sm-12 col-lg-6">
                                        <label class="col-form-label">Vencimento Final</label>
                                        <div class="">
                                            <div class="input-group">
                                                <input type="date" id="data_final" name="data_final" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                                            </div>
                                        </div>
                                    </div>

                                </div>

                                <div class="row">
                                    <div class="form-group validated col-sm-12 col-lg-12">
                                        <label class="col-form-label">Situação</label>
                                        <div class="">
                                            <select id="situacao" name="situacao" class="form-control">
                                                <option value="todos">Todos</option>
                                                <option value="pendentes" selected>Pendentes</option>
                                                <option value="recebidos">Recebidos</option>
                                                <option value="caucao">Caução</option>
                                                <option value="cartorio">Cartório</option>
                                            </select>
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
<?= $this->include('includes/modals/filters_list') ?>

<?= $this->section('columns_content') ?>
<div class="row">
    <div class="form-group">
        <div class="form-check">
            <input id="codigo" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
            <label for="codigo" class="form-check-label">Código</label>
        </div>
        <div class="form-check">
            <input id="filial" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
            <label for="filial" class="form-check-label">Filial</label>
        </div>
        <div class="form-check">
            <input id="documento" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
            <label for="documento" class="form-check-label">Documento</label>
        </div>
        <div class="form-check">
            <input id="num_bloqueto" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
            <label for="num_bloqueto" class="form-check-label">Núm. Bloqueto</label>
        </div>
        <div class="form-check">
            <input id="cliente" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
            <label for="cliente" class="form-check-label">Cliente</label>
        </div>
        <div class="form-check">
            <input id="valor" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
            <label for="valor" class="form-check-label">Valor</label>
        </div>
        <div class="form-check">
            <input id="vencimento" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
            <label for="vencimento" class="form-check-label">Vencimento</label>
        </div>
        <div class="form-check">
            <input id="lancamento" class="form-check-input toggle-vis" type="checkbox" data-column="8" checked>
            <label for="lancamento" class="form-check-label">Lançamento</label>
        </div>
        <div class="form-check">
            <input id="pamento" class="form-check-input toggle-vis" type="checkbox" data-column="9" checked>
            <label for="pagamento" class="form-check-label">Pagamento</label>
        </div>
        <div class="form-check">
            <input id="situacao" class="form-check-input toggle-vis" type="checkbox" data-column="10" checked>
            <label for="situacao" class="form-check-label">Situação</label>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/columns') ?>

<?= $this->endSection() ?>