<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Campos de Formulários</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Empresas</li>
            <li class="breadcrumb-item active">Campos de Formulários</li>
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
                <div class="card-header">
                    <input type="hidden" id="id_empresa" value="<?=$id?>">
                    <div id="titulo_empresa"><div class="spinner-border spinner-border-sm"></div></div>
                </div>
                <div class="card-body">
                    <div id="campos"><div class="spinner-border spinner-border-sm"></div></div>
                </div>
                <div class="card-footer">
                    <button type="button" id="btnSalvarCampos" class="btn btn-primary mr-2">Salvar</button>
                    <a href="<?= base_url('param/companies') ?>" id="btnVoltarCampos" class="btn btn-default">Voltar</a>
                </div>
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