<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Tipo de Pedido</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Tipo de Pedido</li>
            <li class="breadcrumb-item active">Criar Tipo de Pedido</li>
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
        <div class="col-6">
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
                  <div class="col-sm-8"></div>
                  <div class="col-sm-4">
                    <div class="form-group">
                      <label for="data_cadastro">Data de Cadastro <span class="text-danger font-weight-bold">*</span></label>
                      <input type="date" class="form-control" id="data_cadastro" name="data_cadastro" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-12">
                    <div class="form-group">
                      <label for="descricao">Descrição <span class="text-danger font-weight-bold">*</span></label>
                      <input type="text" class="form-control" id="descricao" name="descricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-4"></div>
                  <div class="col-sm-8">
                    <div class="card">
                      <div class="card-body">
                        <div class="row">
                          <div class="col-sm-6">
                            <label for="">Aplicar em: <span class="text-danger font-weight-bold">*</span></label>
                            <div class="form-group">
                              <label for="compras">Compras <span class="text-danger font-weight-bold"></span></label>
                              <div class="form-group">
                                <input type="checkbox" name="compras" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                              </div>
                            </div>
                          </div>
                          <div class="col-sm-6">
                            <label for="">&nbsp; <span class="text-danger font-weight-bold"></span></label>
                            <div class="form-group">
                              <label for="vendas">Vendas <span class="text-danger font-weight-bold"></span></label>
                              <div class="form-group">
                                <input type="checkbox" name="vendas" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>   
                </div>
                <div class="row">
                  <div class="col-sm-4">
                    <div class="form-group">
                      <label for="dias_parcela_faturamento">Data Parcela Faturamento <span class="text-danger font-weight-bold"></span></label>
                      <input type="date" class="form-control" id="dias_parcela_faturamento" name="dias_parcela_faturamento" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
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