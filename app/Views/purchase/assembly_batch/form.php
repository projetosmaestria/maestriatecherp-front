<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
  .global-overlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-color: rgba(0, 0, 0, 0.8);
    z-index: 99999;
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: column;
    color: white;
  }

  .global-overlay .spinner {
    width: 3rem;
    height: 3rem;
    margin-bottom: 1rem;
  }

  .global-overlay .message {
    font-size: 1.2rem;
    text-align: center;
    max-width: 80%;
  }

  /* Garante que o overlay fique acima de tudo */
  .swal2-container {
    z-index: 100000 !important;
  }

  /* Fix para SweetAlert2 no iOS */
  .swal2-ios-fix {
    position: fixed !important;
    -webkit-overflow-scrolling: touch;
  }

  /* Garante que o SweetAlert2 fique acima de tudo no iOS */
  .swal2-container {
    z-index: 100000 !important;
    position: fixed !important;
  }

  /* Previne problemas de scroll no iOS */
  .swal2-popup {
    max-height: 90vh;
    overflow-y: auto;
  }

  @media (max-width: 767px) {
    .card-columns {
      column-count: 1;
    }

    .card {
      margin-bottom: 15px;
      box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
      border-radius: 8px;
      overflow: hidden;
    }

    .card-header {
      padding: 10px 15px;
    }

    .card-body {
      padding: 15px;
    }

    .card-footer {
      padding: 10px 15px;
      background-color: #f8f9fa;
    }

    .card-title {
      font-size: 1rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .btn-sm {
      padding: 0.25rem 0.5rem;
      font-size: 0.875rem;
    }

    .global-overlay {
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      width: 100% !important;
      height: 100%;
      background-color: rgba(0, 0, 0, 0.5) !important;
      display: flex !important;
      justify-content: center !important;
      align-items: center !important;
      flex-direction: column !important;
      color: white !important;
    }

    .global-overlay .spinner {
      width: 3rem !important;
      height: 3rem !important;
    }

    .global-overlay .message {
      margin-top: 1rem !important;
      font-size: 1.2rem !important;
    }
  }
</style>

<input type="hidden" name="isFinalizar" id="isFinalizar" value="0">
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
          <li class="breadcrumb-item active">Criar Lote de Montagem</li>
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
          <?php if ($method == "create" || $method == "edit"): ?>
            <form method="post">
            <?php endif ?>
            <?php if ($method == "view" || $method == "edit"): ?>
              <input type="hidden" name="id" id="id" value="<?= $id ?>">
            <?php endif ?>
            <div class="card-body">
              <div class="form-group">
                <div class="row">
                  <div class="col-sm-2">
                    <div class="form-group has-error">
                      <label for="codigo">Código</label>
                      <input type="text" class="form-control" id="codigo" name="codigo" value="" readonly>
                    </div>
                  </div>
                  <div class="col-sm-6">
                    &nbsp;
                  </div>
                  <div class="col-sm-2">
                    <div class="form-group has-error">
                      <label for="data_abertura">Data de Abertura</label>
                      <input type="date" class="form-control" id="data_abertura" name="data_abertura" value="" readonly>
                    </div>
                  </div>
                  <div class="col-sm-2">
                    <div class="form-group has-error">
                      <label for="hora_abertura">Hora de abertura</label>
                      <input type="time" class="form-control" id="hora_abertura" name="hora_abertura" value="" readonly step="1">
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-6">
                    <div class="form-group has-error">
                      <label for="setor">Setor de estoque <span class="text-danger font-weight-bold">*</span></label>
                      <div class="row">
                        <div class="col-sm-2" hidden>
                          <div class="input-group">
                            <input type="text" id="setor_id" name="setor_id" class="form-control" value="<?= (isset($venda->setor)) ? $venda->setor->codigo : '' ?>" required>
                            <div id="setor_spin" class="input-group-append" style="display:none">
                              <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                          </div>
                        </div>
                        <div class="col-sm-8">
                          <div class="input-group">
                            <span class="form-control span_input" id="setor" readonly><?= (isset($venda->setor)) ? $venda->setor->nome : '' ?></span>
                            <div class="input-group-append">
                              <button type="button" id="setor_btn" class="btn btn-default">
                                <i class="fa fa-search"></i>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                      <p id="setor_p" class="text-danger"></p>
                      <div class="invalid-feedback">Por favor preencha o campo!</div>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    &nbsp;
                  </div>
                  <div class="col-sm-3" hidden>
                    <div class="form-group has-error">
                      <label for="usuario">Usuário</label>
                      <input type="text" class="form-control" name="usuario_id" id="usuario_id" value="<?= @session()->get('user_data')['id'] ?>" hidden>
                      <input type="text" class="form-control" id="usuario" name="usuario" value="<?= @session()->get('user_data')['nome'] ?>" readonly>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-12 col-sm-12">
                    <div class="card card-primary card-outline card-outline-tabs">
                      <div class="card-header p-0 border-bottom-0">
                        <ul class="nav nav-tabs" id="custom-tabs-four-tab" role="tablist">
                          <li class="nav-item">
                            <a class="nav-link active" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_produtos" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Produtos</a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_responsaveis" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Responsáveis</a>
                          </li>
                        </ul>
                      </div>
                      <div class="card-body">
                        <div class="tab-content" id="custom-tabs-four-tabContent">
                          <div class="tab-pane fade show active" id="tab_produtos" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                            <div class="row">
                              <div class="col-sm-12">
                                <div class="row">
                                  <div class="col-md-4">
                                    <div class="form-group">
                                      <label>Produto</label>
                                      <div class="input-group">
                                        <input type="text" id="produto_codigo" class="form-control" placeholder="Código" readonly>
                                        <input type="text" id="produto_descricao" class="form-control" placeholder="Descrição" readonly>
                                        <div class="input-group-append">
                                          <button type="button" id="btn_busca_produto" class="btn btn-default">
                                            <i class="fa fa-search"></i>
                                          </button>
                                        </div>
                                      </div>
                                      <input type="hidden" id="produto_id">
                                    </div>
                                  </div>
                                  <div class="col-md-2">
                                    <div class="form-group">
                                      <label>Quantidade</label>
                                      <input type="number" id="produto_quantidade" class="form-control" min="1" value="1">
                                    </div>
                                  </div>
                                  <div class="col-md-2">
                                    <div class="form-group">
                                      <label>&nbsp;</label>
                                      <button type="button" id="btn_adicionar_produto" class="btn btn-primary btn-block">
                                        <i class="fas fa-plus"></i> Adicionar
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                <div class="row mt-3">
                                  <div class="col-12">
                                    <div class="d-none d-md-block">
                                      <!-- Tabela para desktop -->
                                      <table id="tabela_produtos" class="table table-bordered table-striped">
                                        <thead>
                                          <tr>
                                            <th>Código</th>
                                            <th>Identificação 1</th>
                                            <th>Cód. Barras</th>
                                            <th>Descrição</th>
                                            <th class="text-center">Quantidade</th>
                                            <th>Ações</th>
                                          </tr>
                                        </thead>
                                        <tbody><!-- Carregamento de produtos --></tbody>
                                      </table>
                                    </div>
                                    <div class="d-md-none">
                                      <!-- Cards para mobile -->
                                      <div id="mobile_produtos_container" class="card-columns">
                                        <!-- Produtos serão adicionados aqui -->
                                      </div>
                                    </div>
                                  </div>
                                </div>

                              </div>
                            </div>
                          </div>
                          <div class="tab-pane fade" id="tab_responsaveis" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                            <div class="row">
                              <div class="col-sm-12">
                                <div class="row">
                                  <div class="col-md-4">
                                    <div class="form-group">
                                      <label>Responsáveis</label>
                                      <div class="input-group">
                                        <input type="text" id="colaborador_codigo" class="form-control" placeholder="Código" readonly>
                                        <input type="text" id="colaborador_nome" class="form-control" placeholder="Nome" readonly>
                                        <div class="input-group-append">
                                          <button type="button" id="btn_busca_colaborador" class="btn btn-default">
                                            <i class="fa fa-search"></i>
                                          </button>
                                        </div>
                                      </div>
                                      <input type="hidden" id="colaborador_id">
                                    </div>
                                  </div>
                                  <div class="col-md-2">
                                    <div class="form-group">
                                      <label>&nbsp;</label>
                                      <button type="button" id="btn_adicionar_colaborador" class="btn btn-primary btn-block">
                                        <i class="fas fa-plus"></i> Adicionar
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                <div class="row mt-3">
                                  <div class="col-12">
                                    <div class="d-none d-md-block">
                                      <!-- Tabela para desktop -->
                                      <table id="tabela_colaboradores" class="table table-bordered table-striped">
                                        <thead>
                                          <tr>
                                            <th>Código</th>
                                            <th>Nome</th>
                                            <th>Função</th>
                                            <th>Ações</th>
                                          </tr>
                                        </thead>
                                        <tbody><!-- Carregamento de colaboradores --></tbody>
                                      </table>
                                    </div>
                                    <div class="d-md-none">
                                      <!-- Cards para mobile -->
                                      <div id="mobile_colaboradores_container" class="card-columns">
                                        <!-- Colaboradores serão adicionados aqui -->
                                      </div>
                                    </div>
                                  </div>
                                </div>

                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="card-footer">
              <?php if ($method == "create" || $method == "edit"): ?>
                <button type="submit" class="btn btn-primary btnSave">Salvar</button>
              <?php endif ?>
              <?php if ($method == "create" || $method == "edit"): ?>
                <button type="submit" class="btn btn-success btnSave" id="finalizarLM">Salvar e Finalizar</button>
              <?php endif ?>
              <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
            </div>
            <?php if ($method == "create" || $method == "edit"): ?>
            </form>
          <?php endif ?>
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

<!-- Setor de estoque -->
<div class="modal fade" id="modal-setEstoque" tabindex="-1" role="dialog" aria-labelledby="modalSetorEstoqueLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="overlay d-none">
        <i class="fas fa-3x fa-sync fa-spin"></i>
      </div>
      <div class="modal-header">
        <h5 class="modal-title" id="modalSetorEstoqueLabel">Selecionar Setor</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <input type="hidden" id="filial_id" name="filial_id" value="">
      <div class="modal-body">
        <div class="row mb-3">
          <div class="col-md-6">
            <div class="form-group">
              <label for="empresa_select">Empresa</label>
              <select class="form-control" id="empresa_select">
                <option value="">Carregando empresas...</option>
              </select>
            </div>
          </div>
        </div>

        <table id="datatable-sector" class="table table-striped" style="width:100%;">
          <thead>
            <tr>
              <th>Código</th>
              <th>Filial</th>
              <th>Nome</th>
              <th>Data de Cadastro</th>
              <th>Ativo</th>
            </tr>
          </thead>
          <tbody style="cursor:pointer !important;"></tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>

<!-- Modal de busca de produtos -->
<div class="modal fade" id="modal-busca-produto" tabindex="-1" role="dialog" aria-labelledby="modalBuscaProdutoLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="overlay d-none">
        <i class="fas fa-3x fa-sync fa-spin"></i>
      </div>
      <div class="modal-header">
        <h5 class="modal-title" id="modalBuscaProdutoLabel">Buscar Produto</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-produtos" class="table table-striped" style="width:100%">
          <thead>
            <tr>
              <th>Código</th>
              <th>Descrição</th>
              <th>Unidade</th>
              <th>Estoque</th>
            </tr>
          </thead>
          <tbody style="cursor:pointer !important;"></tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>

<!-- Modal de busca de colaboradores -->
<div class="modal fade" id="modal-busca-colaborador" tabindex="-1" role="dialog" aria-labelledby="modalBuscaColaboradorLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="overlay d-none">
        <i class="fas fa-3x fa-sync fa-spin"></i>
      </div>
      <div class="modal-header">
        <h5 class="modal-title" id="modalBuscaColaboradorLabel">Buscar Colaborador</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-colaboradores" class="table table-striped" style="width:100%">
          <thead>
            <tr>
              <th>Código</th>
              <th>Nome</th>
              <th>Função</th>
              <th>Ativo</th>
            </tr>
          </thead>
          <tbody style="cursor:pointer !important;"></tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>

<!-- Modal para edição da composição -->
<div class="modal fade" id="modal-edicao-composicao" tabindex="-1" role="dialog" aria-labelledby="modalEdicaoComposicaoLabel" aria-hidden="true" data-backdrop="static" data-keyboard="false">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="overlay d-none">
        <i class="fas fa-3x fa-sync fa-spin"></i>
      </div>
      <div class="modal-header">
        <h5 class="modal-title" id="modalEdicaoComposicaoLabel">Editar Composição do Produto</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <div class="alert alert-info">
          Editando composição do produto: <strong id="produto-atual-nome"></strong>
        </div>

        <div class="row">
          <div class="col-md-4">
            <div class="form-group">
              <label>Produto para Adicionar</label>
              <div class="input-group">
                <input type="text" id="produto_codigo_comp" class="form-control" placeholder="Código" readonly>
                <input type="text" id="produto_descricao_comp" class="form-control" placeholder="Descrição" readonly>
                <div class="input-group-append">
                  <button type="button" id="btn_busca_produto_comp" class="btn btn-default">
                    <i class="fa fa-search"></i>
                  </button>
                </div>
              </div>
              <input type="hidden" id="produto_id_comp">
            </div>
          </div>
          <div class="col-md-2">
            <div class="form-group">
              <label>Quantidade</label>
              <input type="number" id="produto_comp_quantidade" class="form-control" min="0.0001" step="0.0001" value="1">
            </div>
          </div>
          <div class="col-md-2">
            <div class="form-group">
              <label>&nbsp;</label>
              <button type="button" id="btn_adicionar_comp_produto" class="btn btn-primary btn-block">
                <i class="fas fa-plus"></i> Adicionar
              </button>
            </div>
          </div>
        </div>

        <div class="table-responsive">
          <table id="tabela-composicao" class="table table-bordered table-striped">
            <thead>
              <tr>
                <th>Código</th>
                <th>Descrição</th>
                <th class="text-center">Quantidade Original</th>
                <th class="text-center">Nova Quantidade</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" id="btn-cancelar-composicao" data-dismiss="modal">
          <i class="fas fa-times"></i> Cancelar
        </button>
        <button type="button" class="btn btn-secondary" id="btn-editar-outro-produto">
          <i class="fas fa-exchange-alt"></i> Editar Outro Produto
        </button>
        <button type="button" class="btn btn-primary" id="btn-confirmar-composicao">
          <i class="fas fa-check"></i> Confirmar e Finalizar
        </button>
      </div>
    </div>
  </div>
</div>

<div id="globalOverlay" class="global-overlay" style="display: none !important;">
  <div class="spinner-border text-light spinner" role="status">
    <span class="sr-only">Carregando...</span>
  </div>
  <div class="message">Processando, por favor aguarde...</div>
</div>

<?= $this->endSection() ?>