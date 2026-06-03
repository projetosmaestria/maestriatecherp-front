<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Setor de Endereçamento</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Endereçamento</li>
            <li class="breadcrumb-item active"><?= ($method == "create") ? 'Criar' : (($method == "edit") ? 'Editar' : 'Visualizar') ?> Setor</li>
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
            <?php if($method == "create" || $method == "edit"): ?>
              <form method="post">
            <?php endif ?>
            <?php if($method == "view" || $method == "edit"): ?>
              <input type="hidden" name="id" id="id" value="<?= $id ?>">
            <?php endif ?>
              <div class="card-body">
                <div class="form-group">
                  <input type="checkbox" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                </div>

                <div class="row">
                  <div class="col-sm-6">
                    <div class="form-group">
                      <label for="filial">Empresa <span class="text-danger font-weight-bold">*</span></label>
                      <div class="row">
                          <div class="col-sm-2" hidden>
                              <div class="input-group">
                                  <input type="text" id="filial_id" class="form-control" name="filial_id" value="" required>
                                  <div id="filial_spin" class="input-group-append" style="display:none">
                                      <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                  </div>
                              </div>
                          </div>
                          <div class="col-sm-12">
                              <div class="input-group">
                                  <span class="form-control span_input" id="filial"></span>
                                  <div class="input-group-append">
                                      <button type="button" id="filial_btn" class="btn btn-default" <?= ($method == "view") ? 'disabled' : '' ?>>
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
                  <div class="col-sm-6">
                    <div class="form-group">
                      <label for="area">Área <span class="text-danger font-weight-bold">*</span></label>
                      <div class="row">
                          <div class="col-sm-2" hidden>
                              <div class="input-group">
                                  <input type="text" id="area_id" name="area_id" class="form-control" value="" required>
                                  <div id="area_spin" class="input-group-append" style="display:none">
                                      <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                  </div>
                              </div>
                          </div>
                          <div class="col-sm-12">
                              <div class="input-group">
                                  <span class="form-control span_input" id="area"></span>
                                  <div class="input-group-append">
                                      <button type="button" id="area_btn" class="btn btn-default" <?= ($method == "view") ? 'disabled' : '' ?>>
                                          <i class="fa fa-search"></i>
                                      </button>
                                  </div>
                              </div>
                          </div>
                      </div>
                      <p id="area_p" class="text-danger"></p>
                      <div class="invalid-feedback">Por favor preencha o campo!</div>
                    </div>
                  </div>
                </div>

                <div class="form-group">
                  <label for="descricao">Descrição <span class="text-danger font-weight-bold">*</span></label>
                  <input type="text" class="form-control" name="descricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                </div>
              </div>
              <div class="card-footer">
                <?php if($method == "create" || $method == "edit"): ?>
                  <button type="submit" class="btn btn-primary btnSave">Salvar</button>
                <?php endif ?>
                <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
              </div>
            <?php if($method == "create" || $method == "edit"): ?>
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
                <table id="datatable-empresa" class="table" style="cursor:pointer; width: 100%;">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasia</th>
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

<!-- Área de Endereçamento -->
<div class="modal fade" id="modal-dt-addressing-area" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Áreas de Endereçamento</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-area" class="table table-striped" style="cursor:pointer; width: 100%;">
          <thead>
            <tr>
              <th>Cód</th>
              <th>Filial</th>
              <th>Setor</th>
              <th>Descrição</th>
              <th>Ativo</th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
      </div>
    </div>
  </div>
</div>

<?= $this->endSection() ?>
