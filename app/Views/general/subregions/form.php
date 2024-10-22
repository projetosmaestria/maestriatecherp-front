<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
    <div class="content-header">
        <div class="container-fluid">
            <div class="row mb-2">
                <div class="col-sm-6">
                    <h1 class="m-0">Subregião</h1>
                </div><!-- /.col -->
                <div class="col-sm-6">
                    <ol class="breadcrumb float-sm-right">
                        <li class="breadcrumb-item"><a href="#">Home</a></li>
                        <li class="breadcrumb-item">Subregião</li>
                        <li class="breadcrumb-item active">Criar Subregião</li>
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
                            Subregião
                        </div>

                        <?php if($method == "create" || $method == "edit"): ?>
                            <form method="post">
                        <?php endif ?>
                        <?php if($method == "view" || $method == "edit"): ?>
                            <input type="hidden" name="id" id="id" value="<?= $id ?>">
                        <?php endif ?>

                        <div class="card-body">
                            <div class="row">
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="nome">Nome <span class="text-danger font-weight-bold">*</span></label>
                                        <input type="text" class="form-control" id="nome" name="nome" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="regiao_id">Região <span class="text-danger font-weight-bold">*</span></label>
                                        <div class="input-group">
                                            <input type="hidden" id="regiao_id" name="regiao_id">
                                            <span id="regiao-texto" class="form-control" style="display:table"></span>
                                            <div class="input-group-append">
                                                <button type="button" id="regiao-buscar" class="btn btn-default">
                                                    <i class="fa fa-search"></i>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="vendedor_id">Vendedor <span class="text-danger font-weight-bold">*</span></label>
                                        <div class="input-group">
                                            <input type="hidden" id="vendedor_id" name="vendedor_id">
                                            <span id="vendedor-texto" class="form-control" style="display:table"></span>
                                            <div class="input-group-append">
                                                <button type="button" id="vendedor-buscar" class="btn btn-default">
                                                    <i class="fa fa-search"></i>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- <div class="row">
                                <div class="col-sm-3">
                                    <div class="form-group">
                                        <label for="cep_inicial">CEP inicial <span class="text-danger font-weight-bold">*</span></label>
                                        <input type="text" class="form-control" id="cep_inicial" name="cep_inicial" value="" onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                                <div class="col-sm-3">
                                    <div class="form-group">
                                        <label for="cep_final">CEP final <span class="text-danger font-weight-bold">*</span></label>
                                        <input type="text" class="form-control" id="cep_final" name="cep" value="" onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"' data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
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
                                <div class="col-sm-4">
                                    <div class="form-group">
                                        <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                                        <input type="text" class="form-control" id="cidade" name="cidade" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                            </div> -->

                            <table class="table table-sm table-bordered table-striped">
                                <thead>
                                    <tr>
                                        <th>IBGE</th>
                                        <th>Cidade</th>
                                        <th>Estado</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody id="tb_cidades"></tbody>
                                <tfooter>
                                    <tr>
                                        <td>
                                            <input type="number" id="tb_ibge" class="form-control">
                                        </td>
                                        <td>
                                            <input type="text" id="tb_cidade" class="form-control">
                                        </td>
                                        <td>
                                            <select id="tb_estado" class="form-control">
                                                <option value=""></option>
                                                <?php foreach($estados as $sigla => $nome): ?> 
                                                    <option value="<?= $sigla ?>"><?= $sigla ?></option>
                                                <?php endforeach ?>
                                            </select>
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

    
<!-- Região -->
<div class="modal fade" id="modal-regiao" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Região</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-regiao" class="table" style="cursor:pointer">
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

<!-- Vendedor -->
<div class="modal fade" id="modal-vendedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Vendedor</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-vendedor" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Nome</th>
                            <th>Cidade</th>
                            <th>Estado</th>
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
        if(confirm('Tem certeza que deseja remover esta cidade?'))
            $('#'+id).remove()
    }
</script>
<?= $this->endSection() ?>