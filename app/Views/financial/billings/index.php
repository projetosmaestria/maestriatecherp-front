<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Gerenciador de Faturamentos</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Status</li>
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
                                    <a href="<?= base_url('financial/billings/type_note') ?>" class="btn btn-default mr-2">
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
                        <div class="datatable-container" id="datatable-list-faturamentos"></div>
                    </div>
                    <!-- /.card-body -->
                </div>
                <!-- /.card -->
            </div>
        </div>
    </div>
</div>

<!-- Modal-->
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
                                    <div class="form-group validated col-sm-12 col-lg-6">
                                        <label class="col-form-label">Status</label>
                                        <div class="">
                                            <select name="status" class="form-control">
                                                <option value="">Todas</option>
                                                <option value="1" selected>Ativo</option>
                                                <option value="0">Inativo</option>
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

<?= $this->section('columns_content') ?>
<div class="row">
    <div class="form-group">
        <div class="form-check">
            <input id="filial" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
            <label for="filial" class="form-check-label">Filial</label>
        </div>
        <div class="form-check">
            <input id="serie" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
            <label for="serie" class="form-check-label">Série</label>
        </div>
        <div class="form-check">
            <input id="faturamento" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
            <label for="faturamento" class="form-check-label">Faturamento</label>
        </div>
        <div class="form-check">
            <input id="dt_entrada_saida" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
            <label for="dt_entrada_saida" class="form-check-label">Entr./Saída</label>
        </div>
        <div class="form-check">
            <input id="cli_for" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
            <label for="cli_for" class="form-check-label">Cliente/Fornecedor</label>
        </div>
        <div class="form-check">
            <input id="produtos" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
            <label for="produtos" class="form-check-label">Produtos</label>
        </div>
        <div class="form-check">
            <input id="servicos" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
            <label for="servicos" class="form-check-label">Serviços</label>
        </div>
        <div class="form-check">
            <input id="desc_prod" class="form-check-input toggle-vis" type="checkbox" data-column="8" checked>
            <label for="desc_prod" class="form-check-label">Desc. de Prod.</label>
        </div>
        <div class="form-check">
            <input id="desc_serv" class="form-check-input toggle-vis" type="checkbox" data-column="9" checked>
            <label for="desc_serv" class="form-check-label">Desc. de Serv.</label>
        </div>
        <div class="form-check">
            <input id="total" class="form-check-input toggle-vis" type="checkbox" data-column="10" checked>
            <label for="total" class="form-check-label">Total</label>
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

<?= $this->include('includes/modals/transmitir') ?>

<?= $this->endSection() ?>