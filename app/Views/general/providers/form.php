<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
    span.form-control {
        display: table;
    }
</style>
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
                                    
                                    <!-- <li class="nav-item"><a class="nav-link" href="#tab_5" data-toggle="tab">Anexos</a></li> -->
                                    <li class="nav-item"><a class="nav-link" href="#tab_6" data-toggle="tab">CT-e</a></li>
                                    <!-- <li class="nav-item"><a class="nav-link" href="#tab_7" data-toggle="tab">Integrações</a></li> -->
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
                                            <div class="col-sm-3">
                                                <div class="form-group">
                                                    <label for="cod_cidade_ibge">Código IBGE do município <span class="text-danger font-weight-bold">*</span></label>
                                                    <input type="text" class="form-control" id="cod_cidade_ibge" name="cod_cidade_ibge" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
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
                                        <div class="row">
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="cnae">Atividade <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="cnae" name="cnae">
                                                        <span id="cnae-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="cnae-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="cliente_copia_id">Cliente de origem <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="cliente_copia_id" name="cliente_copia_id">
                                                        <span id="cliente_copia-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="cliente_copia-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="transportadora_id">Transportadora <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="transportadora_id" name="transportadora_id">
                                                        <span id="transportadora-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="transportadora-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="rede_grupo_id">Rede/Grupo <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="rede_grupo_id" name="rede_grupo_id">
                                                        <span id="rede_grupo-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="rede_grupo-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="centro_custo_id">Conta financeira <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="centro_custo_id" name="centro_custo_id">
                                                        <span id="centro_custo-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="centro_custo-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="depart_id">Centro de custo <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="depart_id" name="depart_id">
                                                        <span id="depart-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="depart-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="projeto_id">Projeto <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="projeto_id" name="projeto_id">
                                                        <span id="projeto-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="projeto-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-4">
                                                <div class="form-group">
                                                    <label for="atividade_id">Atividade <span class="text-danger font-weight-bold"></span></label>
                                                    <div class="input-group">
                                                        <input type="hidden" id="atividade_id" name="atividade_id">
                                                        <span id="atividade-texto" class="form-control"></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="atividade-buscar" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <div class="form-group">
                                            <label for="observacoes">Observações <span class="text-danger font-weight-bold"></span></label>
                                            <textarea id="observacoes" name="observacoes" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
                                        </div>
                                        <div class="form-group">
                                            <label for="observacoes2">Observações 2 <span class="text-danger font-weight-bold"></span></label>
                                            <textarea id="observacoes2" name="observacoes2" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
                                        </div>

                                        <div class="card">
                                            <div class="card-header">
                                                Compra automática
                                            </div> 
                                            <div class="card-body">
                                                <div class="row">
                                                    <div class="col-sm-4">
                                                        <div class="form-group">
                                                            <label for="email_compra_automatica">E-Mail <span class="text-danger font-weight-bold"></span></label>
                                                            <input type="text" id="email_compra_automatica" name="email_compra_automatica" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <div class="form-group">
                                                            <label for="forma_pgto_compra_automatica_id">Forma de pagamento <span class="text-danger font-weight-bold"></span></label>
                                                            <div class="input-group">
                                                                <input type="hidden" id="forma_pgto_compra_automatica_id" name="forma_pgto_compra_automatica_id">
                                                                <span id="forma_pgto_compra_automatica-texto" class="form-control"></span>
                                                                <div class="input-group-append">
                                                                    <button type="button" id="forma_pgto_compra_automatica-buscar" class="btn btn-default">
                                                                        <i class="fa fa-search"></i>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <div class="form-group">
                                                            <label for="tipo_pgto_compra_automatica_id">Tipo de pagamento <span class="text-danger font-weight-bold"></span></label>
                                                            <div class="input-group">
                                                                <input type="hidden" id="tipo_pgto_compra_automatica_id" name="tipo_pgto_compra_automatica_id">
                                                                <span id="tipo_pgto_compra_automatica-texto" class="form-control"></span>
                                                                <div class="input-group-append">
                                                                    <button type="button" id="tipo_pgto_compra_automatica-buscar" class="btn btn-default">
                                                                        <i class="fa fa-search"></i>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-4">
                                                        <div class="form-group">
                                                            <label for="prev_entrega_compra_automatica">Previsão de entrega (dias) <span class="text-danger font-weight-bold"></span></label>
                                                            <input type="number" id="prev_entrega_compra_automatica" name="prev_entrega_compra_automatica" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>>
                                                        </div>
                                                    </div>
                                                </div> 
                                            </div> 
                                        </div> 

                                        
                                        <div class="card">
                                            <div class="card-header">
                                                Prazos de entrega por estado
                                            </div> 
                                            <div class="card-body">
                                                <table class="table table-bordered table-striped mb-2">
                                                    <thead>
                                                        <tr>
                                                            <th>Estado</th>
                                                            <th>Localidade</th>
                                                            <th>Previsão de entrega (dias)</th>
                                                            <th></th>
                                                        </tr>
                                                    </thead>
                                                    <tbody id="prazo_estado_tb"></tbody>
                                                    <tfooter>
                                                        <tr>
                                                            <td>
                                                                <select id="prazo_estado_uf" class="form-control prazo_estado_tf">
                                                                    <option value="">Selecione</option>
                                                                    <option>AL</option>
                                                                    <option>AC</option>
                                                                    <option>AM</option>
                                                                    <option>AP</option>
                                                                    <option>BA</option>
                                                                    <option>CE</option>
                                                                    <option>DF</option>
                                                                    <option>ES</option>
                                                                    <option>GO</option>
                                                                    <option>MA</option>
                                                                    <option>MG</option>
                                                                    <option>MT</option>
                                                                    <option>MS</option>
                                                                    <option>PA</option>
                                                                    <option>PB</option>
                                                                    <option>PE</option>
                                                                    <option>PI</option>
                                                                    <option>PR</option>
                                                                    <option>RJ</option>
                                                                    <option>RN</option>
                                                                    <option>RO</option>
                                                                    <option>RR</option>
                                                                    <option>RS</option>
                                                                    <option>SC</option>
                                                                    <option>SE</option>
                                                                    <option>SP</option>
                                                                    <option>TO</option>
                                                                </select>
                                                            </td>
                                                            <td>
                                                                <select id="prazo_estado_local" class="form-control prazo_estado_tf">
                                                                    <option>Capital</option>
                                                                    <option>Interior</option>
                                                                </select>
                                                            </td>
                                                            <td>
                                                                <input type="number" id="prazo_estado_dias" class="form-control prazo_estado_tf">
                                                            </td>
                                                            <td>
                                                                <button type="button" id="prazo_estado_btn" class="btn btn-success prazo_estado_tf"><i class="fa fa-plus"></i></button>
                                                            </td>
                                                        </tr>
                                                    </tfooter>
                                                </table>
                                            </div> 
                                        </div> 
                                    </div> 

                                    <div class="tab-pane" id="tab_4">
                                        
                                        <div class="row">
                                            <div class="col-sm-6">
                                                <label for="banco">Banco <span class="text-danger font-weight-bold"></span></label>
                                                <div class="input-group">
                                                    <input type="hidden" id="banco" name="banco">
                                                    <span id="banco-texto" class="form-control"></span>
                                                    <div class="input-group-append">
                                                        <button type="button" id="banco-buscar" class="btn btn-default">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-3">
                                                <div class="form-group">
                                                    <label for="agencia">Agência <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="agencia" name="agencia" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-3">
                                                <div class="form-group">
                                                    <label for="conta">Conta <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="conta" name="conta" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="row">
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label for="titular">Titular <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="titular" name="titular" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label for="chave_pix">Chave PIX <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="chave_pix" name="chave_pix" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
<!-- 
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
                                                        -->
                                    <div class="tab-pane" id="tab_6">
                                        <div class="row">
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label for="taf">Termo de Autorização de Fretamento - TAF<span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="taf" name="taf" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                            <div class="col-sm-6">
                                                <div class="form-group">
                                                    <label for="regestadual">Número do Registro Estadual <span class="text-danger font-weight-bold"></span></label>
                                                    <input type="text" class="form-control" id="regestadual" name="regestadual" value=""    <?= ($method == "view") ? 'disabled' : '' ?>>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- <div class="tab-pane" id="tab_7">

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
                                                            <li class="nav-item">
                                                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_mercos" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Mercos</a>
                                                            </li>
                                                            <li class="nav-item">
                                                                <a class="nav-link" id="custom-tabs-four-settings-tab" data-toggle="pill" href="#tab_banco_brasil" role="tab" aria-controls="custom-tabs-four-settings" aria-selected="false">Banco do Brasil</a>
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
                                                                        <label>Vínculo dos Martketplaces/Intermediários <span class="text-danger font-weight-bold"></span></label>
                                                                        
                                                                        <table class="table table-sm table-bordered table-striped">
                                                                            <thead>
                                                                                <tr>
                                                                                    <th>Marketplace</th>
                                                                                    <th>Marketplac/Intermediário ID</th>
                                                                                    <th></th>
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody id="marketplace_tb"></tbody>
                                                                            <tfooter>
                                                                                <tr>
                                                                                    <td>
                                                                                        <div class="form-group">
                                                                                            <div class="input-group">
                                                                                                <input type="hidden" id="marketplace_id" name="marketplace_id">
                                                                                                <span id="marketplace_id-texto" class="form-control"></span>
                                                                                                <div class="input-group-append">
                                                                                                    <button type="button" id="marketplace_id-buscar" class="btn btn-default">
                                                                                                        <i class="fa fa-search"></i>
                                                                                                    </button>
                                                                                                </div>
                                                                                            </div>
                                                                                        </div>
                                                                                    </td>
                                                                                    <td>
                                                                                        <div class="form-group">
                                                                                            <input type="text" id="marketplace" class="form-control">
                                                                                        </div>
                                                                                    </td>
                                                                                    <td>
                                                                                        <button type="button" id="marketplace-btn" class="btn btn-success prazo_estado_tf"><i class="fa fa-plus"></i></button>
                                                                                    </td>
                                                                                </tr>
                                                                            </tfooter>
                                                                        </table>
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
                                                            <div class="tab-pane fade" id="tab_mercos" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                                                <table class="table table-sm table-bordered table-striped">
                                                                    <thead>
                                                                        <tr>
                                                                            <th>Filial</th>
                                                                            <th>Código</th>
                                                                            <th>Transportadora</th>
                                                                            <th></th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody id="transportadora_mercos_filial_tb"></tbody>
                                                                    <tfooter>
                                                                        <tr>
                                                                            <td>
                                                                                <div class="form-group">
                                                                                    <div class="input-group">
                                                                                        <input type="hidden" id="transportadora_mercos_filial" name="transportadora_mercos_filial">
                                                                                        <span id="transportadora_mercos_filial-texto" class="form-control"></span>
                                                                                        <div class="input-group-append">
                                                                                            <button type="button" id="transportadora_mercos_filial-buscar" class="btn btn-default">
                                                                                                <i class="fa fa-search"></i>
                                                                                            </button>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>
                                                                            </td>
                                                                            <td>
                                                                                <div class="form-group">
                                                                                    <input type="number" id="transportadora_mercos_id" class="form-control">
                                                                                </div>
                                                                            </td>
                                                                            <td>
                                                                                <div class="form-group">
                                                                                    <input type="text" id="transportadora_mercos_descricao" class="form-control">
                                                                                </div>
                                                                            </td>
                                                                            <td>
                                                                                <button type="button" id="transportadora_mercos_filial-btn" class="btn btn-success prazo_estado_tf"><i class="fa fa-plus"></i></button>
                                                                            </td>
                                                                        </tr>
                                                                    </tfooter>
                                                                </table>
                                                                <div class="card">
                                                                    <div class="card-body">
                                                                        <div class="row">
                                                                            <div class="col-sm-5">
                                                                                
                                                                            </div>
                                                                            <div class="col-sm-2">
                                                                                
                                                                            </div>
                                                                            <div class="col-sm-5">
                                                                                
                                                                            </div>
                                                                        </div> 
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div class="tab-pane fade" id="tab_banco_brasil" role="tabpanel" aria-labelledby="custom-tabs-four-settings-tab">
                                                                <div class="row">
                                                                    <div class="col-sm-4">
                                                                        <div class="form-group has-error">
                                                                            <label for="">% Split</label>
                                                                            <input type="number" id="percentual_split" class="form-control">
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-4">
                                                                        <div class="form-group">
                                                                            <label for="tipo_pagamento_split_id">Tipo de pagamento</label>
                                                                            <div class="input-group">
                                                                                <input type="hidden" id="tipo_pagamento_split_id" name="tipo_pagamento_split_id">
                                                                                <span id="tipo_pagamento_split-texto" class="form-control"></span>
                                                                                <div class="input-group-append">
                                                                                    <button type="button" id="tipo_pagamento_split-buscar" class="btn btn-default">
                                                                                        <i class="fa fa-search"></i>
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-4">
                                                                        <div class="form-group">
                                                                            <label for="plano_financeiro_split_id">Plano financeiro</label>
                                                                            <div class="input-group">
                                                                                <input type="hidden" id="plano_financeiro_split_id" name="plano_financeiro_split_id">
                                                                                <span id="plano_financeiro_split-texto" class="form-control"></span>
                                                                                <div class="input-group-append">
                                                                                    <button type="button" id="plano_financeiro_split-buscar" class="btn btn-default">
                                                                                        <i class="fa fa-search"></i>
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-4">
                                                                        <div class="form-group">
                                                                            <label for="centro_custo_split_id">Centro de custo</label>
                                                                            <div class="input-group">
                                                                                <input type="hidden" id="centro_custo_split_id" name="centro_custo_split_id">
                                                                                <span id="centro_custo_split-texto" class="form-control"></span>
                                                                                <div class="input-group-append">
                                                                                    <button type="button" id="centro_custo_split-buscar" class="btn btn-default">
                                                                                        <i class="fa fa-search"></i>
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-12">
                                                                        <div class="form-group">
                                                                            <div class="form-check">
                                                                                <input class="form-check-input" id="projetoatividade_ct_receb_split" type="checkbox" name="projetoatividade_ct_receb_split" value="S" checked="">
                                                                                <label class="form-check-label" for="projetoatividade_ct_receb_split">Utilizar Projeto/Atividade da conta a receber</label>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-12">
                                                                        <label>Projeto/Atividade</label>
                                                                        <div class="card">
                                                                            <div class="card-body">
                                                                                <div class="row">
                                                                                    <div class="col-sm-6">
                                                                                        <div class="form-group">
                                                                                            <label for="projeto_split_id">Projeto</label>
                                                                                            <div class="input-group">
                                                                                                <input type="hidden" id="projeto_split_id" name="projeto_split_id">
                                                                                                <span id="projeto_split-texto" class="form-control"></span>
                                                                                                <div class="input-group-append">
                                                                                                    <button type="button" id="projeto_split-buscar" class="btn btn-default">
                                                                                                        <i class="fa fa-search"></i>
                                                                                                    </button>
                                                                                                </div>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                    <div class="col-sm-6">
                                                                                        <div class="form-group">
                                                                                            <label for="atividade_split_id">Atividade</label>
                                                                                            <div class="input-group">
                                                                                                <input type="hidden" id="atividade_split_id" name="atividade_split_id">
                                                                                                <span id="atividade_split-texto" class="form-control"></span>
                                                                                                <div class="input-group-append">
                                                                                                    <button type="button" id="atividade_split-buscar" class="btn btn-default">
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
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div> -->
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

    
    <!-- Modal Atividade -->
    <div class="modal fade" id="modal-listagem-cnae" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Atividades</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-cnae" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>CNAE</th>
                                <th>Nome</th>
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

    <!-- Modal Clientes -->
    <div class="modal fade" id="modal-listagem-cliente_copia_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Clientes</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-cliente_copia_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
                                <th>Documento</th>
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

    <!-- Modal Transportadora -->
    <div class="modal fade" id="modal-listagem-transportadora_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Transportadoras</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-transportadora_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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

    <!-- Modal Redes e Grupos -->
    <div class="modal fade" id="modal-listagem-rede_grupo_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Redes e grupos</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-rede_grupo_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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

    <!-- Modal Centros de custos -->
    <div class="modal fade" id="modal-listagem-depart_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Centros de custo</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-depart_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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

    <!-- Modal Contas financeiras -->
    <div class="modal fade" id="modal-listagem-centro_custo_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Contas financeiras</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-centro_custo_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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

    <!-- Projetos -->
    <div class="modal fade" id="modal-listagem-projeto_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Projetos</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-projeto_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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

    <!-- Projetos -->
    <div class="modal fade" id="modal-listagem-projeto_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Projetos</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-projeto_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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

    <!-- Projeto atividades -->
    <div class="modal fade" id="modal-listagem-atividade_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Atividades</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-atividade_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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

    <!-- Forma de pagamento -->
    <div class="modal fade" id="modal-listagem-forma_pgto_compra_automatica_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Formas de pagamento</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-forma_pgto_compra_automatica_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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

    <!-- Tipo de pagamento -->
    <div class="modal fade" id="modal-listagem-tipo_pgto_compra_automatica_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Tipos de pagamento</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-tipo_pgto_compra_automatica_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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


    
    <!-- Banco -->
    <div class="modal fade" id="modal-listagem-banco" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Bancos</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-banco" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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



    <!-- Integração - Banco do Brasil -->
    <!-- Marketplace -->
    <div class="modal fade" id="modal-listagem-marketplace_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Marketplace</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-marketplace_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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

    <!-- Filial -->
    <div class="modal fade" id="modal-listagem-transportadora_mercos_filial" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Filial</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-transportadora_mercos_filial" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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

    <!-- Tipo de pagamento -->
    <div class="modal fade" id="modal-listagem-tipo_pagamento_split_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Tipo de pagamento</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-tipo_pagamento_split_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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
    
    <!-- Plano financeiro -->
    <div class="modal fade" id="modal-listagem-plano_financeiro_split_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Plano financeiro</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-plano_financeiro_split_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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
    
    <!-- Centro de custo -->
    <div class="modal fade" id="modal-listagem-centro_custo_split_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Centro de custo</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-centro_custo_split_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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

    <!-- Projeto -->
    <div class="modal fade" id="modal-listagem-projeto_split_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Projeto</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-projeto_split_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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

    <!-- Atividade -->
    <div class="modal fade" id="modal-listagem-atividade_split_id" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-xl" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Atividade</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="modal-listagem-datatable-atividade_split_id" class="table" style="cursor:pointer">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Nome</th>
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


    <script>
        function TableItemRemove(id){
            if(confirm('Tem certeza que deseja remover este item?'))
                $('#'+id).remove()
        }
    </script>
<?= $this->endSection() ?>