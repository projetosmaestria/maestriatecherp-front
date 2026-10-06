<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Caixa / Carrinhos</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Caixa / Carrinhos</li>
            <li class="breadcrumb-item active"><?= ($method == "create") ? "Criar Caixa / Carrinho" : (($method == "edit") ? "Editar Caixa / Carrinho" : "Ver Caixa / Carrinho") ?></li>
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
                  <div class="form-group col-md-6 col-12">
                    <label for="empresa_id">Empresa <span class="text-danger font-weight-bold">*</span></label>
                    <select name="empresa_id" id="empresa_id" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      <option value="">Carregando empresas...</option>
                    </select>
                  </div>

                  <div class="form-group col-md-6 col-12">
                    <label for="codigo">Código / QR Code <span class="text-danger font-weight-bold">*</span></label>
                    <input type="text" class="form-control" name="codigo" id="codigo" placeholder="Ex: CX-001, CR-01" required <?= ($method == "view") ? 'disabled' : '' ?>>
                  </div>
                </div>

                <div class="row">
                  <div class="form-group col-md-8 col-12">
                    <label for="nome">Nomenclatura / Nome <span class="text-danger font-weight-bold">*</span></label>
                    <input type="text" class="form-control" name="nome" id="nome" placeholder="Ex: Carrinho de Separação 01" required <?= ($method == "view") ? 'disabled' : '' ?>>
                  </div>

                  <div class="form-group col-md-4 col-12">
                    <label for="situacao">Situação</label>
                    <select name="situacao" id="situacao" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>>
                      <option value="LIVRE">LIVRE</option>
                      <option value="EM_USO">EM USO</option>
                      <option value="MANUTENCAO">MANUTENÇÃO</option>
                    </select>
                  </div>
                </div>

                <div id="blocoInfoUso" class="alert alert-light border mt-2 d-none">
                  <i class="fas fa-info-circle text-info mr-1"></i> <span id="textoInfoUso"></span>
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
