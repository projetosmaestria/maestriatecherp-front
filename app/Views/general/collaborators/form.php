<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Colaboradores</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Colaboradores</li>
            <li class="breadcrumb-item active">Criar Colaboradores</li>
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
            <div class="card-header d-flex p-0">
                <ul class="nav nav-pills ml-center p-2"> 
                  <li class="nav-item"><a class="nav-link active" href="#tab_1" data-toggle="tab">Principal</a></li>
                  <li class="nav-item"><a class="nav-link" href="#tab_2" data-toggle="tab">Outros Dados</a></li>
                  <li class="nav-item"><a class="nav-link" href="#tab_3" data-toggle="tab">Recursos Humanos</a></li>
                  <li class="nav-item"><a class="nav-link" href="#tab_4" data-toggle="tab">Associados</a></li>
                  <li class="nav-item"><a class="nav-link" href="#tab_5" data-toggle="tab">E-mail</a></li>
                  <li class="nav-item"><a class="nav-link" href="#tab_6" data-toggle="tab">Integração</a></li>
                  <li class="nav-item"><a class="nav-link" href="#tab_7" data-toggle="tab">Conta Corrente</a></li>
                  <li class="nav-item"><a class="nav-link" href="#tab_8" data-toggle="tab">Permissões</a></li>
                </ul>
            </div>
            <?php if($method == "create" || $method == "edit"): ?>
              <form method="post">
            <?php endif ?>
            <?php if($method == "view" || $method == "edit"): ?>
              <input type="hidden" name="id" id="id" value="<?= $id ?>">
            <?php endif ?>
              <div class="card-body">
                <div class="tab-content">
                  <div class="tab-pane active" id="tab_1">
                    <div class="form-group">
                      <input type="checkbox" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                    <div class="row">
                      <div class="col-sm-4">
                        <div class="form-group">
                          <div class="form-check">
                            <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                            <label class="form-check-label" for="acesso">Sistema</label>
                          </div>
                        </div>
                      </div>
                      <div class="col-sm-4">
                        <div class="form-group">
                          <div class="form-check">
                            <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                            <label class="form-check-label" for="acesso">Supervisor</label>
                          </div>
                        </div>
                      </div>
                      <div class="col-sm-4">
                        <div class="form-group">
                          <div class="form-check">
                            <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                            <label class="form-check-label" for="acesso">Comissionado</label>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-3">
                        <label for="cpf">C.P.F./C.N.P.J. <span class="text-danger font-weight-bold">*</span></label>
                        <div class="input-group">
                            <input type="text" class="form-control" id="cpf" name="cpf" placeholder="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                            <div class="input-group-append">
                                <button type="submit" class="btn btn-default" required>
                                    <i class="fa fa-search"></i>
                                </button>
                            </div>
                        </div>
                      </div>
                      <div class="col-sm-3">
                        <div class="form-group">
                          <label for="rg">R.G./Inscrição Estadual <span class="text-danger font-weight-bold">*</span></label>
                          <input type="text" class="form-control" id="rg" name="rg" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-10">
                        <div class="form-group">
                          <label for="nome">Nome/Razão Social <span class="text-danger font-weight-bold">*</span></label>
                          <input type="text" class="form-control" id="nome" name="nome" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                      <div class="col-sm-2">
                        <div class="form-group">
                          <label for="tipo">Tipo <span class="text-danger font-weight-bold">*</span></label>
                          <select id="tipo" name="tipo" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                            <option value="">Selecione</option>
                            <option value="F">FUNCIONÁRIO</option>
                            <option value="I">INDICAÇÃO</option>
                            <option value="V">VENDEDOR</option>
                            <option value="P">PROFESSOR</option>
                            <option value="T">TÉNICO</option>
                          </select>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-10">
                        <div class="form-group">
                          <label for="apelido">Apelido/Nome Fantasia <span class="text-danger font-weight-bold">*</span></label>
                          <input type="text" class="form-control" id="apelido" name="apelido" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                      <div class="col-sm-2">
                        <div class="form-group">
                          <label for="data_nasc">Data de Nascimento <span class="text-danger font-weight-bold">*</span></label>
                          <input type="date" class="form-control" id="data_nasc" name="data_nasc" value="" required data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-2">
                        <div class="form-group">
                          <label for="cep">CEP <span class="text-danger font-weight-bold">*</span></label>
                          <input type="text" class="form-control" id="cep" name="cep" value="" onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                      <div class="col-sm-10">
                        <div class="form-group">
                          <label for="endereco">Logradouro <span class="text-danger font-weight-bold">*</span></label>
                          <input type="text" class="form-control" id="endereco" name="endereco" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-2">
                        <div class="form-group">
                          <label for="numero">Número <span class="text-danger font-weight-bold">*</span></label>
                          <input type="text" class="form-control" id="numero" name="numero" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                      <div class="col-sm-10">
                        <div class="form-group">
                          <label for="complemento">Complemento</label>
                          <input type="text" class="form-control" id="complemento" name="complemento" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-10">
                        <div class="form-group">
                          <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                          <input type="text" class="form-control" id="bairro" name="bairro" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                      <div class="col-sm-2">
                        <div class="form-group">
                          <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                          <select id="estado" name="estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                            <option value="">Selecione</option>
                            <?php foreach($estados as $sigla => $nome): ?> 
                              <option value="<?= $sigla ?>"><?= $nome ?></option>
                            <?php endforeach ?>-->
                          </select>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-8">
                        <div class="form-group">
                          <label for="cidade">Localidade <span class="text-danger font-weight-bold">*</span></label>
                          <input type="text" class="form-control" id="cidade" name="cidade" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                      <!-- <div class="col-sm-4">
                        <div class="form-group">
                          <label for="pais">País <span class="text-danger font-weight-bold">*</span></label>
                          <select id="pais" name="pais" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                            <option value="">Selecione</option>
                            
                          </select>
                        </div>
                      </div> -->
                    </div>
                    <div class="row">
                      <div class="col-sm-3">
                        <div class="form-group">
                          <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                          <input type="text" class="form-control" id="telefone" name="telefone" value="" required data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                      <div class="col-sm-3">
                        <div class="form-group">
                          <label for="celular">Celular <span class="text-danger font-weight-bold">*</span></label>
                          <input type="text" class="form-control" id="celular" name="celular" value="" required data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                      <div class="col-sm-6">
                        <div class="form-group">
                          <label for="email">Endereço eletrônico (e-mail) <span class="text-danger font-weight-bold">*</span></label>
                          <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-2">
                        <div class="form-group">
                          <label for="data_ativacao">Data de Ativação <span class="text-danger font-weight-bold">*</span></label>
                          <input type="date" class="form-control" id="data_ativacao" name="data_ativacao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="tab-pane" id="tab_2">
                    <div class="row">
                      <div class="col-sm-2">
                        <div class="form-group has-error">
                          <label for="">
                              Centro de Custo <span class="text-danger font-weight-bold">*</span>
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
                      <div class="col-sm-2">
                        <div class="form-group has-error">
                          <label for="setEstoque">
                              Setor no Orçamento <span class="text-danger font-weight-bold">*</span>
                          </label>
                          <div class="input-group">
                            <input type="hidden" name="setestoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                              <input type="search" class="form-control" id="setorestoque" name="setorestoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required <?= ($method == "view") ? 'disabled' : '' ?>>
                              <div class="input-group-append">
                                <button type="button" class="btn btn-default" onclick="getSetEstoque()">
                                  <i class="fa fa-search"></i>
                                </button>
                              </div>
                          </div>
                              <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                      </div>
                      <div class="col-sm-3">
                        <div class="form-group has-error">
                          <label for="setEstoque">
                              Tipo Pedido no Orçamento <span class="text-danger font-weight-bold">*</span>
                          </label>
                          <div class="input-group">
                            <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                              <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required <?= ($method == "view") ? 'disabled' : '' ?>>
                              <div class="input-group-append">
                                <button type="button" class="btn btn-default" onclick="getEstoque()">
                                  <i class="fa fa-search"></i>
                                </button>
                              </div>
                          </div>
                              <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                      </div>
                      <div class="col-sm-3">
                        <div class="form-group has-error">
                          <label for="setEstoque">
                              Grupo de Usuário (Permissões) <span class="text-danger font-weight-bold">*</span>
                          </label>
                          <div class="input-group">
                            <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                              <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required <?= ($method == "view") ? 'disabled' : '' ?>>
                              <div class="input-group-append">
                                <button type="button" class="btn btn-default" onclick="getEstoque()">
                                  <i class="fa fa-search"></i>
                                </button>
                              </div>
                          </div>
                              <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                      </div>
                      <div class="col-sm-2">
                        <div class="form-group has-error">
                          <label for="setEstoque">
                              Departamento <span class="text-danger font-weight-bold">*</span>
                          </label>
                          <div class="input-group">
                            <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                              <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required <?= ($method == "view") ? 'disabled' : '' ?>>
                              <div class="input-group-append">
                                <button type="button" class="btn btn-default" onclick="getEstoque()">
                                  <i class="fa fa-search"></i>
                                </button>
                              </div>
                          </div>
                              <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-12">
                        <div class="form-group">
                          <label for="">Observação <span class="text-danger font-weight-bold">*</span> <small>(Mínimo de 200 caracteres)</small></label>
                          <textarea id="" name="" class="form-control" rows="4" placeholder="" minlength="200" required <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
                          <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                      </div>  
                    </div>
                    <div class="row">
                      <div class="col-sm-2">
                          <div class="form-group has-error">
                            <label for="setEstoque">
                                Cliente Vinculado <span class="text-danger font-weight-bold">*</span>
                            </label>
                            <div class="input-group">
                              <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                                <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <div class="input-group-append">
                                  <button type="button" class="btn btn-default" onclick="getEstoque()">
                                    <i class="fa fa-search"></i>
                                  </button>
                                </div>
                            </div>
                                <div class="invalid-feedback">Por favor preencha o campo!</div>
                          </div>
                        </div>
                      </div>  
                  </div>

                  <div class="tab-pane" id="tab_3">
                   <div class="row">
                      <div class="col-sm-4">
                        <label for="email">Função <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <label for="">C.T.P.S. <span class="text-danger font-weight-bold">*</span></label>
                        <div class="card">
                          <div class="card-body">
                            <div class="row">
                              <div class="col-sm-8">
                                <label for="email">Número <span class="text-danger font-weight-bold">*</span></label>
                                <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                              </div>
                              <div class="col-sm-4">
                                <label for="email">Série <span class="text-danger font-weight-bold">*</span></label>
                                <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div class="col-sm-8">
                        <label for="">Dados Bancários <span class="text-danger font-weight-bold">*</span></label>
                        <div class="card">
                          <div class="card-body">
                            <div class="row">
                              <div class="col-sm-4">
                                <label for="email">Banco <span class="text-danger font-weight-bold">*</span></label>
                                <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                              </div>
                              <div class="col-sm-4">
                                <label for="email">Agência <span class="text-danger font-weight-bold">*</span></label>
                                <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                              </div>
                              <div class="col-sm-4">
                                <label for="email">Conta Corrente <span class="text-danger font-weight-bold">*</span></label>
                                <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-12">
                                <label for="email">Titular <span class="text-danger font-weight-bold">*</span></label>
                                <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-4">
                        <label for="email">Nº do Registro <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <div class="row">
                          <div class="col-sm-6">
                            <label for="email">Remuneração(1) (R$) <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          </div>
                          <div class="col-sm-6">
                            <label for="email">Remuneração(2) (R$) <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          </div>
                        </div>
                        <div class="col-sm-12">&nbsp;</div>
                        <div class="col-sm-12">&nbsp;</div>
                        <div class="col-sm-12">&nbsp;</div>
                        <div class="row">
                          <div class="col-sm-6">
                            <label for="email">Data de Contratação <span class="text-danger font-weight-bold">*</span></label>
                            <input type="date" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          </div>
                          <div class="col-sm-6">
                            <label for="email">Data de Demissão <span class="text-danger font-weight-bold">*</span></label>
                            <input type="date" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          </div>
                        </div>  
                      </div>
                      <div class="col-sm-8">
                        <label for="">Ultima Alteração Salarial <span class="text-danger font-weight-bold">*</span></label>
                        <div class="card">
                          <div class="card-body">
                            <div class="row">
                              <div class="col-sm-6">
                                <label for="email">Valor (R$) <span class="text-danger font-weight-bold">*</span></label>
                                <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                              </div>
                              <div class="col-sm-6">
                                <label for="email">Data <span class="text-danger font-weight-bold">*</span></label>
                                <input type="date" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                              </div>
                            </div>
                          </div>
                        </div>
                        <div class="row">  
                          <div class="col-sm-12">
                            <label for="">Ultima Férias <span class="text-danger font-weight-bold">*</span></label>
                            <div class="card">
                              <div class="card-body">
                                <div class="row">
                                  <div class="col-sm-6">
                                    <label for="">Inicio <span class="text-danger font-weight-bold">*</span></label>
                                    <input type="date" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                  </div>
                                  <div class="col-sm-6">
                                    <label for="">Fim <span class="text-danger font-weight-bold">*</span></label>
                                    <input type="date" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>  
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-12">
                        <div class="form-group">
                          <label for="descricao">Observações de Contratação <span class="text-danger font-weight-bold">*</span> <small>(Mínimo de 200 caracteres)</small></label>
                          <textarea id="descricao" name="descricao" class="form-control" rows="4" placeholder="" minlength="200" required <?= ($method == "view") ? 'disabled' : '' ?>><?= (isset($produto)) ? $produto->descricao_ecommerce : '' ?></textarea>
                          <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                      </div>  
                    </div>
                    <div class="row">
                      <div class="col-sm-2">
                        <div class="form-group has-error">
                          <label for="setEstoque">Supervisor <span class="text-danger font-weight-bold">*</span></label>
                            <div class="input-group">
                              <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                                <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <div class="input-group-append">
                                  <button type="button" class="btn btn-default" onclick="getEstoque()">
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
                        <div class="form-check">
                          <input class="form-check-input" id="comissionado" type="checkbox" name="tipo" value="S" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label class="form-check-label" for="comissionado">Supervisor/Gestor de Equipe</label>
                        </div>
                      </div>
                    </div>
                    <div class="col-sm-12">&nbsp;</div>
                    <div class="col-sm-12">&nbsp;</div>
                    <div class="row">
                      <div class="col-sm-12">
                        <label for="">Colaboradores Supervisionados: <span class="text-danger font-weight-bold">*</span></label>
                        <div class="card">
                          <div class="card-body">
                            <table id="datatable" class="table table-striped" style="cursor:pointer">
                              <thead>
                                <tr>
                                  <th>Código</th>
                                  <th>Nome</th>
                                  <th>Apelido</th>
                                </tr>
                              </thead>
                            </table>
                          </div>
                        </div> 
                      </div> 
                    </div>  
                  </div>

                  <div class="tab-pane" id="tab_4">
                    <div class="row">
                      <div class="col-sm-12">
                        <label for="endereco">Vendedores/Indicações Associados a este Vendedor/Indicação <span class="text-danger font-weight-bold">*</span></label>
                        <div class="card">
                          <div class="card-body">
                            <table id="datatable" class="table table-striped" style="cursor:pointer">
                              <thead>
                                <tr>
                                  <th>Item</th>
                                  <th>Código</th>
                                  <th>Nome</th>
                                </tr>
                              </thead>
                            </table>
                          </div>
                        </div>    
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-1">
                        <label for="email">Item <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                      <div class="col-sm-2">
                        <div class="form-group has-error">
                          <label for="setEstoque">Vendedor/Indicação <span class="text-danger font-weight-bold">*</span></label>
                            <div class="input-group">
                              <input type="hidden" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>">
                                <input type="search" class="form-control" id="setEstoque" name="setEstoque" placeholder="" value="<?= (isset($venda)) ? $venda->setEstoque : '' ?>" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <div class="input-group-append">
                                  <button type="button" class="btn btn-default" onclick="getEstoque()">
                                    <i class="fa fa-search"></i>
                                  </button>
                                </div>
                            </div>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                      </div>
                    </div>  
                  </div>

                  <div class="tab-pane" id="tab_5">
                    <div class="row">
                      <div class="col-sm-6">
                        <div class="form-group">
                          <label for="email">Endereço eletrônico (e-mail) <span class="text-danger font-weight-bold">*</span></label>
                          <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                      <div class="col-sm-6">
                        <div class="form-group">
                          <label for="">Nome para Exibição <span class="text-danger font-weight-bold"></span></label>
                          <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-12">
                        <div class="form-group">
                          <label for="">Assinatura <span class="text-danger font-weight-bold"></span> <small></small></label>
                          <textarea id="" name="" class="form-control" rows="4" placeholder="" minlength="200" required <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
                          <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                      </div>
                      <div class="col-sm-12">
                        <div class="form-group">
                          <div class="form-check">
                            <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                            <label class="form-check-label" for="acesso">Requer Autenticação</label>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-7">
                        <div class="form-group">
                          <label for="">Endereço do Servidor de Saída(SMTP) <span class="text-danger font-weight-bold"></span></label>
                          <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                      <div class="col-sm-1">
                        <div class="form-group">
                          <label for="">Porta <span class="text-danger font-weight-bold"></span></label>
                          <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                      <div class="col-sm-2">
                        <div class="form-group">
                          <label for="">Usuário <span class="text-danger font-weight-bold"></span></label>
                          <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                      <div class="col-sm-2">
                        <div class="form-group">
                          <label for="">Senha <span class="text-danger font-weight-bold"></span></label>
                          <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-6">
                        <label for="">Tipo de Configuração para Envio <span class="text-danger font-weight-bold">*</span></label>
                        <div class="card">
                          <div class="card-body">
                            <div class="row">
                              <div class="col-sm-6">
                                <div class="form-group">
                                  <div class="form-check">
                                    <input class="form-check-input" id="acesso" type="radio" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <label class="form-check-label" for="acesso">HTML</label>
                                  </div>
                                </div>
                              </div>
                              <div class="col-sm-6">
                                <div class="form-group">
                                  <div class="form-check">
                                    <input class="form-check-input" id="acesso" type="radio" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <label class="form-check-label" for="acesso">Matricial</label>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="tab-pane" id="tab_6">
                    
                    <div class="row">
                      
                      <div class="col-12 col-sm-12">
                        <div class="card card-primary card-outline card-outline-tabs">
                          <div class="card-header p-0 border-bottom-0">
                            <ul class="nav nav-tabs" id="custom-tabs-four-tab" role="tablist">
                              <li class="nav-item">
                                <a class="nav-link active" id="custom-tabs-four-home-tab" data-toggle="pill" href="#tab_precode" role="tab" aria-controls="custom-tabs-four-home" aria-selected="true">Precode</a>
                              </li>
                              <li class="nav-item">
                                <a class="nav-link" id="custom-tabs-four-profile-tab" data-toggle="pill" href="#tab_mercos" role="tab" aria-controls="custom-tabs-four-profile" aria-selected="false">Mercos</a>
                              </li>
                              <li class="nav-item">
                                <a class="nav-link" id="custom-tabs-four-messages-tab" data-toggle="pill" href="#tab_virtuemart" role="tab" aria-controls="custom-tabs-four-messages" aria-selected="false">VirtueMart</a>
                              </li>
                              <li class="nav-item">
                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_wapstore" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Wapstore</a>
                              </li>
                              <li class="nav-item">
                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_skyhub" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Skyhub</a>
                              </li>
                              <li class="nav-item">
                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_integracommerce" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Integra Commerce</a>
                              </li>
                              <li class="nav-item">
                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_tray" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Tray</a>
                              </li>
                              <li class="nav-item">
                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_traycorp" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">TrayCorp</a>
                              </li>
                              <li class="nav-item">
                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_powerbi" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Power BI</a>
                              </li>
                            </ul>
                          </div>
                          <div class="card-body">
                            <div class="tab-content" id="custom-tabs-four-tabContent">
                              <div class="tab-pane fade show active" id="tab_precode" role="tabpanel" aria-labelledby="custom-tabs-four-home-tab">
                                <div class="row">
                                  <div class="col-sm-2">
                                    <div class="form-group">
                                      <label for="">Código Precode <span class="text-danger font-weight-bold"></span></label>
                                      <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                  </div>
                                </div>
                                <div class="row">
                                  <div class="col-sm-2">
                                    <div class="form-group has-error">
                                      <label for="setEstoque">Vendedor/Indicação <span class="text-danger font-weight-bold">*</span></label>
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
                                  <div class="col-sm-12">
                                    <label for="">Filial <span class="text-danger font-weight-bold"></span></label>
                                    <div class="card">
                                      <div class="card-body">
                                        <div class="row">
                                          <div class="col-sm-4">
                                            <div class="form-group has-error">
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
                                        </div>
                                        <div class="row">
                                          <div class="col-sm-6">
                                            <div class="form-group">
                                              <div class="form-check">
                                                <input class="form-check-input" id="acesso" type="radio" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                <label class="form-check-label" for="acesso">Gerar Todas as Parcelas do Pedido</label>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div class="tab-pane fade" id="tab_mercos" role="tabpanel" aria-labelledby="custom-tabs-four-profile-tab">
                                <div class="row">
                                  <div class="col-sm-2">
                                    <div class="form-group">
                                      <label for="">Código Mercos <span class="text-danger font-weight-bold"></span></label>
                                    <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                  </div>
                                </div>
                                <div class="row">
                                  <div class="col-sm-12">
                                    <label for="">Setores de Estoque X Tipo Pedido: <span class="text-danger font-weight-bold">*</span></label>
                                    <div class="card">
                                      <div class="card-body">
                                        <table id="datatable" class="table table-striped" style="cursor:pointer">
                                          <thead>
                                            <tr>
                                              <th>Item</th>
                                              <th>Setor</th>
                                              <th>Descrição</th>
                                              <th>Tipo Pedido</th>
                                              <th>Descrição</th>
                                            </tr>
                                          </thead>
                                        </table>
                                      </div>
                                    </div> 
                                  </div> 
                                </div>
                                <div class="row">
                                    <div class="col-sm-1">
                                      <div class="form-group">
                                        <label for="">Item <span class="text-danger font-weight-bold"></span></label>
                                        <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                      </div>
                                    </div>
                                    <div class="col-sm-5">
                                      <div class="form-group has-error">
                                          <label for="setEstoque">Setor de Estoque <span class="text-danger font-weight-bold">*</span></label>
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
                                    <div class="col-sm-6">
                                      <div class="form-group has-error">
                                          <label for="setEstoque">Tipo de Pedido <span class="text-danger font-weight-bold">*</span></label>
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
                              </div>
                              <div class="tab-pane fade" id="tab_virtuemart" role="tabpanel" aria-labelledby="custom-tabs-four-messages-tab">
                                <div class="row">
                                  <div class="col-sm-2">
                                    <div class="form-group">
                                      <label for="">Código VirtueMart <span class="text-danger font-weight-bold"></span></label>
                                      <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div class="tab-pane fade" id="tab_wapstore" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                <div class="row">
                                  <div class="col-sm-2">
                                    <div class="form-group">
                                      <label for="">Código WapStore <span class="text-danger font-weight-bold"></span></label>
                                      <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div class="tab-pane fade" id="tab_skyhub" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                <div class="row">
                                  <div class="col-sm-2">
                                    <div class="form-group">
                                      <label for="">Código Skyhub <span class="text-danger font-weight-bold"></span></label>
                                      <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                  </div>
                                </div>
                                <div class="row">
                                  <div class="col-sm-3">
                                    <div class="form-group has-error">
                                      <label for="setEstoque">Tipo de Recebimento/Pagamento <span class="text-danger font-weight-bold">*</span></label>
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
                                  <div class="col-sm-6">
                                    <div class="form-group">
                                      <div class="form-check">
                                        <input class="form-check-input" id="acesso" type="radio" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        <label class="form-check-label" for="acesso">Gerar Todas as Parcelas do Pedido</label>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div class="tab-pane fade" id="tab_integracommerce" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                <div class="row">
                                  <div class="col-sm-2">
                                    <div class="form-group">
                                      <label for="">Código Integra Commerce <span class="text-danger font-weight-bold"></span></label>
                                      <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div class="tab-pane fade" id="tab_tray" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                <div class="row">
                                  <div class="col-sm-2">
                                    <div class="form-group">
                                      <label for="">Código Tray <span class="text-danger font-weight-bold"></span></label>
                                      <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div class="tab-pane fade" id="tab_traycorp" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                <div class="row">
                                  <div class="col-sm-2">
                                    <div class="form-group">
                                      <label for="">Código TrayCorp <span class="text-danger font-weight-bold"></span></label>
                                      <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div class="tab-pane fade" id="tab_powerbi" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                <div class="row">
                                  <div class="col-sm-6">
                                    <div class="form-group">
                                      <div class="form-check">
                                        <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        <label class="form-check-label" for="acesso">Considerar Pedidos de Venda</label>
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
                  <div class="tab-pane" id="tab_7">

                    <div class="row">
                      <div class="col-sm-4">
                        <div class="form-group">
                          <label for="">Limite de Saldo Negativo <span class="text-danger font-weight-bold"></span></label>
                          <input type="text" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                    </div>
                    <div class="row">
                      <div class="col-sm-4">
                        <div class="form-group">
                          <label for="">Saldo Atual <span class="text-danger font-weight-bold"></span></label>
                          <input type="decimal" class="form-control" id="" name="" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                      </div>
                    </div>   
                  </div>

                  <div class="tab-pane" id="tab_8">

                    <ul id="modulo" class="list-group"></ul> 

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