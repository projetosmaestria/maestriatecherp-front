<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Histórico de Veículos</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Histórico de Veículos</li>
            <li class="breadcrumb-item active">Listar Histórico de Veículos</li>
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
                    <div class="btn-group">
                      <button type="button" class="btn btn-default" data-toggle="modal" data-target="#modalColumns">Colunas</button>
                    </div>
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
              <div class="datatable-container" id="datatable-list-vehicles_history"></div>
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
  <?= $this->endSection() ?>
  <?= $this->include('includes/modals/filters_list') ?>

  <?= $this->section('columns_content') ?>
    <div class="row">
      <div class="form-group">
        <div class="form-check">
          <input id="codigo" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
          <label for="codigo" class="form-check-label">Veículo</label>
        </div>
        <div class="form-check">
          <input id="descricao" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
          <label for="descricao" class="form-check-label">Motorista</label>
        </div>
        <div class="form-check">
          <input id="descricao" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
          <label for="descricao" class="form-check-label">Data de Cadastro</label>
        </div>
        <div class="form-check">
          <input id="descricao" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
          <label for="descricao" class="form-check-label">Data de GPS</label>
        </div>
        <div class="form-check">
          <input id="descricao" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
          <label for="descricao" class="form-check-label">Local</label>
        </div>
      </div>
    </div>
  <?= $this->endSection() ?>
  <?= $this->include('includes/modals/columns') ?>

  <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
      <p>Deseja realmente remover o(s) item(ns) selecionado(s)?</p>
    </div>
  <?= $this->endSection() ?>
  <?= $this->include('includes/modals/delete') ?>

<?= $this->endSection() ?>