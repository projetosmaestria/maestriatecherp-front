<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Área de Endereçamento</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Endereçamento</li>
            <li class="breadcrumb-item active"><?= ($method == "create") ? 'Criar' : (($method == "edit") ? 'Editar' : 'Visualizar') ?> Área</li>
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
                <div class="form-group">
                  <label for="descricao">Descrição <span class="text-danger font-weight-bold">*</span></label>
                  <input type="text" class="form-control" name="descricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                </div>
                <div class="form-group">
                  <label for="exige_qtd_min_max">Informar quantidade mínima e máxima?</label>
                  <select name="exige_qtd_min_max" id="exige_qtd_min_max" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>>
                    <option value="S">Sim</option>
                    <option value="N" selected>Não</option>
                  </select>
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
