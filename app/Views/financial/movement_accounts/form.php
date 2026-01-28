<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Contas Movimento</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Contas Movimento</li>
                    <li class="breadcrumb-item active">Criar Contas Movimento</li>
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
                    <?php if ($method == "create" || $method == "edit"): ?>
                        <form method="post">
                        <?php endif ?>
                        <?php if ($method == "view" || $method == "edit"): ?>
                            <input type="hidden" name="id" id="id" value="<?= $id ?>">
                        <?php endif ?>
                        <div class="card-body">
                            <div class="form-group">
                                <input type="checkbox" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                            </div>
                            <div class="row">
                                <div class="col-sm-2">
                                    <div class="form-group">
                                        <label for="codigo">Código</label>
                                        <input type="text" class="form-control" id="codigo" name="codigo" valu="" disabled>
                                    </div>
                                </div>
                                <div class="col-sm-6">
                                    <div class="form-group">
                                        &nbsp;
                                    </div>
                                </div>
                                <div class="col-sm-2">
                                    <div class="form-group">
                                        <label for="saldo_sistema">Saldo Sistema</label>
                                        <input type="text" class="form-control" id="saldo_sistema" name="saldo_sistema" style="text-align: right;" value="" disabled>
                                    </div>
                                </div>
                                <div class="col-sm-2">
                                    <div class="form-group">
                                        <label for="saldo_conciliado">Saldo Conciliado</label>
                                        <input type="text" class="form-control" id="saldo_conciliado" name="saldo_conciliado" style="text-align: right;" value="" disabled>
                                    </div>
                                </div>
                            </div>
                            <div class="row">
                                <div class="col-sm-4">
                                    <div class="form-group has-error">
                                        <label for="filial">Empresa <span class="text-danger font-weight-bold">*</span></label>
                                        <div class="row">
                                            <div class="col-sm-2" hidden>
                                                <div class="input-group">
                                                    <?php
                                                    $filialId = '';
                                                    if ($method == 'edit' && isset($contas_movimento) && isset($contas_movimento->filial)) {
                                                        $filialId = $contas_movimento->filial->codigo;
                                                    } elseif (isset($venda->filial)) {
                                                        $filialId = $venda->filial->codigo;
                                                    }
                                                    ?>
                                                    <input type="text" id="filial_id" class="form-control" name="filial_id" value="<?= $filialId ?>" required>
                                                    <div id="filial_spin" class="input-group-append" style="display:none">
                                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-12">
                                                <div class="input-group">
                                                    <span class="form-control span_input" id="filial" name="filial">
                                                        <?php
                                                        if ($method == 'edit' && isset($contas_movimento) && isset($contas_movimento->filial)) {
                                                            echo $contas_movimento->filial->codigo . ' / ' . $contas_movimento->filial->razao_social;
                                                        } elseif (isset($venda->filial)) {
                                                            echo $venda->filial->razao_social;
                                                        } else {
                                                            echo '';
                                                        }
                                                        ?>
                                                    </span>
                                                    <div class="input-group-append">
                                                        <button type="button" id="filial_btn" class="btn btn-default">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <p id="empresa_p" class="text-danger"></p>
                                        <div class="invalid-feedback">Por favor preencha o campo!</div>
                                    </div>
                                </div>
                                <div class="col-sm-6">
                                    <div class="form-group">
                                        <label for="nome">Descrição<span class="text-danger font-weight-bold"></span></label>
                                        <input type="text" class="form-control" id="nome" name="nome" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    </div>
                                </div>
                                <div class="col-sm-2">
                                    <div class="form-group">
                                        <label for="tipo_conta">Tipo Conta</label>
                                        <select class="form-control" id="tipo_conta" name="tipo_conta" required>
                                            <option value="">Selecione...</option>
                                            <option value="B">Bancária</option>
                                            <option value="C">Caixa</option>
                                            <option value="F">Financeiro</option>
                                            <option value="T">Transição</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                            <div class="row">
                                <div class="col-sm-4">
                                    <div class="form-group has-error">
                                        <label for="banco">Banco <span class="text-danger font-weight-bold">*</span></label>
                                        <div class="row">
                                            <div class="col-sm-2" hidden>
                                                <div class="input-group">
                                                    <?php
                                                    $bancoId = '';
                                                    if ($method == 'edit' && isset($contas_movimento) && isset($contas_movimento->banco)) {
                                                        $bancoId = $contas_movimento->banco->codigo;
                                                    } elseif (isset($venda->banco)) {
                                                        $bancoId = $venda->banco->codigo;
                                                    }
                                                    ?>
                                                    <input type="text" id="banco_id" class="form-control" name="banco_id" value="<?= $bancoId ?>" required>
                                                    <div id="banco_spin" class="input-group-append" style="display:none">
                                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-sm-12">
                                                <div class="input-group">
                                                    <span class="form-control span_input" id="banco" name="banco">
                                                        <?php
                                                        if ($method == 'edit' && isset($contas_movimento) && isset($contas_movimento->banco)) {
                                                            echo $contas_movimento->banco->codigo . ' / ' . $contas_movimento->banco->razao_social;
                                                        } elseif (isset($venda->banco)) {
                                                            echo $venda->banco->razao_social;
                                                        } else {
                                                            echo '';
                                                        }
                                                        ?>
                                                    </span>
                                                    <div class="input-group-append">
                                                        <button type="button" id="banco_btn" class="btn btn-default">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <p id="banco_p" class="text-danger"></p>
                                        <div class="invalid-feedback">Por favor preencha o campo!</div>
                                    </div>
                                </div>
                                <div class="col-sm-4">
                                    <label for="agencia">Agência</label>
                                    <input type="text" class="form-control" id="agencia" name="agencia">
                                </div>
                                <div class="col-sm-4">
                                    <label for="conta">Conta</label>
                                    <input type="text" class="form-control" id="conta" name="conta">
                                </div>
                            </div>
                            <div class="row">
                                <div class="col-sm-6">
                                    <label for="titular">Titular</label>
                                    <input type="text" class="form-control" id="titular" name="titular">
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

<!-- Models -->

<!-- Empresas -->
<div class="modal fade" id="modal-empresa" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Empresas</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-empresa" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasía</th>
                            <th>CPF/CNPJ</th>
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

<!-- Banco -->
<div class="modal fade" id="modal-banco" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Banco</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-banco" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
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

<?= $this->endSection() ?>