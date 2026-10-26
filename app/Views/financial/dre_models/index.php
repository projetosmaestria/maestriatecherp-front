<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Modelos de DRE</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">DRE Gerencial</li>
            <li class="breadcrumb-item active">Modelos</li>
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
              <div class="mb-7">
                <div class="d-flex align-items-center justify-content-between flex-wrap">
                  <div class="d-flex align-items-center flex-wrap mr-1 mb-sm-1">
                    <a href="<?= base_url('financial/dre_models/create') ?>" class="btn btn-default mr-2">
                      <i class="fas fa-plus"></i> Novo Modelo
                    </a>
                    <a href="<?= base_url('financial/dre_variables') ?>" class="btn btn-default mr-2">
                      <i class="fas fa-cubes"></i> Variáveis
                    </a>
                    <a href="<?= base_url('financial/dre') ?>" class="btn btn-default mr-2">
                      <i class="fas fa-file-invoice-dollar"></i> Apurar DRE
                    </a>
                  </div>
                  <div class="d-flex align-items-center buttons-grade">
                    <button type="button" class="btn btn-default mr-2" data-toggle="modal" data-target="#modalFiltroList">
                      <i class="fas fa-filter"></i> Filtro (F8)
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <!-- /.card-header -->
            <div class="card-body">
              <div class="datatable-container" id="datatable-list-dre_models"></div>
            </div>
            <!-- /.card-body -->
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

  <?= $this->section('filters_content') ?>
    <div class="row">
      <div class="form-group validated col-sm-12 col-lg-12">
        <label class="col-form-label">Situação</label>
        <div class="">
          <select name="ativo" class="form-control">
            <option value="">Todas</option>
            <option value="S" selected>Ativo</option>
            <option value="N">Inativo</option>
          </select>
        </div>
      </div>
    </div>
  <?= $this->endSection() ?>
  <?= $this->include('includes/modals/filters_list') ?>

<?= $this->endSection() ?>
