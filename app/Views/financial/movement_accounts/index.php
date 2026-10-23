<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Contas Movimento</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Contas Movimento</li>
            <li class="breadcrumb-item active">Listar Contas Movimento</li>
          </ol>
        </div><!-- /.col -->
      </div><!-- /.row -->
    </div><!-- /.container-fluid -->
  </div>
  <!-- /.content-header -->

  <!-- Main content -->
  <div class="content">
    <div class="container-fluid">
      <div id="openFinanceAlertContainer"></div>
      <div class="row">
        <div class="col-12">
          <div class="card">
            <div class="card-header">
              <div class="mb-7">
                <div class="d-flex align-items-center justify-content-between flex-wrap">
                  <div class="d-flex align-items-center flex-wrap mr-1 mb-sm-1">
                    <a href="<?= base_url('financial/movement_accounts/create') ?>" class="btn btn-default mr-2"> 
                      <i class="fas fa-plus"></i> Novo
                    </a>
                    <div class="btn-group">
                      <button type="button" class="btn btn-default">Outras Opções</button>
                      <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">
                        <span class="sr-only">Toggle Dropdown</span>
                      </button>
                      <div class="dropdown-menu" role="menu" style=""> 
                        <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalColumns">Colunas</button>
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
              <div class="datatable-container" id="datatable-list-movement_accounts"></div>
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

  <!-- Modal Filtro List Customizado -->
  <div class="modal fade" id="modalFiltroList" tabindex="-1" role="dialog" aria-labelledby="modalFiltroListLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title" id="modalFiltroListLabel">Filtro de Contas Movimento</h5>
          <button type="button" class="close" data-dismiss="modal" aria-label="Close">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <div class="modal-body">
          <div class="row">
            <div class="col-xl-12">
              <div class="row">
                <div class="form-group validated col-sm-12 col-lg-12">
                  <label class="col-form-label">Buscar</label>
                  <div>
                    <input type="text" class="form-control" name="qtxt" value="" placeholder="Buscar por código ou descrição">
                  </div>
                </div>
              </div>

              <div class="row">
                <div class="form-group validated col-sm-12 col-lg-6">
                  <label class="col-form-label">Empresa / Filial</label>
                  <div>
                    <select id="filtro_filial" name="filial" class="form-control">
                      <option value="">Todas</option>
                    </select>
                  </div>
                </div>

                <div class="form-group validated col-sm-12 col-lg-6">
                  <label class="col-form-label">Tipo de Conta</label>
                  <div>
                    <select id="filtro_tipo_conta" name="tipo_conta" class="form-control">
                      <option value="">Todos</option>
                      <option value="B">Bancária</option>
                      <option value="C">Caixa</option>
                      <option value="F">Financeiro</option>
                      <option value="T">Transição</option>
                    </select>
                  </div>
                </div>
              </div>

              <div class="row">
                <div class="form-group validated col-sm-12 col-lg-12">
                  <label class="col-form-label">Situação</label>
                  <div>
                    <select name="ativo" class="form-control">
                      <option value="">Todas</option>
                      <option value="S" selected>Ativo</option>
                      <option value="N">Inativo</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" id="btnLimparBusca" class="btn btn-light-primary font-weight-bold" data-dismiss="modal">Limpar</button>
          <button type="button" id="btnBuscar" class="btn btn-primary font-weight-bold" data-dismiss="modal">Buscar</button>
        </div>
      </div>
    </div>
  </div>

  <?= $this->section('columns_content') ?>
    <div class="row">
      <div class="form-group">
        <div class="form-check">
          <input id="codigo" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
          <label for="codigo" class="form-check-label">Código</label>
        </div>
        <div class="form-check">
          <input id="empresa" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
          <label for="empresa" class="form-check-label">Empresa</label>
        </div>
        <div class="form-check">
          <input id="nome" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
          <label for="nome" class="form-check-label">Descrição</label>
        </div>
        <div class="form-check">
          <input id="titular" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
          <label for="titular" class="form-check-label">Titular</label>
        </div>
        <div class="form-check">
          <input id="banco" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
          <label for="banco" class="form-check-label">Banco</label>
        </div>
        <div class="form-check">
          <input id="agencia" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
          <label for="agencia" class="form-check-label">Agência</label>
        </div>
        <div class="form-check">
          <input id="conta" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
          <label for="conta" class="form-check-label">Conta</label>
        </div>
      </div>
    </div>
  <?= $this->endSection() ?>
  <?= $this->include('includes/modals/columns') ?>

  <!-- Modal Conector Open Finance -->
  <div class="modal fade" id="modalOpenFinanceConnector" tabindex="-1" role="dialog" aria-labelledby="modalOpenFinanceConnectorLabel" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-lg modal-dialog-centered" role="document" style="max-width: 800px;">
      <div class="modal-content" style="border-radius: 12px; overflow: hidden; box-shadow: 0 10px 40px rgba(0,0,0,0.3);">
        <div class="modal-header text-white" style="background: linear-gradient(135deg, #375265 0%, #2b3a4a 100%);">
          <h5 class="modal-title d-flex align-items-center" id="modalOpenFinanceConnectorLabel">
            <i class="fas fa-university mr-2 text-info"></i> Conector Open Finance
          </h5>
          <button type="button" class="close text-white ml-auto" data-dismiss="modal" aria-label="Close" style="opacity: 0.9;">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <div class="modal-body p-0" style="height: 620px; background-color: #f8fafc; position: relative;">
          <div id="openFinanceLoadingFrame" class="d-flex align-items-center justify-content-center" style="position: absolute; top:0; left:0; width:100%; height:100%; z-index:1; background: #ffffff;">
            <div class="text-center text-muted">
              <div class="spinner-border text-primary mb-2" role="status"></div>
              <div>Carregando conector do banco...</div>
            </div>
          </div>
          <iframe id="iframeOpenFinance" src="" style="width: 100%; height: 100%; border: none; position: relative; z-index: 2;" allow="clipboard-write"></iframe>
        </div>
        <div class="modal-footer py-2 bg-light d-flex justify-content-between align-items-center">
          <small class="text-muted"><i class="fas fa-shield-alt text-success mr-1"></i> Conexão bancária segura com certificado digital.</small>
          <div>
            <button type="button" class="btn btn-secondary btn-sm mr-1" data-dismiss="modal">Fechar</button>
            <button type="button" class="btn btn-primary btn-sm" id="btnConcluirOpenFinance">
              <i class="fas fa-check mr-1"></i> Continuar
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <?= $this->include('templates/webchat') ?>

<?= $this->endSection() ?>