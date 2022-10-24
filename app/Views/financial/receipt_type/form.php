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
                  <div class="col-sm-3">
                    <div class="form-group">
                      <div class="form-check">
                        <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="">
                        <label class="form-check-label" for="acesso">Emissão de Cobrança</label>
                      </div>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    <div class="form-group">
                      <div class="form-check">
                        <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="">
                        <label class="form-check-label" for="acesso">Gerar Remessa com Detalhe</label>
                      </div>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    <div class="form-group">
                      <div class="form-check">
                        <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="">
                        <label class="form-check-label" for="acesso">Cobrancaça Homologada</label>
                      </div>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    <div class="form-group">
                      <div class="form-check">
                        <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="">
                        <label class="form-check-label" for="acesso">Site</label>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-12">
                    <div class="card">
                      <div class="card-header p-0 border-bottom-0">
                        <ul class="nav nav-tabs" id="custom-tabs-four-tab" role="tablist">
                          <li class="nav-item">
                            <a class="nav-link active" id="custom-tabs-four-home-tab" data-toggle="pill" href="#tab_juros_multa" role="tab" aria-controls="custom-tabs-four-home" aria-selected="true">Juros & Multa</a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" id="custom-tabs-four-profile-tab" data-toggle="pill" href="#tab_cobranca" role="tab" aria-controls="custom-tabs-four-profile" aria-selected="false">Dados para Cobrança</a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" id="custom-tabs-four-messages-tab" data-toggle="pill" href="#tab_dados" role="tab" aria-controls="custom-tabs-four-messages" aria-selected="false">Dados</a>
                          </li>
                          <li class="nav-item">
                             <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_parametros" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Parâmetros</a>
                          </li>
                        </ul>
                      </div>
                      <div class="card-body">
                        <div class="tab-content" id="custom-tabs-four-tabContent">
                          <div class="tab-pane fade show active" id="tab_juros_multa" role="tabpanel" aria-labelledby="custom-tabs-four-home-tab">
                              <div class="row">
                                <div class="col-sm-2">
                                  <div class="form-group">
                                    <label for="">Tipo de Juros <span class="text-danger font-weight-bold"></span></label>
                                    <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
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
                                <div class="card-header p-0 border-bottom-0">
                                  <ul class="nav nav-tabs" id="custom-tabs-five-tab" role="tablist">
                                    <li class="nav-item">
                                      <a class="nav-link active" id="custom-tabs-four-juros-tab" data-toggle="pill" href="#tab_dados_juros" role="tab" aria-controls="custom-tabs-four-juros" aria-selected="true">Dados de Juros</a>
                                    </li>
                                    <li class="nav-item">
                                      <a class="nav-link" id="custom-tabs-four-multa-tab" data-toggle="pill" href="#tab_dados_multa" role="tab" aria-controls="custom-tabs-four-multa" aria-selected="false">Dados de Multas/Acréscimos</a>
                                    </li>
                                    <li class="nav-item">
                                    <a class="nav-link" id="custom-tabs-four-desconto-tab" data-toggle="pill" href="#tab_dados_desconto" role="tab" aria-controls="custom-tabs-four-desconto" aria-selected="false">Dados de Descontos</a>
                                    </li>
                                  </ul>
                                </div>
                                <div class="row">
                                  <div class="col-sm-2">
                                    <div class="form-group">
                                      <label for="">Plano Financeiro: <span class="text-danger font-weight-bold"></span></label>
                                        <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                  </div>
                                   <div class="col-sm-2">
                                    <div class="form-group">
                                      <label for="">Centro de Custo: <span class="text-danger font-weight-bold"></span></label>
                                      <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                  </div>
                                 </div> 
                              </div>
                            </div>                            
                          </div>
                          <div class="tab-pane fade" id="tab_cobranca" role="tabpanel" aria-labelledby="custom-tabs-four-profile-tab">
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
                                    <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required>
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
                                  <textarea id="" name="" class="form-control" rows="2" placeholder="" minlength="200" required></textarea>
                                  <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                              </div>
                              <div class="col-sm-6">
                                <div class="form-group">
                                  <label for="">Instruções de Caixa (além das mensagens padrões)</label>
                                  <textarea id="" name="" class="form-control" rows="2" placeholder="" minlength="200" required></textarea>
                                  <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                              </div>  
                            </div>
                            <div class="row">
                              <div class="col-sm-12">
                                <div class="form-group">
                                  <label for="">Instruções para impresão de boleto com juros (somente reimpressão)</label>
                                  <textarea id="" name="" class="form-control" rows="2" placeholder="" minlength="200" required></textarea>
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
                          <div class="tab-pane fade" id="tab_dados" role="tabpanel" aria-labelledby="custom-tabs-four-profile-tab">
                            <div class="card-header p-0 border-bottom-0">
                              <ul class="nav nav-tabs" id="custom-tabs-four-tab" role="tablist">
                                <li class="nav-item">
                                  <a class="nav-link active" id="custom-tabs-four-profile-tab" data-toggle="pill" href="#tab_pag_tarifa" role="tab" aria-controls="custom-tabs-four-profile" aria-selected="true">Pagamento de Tarifas</a>
                                </li>
                                <li class="nav-item">
                                  <a class="nav-link" id="custom-tabs-four-geral-tab" data-toggle="pill" href="#tab_geral" role="tab" aria-controls="custom-tabs-four-profile" aria-selected="false">Geral</a>
                                </li>
                              </ul>
                              <div class="tab-pane fade" id="tab_pag_tarifa" role="tabpanel" aria-labelledby="custom-tabs-four-profile-tab">
                                <div class="card">  
                                  <div class="card-body">
                                    <div class="row">
                                      <div class="col-sm-6">
                                        <div class="form-group has-error">
                                          <label for="setEstoque">Fornecedor <span class="text-danger font-weight-bold">*</span></label>
                                          <div class="input-group">
                                            <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                                            <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required>
                                            <div class="input-group-append">
                                              <button type="button" class="btn btn-default" onclick="getEstoque()"><i class="fa fa-search"></i></button>
                                            </div>
                                          </div>
                                          <div class="invalid-feedback">Por favor preencha o campo!</div>
                                        </div>
                                      </div>
                                    </div>
                                    <div class="row">
                                      <div class="col-sm-6">
                                        <div class="form-group has-error">
                                          <label for="setEstoque">Plano Financeiro <span class="text-danger font-weight-bold">*</span></label>
                                          <div class="input-group">
                                            <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                                            <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required>
                                            <div class="input-group-append">
                                              <button type="button" class="btn btn-default" onclick="getEstoque()"><i class="fa fa-search"></i></button>
                                            </div>
                                          </div>
                                          <div class="invalid-feedback">Por favor preencha o campo!</div>
                                        </div>
                                      </div>
                                    </div>
                                    <div class="row">
                                      <div class="col-sm-6">
                                        <div class="form-group has-error">
                                          <label for="setEstoque">Centro de Custo <span class="text-danger font-weight-bold">*</span></label>
                                          <div class="input-group">
                                            <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                                            <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required>
                                            <div class="input-group-append">
                                              <button type="button" class="btn btn-default" onclick="getEstoque()"><i class="fa fa-search"></i></button>
                                            </div>
                                          </div>
                                          <div class="invalid-feedback">Por favor preencha o campo!</div>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>  
                              </div>
                              <div class="tab-pane fade" id="tab_geral" role="tabpanel" aria-labelledby="custom-tabs-four-geral-tab">
                                <div class="card">  
                                  <div class="card-body">
                                    <div class="row">
                                      <div class="col-sm-3">
                                        <div class="form-group">
                                          <label for="">Layout de Retorno <span class="text-danger font-weight-bold"></span></label>
                                          <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                      </div>
                                      <div class="col-sm-6">
                                        <div class="form-group has-error">
                                          <label for="setEstoque">Centro de Custo <span class="text-danger font-weight-bold">*</span></label>
                                          <div class="input-group">
                                            <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                                            <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required>
                                            <div class="input-group-append">
                                              <button type="button" class="btn btn-default" onclick="getEstoque()"><i class="fa fa-search"></i></button>
                                            </div>
                                          </div>
                                          <div class="invalid-feedback">Por favor preencha o campo!</div>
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
                                </div>    
                              </div>      
                            </div>
                          </div>
                          <div class="tab-pane fade" id="tab_parametros" role="tabpanel" aria-labelledby="custom-tabs-four-profile-tab">
                            <div class="row">
                                <div class="col-sm-6">
                                  <div class="form-group">
                                    <label for="">Retorno Ocorrência Código 09 - Baixa <span class="text-danger font-weight-bold"></span></label>
                                    <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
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