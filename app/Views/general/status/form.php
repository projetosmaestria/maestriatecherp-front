<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Status</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Status</li>
            <li class="breadcrumb-item active"><?= ($method == "create") ? 'Criar Status' : 'Editar Status' ?></li>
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
        <div class="col-md-12">
          <div class="card card-default">
            <div class="card-header">
              <h3 class="card-title"><?= ($method == "create_simple") ? 'Criando novo Status' : 'Editando Status' ?></h3>
            </div>
            <?php if($method == "create" || $method == "edit"): ?>
              <form id="form-prod-simple" method="post">
            <?php endif ?>
            <?php if($method == "view" || $method == "edit"): ?>
              <input type="hidden" name="id" id="id" value="<?= $id ?>">
            <?php endif ?>
            <div class="card-body">
                <div class="row">
                  <div class="col-sm-6">
                    <div class="form-group">
                      <input type="checkbox" name="situacao" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>
                <div class="row">
                    <div class="col-sm-6">
                        <div class="form-group">
                            <label for="descricao">Descrição <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="descricao" name="descricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="colorBox">Cor <span class="text-danger font-weight-bold">*</span></label>
                            <input type="color" class="form-control" id="colorBox" name="colorBox" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-4">
                            <div class="form-group">
                            <div class="form-check">
                                <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="acesso">Site</label>
                            </div>
                            </div>
                        </div>
                        <div class="col-sm-4">
                            <div class="form-group">
                            <div class="form-check">
                                <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="acesso">Aprovar Ordem de Serviço</label>
                            </div>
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
            <!-- /.card-body -->
            <div class="overlay d-none">
              <i class="fas fa-2x fa-sync fa-spin"></i>
            </div>
          </div>
          <!-- /.card -->
        </div>
      </div>
    </div>
    <!-- /.container-fluid -->
  </div>
  <!-- /.container -->

  <div class="modal fade" id="modal-msg-error" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title"></h5>
          <button type="button" class="close" data-bs-dismiss="modal" aria-label="Close">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <div class="modal-body">
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-default" data-bs-dismiss="modal">Fechar</button>
        </div>
      </div>
    </div>
  </div>
<?= $this->endSection() ?>