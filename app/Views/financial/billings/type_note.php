<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Notas Fiscais</h1>
      </div><!-- /.col -->
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="#">Home</a></li>
          <li class="breadcrumb-item">Notas Fiscais</li>
          <li class="breadcrumb-item active">Seleção de Tipo de Nota</li>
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
            <h3 class="card-title">Selecione um tipo de Nota</h3>
          </div>
          <div class="card-body">
            <div class="row">
              <div class="col-lg-6 col-6">
                <!-- small box -->
                <a href="<?= base_url("financial/billings/exit_note") ?>">
                  <div class="small-box bg-danger">
                    <div class="inner">
                      <h5>Nota de Saída</h5>
                      <p>Emitir nota fiscal de venda/saída</p>
                    </div>
                    <div class="icon">
                      <i class="fas fa-file-export"></i>
                    </div>
                    <div class="small-box-footer">
                      Acessar <i class="fas fa-arrow-circle-right"></i>
                    </div>
                  </div>
                </a>
              </div>
              <div class="col-lg-6 col-6">
                <!-- small box -->
                <a href="<?= base_url("financial/billings/entry_note") ?>" <?= $bloqueio_nota_entrada ?? '' ?>>
                  <div class="small-box bg-primary">
                    <div class="inner">
                      <h5>Nota de Entrada</h5>
                      <p>Registrar nota fiscal de compra/entrada</p>
                    </div>
                    <div class="icon">
                      <i class="fas fa-file-import"></i>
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