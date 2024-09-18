<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
    <div class="content-header">
        <div class="container-fluid">
            <div class="row mb-2">
                <div class="col-sm-6">
                    <h1 class="m-0">Microrregião</h1>
                </div><!-- /.col -->
                <div class="col-sm-6">
                    <ol class="breadcrumb float-sm-right">
                        <li class="breadcrumb-item"><a href="#">Home</a></li>
                        <li class="breadcrumb-item">Microregiões</li>
                        <li class="breadcrumb-item active">Criar Microrregião</li>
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
                            Microrregião
                        </div>

                        <?php if($method == "create" || $method == "edit"): ?>
                            <form method="post">
                        <?php endif ?>
                        <?php if($method == "view" || $method == "edit"): ?>
                            <input type="hidden" name="id" id="id" value="<?= $id ?>">
                        <?php endif ?>

                        <div class="card-body">
                            <div class="row">
                                <div class="col-sm-5">
                                    <div class="form-group">
                                        <label for="descricao">Descrição <span class="text-danger font-weight-bold">*</span></label>
                                        <input type="text" class="form-control" id="descricao" name="descricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                                <div class="col-sm-5">
                                    <div class="form-group">
                                        <label for="vendedor_id">Vendedor <span class="text-danger font-weight-bold">*</span></label>
                                        <div class="input-group">
                                            <input type="hidden" id="vendedor_id" name="vendedor_id">
                                            <span id="vendedor-texto" class="form-control" style="display:table"></span>
                                            <div class="input-group-append">
                                                <button type="button" id="vendedor-buscar" class="btn btn-default">
                                                    <i class="fa fa-search"></i>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-sm-2">
                                    <div class="form-group">
                                        <label>&nbsp;</label><br>
                                        <input type="checkbox" id="ativo" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                            </div>

                            <div class="row">
                                <div class="col-sm-3">
                                    <div class="form-group">
                                        <label for="cep_inicial">CEP inicial <span class="text-danger font-weight-bold">*</span></label>
                                        <input type="text" class="form-control" id="cep_inicial" name="cep_inicial" value="" onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                                <div class="col-sm-3">
                                    <div class="form-group">
                                        <label for="cep_final">CEP final <span class="text-danger font-weight-bold">*</span></label>
                                        <input type="text" class="form-control" id="cep_final" name="cep" value="" onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                                <div class="col-sm-2">
                                    <div class="form-group">
                                        <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                                        <select id="estado" name="estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                            <option value="">Selecione</option>
                                            <?php foreach($estados as $sigla => $nome): ?> 
                                                <option value="<?= $sigla ?>"><?= $nome ?></option>
                                            <?php endforeach ?>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                                        <input type="text" class="form-control" id="cidade" name="cidade" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="card-footer">
                            <?php if($method == "create" || $method == "edit"): ?>
                                <button type="submit" class="btn btn-primary btnSave">Salvar</button>
                            <?php endif ?>
                            <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
                        </div>

                        <?php if($method == "create" || $method == "edit"): ?>
                            </form>
                        <?php endif ?>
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

    
<!-- Vendedor -->
<div class="modal fade" id="modal-vendedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Vendedor</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-vendedor" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Nome</th>
                            <th>Apelido</th>
                            <th>Cidade</th>
                            <th>Estado</th>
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

<?= $this->endSection() ?>