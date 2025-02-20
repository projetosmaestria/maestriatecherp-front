<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
    <div class="content-header">
        <div class="container-fluid">
            <div class="row mb-2">
                <div class="col-sm-6">
                    <h1 class="m-0">Empresas</h1>
                </div><!-- /.col -->
                <div class="col-sm-6">
                    <ol class="breadcrumb float-sm-right">
                        <li class="breadcrumb-item"><a href="#">Home</a></li>
                        <li class="breadcrumb-item">Empresas</li>
                        <li class="breadcrumb-item active">Listar Empresas</li>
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
                                        <!-- <a href="<?= base_url('param/companies/create') ?>" class="btn btn-default mr-2"> 
                                            <i class="fas fa-plus"></i> Novo
                                        </a>-->
                                        <div class="btn-group">
                                            <button type="button" class="btn btn-default">Outras Opções</button>
                                            <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">
                                                <span class="sr-only">Toggle Dropdown</span>
                                            </button>
                                            <div class="dropdown-menu" role="menu" style=""> 
                                                <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalColumns">Colunas</button>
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
                            <div class="datatable-container" id="datatable-list-company"></div>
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
        <div class="row">
            <div class="form-group validated col-sm-12 col-lg-12">
                <label class="col-form-label">Situação</label>
                <div class="">
                    <select name="ativo" class="form-control">
                        <option value="">Todas</option>
                        <option value="A" selected>Ativo</option>
                        <option value="I">Inativo</option>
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
                    <input id="razao_social" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
                    <label for="razao_social" class="form-check-label">Razão Social</label>
                </div>
                <div class="form-check">
                    <input id="nome_fantasia" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
                    <label for="nome_fantasia" class="form-check-label">Nome Fantasia</label>
                </div>
                <div class="form-check">
                    <input id="cnpj" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
                    <label for="cnpj" class="form-check-label">CNPJ</label>
                </div>
                <div class="form-check">
                    <input id="situacao" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
                    <label for="situacao" class="form-check-label">Situação</label>
                </div>
                <div class="form-check">
                    <input id="data_cadastro" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
                    <label for="data_cadastro" class="form-check-label">Data Cadastro</label>
                </div>
            </div>
        </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/columns') ?>

<?= $this->endSection() ?>