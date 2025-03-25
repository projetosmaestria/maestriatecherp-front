<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Modelos de Veículos</h1>
      </div><!-- /.col -->
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="#">Home</a></li>
          <li class="breadcrumb-item">Modelos de Veículos</li>
          <li class="breadcrumb-item active">Criar Modelo</li>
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
          <?php if ($method == "create" || $method == "edit"): ?>
            <form method="post">
            <?php endif ?>
            <?php if ($method == "view" || $method == "edit"): ?>
              <input type="hidden" name="id" id="id" value="<?= $id ?>">
            <?php endif ?>
            <div class="card-body">
              <div class="row">
                <div class="col-sm-8">
                  <div class="form-group">
                    <label for="descricao">Descrição <span class="text-danger font-weight-bold">*</span></label>
                    <input type="text" class="form-control" name="descricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                  </div>
                </div>
                <div class="col-sm-4">
                  <div class="form-group has-error">
                    <label for="marca">Marca <span class="text-danger font-weight-bold">*</span></label>
                    <div class="row">
                      <div class="col-sm-2" hidden>
                        <div class="input-group">
                          <input type="text" id="marca_id" class="form-control" name="marca_id" value="<?= (isset($venda->marca)) ? $venda->marca->codigo : '' ?>" required>
                          <div id="marca_spin" class="input-group-append" style="display:none">
                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                          </div>
                        </div>
                      </div>
                      <div class="col-sm-12">
                        <div class="input-group">
                          <span class="form-control span_input" id="marca"><?= (isset($venda->marca)) ? $venda->marca->descricao : '' ?></span>
                          <div class="input-group-append">
                            <button type="button" id="marca_veic_btn" class="btn btn-default span_input">
                              <i class="fa fa-search"></i>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                    <p id="marca_p" class="text-danger"></p>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>
              </div>
            </div>
            <div class="card-footer">
              <?php if ($method == "create" || $method == "edit"): ?>
                <button type="submit" class="btn btn-primary btnSave">Salvar</button>
              <?php endif ?>
              <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
            </div>
            <?php if ($method == "create" || $method == "edit"): ?>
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


<!-- Modal Marca Veículos -->
<div class="modal fade" id="modal-marca_veic" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Marcas de Veículos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-marca_veic" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Descrição</th>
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