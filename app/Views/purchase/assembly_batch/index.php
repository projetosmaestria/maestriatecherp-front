<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Lote de Montagem</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Lote de Montagem</li>
            <li class="breadcrumb-item active">Listar Lote de Montagem</li>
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
                    <a href="<?= base_url('purchase/assembly_batch/create') ?>" class="btn btn-default mr-2">
                      <i class="fas fa-plus"></i> Novo
                    </a>
                    <div class="btn-group">
                      <button type="button" class="btn btn-default">Outras Opções</button>
                      <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">
                        <span class="sr-only">Toggle Dropdown</span>
                      </button>
                      <div class="dropdown-menu" role="menu" style="">
                        <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalColumns">Colunas</button>
                        <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalDelete">Remover</button>
                      </div>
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
              <div class="datatable-container" id="datatable-list-assembly_batch"></div>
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
        <label class="col-form-label">Ativo</label>
        <div class="">
          <select name="ativo" class="form-control">
            <option value="">Todas</option>
            <option value="S" selected>Sim</option>
            <option value="N">Não</option>
          </select>
        </div>
      </div>
    </div>
  <?= $this->endSection() ?>
  <?= $this->include('includes/modals/filters_list') ?>

  <?= $this->section('columns_content') ?>
    <div class="row">
      <div class="form-group">
        <div class="form-check">
          <input id="codigo" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
          <label for="codigo" class="form-check-label">Código</label>
        </div>
        <div class="form-check">
          <input id="data_abertura" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
          <label for="data_abertura" class="form-check-label">Data Abertura</label>
        </div>
        <div class="form-check">
          <input id="hora_abertura" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
          <label for="hora_abertura" class="form-check-label">Hora Abertura</label>
        </div>
        <div class="form-check">
          <input id="data_fechamento" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
          <label for="data_fechamento" class="form-check-label">Data Fechamento</label>
        </div>
        <div class="form-check">
          <input id="hora_fechamento" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
          <label for="hora_fechamento" class="form-check-label">Hora Fechamento</label>
        </div>
        <div class="form-check">
          <input id="hora_abertura" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
          <label for="hora_abertura" class="form-check-label">Situação</label>
        </div>
        <div class="form-check">
          <input id="situacao" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
          <label for="situacao" class="form-check-label">Usuário</label>
        </div>
        <div class="form-check">
          <input id="origem" class="form-check-input toggle-vis" type="checkbox" data-column="8" checked>
          <label for="origem" class="form-check-label">Setor de Origem</label>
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