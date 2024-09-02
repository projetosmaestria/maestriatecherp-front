<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
    <div class="content-header">
        <div class="container-fluid">
            <div class="row mb-2">
                <div class="col-sm-6">
                    <h1 class="m-0">Fornecedores</h1>
                </div><!-- /.col -->
                <div class="col-sm-6">
                    <ol class="breadcrumb float-sm-right">
                        <li class="breadcrumb-item"><a href="#">Home</a></li>
                        <li class="breadcrumb-item">Fornecedores</li>
                        <li class="breadcrumb-item active">Criar Fornecedores</li>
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
                                    <li class="nav-item"><a class="nav-link active" href="#tab_1" data-toggle="tab">Principais</a></li>
                                    <li class="nav-item"><a class="nav-link" href="#tab_2" data-toggle="tab">Endereços</a></li>
                                    <li class="nav-item"><a class="nav-link" href="#tab_3" data-toggle="tab">Outros Dados</a></li>
                                    <li class="nav-item"><a class="nav-link" href="#tab_4" data-toggle="tab">Bancárias</a></li>
                                    <li class="nav-item"><a class="nav-link" href="#tab_5" data-toggle="tab">Anexos</a></li>
                                    <li class="nav-item"><a class="nav-link" href="#tab_6" data-toggle="tab">CT-e</a></li>
                                    <li class="nav-item"><a class="nav-link" href="#tab_7" data-toggle="tab">Integrações</a></li>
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
                                                    <label for="fis_jur">Pessoa <span class="text-danger font-weight-bold"></span></label>
                                                    <select id="fis_jur" name="fis_jur" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        <option value="">Selecione</option>
                                                        <option value="F">FÍSICA</option>
                                                        <option value="J">JURÍDICA</option>
                                                    </select>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="regime_tribut">Regime Tributário <span class="text-danger font-weight-bold">*</span></label>
                                                    <select id="regime_tribut" name="regime_tribut" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        <option value="">Selecione</option>
                                                        <option value="N">NORMAL</option>
                                                        <option value="S">SIMPLES NACIONAL</option>
                                                        <option value="SE">SIMPLES (EXCESSO DE SUBLIMITE)</option>
                                                    </select>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="ativ_empr">Atividade da Empresa <span class="text-danger font-weight-bold">*</span></label>
                                                    <select id="ativ_empr" name="ativ_empr" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        <option value="">Selecione</option>
                                                        <option value="D">DISTRIBUIDORA</option>
                                                        <option value="I">INDÚSTRIA</option>
                                                        <option value="O">O.N.G</option>
                                                        <option value="M">ÓRGÃO PÚBLICO MUNICIPAL</option>
                                                        <option value="E">ÓRGÃO PÚBLICO ESTADUAL</option>
                                                        <option value="F">ÓRGÃO PÚBLICO FEDERAL</option>
                                                        <option value="P">PRESTADORA DE SERVIÇOS</option>
                                                        <option value="R">REVENDEDORA</option>
                                                        <option value="U">OUTRO</option>
                                                    </select>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="row">
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <div class="form-check">
                                                        <input class="form-check-input" id="contrib" type="checkbox" name="contrib" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        <label class="form-check-label" for="contrib">Contribuinte do ICMS?</label>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <div class="form-check">
                                                        <input class="form-check-input" id="para_consumo" type="checkbox" name="para_consumo" value="S" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        <label class="form-check-label" for="para_consumo">Fornece produtos para consumo final?</label>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="row">
                                            <div class="col-sm-4">
                                                <label for="cnpj">C.N.P.J. <span class="text-danger font-weight-bold">*</span></label>
                                                        <input type="text" class="form-control" id="cnpj" name="cnpj" value="" onblur="checkCNPJ(this.value)" required data-inputmask='"mask": "99.999.999/9999-99"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="inscricao">Inscrição Estadual <span class="text-danger font-weight-bold">*</span></label>
                                                    <input type="text" class="form-control" id="inscricao" name="inscricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="suframa">Suframa <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="suframa" name="suframa" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="row">
                                            <div class="col-sm-12">
                                                <div class="form-group">
                                                    <label for="razao_social">Razão Social <span class="text-danger font-weight-bold">*</span></label>
                                                    <input type="text" class="form-control" id="razao_social" name="razao_social" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="row">
                                            <div class="col-sm-10">
                                                <div class="form-group">
                                                        <label for="nome_fantasia">Nome Fantasia <span class="text-danger font-weight-bold">*</span></label>
                                                        <input type="text" class="form-control" id="nome_fantasia" name="nome_fantasia" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-2">
                                                <div class="form-group">
                                                    <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                                                    <input type="text" class="form-control" id="telefone" name="telefone" value=" " required data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                        
                                    </div>

                                    <div class="tab-pane" id="tab_2">
                                        <div class="row">
                                            <div class="col-sm-12">
                                                <div class="form-group">
                                                    <label for="">Correio Eletrônico (E-Mail) <span class="text-danger font-weight-bold">*</span></label>
                                                    <input type="text" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="row">
                                            <div class="col-sm-2">
                                                <div class="form-group">
                                                    <label for="cep">C.E.P. <span class="text-danger font-weight-bold">*</span></label>
                                                    <input type="text" class="form-control" id="cep" name="cep" value="" onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-10">
                                                <div class="form-group">
                                                    <label for="logradouro">Logradouro <span class="text-danger font-weight-bold">*</span></label>
                                                    <input type="text" class="form-control" id="logradouro" name="logradouro" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="row">
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="numero">Número <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="numero" name="numero" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="complemento">Complemento</label>
                                                    <input type="text" class="form-control" id="complemento" name="complemento" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                                                    <input type="text" class="form-control" id="bairro" name="bairro" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="row">
                                            <div class="col-sm-10">
                                                <div class="form-group">
                                                    <label for="cidade">Localidade <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="cidade" name="cidade" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-2">
                                                <div class="form-group">
                                                    <label for="estado">Estado <span class="text-danger font-weight-bold"></span></label>
                                                    <select id="estado" name="estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        <option value="">Selecione</option>
                                                        <?php foreach($estados as $sigla => $nome): ?> 
                                                            <option value="<?= $sigla ?>"><?= $nome ?></option>
                                                        <?php endforeach ?>
                                                    </select>
                                                </div>
                                            </div> 
                                        </div>
                                        <div class="row">
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="pais">País <span class="text-danger font-weight-bold"></span></label>
                                                    <select id="pais" name="pais" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        <option value="">Selecione</option>
                                                        <option value="1058" selected>BRASIL</option>
                                                    </select>
                                                </div>
                                            </div>
                                            <div class="col-sm-2">
                                                <div class="form-group">
                                                    <label for="cod_cidade_ibge">Código IBGE <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="cod_cidade_ibge" name="cod_cidade_ibge" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="row">
                                            <div class="col-sm-8">
                                                <div class="form-group">
                                                    <label for="">Site <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="" name="" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div> 
                                    </div>

                                    <div class="tab-pane" id="tab_3">
                                    


                                    </div> 

                                    <div class="tab-pane" id="tab_4">
                                        
                                        <div class="row">
                                            <div class="col-sm-2">
                                                <label for="">Banco <span class="text-danger font-weight-bold"></span></label>
                                                <div class="input-group">
                                                        <input type="text" class="form-control" id="" name="" placeholder="" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        <div class="input-group-append">
                                                                <button type="submit" class="btn btn-default">
                                                                        <i class="fa fa-search"></i>
                                                                </button>
                                                        </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-2"></div>
                                            <div class="col-sm-2">
                                                <div class="form-group">
                                                    <label for="">Agência <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="" name="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label for="">Conta <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="" name="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="row">
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label for="">Titular <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="" name="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>

                                    </div>

                                    <div class="tab-pane" id="tab_5">
                                        
                                        <div class="row">
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="">Informe a descrição do anexo <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="" name="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="">Local do Documento <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="" name="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="apelido">Tipo de Arquivo <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="file" class="form-control" id="apelido" name="apelido" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>

                                    </div>

                                    <div class="tab-pane" id="tab_6">
                                        <div class="row">
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label for="">Termo de Autorização de Fretamento - TAF<span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="" name="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label for="">Número do Registro Estadual <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="" name="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="tab-pane" id="tab_7">

                                        <div class="row">
                                            
                                            <div class="col-12 col-sm-12">
                                                <div class="card card-primary card-outline card-outline-tabs">
                                                    <div class="card-header p-0 border-bottom-0">
                                                        <ul class="nav nav-tabs" id="custom-tabs-four-tab" role="tablist">
                                                            <li class="nav-item">
                                                                <a class="nav-link active" id="custom-tabs-four-home-tab" data-toggle="pill" href="#tab_precode" role="tab" aria-controls="custom-tabs-four-home" aria-selected="true">Precode</a>
                                                            </li>
                                                            <li class="nav-item">
                                                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_tray" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Tray</a>
                                                            </li>
                                                            <li class="nav-item">
                                                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_mktinter" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Marketplaca/Intermediário</a>
                                                            </li>
                                                            <li class="nav-item">
                                                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_dropship" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Dropship</a>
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
                                                                            <input type="text" class="form-control" id="" name="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-8">
                                                                        <label for="">Impressão de Etiquetas <span class="text-danger font-weight-bold"></span></label>
                                                                        <div class="card">
                                                                            <div class="card-body">
                                                                                <div class="row">
                                                                                    <div class="col-sm-4">
                                                                                        <div class="form-group">
                                                                                            <div class="form-check">
                                                                                                <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                                                <label class="form-check-label" for="acesso">NÃO IMPRIMIR</label>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                    <div class="col-sm-4">
                                                                                        <div class="form-group">
                                                                                            <div class="form-check">
                                                                                                <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                                                <label class="form-check-label" for="acesso">TÉRMICA</label>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                    <div class="col-sm-4">
                                                                                        <div class="form-group">
                                                                                            <div class="form-check">
                                                                                                <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                                                <label class="form-check-label" for="acesso">PDF/PADRÃO</label>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            
                                                            <div class="tab-pane fade" id="tab_tray" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                                                <div class="row">
                                                                    <div class="col-sm-2">
                                                                        <div class="form-group">
                                                                            <label for="">Código Tray <span class="text-danger font-weight-bold"></span></label>
                                                                            <input type="text" class="form-control" id="" name="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div class="tab-pane fade" id="tab_mktinter" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                                                <div class="row">
                                                                    <div class="col-sm-12">
                                                                        <label for="">Vínculo dos Martketplaces/Intermediários <span class="text-danger font-weight-bold"></span></label>
                                                                        <div class="card">
                                                                            <div class="card-body">
                                                                                <table id="datatable" class="table table-striped" style="cursor:pointer">
                                                                                    <thead>
                                                                                        <tr>
                                                                                            <th>Item</th>
                                                                                            <th>Marketplace</th>
                                                                                            <th>Marketplac/Intermediário ID</th>
                                                                                            <th>Filial</th>
                                                                                            <th>Centro Custo</th>
                                                                                            <th>Descrição</th>
                                                                                        </tr>
                                                                                    </thead>
                                                                                </table>
                                                                            </div>
                                                                        </div> 
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div class="tab-pane fade" id="tab_dropship" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                                                <div class="row">
                                                                    <div class="col-sm-2">
                                                                        <div class="form-group has-error">
                                                                            <label for="">Setor <span class="text-danger font-weight-bold"></span></label>
                                                                                <div class="input-group">
                                                                                    <input type="hidden" name="" value="">
                                                                                        <input type="search" class="form-control" id="" name="" placeholder="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                                        <div class="input-group-append">
                                                                                            <button type="button" class="btn btn-default" onclick="">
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
                                                                        <label for="">Pedido de Compra <span class="text-danger font-weight-bold"></span></label>
                                                                        <div class="card">
                                                                            <div class="card-body">
                                                                                <div class="col-sm-2">
                                                                                    <div class="form-group has-error">
                                                                                        <label for="">Forma de Pagamento <span class="text-danger font-weight-bold"></span></label>
                                                                                            <div class="input-group">
                                                                                                <input type="hidden" name="" value="">
                                                                                                    <input type="search" class="form-control" id="" name="" placeholder="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                                                    <div class="input-group-append">
                                                                                                        <button type="button" class="btn btn-default" onclick="">
                                                                                                            <i class="fa fa-search"></i>
                                                                                                        </button>
                                                                                                    </div>
                                                                                            </div>
                                                                                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                                                                                    </div>
                                                                                </div>
                                                                                <div class="col-sm-2">
                                                                                    <div class="form-group has-error">
                                                                                        <label for="">Tipo de Pagamento<span class="text-danger font-weight-bold"></span></label>
                                                                                            <div class="input-group">
                                                                                                <input type="hidden" name="" value="">
                                                                                                    <input type="search" class="form-control" id="" name="" placeholder="" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                                                                    <div class="input-group-append">
                                                                                                        <button type="button" class="btn btn-default" onclick="">
                                                                                                            <i class="fa fa-search"></i>
                                                                                                        </button>
                                                                                                    </div>
                                                                                            </div>
                                                                                            <div class="invalid-feedback">Por favor preencha o campo!</div>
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
    <script>

        


    </script>
<?= $this->endSection() ?>