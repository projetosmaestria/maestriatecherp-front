<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Veículos</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Veículos</li>
                    <li class="breadcrumb-item active"><?= ($method == "create") ? 'Criar Veículos' : 'Editar Veículos' ?></li>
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
            <div class="col-md-12">
                <div class="card card-default">
                    <div class="card-header">
                        <h3 class="card-title"><?= ($method == "create_simple") ? 'Criando novo Veículos' : 'Editando Veículos' ?></h3>
                    </div>
                    <?php if ($method == "create" || $method == "edit"): ?>
                        <form id="form-prod-simple" method="post">
                        <?php endif ?>
                        <?php if ($method == "view" || $method == "edit"): ?>
                            <input type="hidden" name="id" id="id" value="<?= $id ?>">
                        <?php endif ?>
                        <div class="card-body">
                            <div class="row">
                                <!-- Cliente -->
                                <div class="col-sm-6">
                                    <div class="form-group has-error">
                                        <label for="cliente">Cliente <span class="text-danger font-weight-bold">*</span></label>
                                        <div class="row">
                                            <div class="col-sm-2" hidden>
                                                <div class="input-group">
                                                    <input type="text" id="cliente_id" class="form-control" name="cliente_id" value="<?= (isset($venda->cliente)) ? $venda->cliente->codigo : '' ?>" required>
                                                    <div id="cliente_spin" class="input-group-append" style="display:none">
                                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-12">
                                                <div class="input-group">
                                                    <span class="form-control span_input" id="cliente" <?= ($method == "view") ? 'disabled' : '' ?>><?= (isset($venda->cliente)) ? $venda->cliente->nome : '' ?></span>
                                                    <div class="input-group-append">
                                                        <button type="button" id="cliente_btn" class="btn btn-default span_input">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <p id="cliente_p" class="text-danger"></p>
                                        <div class="invalid-feedback">Por favor preencha o campo!</div>
                                    </div>
                                </div>
                                <div class="col-sm-6">
                                    <div class="form-group has-error">
                                        <label for="transportadora">Transportadora</label>
                                        <div class="row">
                                            <div class="col-sm-2" hidden>
                                                <div class="input-group">
                                                    <input type="text" id="transportadora_id" class="form-control" name="transportadora_id" value="<?= (isset($venda->transportadora)) ? $venda->transportadora->codigo : '' ?>">
                                                    <div id="transportadora_spin" class="input-group-append" style="display:none">
                                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-12">
                                                <div class="input-group">
                                                    <span class="form-control span_input" id="transportadora" <?= ($method == "view") ? 'disabled' : '' ?>><?= (isset($venda->transportadora)) ? $venda->transportadora->nome : '' ?></span>
                                                    <div class="input-group-append">
                                                        <button type="button" id="transportadora_btn" class="btn btn-default span_input">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <p id="transportadora_p" class="text-danger"></p>
                                        <div class="invalid-feedback">Por favor preencha o campo!</div>
                                    </div>
                                </div>
                            </div>
                            <div class="row">
                                <div class="col-sm-4">
                                    <div class="form-group has-error">
                                        <label for="marca">Marca <span class="text-danger font-weight-bold">*</span></label>
                                        <div class="row">
                                            <div class="col-sm-2" hidden>
                                                <div class="input-group">
                                                    <input type="text" id="marca_id" class="form-control" name="marca_id" value="<?= (isset($venda->marca)) ? $venda->marca->codigo : '' ?>" required>
                                                    <div id="marca_spin" class="input-group-append" style="display:none">
                                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-12">
                                                <div class="input-group">
                                                    <span class="form-control span_input" id="marca" <?= ($method == "view") ? 'disabled' : '' ?>><?= (isset($venda->marca)) ? $venda->marca->descricao : '' ?></span>
                                                    <div class="input-group-append">
                                                        <button type="button" id="marca_veic_btn" class="btn btn-default span_input">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <p id="marca_p" class="text-danger"></p>
                                        <div class="invalid-feedback">Por favor preencha o campo!</div>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group has-error">
                                        <label for="modelo">Modelo <span class="text-danger font-weight-bold">*</span></label>
                                        <div class="row">
                                            <div class="col-sm-2" hidden>
                                                <div class="input-group">
                                                    <input type="text" id="modelo_id" class="form-control" name="modelo_id" value="<?= (isset($venda->modelo)) ? $venda->modelo->codigo : '' ?>" required>
                                                    <div id="modelo_spin" class="input-group-append" style="display:none">
                                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-12">
                                                <div class="input-group">
                                                    <span class="form-control span_input" id="modelo" <?= ($method == "view") ? 'disabled' : '' ?>><?= (isset($venda->modelo)) ? $venda->modelo->descricao : '' ?></span>
                                                    <div class="input-group-append">
                                                        <button type="button" id="modelo_veic_btn" class="btn btn-default span_input">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <p id="cliente_p" class="text-danger"></p>
                                        <div class="invalid-feedback">Por favor preencha o campo!</div>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group has-error">
                                        <label for="dispostivos">Dispositivo <span class="text-danger font-weight-bold">*</span></label>
                                        <div class="row">
                                            <div class="col-sm-2" hidden>
                                                <div class="input-group">
                                                    <input type="text" id="dispositivos_id" class="form-control" name="dispositivos_id" value="<?= (isset($venda->dispostivos)) ? $venda->dispostivos->codigo : '' ?>" required>
                                                    <div id="dispostivos_spin" class="input-group-append" style="display:none">
                                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-12">
                                                <div class="input-group">
                                                    <span class="form-control span_input" id="dispositivos" <?= ($method == "view") ? 'disabled' : '' ?>><?= (isset($venda->dispostivo)) ? $venda->dispostivo->descricao : '' ?></span>
                                                    <div class="input-group-append">
                                                        <button type="button" id="dispositivo_btn" class="btn btn-default span_input">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <p id="cliente_p" class="text-danger"></p>
                                        <div class="invalid-feedback">Por favor preencha o campo!</div>
                                    </div>
                                </div>
                            </div>
                            <div class="row">
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="ano">Ano</label>
                                        <input type="number" class="form-control" id="ano" name="ano" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="placa">Placa <span class="text-danger font-weight-bold">*</span></label>
                                        <input type="text" class="form-control" id="placa" name="placa" value="" data-inputmask="'mask': 'AAA-9A99'" placeholder="AAA-9A99" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="uf_placa">UF Placa <span class="text-danger font-weight-bold">*</span></label>
                                        <select id="uf_placa" name="uf_placa" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                            <option value="">Selecione</option>
                                            <?php foreach ($estados as $sigla => $nome): ?>
                                                <option value="<?= $sigla ?>"><?= $nome ?></option>
                                            <?php endforeach ?>
                                        </select>
                                    </div>
                                </div>
                            </div>
                            <div class="row">
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="combustivel">Combustível</label>
                                        <select class="form-control" id="combustivel" name="combustivel" <?= ($method == "view") ? 'disabled' : '' ?>>
                                            <option value="GASOLINA">Gasolina</option>
                                            <option value="ALCOOL">Etanol</option>
                                            <option value="DIESEL">Diesel</option>
                                            <option value="GNV">GNV (Gás Natural Veicular)</option>
                                            <option value="ELETRICO">Elétrico</option>
                                            <option value="HIBRIDO">Híbrido (Gasolina/Eletricidade)</option>
                                            <option value="FLEX">Flex (Gasolina/Etanol)</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="renavam">Renavam</label>
                                        <input type="text" class="form-control" id="renavam" name="renavam" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="tipo_proprietario">Tipo Proprietário</label>
                                        <select class="form-control" id="tipo_proprietario" name="tipo_proprietario" <?= ($method == "view") ? 'disabled' : '' ?>>
                                            <option value="0">TAC Agregado</option>
                                            <option value="1">TAC Independente</option>
                                            <option value="2">Outros</option>
                                            <option value="3">Próprio</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                            <div class="row">
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="frota">Frota</label>
                                        <input type="text" class="form-control" id="frota" name="frota" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="tara">Tara Veículo</label>
                                        <input type="number" step="0.01" class="form-control" id="tara" name="tara" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="peso">Peso Veículo (KG)</label>
                                        <input type="number" step="0.01" class="form-control" id="peso" name="peso" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                            </div>
                            <div class="row">
                                <div class="col-sm-4">
                                    <div class="form-group has-error">
                                        <label for="tipo_veiculo">Tipo de Veículo</label>
                                        <select class="form-control" id="tipo_veiculo" name="tipo_veiculo" <?= ($method == "view") ? 'disabled' : '' ?>></select>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="controle_revisao">Controle de Revisão</label>
                                        <select class="form-control" id="controle_revisao" name="controle_revisao" <?= ($method == "view") ? 'disabled' : '' ?>>
                                            <option value="QUILOMETROS">Quilometros (KM)</option>
                                            <option value="HORAS">Horas</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="colorBox">Cor do Veículo</label>
                                        <input type="color" class="form-control" id="colorBox" name="colorBox" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                            </div>
                            <div class="row">
                                <div class="col-sm-12">
                                    <div class="form-group">
                                        <label for="icc">Observações</label>
                                        <textarea name="observacoes" class="form-control" id="observacoes" <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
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
                    <!-- /.card-body -->
                    <div class="overlay d-none">
                        <i class="fas fa-2x fa-sync fa-spin"></i>
                    </div>
                </div>
                <!-- /.card -->
            </div>
        </div>
    </div>
    <!-- /.container-fluid -->
