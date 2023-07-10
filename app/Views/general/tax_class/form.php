<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Classificação Fiscal</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Classificação Fiscal</li>
            <li class="breadcrumb-item active">Criar Classificação Fiscal</li>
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
            <?php if($method == "create" || $method == "edit"): ?>
              <form method="post">
            <?php endif ?>
            <?php if($method == "view" || $method == "edit"): ?>
              <input type="hidden" name="id" id="id" value="<?= $id ?>">
            <?php endif ?>
              <div class="card-body">
                <div class="form-group">
                  <input type="checkbox" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                </div>
                <div class="row">
                  <div class="col-sm-2">
                    <div class="form-group">
                      <label for="ncm">N.C.M. <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="ncm" name="ncm" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    <div class="form-group">
                      <label for="ex">EX. <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="ex" name="ex" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-7">
                    <div class="form-group">
                      <label for="descricao">Descrição <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="descricao" name="descricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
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

<?= $this->endSection() ?>