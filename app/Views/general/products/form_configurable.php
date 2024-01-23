<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Produtos</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Produtos</li>
            <li class="breadcrumb-item active"><?= ($method == "create_configurable") ? 'Criar Produto com Variação' : 'Editar Produto com Variação' ?></li>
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
              <h3 class="card-title"><?= ($method == "create_configurable") ? 'Criando novo produto com variação' : 'Editando Produto com Variação' ?></h3>
            </div>
            <?php if($method == "create_configurable" || $method == "edit_configurable"): ?>
              <form id="form-prod-configurable" method="post">
            <?php endif ?>
            <?php if($method == "view" || $method == "edit_configurable"): ?>
              <input type="hidden" name="id" id="id" value="<?= $id ?>">
            <?php endif ?>
            <div class="card-body">
              <ul class="nav nav-tabs" role="tablist" id="tabFormConfigurable">
                <?= $this->include('general/products/tabs/navs/configurable/1.php') ?>
                <?= $this->include('general/products/tabs/navs/configurable/2.php') ?>
                <?= $this->include('general/products/tabs/navs/configurable/3.php') ?>
                <?= $this->include('general/products/tabs/navs/configurable/4.php') ?>
                <?= $this->include('general/products/tabs/navs/configurable/5.php') ?>
                <?= $this->include('general/products/tabs/navs/configurable/6.php') ?>
              </ul>
              <div class="tab-content" id="tabFormConfigurableContent">
                <?= $this->include('general/products/tabs/contents/configurable/1.php') ?>
                <?= $this->include('general/products/tabs/contents/configurable/2.php') ?>
                <?= $this->include('general/products/tabs/contents/configurable/3.php') ?>
                <?= $this->include('general/products/tabs/contents/configurable/4.php') ?>
                <?= $this->include('general/products/tabs/contents/configurable/5.php') ?>
                <?= $this->include('general/products/tabs/contents/configurable/6.php') ?>
              </div>
            </div>
            <div class="card-footer">
              <?php if($method == "create_configurable" || $method == "edit_configurable"): ?>
                <button type="button" class="btn btn-primary btnSave">Salvar</button>
              <?php endif ?>
              <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
            </div>
            <?php if($method == "create_configurable" || $method == "edit_configurable"): ?>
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