</div>
<!-- /.container -->

<!-- Modal Cliente -->
<div class="modal fade" id="modal-cliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Clientes</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-cliente" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Tipo</th>
                            <th>Nome</th>
                            <th>Documento</th>
                            <th>Telefone</th>
                            <th>Cidade</th>
                            <th>Ativo</th>
                            <th>Data Cadastro</th>
                            <th></th>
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

<!-- Alterar Cliente -->
<div class="modal fade" id="modal-edit_cliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Alteração de Clientes </h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="codigo">Código do Cliente</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="codigo" name="cliente_codigo" readonly>
                            </div>
                        </div>

                    </div>

                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_f" type="radio" name="cliente_tipo" value="F" required
                                    <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_f">Físico</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_j" type="radio" name="cliente_tipo" value="J" checked
                                    required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_j">Jurídico</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-2">&nbsp;</div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" type="radio" name="cliente_ativo" id="ativo" value="S">
                                <label class="form-check-label" for="ativo">Ativo</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" type="radio" name="cliente_ativo" id="inativo" value="N">
                                <label class="form-check-label" for="inativo">Inativo</label>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="doc">Documento <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="doc" name="cliente_doc" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="nome">Nome <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="nome" name="cliente_nome" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="apelido">Apelido</label>
                            <input type="text" class="form-control" id="apelido" name="cliente_apelido" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="telefone" name="cliente_telefone" value="" required
                                data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="email">E-Mail <span class="text-danger font-weight-bold">*</span></label>
                            <input type="email" class="form-control" id="email" name="cliente_email" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="rg">RG</label>
                            <input type="text" class="form-control" id="rg" name="cliente_rg" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cep">CEP <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cep" name="cliente_cep" value=""
                                onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"'
                                data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-6">
                        <div class="form-group">
                            <label for="logradouro">Logradouro <span
                                    class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="logradouro" name="cliente_endereco" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="numero">Número <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="numero" name="cliente_numero" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="complemento">Complemento</label>
                            <input type="text" class="form-control" id="complemento" name="cliente_complemento" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="bairro" name="cliente_bairro" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cidade" name="cliente_cidade" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                            <select id="estado" name="cliente_estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <option value="">Selecione</option>
                                <?php foreach ($estados as $sigla => $nome): ?>
                                    <option value="<?= $sigla ?>"><?= $nome ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                    </div>
                    <div class="col-sm-5" hidden>
                        <div class="form-group">
                            <label for="cidade">Código IBGE</label>
                            <input type="text" class="form-control" id="cod_cidade_ibge" name="cliente_codibge" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="submit" class="btn btn-primary" id="editClie_btn">Salvar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Transportadora -->
