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
          <?php if ($method == "create" || $method == "edit"): ?>
            <form method="post">
            <?php endif ?>
            <?php if ($method == "view" || $method == "edit"): ?>
              <input type="hidden" name="id" id="id" value="<?= $id ?>">
            <?php endif ?>
            <div class="card-body">
              <!-- Navegação por abas -->
              <ul class="nav nav-tabs mb-3" id="empresaTabs" role="tablist">
                <li class="nav-item">
                  <a class="nav-link active" id="tab-dados-gerais" data-toggle="tab" href="#dados-gerais" role="tab" aria-controls="dados-gerais" aria-selected="true">
                    <i class="fas fa-building mr-1"></i> Dados Gerais
                  </a>
                </li>
                <li class="nav-item">
                  <a class="nav-link" id="tab-parametros" data-toggle="tab" href="#parametros" role="tab" aria-controls="parametros" aria-selected="false">
                    <i class="fas fa-cog mr-1"></i> Parâmetros
                  </a>
                </li>
              </ul>

              <!-- Conteúdo das abas -->
              <div class="tab-content" id="empresaTabsContent">

                <!-- Aba: Dados Gerais -->
                <div class="tab-pane fade show active" id="dados-gerais" role="tabpanel" aria-labelledby="tab-dados-gerais">
                  <div class="form-group mt-2">
                    <input type="checkbox" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                  </div>
                  <div class="row">
                    <div class="col-sm-2">
                      <div class="form-group">
                        <label for="cnpj">CNPJ <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="cnpj" name="cnpj" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                    <div class="col-sm-5">
                      <div class="form-group">
                        <label for="razao_social">Descrição / Razão Social <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="razao_social" name="razao_social" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                    <div class="col-sm-5">
                      <div class="form-group">
                        <label for="nome_fantasia">Descrição / Nome Fantasia <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="nome_fantasia" name="nome_fantasia" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                  </div>
                  <div class="row">
                    <div class="col-sm-2">
                      <div class="form-group">
                        <label for="cep">CEP <span class="text-danger font-weight-bold"></span>*</label>
                        <input type="text" class="form-control" id="cep" name="cep" value="" onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                    <div class="col-sm-6">
                      <div class="form-group">
                        <label for="endereco">Logadouro: <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="endereco" name="endereco" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                    <div class="col-sm-2">
                      <div class="form-group">
                        <label for="numero">Número <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="numero" name="numero" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                    <div class="col-sm-2">
                      <div class="form-group">
                        <label for="complemento">Complemento <span class="text-danger font-weight-bold"></span></label>
                        <input type="text" class="form-control" id="complemento" name="complemento" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                  </div>
                  <div class="row">
                    <div class="col-sm-5">
                      <div class="form-group">
                        <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="bairro" name="bairro" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                    <div class="col-sm-5">
                      <div class="form-group">
                        <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="cidade" name="cidade" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                    <div class="col-sm-2">
                      <div class="form-group">
                        <label for="estado">Estado <span class="text-danger font-weight-bold"></span></label>
                        <input type="text" class="form-control" id="estado" name="estado" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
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
                        <label for="cod_cidade_ibge">Código Cidade IBGE <span class="text-danger font-weight-bold"></span></label>
                        <input type="text" class="form-control" id="cod_cidade_ibge" name="cod_cidade_ibge" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                  </div>
                </div>
                <!-- /Aba: Dados Gerais -->

                <!-- Aba: Parâmetros -->
                <div class="tab-pane fade" id="parametros" role="tabpanel" aria-labelledby="tab-parametros">
                  <div class="row">
                    <div class="col-sm-2">
                      <div class="form-group">
                        <label for="ver_repetido">Verificar Item Repetido?</label>
                        <select class="form-control" id="ver_repetido" name="ver_repetido" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                        <small class="form-text text-muted">
                          Se <strong>Sim</strong>, impede que o mesmo produto seja inserido mais de uma vez na nota de entrada.
                        </small>
                      </div>
                    </div>
                  </div>
                </div>
                <!-- /Aba: Parâmetros -->

              </div>
              <!-- /tab-content -->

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

<?= $this->endSection() ?>
