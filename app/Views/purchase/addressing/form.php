<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Endereçamento</h1>
      </div><!-- /.col -->
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="#">Home</a></li>
          <li class="breadcrumb-item">Endereçamento</li>
          <li class="breadcrumb-item active"><?= ($method == "create") ? 'Criar' : (($method == "edit") ? 'Editar' : 'Visualizar') ?> Endereçamento</li>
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
                <input type="checkbox" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
              </div>

              <div class="row">
                <div class="col-md-6">
                  <div class="form-group has-error">
                    <label for="filial">Filial <span class="text-danger font-weight-bold">*</span></label>
                    <input type="text" id="filial_id" class="form-control d-none" name="filial_id" value="" required>
                    <div id="filial_spin" class="input-group-append d-none" style="display:none">
                      <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                    </div>

                    <div class="input-group">
                      <span class="form-control span_input" id="filial" style="cursor:pointer"></span>
                      <div class="input-group-append">
                        <button type="button" id="filial_btn" class="btn btn-default" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <i class="fa fa-search"></i>
                        </button>
                      </div>
                    </div>
                    <p id="empresa_p" class="text-danger"></p>
                  </div>
                </div>
                <div class="col-md-6">
                  <div class="form-group">
                    <label for="nome">Descrição <span class="text-danger font-weight-bold">*</span></label>
                    <input type="text" class="form-control" name="nome" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                  </div>
                </div>
              </div>

              <div class="row">
                <div class="col-md-4">
                  <div class="form-group has-error">
                    <label for="area">Área <span class="text-danger font-weight-bold">*</span></label>
                    <input type="text" id="area_id" class="form-control d-none" name="area_id" value="" required>
                    <div id="area_spin" class="input-group-append d-none" style="display:none">
                      <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                    </div>

                    <div class="input-group">
                      <span class="form-control span_input" id="area" style="cursor:pointer"></span>
                      <div class="input-group-append">
                        <button type="button" id="area_btn" class="btn btn-default" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <i class="fa fa-search"></i>
                        </button>
                      </div>
                    </div>
                    <p id="area_p" class="text-danger"></p>
                  </div>
                </div>
                <div class="col-md-4">
                  <div class="form-group has-error">
                    <label for="setor">Setor <span class="text-danger font-weight-bold">*</span></label>
                    <input type="text" id="setor_id" class="form-control d-none" name="setor_id" value="" required>
                    <div id="setor_spin" class="input-group-append d-none" style="display:none">
                      <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                    </div>

                    <div class="input-group">
                      <span class="form-control span_input" id="setor" style="cursor:pointer"></span>
                      <div class="input-group-append">
                        <button type="button" id="setor_btn" class="btn btn-default" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <i class="fa fa-search"></i>
                        </button>
                      </div>
                    </div>
                    <p id="setor_p" class="text-danger"></p>
                  </div>
                </div>
                <div class="col-md-4">
                  <div class="form-group">
                    <label for="seta">Seta <span class="text-danger font-weight-bold">*</span></label>
                    <select class="form-control" name="seta" id="seta" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      <option value="">Selecione...</option>
                      <option value="C">Cima</option>
                      <option value="B">Baixo</option>
                      <option value="D">Direita</option>
                      <option value="E">Esquerda</option>
                      <option value="CD">Cima/Direita</option>
                      <option value="CE">Cima/Esquerda</option>
                      <option value="BD">Baixo/Direita</option>
                      <option value="BE">Baixo/Esquerda</option>
                    </select>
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

<!-- Area -->
<div class="modal fade" id="modal-area" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Áreas</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-area" class="table" style="cursor:pointer">
          <thead>
            <tr>
              <th>Código</th>
              <th>Descrição</th>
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

<!-- Setor -->
<div class="modal fade" id="modal-setor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Setores</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-setor" class="table" style="cursor:pointer">
          <thead>
            <tr>
              <th>Código</th>
              <th>Descrição</th>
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

<?= $this->endSection() ?>