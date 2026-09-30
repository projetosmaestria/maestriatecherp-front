<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Estilos para cards em dispositivos móveis */
    #cards-view .card {
        box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
        border: 1px solid #e3e6f0;
        border-radius: 0.35rem;
        overflow: visible;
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

    #cards-view .card-header {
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
        .buttons-grade {
            margin-top: 10px;
        }
    }

    /* Garantir que o dropdown abra sempre alinhado à direita (expandindo para a esquerda) abaixo do botão */
    #cards-view .card-footer {
        overflow: visible;
        position: relative;
    }

    #cards-view .btn-group,
    .table .btn-group {
        position: relative;
    }

    #cards-view .dropdown-menu,
    #cards-view .dropdown-menu-right,
    .table .dropdown-menu,
    .table .dropdown-menu-right {
        top: 100% !important;
        right: 0 !important;
        left: auto !important;
        transform: none !important;
    }
</style>

    <div class="content-header">
        <div class="container-fluid">
            <div class="row mb-2">
                <div class="col-sm-6">
                    <h1 class="m-0">Grades</h1>
                </div><!-- /.col -->
                <div class="col-sm-6">
                    <ol class="breadcrumb float-sm-right">
                        <li class="breadcrumb-item"><a href="#">Home</a></li>
                        <li class="breadcrumb-item">Produtos</li>
                        <li class="breadcrumb-item active">Listar Grades</li>
                    </ol>
                </div><!-- /.col -->
            </div><!-- /.row -->
        </div><!-- /.container-fluid -->
    </div>
    <!-- /.content-header -->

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
                                        <a href="<?= base_url('general/products/type') ?>" class="btn btn-default mr-2">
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
                                        <button type="button" class="btn btn-default mr-2" data-toggle="modal" data-target="#modalFiltroList">
                                            <i class="fas fa-filter"></i> Filtro (F8)
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <!-- /.card-header -->
                        <div class="card-body">
                            <div id="datatable-list-products"></div>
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
                </div>
                <!-- /.col -->
            </div>
            <!-- /.row -->
        </div>
        <!-- /.container-fluid -->
    </div>
    <!-- /.container -->
    
    <?= $this->section('filters_content') ?>
        <div class="alert alert-info py-2 px-3 mb-2 small">
            <i class="fas fa-info-circle mr-1"></i> Busca por código, descrição, código de barras, código interno ou marca. Para busca exata, digite o código seguido de caractere especial (ex: <code>10.</code> ou <code>10#</code>).
        </div>
        <div class="row">
            <div class="form-group validated col-sm-12 col-lg-12">
                <label class="col-form-label">Ativo</label>
                <div class="">
                    <select name="ativo" class="form-control">
                        <option value="">Todas</option>
                        <option value="S" selected>Sim</option>
                        <option value="N">Não</option>
                    </select>
                </div>
            </div>
        </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/filters_list') ?>

    <?= $this->section('columns_content') ?>
        <div class="row">
            <div class="form-group">
                <div class="form-check">
                    <input id="codigo" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
                    <label for="codigo" class="form-check-label">Código</label>
                </div>
                <div class="form-check">
                    <input id="num_fabricante" class="form-check-input toggle-vis" type="checkbox" data-column="2">
                    <label for="num_fabricante" class="form-check-label">Cód. Barra</label>
                </div>
                <div class="form-check">
                    <input id="descricao" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
                    <label for="descricao" class="form-check-label">Descrição</label>
                </div>
                <div class="form-check">
                    <input id="num_original" class="form-check-input toggle-vis" type="checkbox" data-column="4">
                    <label for="num_original" class="form-check-label">Ident. 1</label>
                </div>
                <div class="form-check">
                    <input id="outro_cod" class="form-check-input toggle-vis" type="checkbox" data-column="5">
                    <label for="outro_cod" class="form-check-label">Ident. 2</label>
                </div>
                <div class="form-check">
                    <input id="ativo" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
                    <label for="ativo" class="form-check-label">Ativo</label>
                </div>
                <div class="form-check">
                    <input id="data_cadastro" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
                    <label for="data_cadastro" class="form-check-label">Data Cadastro</label>
                </div>
            </div>
        </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/columns') ?>

    <?= $this->section('delete_content') ?>
        <div class="row col-sm-12">
            <p>Deseja realmente remover o(s) item(ns) selecionado(s)?</p>
        </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>

<?= $this->endSection() ?>