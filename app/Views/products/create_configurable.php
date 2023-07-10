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
            <li class="breadcrumb-item active"><?= (!isset($produto)) ? 'Criar Produto com Variação' : 'Editar Produto com Variação' ?></li>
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
              <h3 class="card-title"><?= (!isset($produto)) ? 'Criando novo produto com variação' : 'Editando produto com variação id '.$produto->id ?></h3>
            </div>
            <div class="card-body">
              <div id="stepperForm" class="bs-stepper">
                <?php foreach($caracs as $attr): ?>
                  <input type="hidden" name="atributo[]" id="atributo-<?= $attr ?>" value="<?= $attr ?>">
                <?php endforeach; ?>
                <input type="hidden" name="product_id" id="product_id" value="<?= (!isset($produto)) ? '' : $produto->id ?>">
                <input type="hidden" name="type" id="type" value="configurable">
                <div class="bs-stepper-header d-none d-sm-block d-sm-flex" role="tablist">
                  <?= $this->include('products/steps/labels/configurable/1.php') ?>
                  <div class="line"></div>
                  <?= $this->include('products/steps/labels/configurable/2.php') ?>
                  <div class="line"></div>
                  <?= $this->include('products/steps/labels/configurable/3.php') ?>
                  <div class="line"></div>
                  <?= $this->include('products/steps/labels/configurable/4.php') ?>
                  <div class="line"></div>
                  <?= $this->include('products/steps/labels/configurable/5.php') ?>
                </div>
                <div class="bs-stepper-content">
                  <?= $this->include('products/steps/contents/configurable/1.php') ?>
                  <?= $this->include('products/steps/contents/configurable/2.php') ?>
                  <?= $this->include('products/steps/contents/configurable/3.php') ?>
                  <?= $this->include('products/steps/contents/configurable/4.php') ?>
                  <?= $this->include('products/steps/contents/configurable/5.php') ?>
                </div>
              </div>
            </div>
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