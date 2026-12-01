<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Vendas</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Vendas</li>
            <li class="breadcrumb-item active">Seleção do Tipo de Venda</li>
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
              <h3 class="card-title">Selecione o tipo de venda a ser criado</h3>
            </div>
            <div class="card-body">
              <div class="info-box mb-3 bg-light">
                <span class="info-box-icon"><i class="fas fa-cart-plus"></i></span>
                <div class="info-box-content">
                  <span class="info-box-text"><a href="<?= base_url("sales/create_newsale") ?>" class="btn btn-link">Nova Venda</a></span>
                </div>
              </div>

              <!-- <div class="info-box mb-3 bg-light">
                <span class="info-box-icon"><i class="fas fa-cube"></i></span>
                <div class="info-box-content">
                  <span class="info-box-text"><a href="<?= base_url("products/create_simple") ?>" class="btn btn-link">Produto Simples</a></span>
                </div>
              </div> -->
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