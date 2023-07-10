<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Setores</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Setor</li>
            <li class="breadcrumb-item active">Criar Setor</li>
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
                  <label for="filial">Filial <span class="text-danger font-weight-bold">*</span></label>
                  <div class="input-group">
                    <input type="hidden" name="filial_id" value="">
                    <input type="search" class="form-control" id="filial" name="filial" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    <div class="input-group-append">
                        <button type="button" class="btn btn-default" onclick="getFilial()">
                            <i class="fa fa-search"></i>
                        </button>
                    </div>
                  </div>
                </div>
                <div class="form-group">
                  <label for="descricao">Descrição <span class="text-danger font-weight-bold">*</span></label>
                  <input type="descricao" class="form-control" name="descricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                </div>
                <div class="row">
                  <div class="col-md-4">
                    <label for="est_atual">Estoque Atual <span class="text-danger font-weight-bold"></span></label>
                    <div class="form-group">
                      <input type="checkbox" name="est_atual" checked data-bootstrap-switch data-on-text="Sim" data-off-text="Não" <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-md-4">
                    <label for="estoque_real_vendas">Estoque Real p/ Vendas <span class="text-danger font-weight-bold"></span></label>
                    <div class="form-group">
                      <input type="checkbox" name="estoque_real_vendas" checked data-bootstrap-switch data-on-text="Sim" data-off-text="Não" <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-md-4">
                    <label for="considerar_necessidade_compra">Considerar na Necessidade de Compra <span class="text-danger font-weight-bold"></span></label>
                    <div class="form-group">
                      <input type="checkbox" name="considerar_necessidade_compra" checked data-bootstrap-switch data-on-text="Sim" data-off-text="Não" <?= ($method == "view") ? 'disabled' : '' ?>>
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