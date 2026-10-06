<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0"><i class="fas fa-boxes mr-2 text-primary"></i>Caixas e Carrinhos de Separação</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="<?= base_url('dashboard') ?>">Home</a></li>
                    <li class="breadcrumb-item"><a href="<?= base_url('param/companies') ?>">Parâmetros</a></li>
                    <li class="breadcrumb-item active">Caixas / Carrinhos</li>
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
                <div class="card card-outline card-primary shadow-sm">
                    <div class="card-header">
                        <div class="d-flex justify-content-between align-items-center flex-wrap">
                            <div class="d-flex align-items-center mb-1 mb-sm-0">
                                <a href="<?= base_url('param/boxes/create') ?>" class="btn btn-primary mr-2">
                                    <i class="fas fa-plus mr-1"></i> Novo Caixa / Carrinho
                                </a>
                                <button type="button" id="btnRecarregarTabela" class="btn btn-outline-secondary">
                                    <i class="fas fa-sync-alt mr-1"></i> Atualizar
                                </button>
                            </div>
                            <div class="d-flex align-items-center">
                                <div class="input-group" style="width: 250px;">
                                    <input type="text" id="filtroTexto" class="form-control" placeholder="Buscar por código ou nome...">
                                    <div class="input-group-append">
                                        <button class="btn btn-default" type="button" id="btnBuscar">
                                            <i class="fas fa-search"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <!-- /.card-header -->
                    <div class="card-body">
                        <div class="table-responsive">
                            <table id="tabelaCaixas" class="table table-bordered table-striped table-hover">
                                <thead>
                                    <tr>
                                        <th style="width: 70px;" class="text-center">ID</th>
                                        <th style="width: 140px;" class="text-center">Código / QR</th>
                                        <th>Nomenclatura / Nome</th>
                                        <th style="width: 130px;" class="text-center">Situação</th>
                                        <th>Usuário Vinculado</th>
                                        <th style="width: 150px;" class="text-center">Último Vínculo</th>
                                        <th style="width: 80px;" class="text-center">Ativo</th>
                                        <th style="width: 150px;" class="text-center">Ações</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td colspan="8" class="text-center py-4 text-muted">
                                            <i class="fas fa-spinner fa-spin mr-1"></i> Carregando registros...
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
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
<!-- /.content -->

<?= $this->endSection() ?>
