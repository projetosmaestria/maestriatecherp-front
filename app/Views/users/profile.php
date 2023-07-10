<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Usuário</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Usuário</li>
            <li class="breadcrumb-item active">Profile</li>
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
        
      </div>

      <div class="row">
        <div class="col-md-12">

          <!-- About Me Box -->
          <div class="card card-primary">
            <div class="card-header">
              <h3 class="card-title">Fornecedores</h3>

              <div class="card-tools">
                <button type="button" class="btn btn-tool" data-card-widget="collapse"><i class="fas fa-minus"></i>
                </button>
              </div>
              <!-- /.card-tools -->
            </div>
            <!-- /.card-header -->
            <div class="card-body">
              <?php $lastKey = array_key_last(@session()->get('user_data')['fornecedores']); foreach(@session()->get('user_data')['fornecedores'] as $k => $forn): ?>

                <strong><i class="fas fa-truck mr-1"></i> <?= $forn->nome_fantasia ?></strong>
                <p class="text-muted">
                  <?= $forn->razao_social ?>
                  <br>
                  <?= $forn->cpf_cnpj ?>

                  <?php
                    if($forn->setor_estoque_dropship) {
                      if($forn->setor_estoque_dropship->id != 0) {
                        echo "<br>Setor: ".$forn->setor_estoque_dropship->descricao;
                      }
                    }
                  ?>
                </p>

                <?php if($k != $lastKey) { ?>
                  <hr>
                <?php } ?>
                
              <?php endforeach ?>

            </div>
            <!-- /.card-body -->
          </div>
          <!-- /.card -->


          <!-- About Me Box -->
          <div class="card card-primary">
            <div class="card-header">
              <h3 class="card-title">Marcas</h3>

              <div class="card-tools">
                <button type="button" class="btn btn-tool" data-card-widget="collapse"><i class="fas fa-minus"></i>
                </button>
              </div>
              <!-- /.card-tools -->
            </div>
            <!-- /.card-header -->
            <div class="card-body">

              <?php $lastKey = array_key_last(@session()->get('user_data')['marcas']); foreach(@session()->get('user_data')['marcas'] as $k => $marca): ?>
                <strong><i class="fas fa-tag mr-1"></i> <?= $marca->descricao ?></strong>

                <p class="text-muted">
                  <?= $marca->descricao ?>
                </p>

                <?php if($k != $lastKey) { ?>
                  <hr>
                <?php } ?>
              <?php endforeach ?>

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