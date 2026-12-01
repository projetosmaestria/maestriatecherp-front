<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Expedição</h1>
      </div><!-- /.col -->
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="#">Home</a></li>
          <li class="breadcrumb-item">Expedição</li>
          <li class="breadcrumb-item active">Listar Expedições</li>
        </ol>
      </div><!-- /.col -->
    </div><!-- /.row -->
  </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<style>
  /* Estilos para cards de expedição em mobile */
  .expedition-cards-container {
    display: none;
    /* Inicialmente escondido, será mostrado apenas no mobile */
  }

  .expedition-card {
    border: 1px solid var(--tn-borda);
    border-radius: var(--tn-raio);
    box-shadow: var(--tn-sombra);
    margin-bottom: 15px;
    overflow: hidden;
  }

  .expedition-card-header {
    background-color: var(--tn-principal);
    color: white;
    padding: 12px 15px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .expedition-card-code {
    font-size: 1rem;
    font-weight: 600;
    letter-spacing: 0.5px;
  }

  .expedition-card-badge {
    font-size: 0.75rem;
    font-weight: 500;
    padding: 5px 10px;
    border-radius: 4px;
  }

  .expedition-card-body {
    padding: 15px;
    background-color: white;
  }

  .expedition-card-info-group {
    margin-bottom: 12px;
  }

  .expedition-card-label {
    font-size: 0.75rem;
    color: var(--tn-texto-2);
    font-weight: 500;
    margin-bottom: 3px;
    text-transform: uppercase;
    letter-spacing: 0.3px;
  }

  .expedition-card-value {
    font-size: 0.875rem;
    color: var(--tn-escuro);
    font-weight: 400;
    line-height: 1.4;
  }

  .expedition-card-row {
    display: flex;
    margin-bottom: 10px;
  }

  .expedition-card-row .expedition-card-col {
    flex: 1;
  }

  .expedition-card-total {
    background-color: var(--tn-fundo);
    border-radius: var(--tn-raio-campo);
    padding: 10px;
    margin: 15px 0;
    text-align: center;
  }

  .expedition-card-total-label {
    font-size: 0.75rem;
    color: var(--tn-texto-2);
    font-weight: 500;
    margin-bottom: 5px;
  }

  .expedition-card-total-value {
    font-size: 1.125rem;
    color: var(--tn-ok);
    font-weight: 600;
  }

  .expedition-card-actions {
    text-align: right;
    padding-top: 10px;
    border-top: 1px solid var(--tn-borda-suave);
  }

  /* Para dispositivos móveis */
  @media (max-width: 768px) {
    .header-actions {
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 10px;
    }

    .header-actions>div {
      width: 100% !important;
    }

    .header-actions .buttons-grade {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 5px !important;
    }

    .header-actions .buttons-grade>* {
      width: 100% !important;
      margin-right: 0 !important;
      margin-bottom: 5px;
    }

    .header-actions .input-group {
      width: 100% !important;
    }

    .header-actions .btn-group {
      width: 100%;
    }

    .header-actions .btn-group .btn {
      flex: 1;
    }

    .expedition-cards-container {
      display: block;
    }

    #datatable_wrapper {
      display: none;
    }

    .expedition-card {
      margin-bottom: 15px;
    }
  }
</style>

<!-- Main content -->
<div class="content">
  <div class="container-fluid">
    <div class="row">
      <div class="col-12">
        <div class="card">
          <div class="card-header">
            <div class="mb-7">
              <div class="d-flex align-items-center justify-content-between flex-wrap header-actions">
                <div class="d-flex align-items-center flex-wrap mr-1 mb-sm-1">
                  <!-- <a href="<?= base_url('general/expedition/create') ?>" class="btn btn-default mr-2">
                      <i class="fas fa-plus"></i> Novo
                    </a> -->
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
            <div class="datatable-container" id="datatable-list-expedition"></div>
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
      <select name="situacao" class="form-control">
        <option value="">Todas</option>
        <option value="A" selected>Aguardando</option>
        <option value="E">Entregue</option>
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
      <input id="cadastros" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
      <label for="cadastros" class="form-check-label">Cadastro</label>
    </div>
    <div class="form-check">
      <input id="responsavel" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
      <label for="responsavel" class="form-check-label">Responsavel</label>
    </div>
    <div class="form-check">
      <input id="transportadora" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
      <label for="transportadora" class="form-check-label">Transportadora</label>
    </div>
    <div class="form-check">
      <input id="veiculo" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
      <label for="veiculo" class="form-check-label">Veículo</label>
    </div>
    <div class="form-check">
      <input id="total" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
      <label for="total" class="form-check-label">Total</label>
    </div>
    <div class="form-check">
      <input id="progresso_fotos" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
      <label for="progresso_fotos" class="form-check-label">Progresso Fotos</label>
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