<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0"><i class="fas fa-history mr-2 text-primary"></i>Histórico do Caixa / Carrinho</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="<?= base_url('dashboard') ?>">Home</a></li>
                    <li class="breadcrumb-item">Vendas</li>
                    <li class="breadcrumb-item"><a href="<?= base_url('general/boxes') ?>">Caixa / Carrinhos</a></li>
                    <li class="breadcrumb-item active">Histórico</li>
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
                            <div>
                                <input type="hidden" id="id_caixa" value="<?= $id ?>">
                                <div id="caixa_header_info">
                                    <i class="fas fa-spinner fa-spin mr-1"></i> Carregando dados do caixa...
                                </div>
                            </div>
                            <div>
                                <a href="<?= base_url('general/boxes') ?>" class="btn btn-default btn-sm">
                                    <i class="fas fa-arrow-left mr-1"></i> Voltar à Lista
                                </a>
                                <button type="button" id="btnRecarregarHistorico" class="btn btn-outline-secondary btn-sm ml-1">
                                    <i class="fas fa-sync-alt mr-1"></i> Atualizar
                                </button>
                            </div>
                        </div>
                    </div>
                    <!-- /.card-header -->
                    <div class="card-body">
                        <div class="table-responsive">
                            <table id="tabelaHistorico" class="table table-bordered table-striped table-hover">
                                <thead>
                                    <tr>
                                        <th style="width: 70px;" class="text-center">ID</th>
                                        <th>Usuário / Operador</th>
                                        <th style="width: 140px;" class="text-center">Pedido</th>
                                        <th>Cliente</th>
                                        <th style="width: 160px;" class="text-center">Início</th>
                                        <th style="width: 160px;" class="text-center">Encerramento</th>
                                        <th style="width: 120px;" class="text-center">Status</th>
                                        <th>Observação</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td colspan="8" class="text-center py-4 text-muted">
                                            <i class="fas fa-spinner fa-spin mr-1"></i> Carregando histórico de utilizações...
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
