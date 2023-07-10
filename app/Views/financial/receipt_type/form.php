<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Tipo de Pagamentos/Recebimentos</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Tipo de Pagamentos/Recebimentos</li>
            <li class="breadcrumb-item active">Criar Tipo de Pagamentos/Recebimentos</li>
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
                  <div class="col-sm-2">
                    <div class="form-group">
                      <div class="form-check">
                        <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <label class="form-check-label" for="acesso">Emissão de Cobrança</label>
                      </div>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    <div class="form-group">
                      <div class="form-check">
                        <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <label class="form-check-label" for="acesso">Gerar Remessa com Detalhe</label>
                      </div>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    <div class="form-group">
                      <div class="form-check">
                        <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <label class="form-check-label" for="acesso">Cobrancaça Homologada</label>
                      </div>
                    </div>
                  </div>
                  <div class="col-sm-2">
                    <div class="form-group">
                      <label for="">Finalizadora ECF <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="" name="" value="0" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-2">
                    <div class="form-group has-error">
                      <label for="filial">Filial <span class="text-danger font-weight-bold">*</span></label>
                      <div class="input-group">
                        <input type="hidden" name="filial_id" value="">
                        <input type="search" class="form-control" id="filial" name="filial" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <div class="input-group-append">
                            <button type="button" class="btn btn-default" onclick="getFilial()">
                                <i class="fa fa-search"></i>
                            </button>
                        </div>
                      </div>
                      <div class="invalid-feedback">Por favor preencha o campo!</div>
                    </div>
                  </div>
                  <div class="col-sm-6">
                    <div class="form-group">
                      <label for="">Tipo de Recebimento <span class="text-danger font-weight-bold">*</span></label>
                      <select id="" name="" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <option value="">Selecione</option>
                        <option value="">01 - Dinheiro</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-sm-4">
                    <div class="form-group">
                      <label for="">Nome <span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-12 col-sm-12">
                    <div class="card card-primary card-outline card-outline-tabs">
                      <div class="card-header p-0 border-bottom-0">
                        <ul class="nav nav-tabs" id="custom-tabs-four-tab" role="tablist">
                          <li class="nav-item">
                            <a class="nav-link active" id="custom-tabs-four-home-tab" data-toggle="pill" href="#custom-tabs-four-juros" role="tab" aria-controls="custom-tabs-four-home" aria-selected="true">Juros & Multa</a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" id="custom-tabs-four-profile-tab" data-toggle="pill" href="#custom-tabs-four-cobranca" role="tab" aria-controls="custom-tabs-four-profile" aria-selected="false">Dados para Cobrança</a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" id="custom-tabs-four-messages-tab" data-toggle="pill" href="#custom-tabs-four-dados" role="tab" aria-controls="custom-tabs-four-messages" aria-selected="false">Dados</a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#custom-tabs-four-parametros" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Parâmetros</a>
                          </li>
                        </ul>
                      </div>
                      <div class="card-body">
                        <div class="tab-content" id="custom-tabs-four-tabContent">
                          <div class="tab-pane fade show active" id="custom-tabs-four-juros" role="tabpanel" aria-labelledby="custom-tabs-four-home-tab">
                            <div class="row">
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="tipo_juros">Tipo de Juros:</label>
                                    <select id="tipo_juros" name="tipo_juros" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                      <option value="">Selecione</option>
                                      <option value="C">CAPITALIZADO</option>
                                      <option value="S">SIMPLES</option>
                                    </select>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="">% de Juros Diário <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="">% de Multa <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="">Dias para Multa <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="">Usa Recimento Antecipado<span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="">Movimenta Conta?<span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="">Considerar Apenas Dias Úteis <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-12">
                                <label for="">Dados de Conciliação:</label>
                              </div> 
                              <div class="col-12 col-sm-12">
                                <div class="card card-primary card-outline card-outline-tabs">
                                  <div class="card-header p-0 border-bottom-0"> 
                                    <ul class="nav nav-tabs" id="custom-tabs-four-tab" role="tablist">
                                      <li class="nav-item">
                                        <a class="nav-link active" id="custom-tabs-four-home-tab" data-toggle="pill" href="#custom-tabs-four-dados_juros" role="tab" aria-controls="custom-tabs-four-home" aria-selected="true">Dados de Juros</a>
                                      </li>
                                      <li class="nav-item">
                                        <a class="nav-link" id="custom-tabs-four-profile-tab" data-toggle="pill" href="#custom-tabs-four-dados_multas" role="tab" aria-controls="custom-tabs-four-profile" aria-selected="false">Dados de Multas/Acréscimos</a>
                                      </li>
                                      <li class="nav-item">
                                        <a class="nav-link" id="custom-tabs-four-messages-tab" data-toggle="pill" href="#custom-tabs-four-dados_descontos" role="tab" aria-controls="custom-tabs-four-messages" aria-selected="false">Dados de Descontos</a>
                                      </li>
                                    </ul>
                                  </div>
                                  <div class="card-body">
                                    <div class="tab-content" id="custom-tabs-four-tabContent">
                                      <div class="tab-pane fade show active" id="custom-tabs-four-dados_juros" role="tabpanel" aria-labelledby="custom-tabs-four-home-tab">
                                        <div class="row">
                                          <div class="col-sm-4">
                                            <div class="form-group">
                                              <label for="">Plano Financeiro <span class="text-danger font-weight-bold"></span></label>
                                              <div class="input-group">
                                                <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                                                <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                <div class="input-group-append">
                                                  <button type="button" class="btn btn-default" onclick="getEstoque()"><i class="fa fa-search"></i></button>
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                        <div class="row">
                                          <div class="col-sm-4">
                                            <div class="form-group">
                                              <label for="">Centro de Custo <span class="text-danger font-weight-bold"></span></label>
                                              <div class="input-group">
                                                <input type="hidden" name="centrocusto_id" value="">
                                                <input type="search" class="form-control" id="centrocusto" name="centrocusto" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                <div class="input-group-append">
                                                  <button type="button" class="btn btn-default" onclick="getCentroCusto()">
                                                    <i class="fa fa-search"></i>
                                                  </button>
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                      <div class="tab-pane fade" id="custom-tabs-four-dados_multas" role="tabpanel" aria-labelledby="custom-tabs-four-profile-tab">
                                        <div class="row">
                                          <div class="col-sm-4">
                                            <div class="form-group">
                                              <label for="">Plano Financeiro <span class="text-danger font-weight-bold"></span></label>
                                              <div class="input-group">
                                                <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                                                <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                <div class="input-group-append">
                                                  <button type="button" class="btn btn-default" onclick="getEstoque()"><i class="fa fa-search"></i></button>
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                        <div class="row">
                                          <div class="col-sm-4">
                                            <div class="form-group">
                                              <label for="">Centro de Custo <span class="text-danger font-weight-bold"></span></label>
                                              <div class="input-group">
                                                <input type="hidden" name="centrocusto_id" value="">
                                                <input type="search" class="form-control" id="centrocusto" name="centrocusto" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                <div class="input-group-append">
                                                  <button type="button" class="btn btn-default" onclick="getCentroCusto()">
                                                    <i class="fa fa-search"></i>
                                                  </button>
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                      <div class="tab-pane fade" id="custom-tabs-four-dados_descontos" role="tabpanel" aria-labelledby="custom-tabs-four-messages-tab">
                                        <div class="row">
                                          <div class="col-sm-4">
                                            <div class="form-group">
                                              <label for="">Plano Financeiro <span class="text-danger font-weight-bold"></span></label>
                                              <div class="input-group">
                                                <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                                                <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                <div class="input-group-append">
                                                  <button type="button" class="btn btn-default" onclick="getEstoque()"><i class="fa fa-search"></i></button>
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                        <div class="row">
                                          <div class="col-sm-4">
                                            <div class="form-group">
                                              <label for="">Centro de Custo <span class="text-danger font-weight-bold"></span></label>
                                              <div class="input-group">
                                                <input type="hidden" name="centrocusto_id" value="">
                                                <input type="search" class="form-control" id="centrocusto" name="centrocusto" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                <div class="input-group-append">
                                                  <button type="button" class="btn btn-default" onclick="getCentroCusto()">
                                                    <i class="fa fa-search"></i>
                                                  </button>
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
                          <div class="tab-pane fade" id="custom-tabs-four-cobranca" role="tabpanel" aria-labelledby="custom-tabs-four-profile-tab">
                             <div class="row">
                              <div class="col-sm-12">
                                <div class="form-group">
                                  <label for="">Tipo de Cobrança <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-2">
                                <div class="form-group has-error">
                                  <label for="setEstoque">Conta Bancária <span class="text-danger font-weight-bold">*</span></label>
                                  <div class="input-group">
                                    <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                                    <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <div class="input-group-append">
                                      <button type="button" class="btn btn-default" onclick="getEstoque()"><i class="fa fa-search"></i></button>
                                    </div>
                                  </div>
                                  <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-1">
                                <div class="form-group">
                                  <label for="">Banco <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="">Carteira <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="">Agência <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="">Conta <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="">Dados <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="">Dados (2) <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="">Dados (3) <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="">Geraç. do Nosso Nº <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="">Impressão do Boleto <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="">Prim. Nosso Número <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="">Últ. Nosso Número <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="">Próx. Nosso Número <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="">Próxima Remessa <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-1">
                                <label for="">Dias para<span class="text-danger font-weight-bold"></span></label>
                                <div class="form-group">
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <label for=""> Protestos <span class="text-danger font-weight-bold"></span></label>
                                <div class="form-group">
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="">Aceite <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="">Documento <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-4">
                                <div class="form-group">
                                  <label for="">Local do Pagamento <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="">Acréscimo (R$) <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <label for="">Tarifa Bancária (R$)<span class="text-danger font-weight-bold"></span></label>
                                <div class="form-group">
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="">Modalidade <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-6">
                                &nbsp;
                              </div>
                              <div class="col-sm-4">
                                <div class="form-group">
                                  <div class="form-group">
                                    <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="">
                                    <label class="form-check-label" for="acesso">Adicionar Apelido do Cliente</label>
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-6">
                                <div class="form-group">
                                  <label for="">Demonstrativo </label>
                                  <textarea id="" name="" class="form-control" rows="2" placeholder="" minlength="200" required <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
                                  <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                              </div>
                              <div class="col-sm-6">
                                <div class="form-group">
                                  <label for="">Instruções de Caixa (além das mensagens padrões)</label>
                                  <textarea id="" name="" class="form-control" rows="2" placeholder="" minlength="200" required <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
                                  <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                              </div>  
                            </div>
                            <div class="row">
                              <div class="col-sm-12">
                                <div class="form-group">
                                  <label for="">Instruções para impresão de boleto com juros (somente reimpressão)</label>
                                  <textarea id="" name="" class="form-control" rows="2" placeholder="" minlength="200" required <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
                                  <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-6">
                                <div class="form-group">
                                  <label for="">Layout de Impressão <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="">Layout de Remessa<span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="">Layout de Retorno <span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                          </div>
                          <div class="tab-pane fade" id="custom-tabs-four-dados" role="tabpanel" aria-labelledby="custom-tabs-four-messages-tab">
                            <div class="col-12 col-sm-12">
                              <div class="card card-primary card-outline card-outline-tabs">
                                <div class="card-header p-0 border-bottom-0">
                                  <ul class="nav nav-tabs" id="custom-tabs-four-tab" role="tablist">
                                    <li class="nav-item">
                                      <a class="nav-link active" id="custom-tabs-four-home-tab" data-toggle="pill" href="#custom-tabs-four-home" role="tab" aria-controls="custom-tabs-four-home" aria-selected="true">Pagamento de Tarifas</a>
                                    </li>
                                    <li class="nav-item">
                                      <a class="nav-link" id="custom-tabs-four-profile-tab" data-toggle="pill" href="#custom-tabs-four-profile" role="tab" aria-controls="custom-tabs-four-profile" aria-selected="false">Geral</a>
                                    </li>
                                  </ul>
                                </div>
                                <div class="card-body">
                                  <div class="tab-content" id="custom-tabs-four-tabContent">
                                    <div class="tab-pane fade show active" id="custom-tabs-four-home" role="tabpanel" aria-labelledby="custom-tabs-four-home-tab">
                                      <div class="row">
                                        <div class="col-sm-4">
                                          <div class="form-group has-error">
                                            <label for="">Fornecedor <span class="text-danger font-weight-bold"></span></label>
                                            <div class="input-group">
                                              <input type="hidden" name="_id" value="">
                                              <input type="search" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                              <div class="input-group-append">
                                                  <button type="button" class="btn btn-default" onclick="getCentroCusto()">
                                                      <i class="fa fa-search"></i>
                                                  </button>
                                              </div>
                                            </div>
                                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                                          </div>
                                        </div>
                                      </div>
                                      <div class="row">
                                        <div class="col-sm-4">
                                          <div class="form-group has-error">
                                            <label for="">Plano Financeiro <span class="text-danger font-weight-bold"></span></label>
                                            <div class="input-group">
                                              <input type="hidden" name="_id" value="">
                                              <input type="search" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                              <div class="input-group-append">
                                                  <button type="button" class="btn btn-default" onclick="getCentroCusto()">
                                                      <i class="fa fa-search"></i>
                                                  </button>
                                              </div>
                                            </div>
                                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                                          </div>
                                        </div>
                                      </div>
                                      <div class="row">
                                        <div class="col-sm-4">
                                          <div class="form-group has-error">
                                            <label for="centrocusto">
                                                Centro de Custo <span class="text-danger font-weight-bold"></span>
                                            </label>
                                            <div class="input-group">
                                              <input type="hidden" name="centrocusto_id" value="">
                                              <input type="search" class="form-control" id="centrocusto" name="centrocusto" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                              <div class="input-group-append">
                                                  <button type="button" class="btn btn-default" onclick="getCentroCusto()">
                                                      <i class="fa fa-search"></i>
                                                  </button>
                                              </div>
                                            </div>
                                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                    <div class="tab-pane fade" id="custom-tabs-four-profile" role="tabpanel" aria-labelledby="custom-tabs-four-profile-tab">
                                       <div class="row">
                                         <div class="col-sm-4">
                                          <div class="form-group">
                                            <label for="estado">Integração com Força de Vendas </label>
                                            <select id="estado" name="estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                              <option value="">Selecione</option>
                                              <option value="">SIM</option>
                                              <option value="">NÃO</option>
                                            </select>
                                          </div>
                                        </div>
                                       </div>
                                       <div class="row">
                                        <div class="col-sm-4">
                                          <div class="form-group">
                                            <label for="">Modelo de Impressão no Faturamento <span class="text-danger font-weight-bold"></span></label>
                                            <div class="input-group">
                                              <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                                              <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                              <div class="input-group-append">
                                                <button type="button" class="btn btn-default" onclick="getEstoque()"><i class="fa fa-search"></i></button>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                      <div class="row">
                                        <div class="col-sm-3">
                                          <div class="form-group">
                                            <label for="">Código Externo<span class="text-danger font-weight-bold"></span></label>
                                            <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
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
                          <div class="tab-pane fade" id="custom-tabs-four-parametros" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                             <div class="row">
                              <div class="col-sm-4">
                                <div class="form-group">
                                  <label for="estado">Retorno Ocorrência Código 09 - Baixa </label>
                                  <select id="estado" name="estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <option value="">Selecione</option>
                                    <option value="">ENVIAR PARA CARTÓRIO</option>
                                    <option value="">MARCAR COMO PEDIDO</option>
                                    <option value="">EFETUAR A BAIXA</option>
                                    <option value="">NADA A FAZER</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-12">
                                <div class="form-group">
                                  <label for="">Sacador/Avalista<span class="text-danger font-weight-bold"></span></label>
                                  <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-8">
                                <div class="form-group">
                                  <div class="form-check">
                                    <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <label class="form-check-label" for="acesso">Informar Sacador/Avalista Quando Cedente é Pessoa Jurídica</label>
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="estado">Forma de Pagamento SAT-CFe </label>
                                  <select id="estado" name="estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <option value="">Selecione</option>
                                    <option value="">mpDinheiro</option>
                                    <option value="">mpCheque</option>
                                    <option value="">mpCartaodeCredito</option>
                                    <option value="">mpCartaodeDebito</option>
                                    <option value="">mpCreditoLoja</option>
                                    <option value="">mpValeAlimentacao</option>
                                    <option value="">mpValeRefeicao</option>
                                    <option value="">mpValePresente</option>
                                    <option value="">mpValeCombustivel</option>
                                    <option value="">mpOutros</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-4">
                                <div class="form-group">
                                  <label for="estado">Retorno Ocorrência Motivo 99 (BB) - Baixa </label>
                                  <select id="estado" name="estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <option value="">Selecione</option>
                                    <option value="">EFETUAR A BAIXA</option>
                                    <option value="">NADA A FAZER</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-4">
                                <div class="form-group">
                                  <label for="estado">Descrição do Documento CAIXA</label>
                                  <select id="estado" name="estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <option value="">Selecione</option>
                                    <option value="">CORTAR NO INÍCIO</option>
                                    <option value="">CORTAR NO FIM</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-12">
                                <label>Negativação Automática:</label>
                                <div class="card">
                                  <div class="card-body">
                                    <div class="row">
                                      <div class="col-sm-12">
                                        <div class="form-group">
                                          <div class="form-check">
                                            <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                            <label class="form-check-label" for="acesso">Negativação Automática</label>
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                    <div class="row">
                                      <div class="col-sm-12">
                                        <label for="">Dias para Negativação: <span class="text-danger font-weight-bold"></span></label>
                                      </div>  
                                    </div>
                                    <div class="row">
                                      <div class="col-sm-1">
                                        <div class="form-group">
                                          <input type="text" class="form-control" id="" name="" value="0" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                      </div>
                                    </div>   
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-12">
                                <label>Conta Vinculada:</label>
                                <div class="card">
                                  <div class="card-body">
                                    <div class="row">
                                      <div class="col-sm-2">
                                        <div class="form-group">
                                          <label for="">Conta Bancária<span class="text-danger font-weight-bold"></span></label>
                                          <div class="input-group">
                                            <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                                            <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                            <div class="input-group-append">
                                              <button type="button" class="btn btn-default" onclick="getEstoque()"><i class="fa fa-search"></i></button>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                      <div class="col-sm-2">
                                        <div class="form-group">
                                          <label for=""><span class="text-danger font-weight-bold"></span></label>
                                        </div>
                                      </div>
                                      <div class="col-sm-2">
                                        <div class="form-group">
                                          <label for="">Agência<span class="text-danger font-weight-bold"></span></label>
                                          <input type="text" class="form-control" id="" name="" value="0" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                      </div>
                                      <div class="col-sm-3">
                                        <div class="form-group">
                                          <label for="">Conta <span class="text-danger font-weight-bold"></span></label>
                                          <input type="text" class="form-control" id="" name="" value="0" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                      </div>
                                    </div>
                                    <div class="row">
                                      <div class="col-sm-3">
                                        <div class="form-group">
                                          <label for="">Código Cedente <span class="text-danger font-weight-bold"></span></label>
                                          <input type="text" class="form-control" id="" name="" value="0" required <?= ($method == "view") ? 'disabled' : '' ?>>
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