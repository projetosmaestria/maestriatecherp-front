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
                        <li class="breadcrumb-item active">Criar Cliente</li>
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
                                <div class="row">
                                    <div class="col-sm-1">
                                        <div class="form-group">
                                            <div class="form-check">
                                                <input class="form-check-input" id="tipo_f" type="radio" name="tipo" value="F" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                <label class="form-check-label" for="tipo_f">Físico</label>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="col-sm-1">
                                        <div class="form-group">
                                            <div class="form-check">
                                                <input class="form-check-input" id="tipo_j" type="radio" name="tipo" value="J" checked="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                <label class="form-check-label" for="tipo_j">Jurídico</label>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="col-sm-2">
                                        <div class="form-group">
                                            <input type="checkbox" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                    </div>
                                </div>
                                <div class="form-group">
                                </div>
                                <div class="row">
                                    <div class="col-sm-2">
                                        <div class="form-group">
                                            <label for="doc">Documento <span class="text-danger font-weight-bold">*</span></label>
                                            <input type="text" class="form-control" id="doc" name="doc" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                    </div>
                                    <div class="col-sm-5">
                                        <div class="form-group">
                                            <label for="nome">Nome <span class="text-danger font-weight-bold">*</span></label>
                                            <input type="text" class="form-control" id="nome" name="nome" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                    </div>
                                    <div class="col-sm-5">
                                        <div class="form-group">
                                            <label for="apelido">Apelido</label>
                                            <input type="text" class="form-control" id="apelido" name="apelido" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                    </div>
                                </div>
                                <div class="row">
                                    <div class="col-sm-4">
                                        <div class="form-group">
                                            <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                                            <input type="text" class="form-control" id="telefone" name="telefone" value="" required data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                    </div>
                                    <div class="col-sm-4">
                                        <div class="form-group">
                                            <label for="email">E-Mail <span class="text-danger font-weight-bold">*</span></label>
                                            <input type="email" class="form-control" id="email" name="email" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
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
                                            <input type="text" class="form-control" id="cep" name="cep" value="" onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                    </div>
                                    <div class="col-sm-6">
                                        <div class="form-group">
                                            <label for="logradouro">Logradouro <span class="text-danger font-weight-bold">*</span></label>
                                            <input type="text" class="form-control" id="logradouro" name="logradouro" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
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
                                            <label for="complemento">Complemento</label>
                                            <input type="text" class="form-control" id="complemento" name="complemento" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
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
                                            <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                                            <select id="estado" name="estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                                <option value="">Selecione</option>
                                                <?php foreach($estados as $sigla => $nome): ?> 
                                                    <option value="<?= $sigla ?>"><?= $nome ?></option>
                                                <?php endforeach ?>
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <!-- Subregião -->
                                <div class="row">
                                    <div class="col-sm-5">
                                        <div class="form-group">
                                            <label for="subregiao_id">Subregião</label>
                                            <div class="input-group">
                                                <input type="hidden" id="subregiao_id" name="subregiao_id">
                                                <span id="subregiao-texto" class="form-control" style="display:table"></span>
                                                <div class="input-group-append">
                                                    <button type="button" id="subregiao-buscar" class="btn btn-default">
                                                        <i class="fa fa-search"></i>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- Contatos -->
                                <table class="table table-sm table-bordered table-striped">
                                <thead>
                                    <tr>
                                        <th>Codigo</th>
                                        <th>Nome</th>
                                        <th>Telefone</th>
                                        <th>E-mail</th>
                                        <th>Observações</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody id="tb_contatos"></tbody>
                                <tfooter>
                                    <tr>
                                        <td></td>
                                        <td>
                                            <input type="text" id="tb_nome" class="form-control">
                                        </td>
                                        <td>
                                            <input type="text" id="tb_telefone" class="form-control" data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask>
                                        </td>
                                        <td>
                                            <input type="email" id="tb_email" class="form-control">
                                        </td>
                                        <td>
                                            <textarea id="tb_observacoes" class="form-control"></textarea>
                                        </td>
                                        <td>
                                            <button type="button" id="btn_add" class="btn btn-success">Add</button>
                                        </td>
                                    </tr>
                                </tfooter>
                            </table>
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

<!-- Subregiões -->
<div class="modal fade" id="modal-subregiao" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Subregiões</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-subregiao" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Nome</th>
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

<script>
    function TableItemRemove(id){
        if(confirm('Tem certeza que deseja remover este contato?'))
            $('#'+id).remove()
    }
</script>
<?= $this->endSection() ?>