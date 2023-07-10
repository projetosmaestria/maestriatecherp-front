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
            <li class="breadcrumb-item active">Seleção do Tipo do Produto</li>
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
              <h3 class="card-title">Selecione o tipo do produto a ser criado</h3>
            </div>
            <div class="card-body">
              <!--<div class="row">
                <div class="col-md-6">
                  <div class="info-box  bg-light">
                    <span class="info-box-icon"><i class="fas fa-cubes"></i></span>
                    <div class="info-box-content">
                      <span class="info-box-text"><a href="<?= base_url("general/products/form_configurable") ?>" class="btn btn-link">Produto com Variação</a></span>
                    </div>
                  </div>
                </div>
                <div class="col-md-6">
                  <div class="info-box  bg-light">
                    <span class="info-box-icon"><i class="fas fa-cube"></i></span>
                    <div class="info-box-content">
                      <span class="info-box-text"><a href="<?= base_url("general/products/form_simple") ?>" class="btn btn-link">Produto Simples</a></span>
                    </div>
                  </div>
                </div> 
              </div>-->
              <div class="row">
              <div class="col-lg-6 col-6">
                <!-- small box -->
                <div class="small-box bg-info">
                  <div class="inner">
                    <h5>Produto com Variação</h5>

                    <p>&nbsp;</p>
                  </div>
                  <div class="icon">
                    <i class="fas fa-cubes"></i>
                  </div>
                  <a href="<?= base_url("general/products/form_configurable") ?>" class="small-box-footer"> <i class="fas fa-arrow-circle-right"></i></a>
                </div>
              </div>
              <!-- ./col -->
              <div class="col-lg-6 col-6">
                <!-- small box -->
                <div class="small-box bg-lightblue">
                  <div class="inner">
                    <h5>Produto Simples</h5>

                    <p>&nbsp;</p>
                  </div>
                  <div class="icon">
                    <i class="fas fa-cube"></i>
                  </div>
                  <a href="<?= base_url("general/products/form_simple") ?>" class="small-box-footer"><i class="fas fa-arrow-circle-right"></i></a>
                </div>
              </div>
              <!-- ./col -->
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