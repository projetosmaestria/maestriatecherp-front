<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Mostoristas</h1>
      </div><!-- /.col -->
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="#">Home</a></li>
          <li class="breadcrumb-item">Mostoristas</li>
          <li class="breadcrumb-item active">Criar Mostoristas</li>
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
              <div class="row">
                <div class="col-md-2">
                  <div class="form-group">
                    <label for="cpf">CPF <span class="text-danger font-weight-bold">*</span></label>
                    <input type="text" class="form-control" name="cpf" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                  </div>
                </div>
                <div class="col-md-2">
                  <div class="form-group">
                    <label for="cnh">CNH <span class="text-danger font-weight-bold">*</span></label>
                    <input type="text" class="form-control" name="cnh" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                  </div>
                </div>
                <div class="col-md-8">
                  <div class="form-group">
                    <label for="nome">Nome <span class="text-danger font-weight-bold">*</span></label>
                    <input type="text" class="form-control" name="nome" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                  </div>
                </div>
              </div>

              <div class="row">
                <div class="col-md-4">
                  <div class="form-group">
                    <label for="categoria">Categoria <span class="text-danger font-weight-bold">*</span></label>
                    <select id="categoria" name="categoria" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      <option value="">Selecione um Categoria de CNH</option>
                      <option value="A">A - Motos</option>
                      <option value="B">B - Carros</option>
                      <option value="C">C - Caminhões</option>
                      <option value="D">D - Ônibus</option>
                      <option value="E">E - Carretas</option>
                      <option value="AB">AB - Motos e Carros</option>
                      <option value="AC">AC - Motos e Caminhões</option>
                      <option value="AD">AD - Motos e Ônibus</option>
                      <option value="ACC">ACC - Ciclomotores (até 50cc)</option>
                    </select>
                  </div>
                </div>
                <div class="col-md-4">
                  <div class="form-group">
                    <label for="validade">Validade <span class="text-danger font-weight-bold">*</span></label>
                    <input type="date" class="form-control" name="validade" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                  </div>
                </div>
                <div class="col-md-4">
                  <div class="form-group">
                    <label for="data_cadastro">Data de Cadastro</label>
                    <input type="date" class="form-control" name="data_cadastro" value="<?= (isset($venda)) ? $venda->data_cadastro : date('Y-m-d') ?>" required <?= ($method == "view") ? 'disabled' : '' ?> readonly>
                  </div>
                </div>
              </div>

              <!-- Tabela Veículos -->
              <div class="card card-default parametro_campo" id="campo_bloco_veiculos">
                <div class="card-header">
                  Véiculos
                </div>
                <div class="card-body">
                  <div class="table-responsive">
                    <table class="table table-sm table-bordered table-striped">
                      <thead>
                        <tr>
                          <th>Sequência</th>
                          <th>Código</th>
                          <th>Placa</th>
                          <th>Modelo</th>
                          <th>Marca</th>
                          <th>Ano</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody id="datatable-veiculos"></tbody>
                      <tfoot></tfoot>
                    </table>
                    <button type="button" id="btnModalVeiculo" class="btn btn-s btn-default mt-2" <?= ($method == "view") ? 'disabled' : '' ?>>
                      <i class="fas fa-plus"></i> Adicionar Veiculo
                    </button>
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

<!-- Modal Veículos -->
<div class="modal fade" id="modal-veiculo" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
  aria-hidden="true">
  <div class="modal-dialog modal-xl" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title">Veículos</h5>
        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <table id="datatable-veiculo" class="table" style="cursor:pointer">
          <thead>
            <tr>
              <th>Código</th>
              <th>Placa</th>
              <th>Veículo</th>
              <th>Frota</th>
              <th>Ano</th>
              <th>Cliente</th>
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