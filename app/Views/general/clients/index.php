<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Clientes</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Clientes</li>
                    <li class="breadcrumb-item active">Listar Clientes</li>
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
                    <div class="card-header">
                        <div class="mb-7">
                            <div class="d-flex align-items-center justify-content-between flex-wrap">
                                <div class="d-flex align-items-center flex-wrap mr-1 mb-sm-1">
                                    <a href="<?= base_url('general/clients/create') ?>" class="btn btn-default mr-2">
                                        <i class="fas fa-plus"></i> Novo
                                    </a>
                                    <div class="btn-group">
                                        <button type="button" class="btn btn-default">Outras Opções</button>
                                        <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">
                                            <span class="sr-only">Toggle Dropdown</span>
                                        </button>
                                        <div class="dropdown-menu" role="menu">
                                            <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalColumns">Colunas</button>
                                            <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalDelete">Remover</button>
                                        </div>
                                    </div>
                                </div>
                                <div class="d-flex align-items-center buttons-grade">
                                    <button type="button" class="btn btn-default mr-2" data-toggle="modal" data-target="#modalFiltroList">
                                        <i class="fas fa-filter"></i> Filtro (F8)
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <!-- /.card-header -->
                    <div class="card-body">
                        <div class="datatable-container" id="datatable-list-client"></div>
                    </div>
                    <!-- /.card-body -->
                </div>
                <!-- /.card -->


                <div class="button-open"><i class="fa fa-chevron-up"></i></div>

                <div class="box">
                    <div class="button-close"><i class="fa fa-chevron-down"></i></div>

                    <div class="row">
                        <div class="col-sm-1">
                            <label>Código: </label>
                            <span id="box_codigo"></span>
                        </div>
                        <div class="col-sm-7">
                            <label>Nome: </label>
                            <span id="box_nome"></span>
                        </div>
                        <div class="col-sm-2">
                            <label id="box_tipo"></label>
                            <span id="box_doc"></span>
                        </div>
                        <div class="col-sm-2">
                            <label>Telefone: </label>
                            <span id="box_telefone"></span>
                        </div>
                    </div>


                    <div class="row">
                        <div class="col-sm-4">
                            <label>Endereço: </label>
                            <span id="box_endereco"></span>
                        </div>
                        <div class="col-sm-2">
                            <label>Número: </label>
                            <span id="box_numero"></span>
                        </div>
                        <div class="col-sm-2">
                            <label>Complemento: </label>
                            <span id="box_complemento"></span>
                        </div>
                    </div>

                    <div class="row">
                        <div class="col-sm-4">
                            <label>Bairro: </label>
                            <span id="box_bairro"></span>
                        </div>
                        <div class="col-sm-2">
                            <label>CEP: </label>
                            <span id="box_cep"></span>
                        </div>
                        <div class="col-sm-4">
                            <label>Cidade: </label>
                            <span id="box_cidade"></span>
                        </div>
                    </div>

                    <div class="row">
                        <div class="col-sm-4">
                            <label>Rede/Grupo: </label>
                            <span id="box_rede_grupo"></span>
                        </div>
                        <div class="col-sm-5">
                            <label>Vendedor: </label>
                            <span id="box_vendedor"></span>
                        </div>
                        <div class="col-sm-2">
                            <label>Data de cadastro: </label>
                            <span id="box_data_cadastro"></span>
                        </div>
                        <div class="col-sm-1">
                            <label>Ativo: </label>
                            <span id="box_ativo"></span>
                        </div>
                    </div>
                </div>

            </div>
            <!-- /.col -->
        </div>
        <!-- /.row -->
    </div>
    <!-- /.container-fluid -->
</div>
<!-- /.container -->

<script>
    window.userId = <?= json_encode(session('user_data')['id'] ?? null) ?>;
</script>

<!-- Modal Transformar Empresa -->
<div class="modal fade" id="modal-transfCliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Cadastro de Cliente para Empresa</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-1">
                        <div class="form-group">
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_f" type="radio" name="tipo" value="F" required disabled>                                    
                                <label class="form-check-label" for="tipo_f">Físico</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_j" type="radio" name="tipo" value="J" checked
                                    required disabled>
                                <label class="form-check-label" for="tipo_j">Jurídico</label>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="doc">Documento <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="doc" name="doc" value="" required disabled>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="nome">Nome <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="nome" name="nome" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="apelido">Apelido</label>
                            <input type="text" class="form-control" id="apelido" name="apelido" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="telefone" name="telefone" value="" required
                                data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="email">E-Mail <span class="text-danger font-weight-bold">*</span></label>
                            <input type="email" class="form-control" id="email" name="email" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="rg">RG</label>
                            <input type="text" class="form-control" id="rg" name="rg" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cep">CEP <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cep" name="cep" value=""
                                onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"'
                                data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-6">
                        <div class="form-group">
                            <label for="logradouro">Logradouro <span
                                    class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="logradouro" name="logradouro" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="numero">Número <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="numero" name="numero" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="complemento">Complemento</label>
                            <input type="text" class="form-control" id="complemento" name="complemento" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="bairro" name="bairro" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cidade" name="cidade" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                            <select id="estado" name="estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <option value="">Selecione</option>
                                <?php foreach ($estados as $sigla => $nome): ?>
                                    <option value="<?= $sigla ?>"><?= $nome ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="submit" class="btn btn-primary" id="transfclie_btn">Criar Cadastro</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->section('filters_content') ?>
<div class="row">
    <div class="form-group validated col-sm-12 col-lg-12">
        <label class="col-form-label">Ativo</label>
        <div class="">
            <select name="ativo" class="form-control">
                <option value="">Todas</option>
                <option value="S" selected>Sim</option>
                <option value="N">Não</option>
            </select>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
<?= $this->include('includes/modals/filters_list') ?>

<?= $this->section('columns_content') ?>
<div class="row">
    <div class="form-group">
        <div class="form-check">
            <input id="codigo" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
            <label for="codigo" class="form-check-label">Código</label>
        </div>
        <div class="form-check">
            <input id="tipo" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
            <label for="tipo" class="form-check-label">Tipo</label>
        </div>
        <div class="form-check">
            <input id="nome" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
            <label for="nome" class="form-check-label">Nome</label>
        </div>
        <div class="form-check">
            <input id="doc" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
            <label for="doc" class="form-check-label">Documento</label>
        </div>
        <div class="form-check">
            <input id="ativo" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
            <label for="ativo" class="form-check-label">Ativo</label>
        </div>
        <div class="form-check">
            <input id="data_cadastro" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
            <label for="data_cadastro" class="form-check-label">Data Cadastro</label>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/columns') ?>

<?= $this->section('delete_content') ?>
<div class="row col-sm-12">
    <p>Deseja realmente remover o(s) item(ns) selecionado(s)?</p>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/delete') ?>

<?= $this->endSection() ?>