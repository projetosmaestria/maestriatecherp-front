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
            <li class="breadcrumb-item active">Criar Produto com Variação</li>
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
              <h3 class="card-title">Selecione o(s) atributo(s)</h3>
            </div>
            <div class="card-body">
              <?php if(@$produto_id): ?>
                <form class="needs-validation" action="<?= base_url('products/edit_configurable/'.$produto_id) ?>" method="post">
              <?php else: ?>
                <form class="needs-validation" action="<?= base_url('products/create_configurable') ?>" method="post">
              <?php endif; ?>                
                <div class="row">
                  <div class="col-sm-12">
                    <div class="form-group">
                      <?php foreach($caracs as $carac): ?>
                          <div class="form-check">
                            <input class="form-check-input" type="checkbox" name="atributo[]" value="<?= $carac->id ?>" id="attr-<?= $carac->id ?>">
                              <label class="form-check-label" for="attr-<?= $carac->id ?>"><?= $carac->descricao ?></label>
                          </div>
                      <?php endforeach ?>
                    </div>
                  </div>
                  <button class="btn btn-primary" type="submit"><i class="fas fa-arrow-alt-circle-right"></i> Próximo</button>
                </div>
              </form>
            </div>
            <!-- /.card-body -->
          </div>
          <!-- /.card -->
        </div>
      </div>
    </div>
    <!-- /.container-fluid -->
  </div>
  <!-- /.container -->

<?= $this->endSection() ?>