<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Empresas</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Empresas</li>
            <li class="breadcrumb-item active">Criar Empresa</li>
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
                      <label for="razao_social">Descrição / Razão Social <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="razao_social" name="razao_social" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-6">
                    <div class="form-group">
                      <label for="nome_fantasia">Descrição / Nome Fantasia <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="nome_fantasia" name="nome_fantasia" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    <div class="form-group">
                      <label for="cep">CEP <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="cep" name="cep" value="" onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-7">
                    <div class="form-group">
                      <label for="endereco">Logadouro: <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="endereco" name="endereco" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-2">
                    <div class="form-group">
                      <label for="numero">Número <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="numero" name="numero" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-6">
                    <div class="form-group">
                      <label for="complemento">Complemento <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="complemento" name="complemento" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-6">
                    <div class="form-group">
                      <label for="bairro">Bairro <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="bairro" name="bairro" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>
                
                <div class="row">
                  <div class="col-sm-6">
                    <div class="form-group">
                      <label for="cidade">Localidade <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="cidade" name="cidade" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-1">
                    <div class="form-group">
                      <label for="estado">Estado <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="estado" name="estado" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-2">
                    <div class="form-group">
                      <label for="telefone">Telefone <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="telefone" name="telefone" value="" required data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    <div class="form-group">
                      <label for="telefone">Fax <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="telefone" name="telefone" value="" required data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-6">
                    <div class="form-group">
                      <label for="">Endereço eletrônico(website) <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-6">
                    <div class="form-group">
                      <label for="email">Correio Eletrônico(e-mail)</label>
                      <input type="text" class="form-control" id="email" name="email" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-2">
                    <div class="form-group">
                      <label for="">Código Cidade IBGE <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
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

<?= $this->endSection() ?>