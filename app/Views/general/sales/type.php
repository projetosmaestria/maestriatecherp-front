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
          <li class="breadcrumb-item">Produtos</li>
          <li class="breadcrumb-item active">Seleção ORÇ./O.S</li>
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
            <h3 class="card-title">Selecione uma Opção</h3>
          </div>
          <div class="card-body">
            <div class="row">
              <div class="col-lg-6 col-6">
                <!-- small box -->
                <a href="<?= base_url("sales/budget") ?>">
                  <div class="small-box bg-success">
                    <div class="inner">
                      <h5>Orçamento</h5>
                      <p>&nbsp;</p>
                    </div>
                    <div class="icon">
                      <i class="fas fa-file-invoice-dollar"></i>
                    </div>
                    <div class="small-box-footer">
                      Acessar <i class="fas fa-arrow-circle-right"></i>
                    </div>
                  </div>
                </a>
              </div>
              <div class="col-lg-6 col-6">
                <!-- small box -->
                <a href="<?= base_url("general/sales/work_order") ?>">
                  <div class="small-box bg-info">
                    <div class="inner">
                      <h5>Ordem de Serviço</h5>

                      <p>&nbsp;</p>
                    </div>
                    <div class="icon">
                      <i class="fas fa-clipboard-list"></i>
                    </div>
                    <div class="small-box-footer">
                      Acessar <i class="fas fa-arrow-circle-right"></i>
                    </div>
                  </div>
                </a>
              </div>
            </div>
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