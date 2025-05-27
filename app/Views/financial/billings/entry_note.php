<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .disabled-section {
        opacity: 0.5;
        pointer-events: none;
        background-color: #f5f5f5;
    }

    .disabled-section .card-header {
        background-color: #e9ecef;
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Nota de Entrada</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Nota de Entrada</li>
                    <li class="breadcrumb-item active">
                        Criar Nova Nota de Entrada
                    </li>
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
                        <h3 class="card-title">
                            Criar Nova Nota de Entrada
                        </h3>
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <!-- Empresa -->
                            <div class="col-sm-4">
                                <div class="form-group has-error">
                                    <label for="filial">Empresa <span class="text-danger font-weight-bold">*</span></label>
                                    <!-- Input hidden sem limitar o espaço -->
                                    <input type="text" id="filial_id" class="form-control d-none" name="filial_id" value="<?= (isset($venda->filial)) ? $venda->filial->codigo : '' ?>" required>
                                    <div id="filial_spin" class="input-group-append d-none" style="display:none">
                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                    </div>

                                    <!-- Campo visível ocupando toda a largura -->
                                    <div class="input-group">
                                        <span class="form-control span_input" id="filial"><?= (isset($venda->filial)) ? $venda->filial->razao_social : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="filial_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                    <p id="empresa_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                            </div>
                            <!-- Transação -->
                            <div class="col-sm-6" id="campo_transacao">
                                <div class="form-group has-error">
                                    <label for="transacao">Transação</label>
                                    <select class="form-control" id="transacao"></select>
                                </div>
                            </div>
                            <!-- Série -->
                            <div class="col-sm-2 parametro_campo" id="campo_serie">
                                <div class="form-group">
                                    <label for="serie">Série</label>
                                    <select class="form-control" id="serie"></select>
                                </div>
                            </div>
                        </div>

                        <!-- Segunda linha de campos -->
                        <div class="row">
                            <!-- Fornecedor -->
                            <div class="col-sm-6">
                                <div class="form-group has-error">
                                    <label for="fornecedor">Fornecedor <span class="text-danger font-weight-bold">*</span></label>
                                    <div class="row">
                                        <div class="col-sm-2" hidden>
                                            <div class="input-group">
                                                <input type="text" id="fornecedor_id" class="form-control" name="fornecedor_id" value="<?= (isset($venda->fornecedor)) ? $venda->fornecedor->codigo : '' ?>" required>
                                                <div id="fornecedor_spin" class="input-group-append" style="display:none">
                                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="col-sm-12">
                                            <div class="input-group">
                                                <span class="form-control span_input" id="fornecedor"><?= (isset($venda->fornecedor)) ? $venda->fornecedor->nome : '' ?></span>
                                                <div class="input-group-append">
                                                    <button type="button" id="fornecedor_btn" class="btn btn-default span_input">
                                                        <i class="fa fa-search"></i>
                                                    </button>
                                                </div>
                                                <div class="input-group-append">
                                                    <button type="button" class="btn btn-success" id="novoClie" data-toggle="modal" data-target="#modal-novo_fornecedor" title="Novo fornecedor">
                                                        <i class="fas fa-plus"></i>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <p id="fornecedor_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                            </div>

                            <!-- Plano de Contas -->
                            <div class="col-sm-6">
                                <div class="form-group has-error">
                                    <label for="plano_financeiro">Plano Financeiro <span class="text-danger font-weight-bold">*</span></label>
                                    <div class="row">
                                        <div class="col-sm-4" hidden>
                                            <div class="input-group">
                                                <input type="text" id="plano_financeiro_id" name="plano_financeiro_id" class="form-control" value="<?= (isset($venda->plano_financeiro)) ? $venda->plano_financeiro->codigo : '' ?>" required>
                                                <div id="plano_financeiro_spin" class="input-group-append" style="display:none">
                                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="col-sm-12">
                                            <div class="input-group">
                                                <span class="form-control span_input" id="plano_financeiro"><?= (isset($venda->plano_financeiro)) ? $venda->plano_financeiro->nome : '' ?></span>
                                                <div class="input-group-append">
                                                    <button type="button" id="plano_financeiro_btn" class="btn btn-default">
                                                        <i class="fa fa-search"></i>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <p id="plano_financeiro_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-12">
                                <div class="form-group">
                                    <label for="chave_pix">Chave Pix</label>
                                    <textarea class="form-control" id="chave_pix" name="chave_pix" rows="1"></textarea>
                                </div>
                            </div>
                        </div>

                        <!-- Terceira linha de campos -->
                        <div class="row">
                            <!-- Setor de Estoque -->
                            <div class="col-sm-4">
                                <div class="form-group has-error">
                                    <label for="setor">Setor de estoque <span class="text-danger font-weight-bold">*</span></label>
                                    <div class="row">
                                        <div class="col-sm-4" hidden>
                                            <div class="input-group">
                                                <input type="text" id="setor_id" name="setor_id" class="form-control" value="<?= (isset($venda->setor)) ? $venda->setor->codigo : '' ?>" required>
                                                <div id="setor_spin" class="input-group-append" style="display:none">
                                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="col-sm-12">
                                            <div class="input-group">
                                                <span class="form-control span_input" id="setor"><?= (isset($venda->setor)) ? $venda->setor->nome : '' ?></span>
                                                <div class="input-group-append">
                                                    <button type="button" id="setor_btn" class="btn btn-default">
                                                        <i class="fa fa-search"></i>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <p id="setor_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                            </div>

                            <!-- Vendedor -->
                            <div class="col-sm-4">
                                <div class="form-group has-error">
                                    <label for="vendedor">Vendedor <span class="text-danger font-weight-bold">*</span></label>
                                    <div class="row">
                                        <div class="col-sm-4" hidden>
                                            <div class="input-group">
                                                <input type="text" id="vendedor_id" class="form-control" name="vendedor_id" value="<?= (isset($venda->vendedor)) ? $venda->vendedor->codigo : ((session()->get('user_data')['tipo'] == "V") ? session()->get('user_data')['id'] : '') ?>" required>
                                                <div id="vendedor_spin" class="input-group-append" style="display:none">
                                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="col-sm-12">
                                            <div class="input-group">
                                                <span class="form-control span_input" id="vendedor"><?= (isset($venda->vendedor)) ? $venda->vendedor->apelido : ((session()->get('user_data')['tipo'] == "V") ? session()->get('user_data')['nome'] : '') ?></span>
                                                <div class="input-group-append">
                                                    <button type="button" id="vendedor_btn" class="btn btn-default">
                                                        <i class="fa fa-search"></i>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <p id="vendedor_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                            </div>

                            <!-- Centro de Custo -->
                            <div class="col-sm-4 parametro_campo" id="campo_centro_custo">
                                <div class="form-group has-error">
                                    <label for="centro_custo">Centro de custo</label>
                                    <div class="row">
                                        <div class="col-sm-2" hidden>
                                            <div class="input-group">
                                                <input type="text" id="centro_custo_id" name="centro_custo_id" class="form-control" value="<?= (isset($venda->centro_custo)) ? $venda->centro_custo->codigo : '' ?>">
                                                <div id="centro_custo_spin" class="input-group-append" style="display:none">
                                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="col-sm-12">
                                            <div class="input-group">
                                                <span class="form-control span_input" id="centro_custo"><?= (isset($venda->centro_custo)) ? $venda->centro_custo->nome : '' ?></span>
                                                <div class="input-group-append">
                                                    <button type="button" id="centro_custo_btn" class="btn btn-default">
                                                        <i class="fa fa-search"></i>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <p id="centro_custo_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                            </div>
                        </div>


                        <!-- Quinta linha - Observações -->
                        <div class="row">
                            <div class="col-12">
                                <div class="form-group">
                                    <label for="observacoes">Observações</label>
                                    <textarea class="form-control" id="observacoes" name="observacoes" rows="2"></textarea>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Card para os itens da nota -->

                <!-- Tabela Produtos -->
                <div class="card card-default parametro_campo disabled-section" id="campo_bloco_produtos">
                    <div class="card-header">
                        Produtos
                    </div>
                    <div class="card-body">
                        <div class="table-responsive">
                            <table class="table table-sm table-bordered table-striped">
                                <thead>
                                    <tr>
                                        <th></th>
                                        <th>Sequência</th>
                                        <th>Código</th>
                                        <th>Descrição</th>
                                        <th>Quant.</th>
                                        <th>Unid.</th>
                                        <th>Val. Unit.</th>
                                        <th>% de desc.</th>
                                        <th>Desc. Unit.</th>
                                        <th>Total</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody id="datatable-produtos">
                                    <?php
                                    $total_desconto = 0;
                                    $total = 0;
                                    if (isset($venda->produtos)) {
                                        foreach ($venda->produtos as $produto) {
                                    ?>
                                            <tr class="produto_tr" id="<?= $produto->produto->codigo ?>">
                                                <td width="60px">
                                                    <img class="produto_img" src="<?= $baseURI ?>/produto/foto/<?= $produto->codigo ?>" width="100%">
                                                </td>
                                                <td class="produto_sequencia"><?= $produto->sequencia ?></td>
                                                <td>
                                                    <input type='hidden' class='produtos_id' value="<?= $produto->produto->codigo ?>">
                                                    <input type='hidden' class='produtos_seq' value="<?= $produto->sequencia ?>">
                                                    <span class='produto_span'><?= $produto->codigo ?></span>
                                                </td>
                                                <td><?= $produto->produto->codigo ?> / <?= $produto->produto->descricao ?></td>
                                                <td><span class="produtos_qtd"><?= number_format($produto->quantidade, isset($venda->filial) ? $venda->filial->decimal_prod_qtde_vendas : 2, ",", ".") ?></span></td>
                                                <td><?= $produto->unidade ?></td>
                                                <td><span class="produtos_preco"><?= number_format($produto->unitario, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") ?></span></td>
                                                <td><span class="produtos_p_desc"></span></td>
                                                <td>
                                                    <span class="produtos_desc">
                                                        <?php
                                                        $desconto_unitario = ($produto->quantidade > 0) ? ($produto->desconto / $produto->quantidade) : 0;
                                                        $total_desconto += $desconto_unitario;
                                                        echo number_format($desconto_unitario, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".");
                                                        ?>
                                                    </span>
                                                </td>
                                                <td>
                                                    <span class="produtos_total">
                                                        <?php
                                                        $total += ($produto->unitario * $produto->quantidade);
                                                        echo number_format(($produto->unitario * $produto->quantidade) - $produto->desconto, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".");
                                                        ?>
                                                    </span>
                                                </td>
                                                <td>
                                                    <div class="btn-group">
                                                        <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown">
                                                            <span class="sr-only">Toggle Dropdown</span>
                                                        </button>
                                                        <div class="dropdown-menu" role="menu">
                                                            <a class="dropdown-item editar_produto text-primary" href="javascript:void(0)" id="editar_produto_<?= $produto->produto->codigo ?>">Editar</a>
                                                            <a class="dropdown-item remover_produto text-danger" href="javascript:void(0)" id="remover_produto_<?= $produto->produto->codigo ?>">Excluir</a>
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                    <?php }
                                    } ?>
                                </tbody>
                                <tfoot>
                                    <tr>
                                        <td colspan="8" class="text-right">TOTAL:</td>
                                        <td>
                                            <span id="produtos_desc">
                                                <?= number_format($total_desconto, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") ?>
                                            </span>
                                        </td>
                                        <td>
                                            <span id="produtos_total">
                                                <?= number_format($total, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") ?>
                                            </span>
                                        </td>
                                        <td></td>
                                    </tr>
                                </tfoot>
                            </table>
                            <button type="button" id="btnModalProduto" class="btn btn-s btn-default mt-2">
                                <i class="fas fa-plus"></i> Adicionar produto
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Botões de ação -->
                <div class="row mb-3">
                    <div class="col-12">
                        <button type="button" class="btn btn-success" id="salvar_nota">
                            <i class="fa fa-save"></i> Salvar Nota
                        </button>
                        <button type="button" class="btn btn-default" id="cancelar">
                            <i class="fa fa-times"></i> Voltar
                        </button>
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

<!-- Modais -->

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

<!-- Modal Fornecedor -->
<div class="modal fade" id="modal-fornecedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Fornecedores</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable" class="table" style="cursor:pointer">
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

<!-- Modal Novo Fornecedor -->
<div class="modal fade" id="modal-novo_fornecedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Cadastro de Fornecedor</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-1">
                        <div class="form-group">
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_f" type="radio" name="tipo" value="F" required
                                    <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_f">Físico</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_j" type="radio" name="tipo" value="J" checked
                                    required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_j">Jurídico</label>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="doc">Documento <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="doc" name="doc" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="razao_social">Razão Social <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="razao_social" name="razao_social" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="nome_fantasia">Nome Fantasia</label>
                            <input type="text" class="form-control" id="nome_fantasia" name="nome_fantasia" value=""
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
                            <label for="inscricao">Inscrição Estadual</label>
                            <input type="text" class="form-control" id="inscricao" name="inscricao" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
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
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="cidade">Código IBGE</label>
                            <input type="text" class="form-control" id="cod_cidade_ibge" name="codibge" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-7">
                        <div class="form-group">
                            <label for="chave_pix">Chave Pix</label>
                            <input type="text" class="form-control" id="chave_pix" name="chave_pix" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="submit" class="btn btn-primary" id="novoForn_btn">Salvar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Alterar Fornecedor -->
<div class="modal fade" id="modal-edit_fornecedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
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
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="codigo">Código do Fornecedor</label>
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
                            <label for="cnpj">CNPJ <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="fornecedor_cnpj" name="fornecedor_cnpj" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="razao_social">Razão Social<span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="fornecedor_razao_social" name="fornecedor_razao_social" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="nome_fantasia">Nome Fantasia</label>
                            <input type="text" class="form-control" id="fornecedor_nome_fantasia" name="fornecedor_nome_fantasia" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="fornecedor_telefone" name="fornecedor_telefone" value="" required
                                data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="email">E-Mail <span class="text-danger font-weight-bold">*</span></label>
                            <input type="email" class="form-control" id="fornecedor_email" name="fornecedor_email" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="inscricao">Inscrição Estadual</label>
                            <input type="text" class="form-control" id="fornecedor_inscricao" name="fornecedor_inscricao" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cep">CEP <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="fornecedor_cep" name="fornecedor_cep" value=""
                                onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"'
                                data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-6">
                        <div class="form-group">
                            <label for="logradouro">Logradouro <span
                                    class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="fornecedor_logradouro" name="fornecedor_endereco" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="numero">Número <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="fornecedor_numero" name="fornecedor_numero" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="complemento">Complemento</label>
                            <input type="text" class="form-control" id="fornecedor_complemento" name="fornecedor_complemento" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="fornecedor_bairro" name="fornecedor_bairro" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="fornecedor_cidade" name="fornecedor_cidade" value="" required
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
                    <div class="col-sm-8" hidden>
                        <div class="form-group">
                            <label for="cidade">Código IBGE</label>
                            <input type="text" class="form-control" id="fornecedor_cod_cidade_ibge" name="fornecedor_codibge" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-12">
                        <div class="form-group">
                            <label for="chave_pix">Chave Pix</label>
                            <textarea class="form-control" id="chave_pix" name="fornecedor_chave_pix" rows="1"></textarea>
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

<!-- Modal Setor de estoque -->
<div class="modal fade" id="modal-setEstoque" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <input type="hidden" name="sales_id" id="sale_id" value="">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="overlay d-none">
                <i class="fas fa-3x fa-sync fa-spin"></i>
            </div>
            <div class="modal-header">
                <h5 class="modal-title"></h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-sector" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Filial</th>
                            <th>Descrição</th>
                            <th>Ativo</th>
                            <th>Data Cadastro</th>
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

<!-- Centro de custo -->
<div class="modal fade" id="modal-centro_custo" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Centro de custo</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-centro_custo" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Ativo</th>
                            <th>Data de cadastro</th>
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
                            <th>Apelido</th>
                            <th>Cidade</th>
                            <th>Estado</th>
                            <th>Tipo</th>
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


<!-- Produto -->
<div class="modal fade" id="modal-produto" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Produto</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-12">
                        <div class="form-group has-error">
                            <label for="tabela_ref">Tabela de Preços</label>
                            <div class="row">
                                <div class="col-sm-2" hidden>
                                    <div class="input-group">
                                        <input type="text" id="m_tabela" class="form-control" value="<?= (isset($venda->tabela)) ? $venda->tabela->codigo : '' ?>">
                                        <div id="m_tabela_spin" class="input-group-append" style="display:none">
                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-sm-12">
                                    <div class="input-group">
                                        <span class="form-control span_input" id="tabela_ref"><?= (isset($venda->tabela)) ? $venda->tabela->descricao : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="m_tabela_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="m_tabela_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <label for="m_produto">Produto</label>
                            <div class="row">
                                <div class="col-sm-12">
                                    <div class="input-group">
                                        <input type="text" id="produto_id" class="form-control">
                                        <div class="input-group-append">
                                            <button type="button" id="produto_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="produto_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_quantidade">Quantidade</label>
                            <input type="text" class="form-control modalProdutoInput" id="m_quantidade" name="m_quantidade" placeholder="Quantidade" min="1">
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_preco">Preço</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_preco" name="m_preco" placeholder="Preço">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_per_desc">% de desc</label>
                            <div class="input-group">
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_per_desc" name="m_per_desc" placeholder="% de desconto">
                                <div class="input-group-prepend">
                                    <span class="input-group-text">%</span>
                                </div>
                            </div>
                            <span class="per_desc_max"></span>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_desconto">Desc. Unit.</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_desconto" name="m_desconto" placeholder="Desconto">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_total">Total</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_total" name="m_total" placeholder="Total" readonly>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-2">
                        <img id="produto_img" src="" width="100%">
                    </div>
                    <div class="col-sm-10">
                        <p id="produto_ref">
                        <p>
                        <p id="preco_ref">
                        <p>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <input type="hidden" id="position">
                <button type="button" id="btnProdutoAdd" class="btn btn-primary">Adicionar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Add Produtos -->
<div class="modal fade" id="modalAddProduct" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Produtos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-add_product" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Grade</th>
                            <th>Preço</th>
                            <th>Fracionável</th>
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

<!-- Modal Tabela de preços -->
<div class="modal fade" id="modal-tabela_precos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Tabela de preços</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-tabela_precos" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Padrão</th>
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

<?= $this->section('scripts') ?>
<script>
    // Aqui você pode adicionar os scripts JavaScript necessários
    // para manipular os campos e modais adicionados
</script>
<?= $this->endSection() ?>