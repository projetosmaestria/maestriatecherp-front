<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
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
                            <div id="datatable-list-products"></div>
                        </div>
                        <!-- /.card-body -->
                    </div>
                    <!-- /.card -->

                    

                    <div class="button-open"><i class="fa fa-chevron-up"></i></div>

                    <div class="box">
                        <div class="button-close"><i class="fa fa-chevron-down"></i></div>

                        <div class="row">
                            <div class="col-sm-1">
                                <label>Código: </label>
                                <span id="box_codigo"></span>
                            </div>
                            <div class="col-sm-8">
                                <label>Descrição: </label>
                                <span id="box_descricao"></span>
                            </div>
                            <div class="col-sm-1">
                                <label>Ativo: </label>
                                <span id="box_ativo"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>Data de cadastro: </label>
                                <span id="box_data_cadastro"></span>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-2">
                                <label>Marca: </label>
                                <span id="box_marca"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>Garantia: </label>
                                <span id="box_garantia"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>Grade: </label>
                                <span id="box_grade"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>Grupo: </label>
                                <span id="box_grupo"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>Subgrupo: </label>
                                <span id="box_subgrupo"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>Categoria: </label>
                                <span id="box_categoria"></span>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <label>Tabela de preços: </label>
                                <span id="box_tabela"></span>
                            </div>
                            <div class="col-sm-5">
                                <label>Último fornecedor: </label>
                                <span id="box_ult_fornecedor"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>Num. do fabricante: </label>
                                <span id="box_num_fabricante"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>Classificação fiscal: </label>
                                <span id="box_class_fiscal"></span>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <label>Custo médio: </label>
                                <span id="box_custo_medio"></span>
                            </div>
                            <div class="col-sm-3">
                                <label>Último custo: </label>
                                <span id="box_ult_custo"></span>
                            </div>
                            <div class="col-sm-3">
                                <label>Estoque mínimo: </label>
                                <span id="box_estoque_min"></span>
                            </div>
                            <div class="col-sm-3">
                                <label>Peso: </label>
                                <span id="box_peso"></span>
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

    <?= $this->section('filters_content') ?>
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
                    <input id="descricao" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
                    <label for="descricao" class="form-check-label">Cód. Barra</label>
                </div>
                <div class="form-check">
                    <input id="descricao" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
                    <label for="descricao" class="form-check-label">Descrição</label>
                </div>
                <div class="form-check">
                    <input id="descricao" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
                    <label for="descricao" class="form-check-label">Identificação 1</label>
                </div>
                <div class="form-check">
                    <input id="descricao" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
                    <label for="descricao" class="form-check-label">Identificação 2</label>
                </div>
                <div class="form-check">
                    <input id="marca" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
                    <label for="marca" class="form-check-label">Marca</label>
                </div>
                <div class="form-check">
                    <input id="descricao" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
                    <label for="descricao" class="form-check-label">Unid.</label>
                </div>
                <div class="form-check">
                    <input id="descricao" class="form-check-input toggle-vis" type="checkbox" data-column="8" checked>
                    <label for="descricao" class="form-check-label">Estoque Atual</label>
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