<div class="modal fade" id="modal-transportadora" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Transportadoras</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-transportadora" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Razão Social</th>
                            <th>Nome Fantasia</th>
                            <th>Pessoa</th>
                            <th>Consumo?</th>
                            <th>Contribuiente?</th>
                            <th>Ativo</th>
                            <th></th>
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

<!-- Alterar Transportador/Fornecedor -->
<div class="modal fade" id="modal-edit_forn" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Alteração de Fornecedor </h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-2" hidden>
                        <div class="form-group">
                            <label for="codigo">Código da Transportadora</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="codigo" name="fornecedor_codigo" readonly>
                            </div>
                        </div>

                    </div>

                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_f" type="radio" name="fornecedor_tipo" value="F" required
                                    <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_f">Físico</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_j" type="radio" name="fornecedor_tipo" value="J" checked
                                    required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_j">Jurídico</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-2">&nbsp;</div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" type="radio" name="fornecedor_ativo" id="ativo" value="S">
                                <label class="form-check-label" for="ativo">Ativo</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" type="radio" name="fornecedor_ativo" id="inativo" value="N">
                                <label class="form-check-label" for="inativo">Inativo</label>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cnpj">Documento <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cnpj" name="fornecedor_cnpj" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="razao_social">Razão Social <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="nome" name="fornecedor_razao_social" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="apelido">Nome Fantasia </label>
                            <input type="text" class="form-control" id="apelido" name="fornecedor_nome_fantasia" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="telefone" name="fornecedor_telefone" value="" required
                                data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="email">E-Mail <span class="text-danger font-weight-bold">*</span></label>
                            <input type="email" class="form-control" id="email" name="fornecedor_email" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="rg">Inscrição Esdual</label>
                            <input type="text" class="form-control" id="rg" name="fornecedor_inscricao" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cep">CEP <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cep" name="fornecedor_cep" value=""
                                onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"'
                                data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-6">
                        <div class="form-group">
                            <label for="logradouro">Logradouro <span
                                    class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="logradouro" name="fornecedor_endereco" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="numero">Número <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="numero" name="fornecedor_numero" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="complemento">Complemento</label>
                            <input type="text" class="form-control" id="complemento" name="fornecedor_complemento" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="bairro" name="fornecedor_bairro" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cidade" name="fornecedor_cidade" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                            <select id="estado" name="fornecedor_estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <option value="">Selecione</option>
                                <?php foreach ($estados as $sigla => $nome): ?>
                                    <option value="<?= $sigla ?>"><?= $nome ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                    </div>
                    <div class="col-sm-5" hidden>
                        <div class="form-group">
                            <label for="cidade">Código IBGE</label>
                            <input type="text" class="form-control" id="cod_cidade_ibge" name="fornecedor_codibge" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="submit" class="btn btn-primary" id="editForn_btn">Salvar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Marca Veículo -->
<div class="modal fade" id="modal-marca_veic" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Marcas de Veículos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-marca_veic" class="table" style="cursor:pointer">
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

<!-- Modal Modelo Veículo -->
<div class="modal fade" id="modal-modelo_veic" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Modelos de Veículos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-modelo_veic" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Descrição</th>
                            <th>Marca</th>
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

<!-- Modal Dispositivos -->
<div class="modal fade" id="modal-dispositivos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Dispositivos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-dispositivos" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>IMEI</th>
                            <th>ICC</th>
                            <th>Telefone</th>
                            <th>Data de Cadastro</th>
                            <th>Status</th>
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

<div class="modal fade" id="modal-msg-error" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title"></h5>
                <button type="button" class="close" data-bs-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-bs-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>
<?= $this->endSection() ?>