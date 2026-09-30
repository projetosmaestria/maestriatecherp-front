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
                    <h1 class="m-0">Produtos</h1>
                </div><!-- /.col -->
                <div class="col-sm-6">
                    <ol class="breadcrumb float-sm-right">
                        <li class="breadcrumb-item"><a href="#">Home</a></li>
                        <li class="breadcrumb-item">Produtos</li>
                        <li class="breadcrumb-item active">Listar Produtos</li>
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
                            <div class="datatable-container" id="datatable-list-products"></div>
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

                        <div class="card card-primary card-outline card-outline-tabs">
                            <div class="card-header p-0 border-bottom-0">
                                <ul class="nav nav-tabs" id="custom-tabs-four-tab" role="tablist">
                                    <li class="nav-item">
                                        <a class="nav-link active" id="custom-tabs-dados-tab" data-toggle="pill" href="#custom-tabs-dados" role="tab" aria-controls="custom-tabs-dados" aria-selected="true">Dados</a>
                                    </li>
                                    <li class="nav-item">
                                        <a class="nav-link" id="custom-tabs-preco-tab" data-toggle="pill" href="#custom-tabs-preco" role="tab" aria-controls="custom-tabs-preco" aria-selected="false">Preço</a>
                                    </li>
                                    <li class="nav-item">
                                        <a class="nav-link" id="custom-tabs-estoque-tab" data-toggle="pill" href="#custom-tabs-estoque" role="tab" aria-controls="custom-tabs-estoque" aria-selected="false">Estoque</a>
                                    </li>
                                </ul>
                            </div>
                            <div class="card-body">
                                <div class="tab-content" id="custom-tabs-four-tabContent">
                                    <div class="tab-pane fade show active" id="custom-tabs-dados" role="tabpanel" aria-labelledby="custom-tabs-dados-tab">
                                        <div class="overlay-wrapper">
                                            <div class="overlay"><i class="fas fa-3x fa-sync-alt fa-spin"></i><div class="text-bold pt-2">Carregando...</div></div>
                                            <div class="row">
                                                <div class="col-sm-4">
                                                    <div><label>Código:&nbsp;</label><span id="box_codigo"></span></div>
                                                    <div><label>Descrição:&nbsp;</label><span id="box_descricao"></span></div>
                                                    <div><label>Peso:&nbsp;</label><span id="box_peso"></span></div>
                                                    <div><label>Garantia:&nbsp;</label><span id="box_garantia"></span></div>
                                                    <div><label>Classificação fiscal:&nbsp;</label><span id="box_class_fiscal"></span></div>
                                                    <div><label>CST:&nbsp;</label><span id="box_cst"></span></div>
                                                    <div><label>Aplicação:&nbsp;</label><span id="box_aplicacao"></span></div>
                                                </div>
                                                <div class="col-sm-4">
                                                    <div><label>Data de cadastro:&nbsp;</label><span id="box_data_cadastro"></span></div>
                                                    <div><label>Data de recadastro:&nbsp;</label><span id="box_data_recad"></span></div>
                                                    <div><label>Grupo:&nbsp;</label><span id="box_grupo"></span></div>
                                                    <div><label>Subgrupo:&nbsp;</label><span id="box_subgrupo"></span></div>
                                                    <div><label>Marca:&nbsp;</label><span id="box_marca"></span></div>
                                                    <div><label>Categoria:&nbsp;</label><span id="box_categoria"></span></div>
                                                </div>
                                                <div class="col-sm-4">
                                                    <label>Ativo: </label><span id="box_ativo"></span>
                                                    <div><label>Preço (1):&nbsp;</label><span id="box_preco1"></span></div>
                                                    <div><label>Preço (2):&nbsp;</label><span id="box_preco2"></span></div>
                                                    <div><label>Promoção (1):&nbsp;</label><span id="box_promocao1"></span></div>
                                                    <div><label>Promoção (2):&nbsp;</label><span id="box_promocao2"></span></div>
                                                    <div><label>Validade (1):&nbsp;</label><span id="box_validade1"></span></div>
                                                    <div><label>Validade (2):&nbsp;</label><span id="box_validade2"></span></div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="tab-pane fade" id="custom-tabs-preco" role="tabpanel" aria-labelledby="custom-tabs-preco-tab">
                                        <div class="overlay-wrapper">
                                            <div class="overlay"><i class="fas fa-3x fa-sync-alt fa-spin"></i><div class="text-bold pt-2">Carregando...</div></div>
                                            <div class="row">
                                                <div class="col-sm-3 row">
                                                    <label class="col-sm-4">Cliente:&nbsp;</label>
                                                    <input type="text" id="box_cliente" class="form-control form-control-sm col-sm-8">
                                                    <input type="hidden" id="box_cliente_id">
                                                </div>
                                                <div class="col-sm-3 row">
                                                    <label class="col-sm-6">Tabela de preço:&nbsp;</label>
                                                    <select id="box_tabela" class="form-control form-control-sm col-sm-6"></select>
                                                </div>
                                                <div class="col-sm-6">
                                                    <div class="row">
                                                        <div class="col-sm-4">
                                                            <label>Último preço de compra:&nbsp;</label><span id="box_ult_preco_compra"></span>
                                                        </div>
                                                        <div class="col-sm-4">
                                                            <label>Custo médio:&nbsp;</label><span id="box_custo_medio"></span>
                                                        </div>
                                                        <div class="col-sm-4">
                                                            <label>Última compra:&nbsp;</label><span id="box_ult_data_compra"></span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <table class="table table-sm table-bordered table-striped">
                                                <thead>
                                                    <tr>
                                                        <th>Tabela</th>
                                                        <th>Unidade</th>
                                                        <th>Preço</th>
                                                        <th>Desconto</th>
                                                        <th>Preço mínimo</th>
                                                        <th>Validade</th>
                                                        <th>Promoção</th>
                                                        <th>Validade</th>
                                                    </tr>
                                                </thead>
                                                <tbody id="box_tb_tab_precos">
                                                    <tr><td colspan="9" class="text-center">Nenhuma tabela</td></tr>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                    <div class="tab-pane fade" id="custom-tabs-estoque" role="tabpanel" aria-labelledby="custom-tabs-estoque-tab">
                                        <div class="overlay-wrapper">
                                            <div class="overlay"><i class="fas fa-3x fa-sync-alt fa-spin"></i><div class="text-bold pt-2">Carregando...</div></div>
                                            <table class="table table-sm table-bordered table-striped">
                                                <thead>
                                                    <tr>
                                                        <th>Setor</th>
                                                        <th>Estado atual</th>
                                                        <th>Local</th>
                                                        <th>Atual</th>
                                                    </tr>
                                                </thead>
                                                <tbody id="box_tb_estoque">
                                                    <tr><td colspan="4" class="text-center">Nenhum item</td></tr>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <!-- /.card -->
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


    <!-- Cliente -->
    <div class="modal fade" id="modal-cliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Clientes</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="datatable-cliente" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Tipo</th>
                                <th>Nome</th>
                                <th>Documento</th>
                                <th>Ativo</th>
                                <th>Data Cadastro</th>
                            </tr>
                        </thead>
                        <tbody>
                        </tbody>
                    </table>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
                </div>
            </div>
        </div>
    </div>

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
                    <input id="foto" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
                    <label for="foto" class="form-check-label">Foto</label>
                </div>
                <div class="form-check">
                    <input id="descricao" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
                    <label for="descricao" class="form-check-label">Descrição</label>
                </div>
                <div class="form-check">
                    <input id="marca" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
                    <label for="marca" class="form-check-label">Marca</label>
                </div>
                <div class="form-check">
                    <input id="num_fabricante" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
                    <label for="num_fabricante" class="form-check-label">Cód. Barra</label>
                </div>
                <div class="form-check">
                    <input id="num_original" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
                    <label for="num_original" class="form-check-label">Ident. 1</label>
                </div>
                <div class="form-check">
                    <input id="estoque" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
                    <label for="estoque" class="form-check-label">Estoque</label>
                </div>
                <div class="form-check">
                    <input id="preco" class="form-check-input toggle-vis" type="checkbox" data-column="8" checked>
                    <label for="preco" class="form-check-label">Preço</label>
                </div>
                <div class="form-check">
                    <input id="outro_cod" class="form-check-input toggle-vis" type="checkbox" data-column="9">
                    <label for="outro_cod" class="form-check-label">Ident. 2</label>
                </div>
                <div class="form-check">
                    <input id="ativo" class="form-check-input toggle-vis" type="checkbox" data-column="10" checked>
                    <label for="ativo" class="form-check-label">Ativo</label>
                </div>
                <div class="form-check">
                    <input id="data_cadastro" class="form-check-input toggle-vis" type="checkbox" data-column="11" checked>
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