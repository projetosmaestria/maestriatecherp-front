<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Plano financeiro</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Plano financeiro</li>
            <li class="breadcrumb-item active">Plano financeiro</li>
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
                  <div class="col-sm-8">
                    <label for="">Conta Titular: </label>
                    <div class="card">
                      <div class="card-body">
                        <label for="">Selecione uma Conta Titular: </label>
                        <div class="row">
                          <div class="col-sm-2">
                            <div class="input-group">
                              <input type="text" class="form-control" id="cpf" name="cpf" placeholder="" value="">
                              <div class="input-group-append">
                                <button type="submit" class="btn btn-default">
                                  <i class="fa fa-search"></i>
                                </button>
                              </div>
                            </div>
                          </div>
                          <div class="col-sm-10">
                            <div class="form-group">
                              <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                            </div>
                          </div>
                        </div>
                        <div class="row">
                          <div class="col-sm-2">
                            <div class="form-group">
                              &nbsp;
                            </div>
                          </div>
                          <div class="col-sm-10">
                            <div class="form-group">
                              <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-8">
                    <div class="form-group">
                      <label for="cod_contabil">Informe o Código Contábil:</label>
                      <input type="text" class="form-control" id="cod_contabil" name="cod_contabil" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-4">
                    <div class="form-group">
                      <label for="superior">Nível </label>
                      <input type="text" class="form-control" id="superior" name="superior" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-8">
                    <div class="form-group">
                      <label for="nome">Informe uma Descrição/Nome:</label>
                      <input type="text" class="form-control" id="nome" name="nome" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-4">
                    <div class="form-group">
                      <label for="tipo">Operacional/Titular: </label>
                      <select id="tipo" name="tipo" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <option value="">Selecione</option>
                        <option value="O">OPERACIONAL</option>
                        <option value="T">TITULAR</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-4">
                    <div class="form-group">
                      <label for="tipo_conta">Tipo de Conta:</label>
                      <select id="tipo_conta" name="tipo_conta" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <option value="">Selecione</option>
                        <option value="A">ATIVO</option>
                        <option value="P">PASSIVO</option>   
                        <option value="R">RESULTADO</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-sm-4">
                    <div class="form-group">
                      <label for="receita_despesa">Receita/Despesa: </label>
                      <select id="receita_despesa" name="receita_despesa" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <option value="">Selecione</option>
                        <option value="R">RECEITA</option>
                        <option value="D">DESPESA</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-sm-4">
                    <div class="form-group">
                      <label for="">Código Relacional:</label>
                      <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-4">
                    <div class="form-group">
                      <div class="form-check">
                        <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="">
                        <label class="form-check-label" for="acesso">Totalizar no Relatório de Previsão</label>
                      </div>
                    </div>
                  </div>
                  <div class="col-sm-4">
                    <div class="form-group">
                      <label for="plano_contas">Plano Contas: <span class="text-danger font-weight-bold"></span></label>
                      <select id="plano_contas" name="plano_contas" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <option value="">Selecione</option>
                        <option value="P">PADRÃO</option>
                        <option value="A">ALTERNATIVO</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-12 col-sm-12">
                    <div class="card card-primary card-outline card-outline-tabs">
                      <div class="card-header p-0 border-bottom-0">
                        <ul class="nav nav-tabs" id="custom-tabs-four-tab" role="tablist">
                          <li class="nav-item">
                            <a class="nav-link active" id="custom-tabs-four-home-tab" data-toggle="pill" href="#plano_contabil" role="tab" aria-controls="custom-tabs-four-home" aria-selected="true">Plano Contábil Receita Federal</a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" id="custom-tabs-four-profile-tab" data-toggle="pill" href="#contabilidade" role="tab" aria-controls="custom-tabs-four-profile" aria-selected="false">Contabilidade</a>
                          </li>
                        </ul>
                      </div>
                      <div class="card-body">
                        <div class="tab-content" id="custom-tabs-four-tabContent">
                          <div class="tab-pane fade show active" id="plano_contabil" role="tabpanel" aria-labelledby="custom-tabs-four-home-tab">
                            <label for="">Conta Contábil Receita Federal: </label>
                            <div class="row">
                              <div class="col-sm-2">
                                <div class="input-group">
                                  <input type="text" class="form-control" id="receita_id" name="receita_id" placeholder="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                  <div class="input-group-append">
                                    <button type="submit" class="btn btn-default">
                                      <i class="fa fa-search"></i>
                                    </button>
                                  </div>
                                </div>
                              </div>
                              <div class="col-sm-10">
                                <div class="form-group">
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-2">
                                <div class="form-group">
                                  &nbsp;
                                </div>
                              </div>
                              <div class="col-sm-10">
                                <div class="form-group">
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div> 
                          </div>
                          <div class="tab-pane fade" id="contabilidade" role="tabpanel" aria-labelledby="custom-tabs-four-profile-tab">
                            <div class="row">
                              <div class="col-sm-12">
                                <label for="">Conta Contábil: </label>
                                <div class="card">
                                  <div class="card-body">
                                    <label for="">Selecione uma Conta Contábil: Ext: 0</label>
                                    <div class="row">
                                      <div class="col-sm-2">
                                        <div class="input-group">
                                          <input type="text" class="form-control" id="codigo" name="codigo" placeholder="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                          <div class="input-group-append">
                                            <button type="submit" class="btn btn-default">
                                              <i class="fa fa-search"></i>
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                      <div class="col-sm-10">
                                        <div class="form-group">
                                          <input type="text" class="form-control" id="nome" name="nome" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                      </div>
                                    </div>
                                    <div class="row">
                                      <div class="col-sm-2">
                                        <div class="form-group">
                                          &nbsp;
                                        </div>
                                      </div>
                                      <div class="col-sm-10">
                                        <div class="form-group">
                                          <input type="text" class="form-control" id="cod_contabil" name="cod_contabil" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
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
                      <!-- /.card -->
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