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
                    <div class="form-group has-error">
                      <label for="filial">Empresa <span class="text-danger font-weight-bold">*</span></label>
                      <div class="row">
                        <div class="col-sm-2" hidden>
                          <div class="input-group">
                            <input type="text" id="filial_id" class="form-control" name="filial_id" value="<?= (isset($venda->filial)) ? $venda->filial->codigo : '' ?>" required>
                            <div id="filial_spin" class="input-group-append" style="display:none">
                              <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                            </div>
                          </div>
                        </div>
                        <div class="col-sm-12">
                          <div class="input-group">
                            <!-- <input type="search" class="form-control" id="filial" name="filial" placeholder="Busque uma empresa" value="<?= (isset($venda->filial)) ? $venda->filial->razao_social : '' ?>" required> -->
                            <span class="form-control span_input" id="filial"><?= (isset($venda->filial)) ? $venda->filial->razao_social : '' ?></span>
                            <div class="input-group-append">
                              <button type="button" id="filial_btn" class="btn btn-default">
                                <i class="fa fa-search"></i>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                      <p id="empresa_p" class="text-danger"></p>
                      <div class="invalid-feedback">Por favor preencha o campo!</div>
                    </div>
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
                  <div class="col-sm-4">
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
                            <span class="form-control span_input" id="setor"><?= (isset($venda->setor)) ? $venda->setor->nome : '' ?></span>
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
                                    <table id="tabela_produtos" class="table table-bordered table-striped">
                                      <thead>
                                        <tr>
                                          <th>Código</th>
                                          <th>Identificação 1</th>
                                          <th>Cód. Barras</th>
                                          <th>Descrição</th>
                                          <th>Quantidade</th>
                                          <th>Ações</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        <!-- Carregamento de produtos -->
                                      </tbody>
                                    </table>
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
                                    <table id="tabela_colaboradores" class="table table-bordered table-striped">
                                      <thead>
                                        <tr>
                                          <th>Código</th>
                                          <th>Nome</th>
                                          <th>Função</th>
                                          <th>Ações</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        <!-- Carregamento de colaboradores -->
                                      </tbody>
                                    </table>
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

<!-- Empresas -->
<div class="modal fade" id="modal-empresa" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Empresas</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-empresa" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasía</th>
                            <th>CPF/CNPJ</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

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
      <div class="modal-body">
        <table id="datatable-sector" class="table table-striped" style="width:100%;">
          <thead>
            <tr>
              <th>Código</th>
              <th>Nome</th>
              <th>Filial</th>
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

<?= $this->endSection() ?>