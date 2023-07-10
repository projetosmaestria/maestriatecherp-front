<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
    <div class="content-header">
        <div class="container-fluid">
            <div class="row mb-2">
                <div class="col-sm-6">
                    <h1 class="m-0">Fornecedor</h1>
                </div><!-- /.col -->
                <div class="col-sm-6">
                    <ol class="breadcrumb float-sm-right">
                        <li class="breadcrumb-item"><a href="#">Home</a></li>
                        <li class="breadcrumb-item">Fornecedor</li>
                        <li class="breadcrumb-item active">Listar Fornecedor</li>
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
                                        <a href="<?= base_url('general/providers/create') ?>" class="btn btn-default mr-2">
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
                            <div id="datatable-list-providers"></div>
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
                            <div class="col-sm-4">
                                <label>Razão social: </label>
                                <span id="box_razao_social"></span>
                            </div>
                            <div class="col-sm-4">
                                <label>Nome fantasía: </label>
                                <span id="box_nome_fantasia"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>Data de cadastro: </label>
                                <span id="box_data_cadastro"></span>
                            </div>
                            <div class="col-sm-1">
                                <label>Ativo: </label>
                                <span id="box_ativo"></span>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-2">
                                <label id='box_fis_jur'></label>
                                <span id="box_cnpj"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>Inscrição: </label>
                                <span id="box_inscricao"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>E-mail: </label>
                                <span id="box_email"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>Telefone: </label>
                                <span id="box_telefone"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>Celular: </label>
                                <span id="box_celular"></span>
                            </div>
                            <div class="col-sm-2">
                                <label>Fax: </label>
                                <span id="box_fax"></span>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-4">
                                <label>Endereço: </label>
                                <span id="box_endereco"></span>
                            </div>
                            <div class="col-sm-1">
                                <label>Número: </label>
                                <span id="box_numero"></span>
                            </div>
                            <div class="col-sm-3">
                                <label>Complemento: </label>
                                <span id="box_complemento"></span>
                            </div>
                            <div class="col-sm-4">
                                <label>Bairro: </label>
                                <span id="box_bairro"></span>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-2">
                                <label>CEP: </label>
                                <span id="box_cep"></span>
                            </div>
                            <div class="col-sm-4">
                                <label>Cidade: </label>
                                <span id="box_cidade"></span>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-6">
                                <label>Observações: </label>
                                <span id="box_observacoes"></span>
                            </div>
                            <div class="col-sm-6">
                                <label>Observações 2: </label>
                                <span id="box_observacoes2"></span>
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
                    <input id="razao_social" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
                    <label for="razao_social" class="form-check-label">Razão Social</label>
                </div>
                <div class="form-check">
                    <input id="nome_fantasia" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
                    <label for="nome_fantasia" class="form-check-label">Nome Fantasia</label>
                </div>
                <div class="form-check">
                    <input id="fis_jur" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
                    <label for="fis_jur" class="form-check-label">Pessoa</label>
                </div>
                <div class="form-check">
                    <input id="para_consum" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
                    <label for="para_consum" class="form-check-label">Consumo?</label>
                </div>
                <div class="form-check">
                    <input id="contrib" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
                    <label for="contrib" class="form-check-label">Contribuiente?</label>
                </div>
                <div class="form-check">
                    <input id="ativo" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
                    <label for="ativo" class="form-check-label">Ativo</label>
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