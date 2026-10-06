<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .panel-heading a {
        display: inline-block;
        width: 100%;
    }

    .panel-heading a i {
        float: right;
    }

    .card-body .card-header {
        padding: .50rem 1.25rem;
        background: #eee;
    }

    .overlay-spinner {
        position: absolute;
        top: 50%;
        left: 50%;
        margin-top: -1rem;
        margin-left: -1rem;
        z-index: 10;
        background-color: rgba(0, 0, 0, 0);
    }

    .parametro_campo {
        display: none;
    }

    #caminho_fotos {
        display: grid;
        grid-template-columns: repeat(5, minmax(300px, 1fr));
        gap: 10px;
        padding: 10px;
    }

    .grid-item {
        text-align: center;
        border-radius: 8px;
        overflow: hidden;
        background-color: #f5f5f5;
        width: 300px;
        height: 300px;
    }

    .grid-item img {
        width: 100%;
        height: 100%;
        object-fit: contain;
    }

    @media (max-width: 1200px) {
        #caminho_fotos {
            grid-template-columns: repeat(3, 1fr);
            /* 3 colunas em telas menores */
        }
    }

    @media (max-width: 800px) {
        #caminho_fotos {
            grid-template-columns: repeat(2, 1fr);
            /* 2 colunas em telas ainda menores */
        }
    }

    @media (max-width: 500px) {
        #caminho_fotos {
            grid-template-columns: 1fr;
            /* 1 coluna em telas muito pequenas */
        }
    }

    @media (max-width: 768px) {
        .table-responsive {
            overflow-x: auto;
            display: block;
            white-space: nowrap;
        }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Orçamento</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Orçamento</li>
                    <li class="breadcrumb-item active"><?= (!isset($venda)) ? 'Criar Novo Orçamento' : 'Editar Orçamento' ?></li>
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
                        <h3 class="card-title"><?= (!isset($venda)) ? 'Criando Novo Orçamento' : 'Editando Orçamento id ' . $venda->codigo ?></h3>

                        <div class="text-right">
                            <button id="btnEnviarDetalhes" class="btn btn-sm btn-success">Enviar detalhes ao cliente</button>
                        </div>
                    </div>

                    <div class="card-body">
                        <form id="desc-form" class="needs-validation" onSubmit="return false" novalidate>

                            <?php if (session()->get('user_data')['tipo'] == "T"): ?>
                                <input type="hidden" id="status" value="4">
                                <input type="hidden" id="tecnico_id" value="<?= session()->get('user_data')['id'] ?>">
                            <?php endif ?>

                            <input type="hidden" id="decimal_prod_unit" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->decimal_prod_unit : '2' ?>">
                            <input type="hidden" id="decimal_prod_qtde" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->decimal_prod_qtde : '1' ?>">
                            <input type="hidden" id="decimal_prod_unit_compras" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->decimal_prod_unit_compras : '2' ?>">
                            <input type="hidden" id="decimal_prod_qtde_compras" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->decimal_prod_qtde_compras : '1' ?>">
                            <input type="hidden" id="decimal_prod_unit_vendas" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->decimal_prod_unit_vendas : '2' ?>">
                            <input type="hidden" id="decimal_prod_qtde_vendas" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->decimal_prod_qtde_vendas : '1' ?>">
                            <input type="hidden" id="cobranca_frete" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->cobranca_frete : '1' ?>">


                            <div class="<?= (session()->get('user_data')['tipo'] != "T") ? '' : 'd-none' ?>">
                                <div class="row">
                                    <div class="col-sm-2">
                                        <div class="form-group has-error">
                                            <label for="codigo">Código</label>
                                            <input type="text" class="form-control" id="codigo" name="codigo" value="<?= (isset($venda)) ? $venda->codigo : '' ?>" readonly>
                                        </div>
                                    </div>
                                    <div class="col-sm-2">
                                        <div class="form-group has-error">
                                            <label for="id_interna">Id. Interna</label>
                                            <input type="text" class="form-control" id="id_interna" name="id_interna" value="<?= (isset($venda)) ? $venda->id_interna : '' ?>">
                                        </div>
                                    </div>
                                    <div class="col-sm-4">
                                        <div class="form-group has-error">
                                            <label for="filial">Empresa <span class="text-danger font-weight-bold">*</span></label>
                                            <div class="row">
                                                <div class="col-sm-2" hidden>
                                                    <div class="input-group">
                                                        <input type="text" id="filial_id" class="form-control" name="filial_id" value="<?= (isset($venda->filial)) ? $venda->filial->codigo : '' ?>" required>
                                                        <div id="filial_spin" class="input-group-append" style="display:none">
                                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div class="col-sm-12">
                                                    <div class="input-group">
                                                        <!-- <input type="search" class="form-control" id="filial" name="filial" placeholder="Busque uma empresa" value="<?= (isset($venda->filial)) ? $venda->filial->razao_social : '' ?>" required> -->
                                                        <span class="form-control span_input" id="filial"><?= (isset($venda->filial)) ? $venda->filial->razao_social : '' ?></span>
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
                                    <div class="col-sm-2">
                                        <div class="form-group has-error">
                                            <label for="data_cadastro">Data de Cadastro</label>
                                            <input type="date" class="form-control" id="data_cadastro" name="data_cadastro" value="<?= (isset($venda)) ? $venda->data_cadastro : date('Y-m-d') ?>" readonly>
                                        </div>
                                    </div>
                                    <div class="col-sm-2">
                                        <div class="form-group has-error">
                                            <label for="hora_cadastro">Hora de Cadastro <span class="text-danger font-weight-bold">*</span></label>
                                            <input type="time" class="form-control" id="hora_cadastro" name="hora_cadastro" value="<?= (isset($venda)) ? $venda->hora_cadastro : date('H:i:s') ?>" readonly>
                                        </div>
                                    </div>
                                </div>

                                <div class="row">
                                    <!-- Cliente -->
                                    <div class="col-sm-7">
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
                                                        <span class="form-control span_input" id="cliente"><?= (isset($venda->cliente)) ? $venda->cliente->nome : '' ?></span>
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
                                    <!-- Contato -->
                                    <div class="col-sm-2">
                                        <div class="form-group has-error">
                                            <label for="contato">Contato</label>
                                            <input type="text" class="form-control" id="contato" name="contato" value="<?= (isset($venda)) ? $venda->contato : '' ?>">
                                        </div>
                                    </div>
                                    <!-- Vendedor -->
                                    <div class="col-sm-3">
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
                                </div>

                                <div class="row">
                                    <div class="col-sm-4">
                                        <div class="form-group has-error">
                                            <label for="setor">Setor de estoque <span class="text-danger font-weight-bold">*</span></label>

                                            <div class="row">
                                                <div class="col-sm-2" hidden>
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

                                    <div class="col-sm-4 parametro_campo" id="campo_tipo_pedido">
                                        <div class="form-group has-error">
                                            <label for="tipo_pedido">Tipo de pedido</label>

                                            <div class="row">
                                                <div class="col-sm-2" hidden>
                                                    <div class="input-group">
                                                        <input type="text" id="tipo_pedido_id" name="tipo_pedido_id" class="form-control" value="<?= (isset($venda->tipo_pedido)) ? $venda->tipo_pedido->codigo : '' ?>">
                                                        <div id="tipo_pedido_spin" class="input-group-append" style="display:none">
                                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div class="col-sm-12">
                                                    <div class="input-group">
                                                        <span class="form-control span_input" id="tipo_pedido"><?= (isset($venda->tipo_pedido)) ? $venda->tipo_pedido->tipo : '' ?></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="tipo_pedido_btn" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <p id="tipo_pedido_p" class="text-danger"></p>
                                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                                        </div>
                                    </div>
                                </div>

                                <div class="row">
                                    <!-- Tabela de Preços -->
                                    <div class="col-sm-4">
                                        <div class="form-group has-error">
                                            <label for="tabela">Tabela de Preços</label>

                                            <div class="row">
                                                <div class="col-sm-2" hidden>
                                                    <div class="input-group">
                                                        <input type="text" id="tabela_id" name="tabela_id" class="form-control" value="<?= (isset($venda->tabela)) ? $venda->tabela->codigo : '' ?>">
                                                        <div id="tabela_spin" class="input-group-append" style="display:none">
                                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div class="col-sm-12">
                                                    <div class="input-group">
                                                        <span class="form-control span_input" id="tabela"><?= (isset($venda->tabela)) ? $venda->tabela->descricao : '' ?></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="tabela_btn" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <p id="tabela_p" class="text-danger"></p>
                                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                                        </div>
                                    </div>
                                    <!-- Data de Prev. Entrega -->
                                    <div class="col-sm-2">
                                        <div class="form-group has-error">
                                            <label for="previsao_entrega">Data de Prev. Entrega</label>
                                            <input type="date" class="form-control" id="previsao_entrega" name="previsao_entrega" value="<?= (isset($venda)) ? $venda->previsao_entrega : '' ?>">
                                        </div>
                                    </div>
                                    <!-- Dados complementares -->
                                    <div class="col-sm-4 parametro_campo" id="campo_complemento">
                                        <div class="form-group has-error">
                                            <label for="complemento">Dados complementares</label>
                                            <input type="text" class="form-control" id="complemento" value="<?= (isset($venda)) ? $venda->complemento : '' ?>">
                                        </div>
                                    </div>
                                    <!-- Série -->
                                    <div class="col-sm-2 parametro_campo" id="campo_serie">
                                        <div class="form-group has-error">
                                            <label for="serie">Série</label>
                                            <select class="form-control" id="serie"></select>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Tabela Produtos -->
                            <div class="card card-default parametro_campo" id="campo_bloco_produtos">
                                <div class="card-header">
                                    Produtos
                                    <div class="btn-group ml-2">
                                        <button type="button" class="btn btn-default" id="produtosComprasCliente">Compras pelo cliente</button>
                                        <button type="button" class="btn btn-default" id="produtosComprasRede">Compras pela redes</button>
                                    </div>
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
                                                                <img class="produto_img" src="<?= $baseURI ?>/produto/foto/<?= isset($produto->produto->codigo) ? $produto->produto->codigo : $produto->codigo ?>" width="100%">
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

                                        <button type="button" id="btnModalPadronizado" class="btn btn-s btn-default mt-2">
                                            <i class="fas fa-plus"></i> Adicionar padronizado
                                        </button>

                                    </div>
                                </div>
                            </div>

                            <!-- Tabela Serviços -->
                            <div class="card card-default parametro_campo" id="campo_bloco_servicos">
                                <div class="card-header">
                                    Serviços
                                    <div class="btn-group ml-2">
                                        <button type="button" class="btn btn-default" id="servicosComprasCliente">Compras pelo cliente</button>
                                    </div>
                                </div>
                                <div class="card-body">
                                    <div class="table-responsive">
                                        <table class="table table-sm table-bordered table-striped">
                                            <thead>
                                                <tr>
                                                    <th>Sequência</th>
                                                    <th>Código</th>
                                                    <th>Descrição</th>
                                                    <th>Quant.</th>
                                                    <th>Val. Unit.</th>
                                                    <th>% de desc.</th>
                                                    <th>Desc. Unit.</th>
                                                    <th>Total</th>
                                                    <th></th>
                                                </tr>
                                            </thead>
                                            <tbody id="datatable-servicos">
                                                <?php
                                                $total_desconto = 0;
                                                $total = 0;
                                                if (isset($venda->servicos)) {
                                                    foreach ($venda->servicos as $servico) {
                                                ?>
                                                        <tr class="servico_tr" id="<?= $servico->sequencia ?>">
                                                            <td class="servico_sequencia"><?= $servico->sequencia ?></td>
                                                            <td>
                                                                <input type='hidden' class='servicos_id' value="<?= $servico->servico->codigo ?>">
                                                                <input type='hidden' class='servicos_seq' value="<?= $servico->sequencia ?>">
                                                                <!-- <input type='hidden' class='servicos_qtd' value="<?= $servico->quantidade ?>">
                                                                <input type='hidden' class='servicos_preco' value="<?= $servico->unitario ?>">
                                                                <input type='hidden' class='servicos_desc' value="<?= $servico->desconto ?>">
                                                                <input type='hidden' class='servicos_total' value="<?= $servico->unitario - $servico->desconto * $servico->quantidade ?>"> -->
                                                                <?= $servico->codigo ?>
                                                            </td>
                                                            <td><?= $servico->servico->codigo ?> / <?= $servico->servico->aplicacao ?></td>
                                                            <td><span class="servicos_qtd"><?= number_format($servico->quantidade, isset($venda->filial) ? $venda->filial->decimal_prod_qtde_vendas : 2, ",", ".") ?></span></td>
                                                            <td><span class="servicos_preco"><?= number_format($servico->unitario, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") ?></span></td>
                                                            <td></td>
                                                            <td>
                                                                <span class="servicos_desc">
                                                                    <?php
                                                                    $total_desconto += $servico->desconto;
                                                                    echo number_format($servico->desconto, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".");
                                                                    ?>
                                                                </span>
                                                            </td>
                                                            <td>
                                                                <span class="servicos_total">
                                                                    <?php
                                                                    $total += $servico->unitario - $servico->desconto * $servico->quantidade;
                                                                    echo number_format($servico->unitario - $servico->desconto * $servico->quantidade, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".");
                                                                    ?>
                                                                </span>
                                                            </td>
                                                            <td>
                                                                <div class="btn-group">
                                                                    <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown">
                                                                        <span class="sr-only">Toggle Dropdown</span>
                                                                    </button>
                                                                    <div class="dropdown-menu" role="menu">
                                                                        <a class="dropdown-item editar_servico text-primary" href="javascript:void(0)" id="editar_servico_<?= $servico->sequencia ?>">Editar</a>
                                                                        <a class="dropdown-item remover_servico text-danger" href="javascript:void(0)" id="remover_servico_<?= $servico->sequencia ?>">Excluir</a>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                <?php }
                                                } ?>
                                            </tbody>
                                            <tfoot>
                                                <tr>
                                                    <td colspan="6" class="text-right">TOTAL:</td>
                                                    <td>
                                                        <span id="servicos_desc">
                                                            <?= number_format($total_desconto, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") ?>
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <span id="servicos_total">
                                                            <?= number_format($total, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") ?>
                                                        </span>
                                                    </td>
                                                    <td></td>
                                                </tr>
                                                <tfoot>
                                        </table>

                                        <button id="btnModalServico" class="btn btn-s btn-default mt-2">
                                            <i class="fas fa-plus"></i> Adicionar
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div class="<?= (session()->get('user_data')['tipo'] != "T") ? '' : 'd-none' ?>">
                                <!-- Collapse Observações -->
                                <div class="panel-group">
                                    <div class="panel panel-default card">
                                        <div class="panel-heading card-header">
                                            <h5 class="panel-title"><a data-toggle="collapse" href="#collapseObservacoes">Observações <span id="iColObservacoes"><i class="fas fa-angle-down"></i></span></a></h5>
                                        </div>
                                        <div id="collapseObservacoes" class="panel-collapse collapse card-body">
                                            <div class="panel-body">
                                                <!-- Observações -->
                                                <div class="row">
                                                    <div class="col-sm-6">
                                                        <div class="form-group has-error">
                                                            <label for="observacoes">Observação (1)</label>
                                                            <textarea class="form-control" id="observacoes"><?= (isset($venda)) ? $venda->observacoes : '' ?></textarea>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-6">
                                                        <div class="form-group has-error">
                                                            <label for="observacoes2">Observação (2)</label>
                                                            <textarea class="form-control" id="observacoes2"><?= (isset($venda)) ? $venda->observacoes2 : '' ?></textarea>
                                                        </div>
                                                    </div>
                                                </div>

                                                <!-- Indicador de presença -->
                                                <div class="row">
                                                    <div class="col-sm-4">
                                                        <div class="form-group has-error">
                                                            <label for="indicador_presenca">Indicador de presença do comprador</label>
                                                            <select class="form-control" id="indicador_presenca">
                                                                <option value="0" <?= (isset($venda)) ? ($venda->indicador_presenca == 0 ? 'selected' : '') : '' ?>>0 - Não se aplica</option>
                                                                <option value="1" <?= (isset($venda)) ? ($venda->indicador_presenca == 1 ? 'selected' : '') : '' ?>>1 - Operação presencial</option>
                                                                <option value="2" <?= (isset($venda)) ? ($venda->indicador_presenca == 2 ? 'selected' : '') : '' ?>>2 - Operação não presencial, pela internet</option>
                                                                <option value="3" <?= (isset($venda)) ? ($venda->indicador_presenca == 3 ? 'selected' : '') : '' ?>>3 - Operação não presencial, Teleatendimento</option>
                                                                <option value="4" <?= (isset($venda)) ? ($venda->indicador_presenca == 4 ? 'selected' : '') : '' ?>>4 - NFC-e em operação com entrega a domicílio</option>
                                                                <option value="5" <?= (isset($venda)) ? ($venda->indicador_presenca == 5 ? 'selected' : '') : '' ?>>5 - Operação presencial, fora do estabelecimento</option>
                                                                <option value="9" <?= (isset($venda)) ? ($venda->indicador_presenca == 9 ? 'selected' : '') : '' ?>>9 - Operação não presenvial, outros</option>
                                                            </select>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-4 parametro_campo" id="campo_intermediador_marketplace">
                                                        <div class="form-group has-error">
                                                            <label for="intermediador_marketplace_id">Marketplace/Intermediador <span id="intermediador_marketplace_span" class="text-danger font-weight-bold" style="display:none">*</span></label>
                                                            <div class="row">
                                                                <div class="col-sm-2" hidden>
                                                                    <div class="input-group">
                                                                        <input type="text" id="intermediador_marketplace_id" class="form-control" value="<?= (isset($venda->intermediador_marketplace)) ? $venda->intermediador_marketplace->codigo : '' ?>">
                                                                        <div id="intermediador_marketplace_spin" class="input-group-append" style="display:none">
                                                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="col-sm-12">
                                                                    <div class="input-group">
                                                                        <span class="form-control span_input" id="intermediador_marketplace"><?= (isset($venda->intermediador_marketplace)) ? $venda->intermediador_marketplace->nome_fantasia : '' ?></span>
                                                                        <div class="input-group-append">
                                                                            <button type="button" id="intermediador_marketplace_btn" class="btn btn-default">
                                                                                <i class="fa fa-search"></i>
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <p id="intermediador_marketplace_p" class="text-danger"></p>
                                                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                                                        </div>
                                                    </div>
                                                    <div class="col-sm-4 parametro_campo" id="campo_intermediador_pagamento">
                                                        <div class="form-group has-error">
                                                            <label for="intermediador_pagamento_id">Intermediador de pagamentos <span id="intermediador_pagamentos_span" class="text-danger font-weight-bold" style="display:none">*</span></label>
                                                            <div class="row">
                                                                <div class="col-sm-2" hidden>
                                                                    <div class="input-group">
                                                                        <input type="text" id="intermediador_pagamento_id" class="form-control" value="<?= (isset($venda->intermediador_pagamento)) ? $venda->intermediador_pagamento->codigo : '' ?>">
                                                                        <div id="intermediador_pagamento_spin" class="input-group-append" style="display:none">
                                                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="col-sm-12">
                                                                    <div class="input-group">
                                                                        <span class="form-control span_input" id="intermediador_pagamento"><?= (isset($venda->intermediador_pagamento)) ? $venda->intermediador_pagamento->nome_fantasia : '' ?></span>
                                                                        <div class="input-group-append">
                                                                            <button type="button" id="intermediador_pagamento_btn" class="btn btn-default">
                                                                                <i class="fa fa-search"></i>
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <p id="intermediador_pagamento_p" class="text-danger"></p>
                                                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- collapse Frete -->
                                <div class="panel-group">
                                    <div class="panel panel-default card">
                                        <div class="panel-heading card-header">
                                            <h5 class="panel-title">
                                                <a data-toggle="collapse" href="#collapseFrete">Frete <span id="iColFrete"><i class="fas fa-angle-down"></i></span></a>
                                            </h5>
                                        </div>
                                        <div id="collapseFrete" class="panel-collapse collapse card-body">
                                            <div class="panel-body">
                                                <div class="row">


                                                    <!-- Modalidade de frete -->
                                                    <div class="col-sm-6">
                                                        <div class="row">
                                                            <div class="col-sm-4">
                                                                <div class="form-group has-error">
                                                                    <label for="frete">Modalidade do frete</label>
                                                                    <select class="form-control" id="frete">
                                                                        <option value="S" <?= isset($venda) ? ($venda->frete == 'S' ? 'selected' : '') : 'selected' ?>>Sem frete</option>
                                                                        <option value="C" <?= isset($venda) ? ($venda->frete == 'C' ? 'selected' : '') : '' ?>>Por conta do Emitente (C.I.F.)</option>
                                                                        <option value="F" <?= isset($venda) ? ($venda->frete == 'F' ? 'selected' : '') : '' ?>>Por conta do destinatário (F.O.B.)</option>
                                                                        <option value="T" <?= isset($venda) ? ($venda->frete == 'T' ? 'selected' : '') : '' ?>>Por conta de terceiros</option>
                                                                        <option value="R" <?= isset($venda) ? ($venda->frete == 'R' ? 'selected' : '') : '' ?>>Pelo próprio rementente</option>
                                                                        <option value="D" <?= isset($venda) ? ($venda->frete == 'D' ? 'selected' : '') : '' ?>>Pelo próprio destinatário</option>
                                                                    </select>
                                                                </div>
                                                            </div>

                                                            <div class="col-sm-8">
                                                                <div class="form-group has-error">
                                                                    <label for="transportadora">Transportadora</label>
                                                                    <div class="row">
                                                                        <div class="col-sm-2" hidden>
                                                                            <div class="input-group">
                                                                                <input type="text" id="transportadora_id" class="form-control" value="<?= (isset($venda->transportadora)) ? $venda->transportadora->codigo : '' ?>">
                                                                                <div id="transportadora_spin" class="input-group-append" style="display:none">
                                                                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        <div class="col-sm-12">
                                                                            <div class="input-group">
                                                                                <span class="form-control span_input" id="transportadora"><?= (isset($venda->transportadora)) ? $venda->transportadora->nome_fantasia : '' ?></span>
                                                                                <div class="input-group-append">
                                                                                    <button type="button" id="transportadora_btn" class="btn btn-default">
                                                                                        <i class="fa fa-search"></i>
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    <p id="intermediador_marketplace_p" class="text-danger"></p>
                                                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div class="row">
                                                            <div class="col-sm-5">
                                                                <div class="row">
                                                                    <div class="col-sm-6">
                                                                        <div class="form-group has-error">
                                                                            <label for="quantidade">Quantidade</label>
                                                                            <input type="number" class="form-control" id="quantidade" value="<?= isset($venda) ? $venda->quantidade : '' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-6">
                                                                        <div class="form-group has-error">
                                                                            <label for="quantidade_fiscal">Qtd/fiscal</label>
                                                                            <input type="number" class="form-control" id="quantidade_fiscal" value="<?= isset($venda) ? $venda->quantidade_fiscal : '' ?>">
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-7">
                                                                <div class="row">
                                                                    <div class="col-sm-4">
                                                                        <div class="form-group has-error">
                                                                            <label for="especie">Espécie</label>
                                                                            <input type="text" class="form-control" id="especie" value="<?= isset($venda) ? $venda->especie : '' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-4">
                                                                        <div class="form-group has-error">
                                                                            <label for="marca">Marca</label>
                                                                            <input type="text" class="form-control" id="marca" value="<?= isset($venda) ? $venda->marca : '' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-4">
                                                                        <div class="form-group has-error">
                                                                            <label for="numero">Número</label>
                                                                            <input type="text" class="form-control" id="numero" value="<?= isset($venda) ? $venda->numero : '' ?>">
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div class="row">
                                                            <div class="col-sm-6">
                                                                <div class="form-group has-error">
                                                                    <label for="valor_frete">Valor do frete</label>
                                                                    <input type="text" class="form-control decimalUnitVendas frete_seguro" value="<?= isset($venda) ? number_format($venda->valor_frete, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>" id="valor_frete">
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-6">
                                                                <div class="form-group has-error">
                                                                    <label for="valor_seguro">Valor do seguro</label>
                                                                    <input type="text" class="form-control decimalUnitVendas frete_seguro" value="<?= isset($venda) ? number_format($venda->valor_seguro, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>" id="valor_seguro">
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <!-- Veículo -->
                                                    <div class="col-sm-6">
                                                        <label>Veículo</label>
                                                        <table class="table table-sm table-bordered table-striped">
                                                            <thead>
                                                                <tr>
                                                                    <th>Placa</th>
                                                                    <th>Estado</th>
                                                                    <th>RNTC (ANTT)</th>
                                                                    </td>
                                                            </thead>
                                                            <tbody>
                                                                <tr>
                                                                    <td><input type="text" id="placa_veiculo" value="<?= isset($venda) ? $venda->placa_veiculo : '' ?>" placeholder="Placa" class="form-control"></td>
                                                                    <td>
                                                                        <select id="estado_veiculo" class="form-control">
                                                                            <?= get_uf_option(isset($venda) ? $venda->estado_veiculo : '') ?>
                                                                        </select>
                                                                    </td>
                                                                    <td><input type="text" id="rntc_veiculo" value="<?= isset($venda) ? $venda->rntc_veiculo : '' ?>" placeholder="RNTC (ANTT)" class="form-control"></td>
                                                                    </td>
                                                                <tr>
                                                                    <td><input type="text" id="placa_reboque_1" value="<?= isset($venda) ? $venda->placa_reboque_1 : '' ?>" placeholder="Placa" class="form-control"></td>
                                                                    <td>
                                                                        <select id="estado_reboque_1" class="form-control">
                                                                            <?= get_uf_option(isset($venda) ? $venda->estado_reboque_1 : '') ?>
                                                                        </select>
                                                                    </td>
                                                                    <td><input type="text" id="rntc_reboque_1" value="<?= isset($venda) ? $venda->rntc_reboque_1 : '' ?>" placeholder="RNTC (ANTT)" class="form-control"></td>
                                                                    </td>
                                                                <tr>
                                                                    <td><input type="text" id="placa_reboque_2" value="<?= isset($venda) ? $venda->placa_reboque_2 : '' ?>" placeholder="Placa" class="form-control"></td>
                                                                    <td>
                                                                        <select id="estado_reboque_2" class="form-control">
                                                                            <?= get_uf_option(isset($venda) ? $venda->estado_reboque_2 : '') ?>
                                                                        </select>
                                                                    </td>
                                                                    <td><input type="text" id="rntc_reboque_2" value="<?= isset($venda) ? $venda->rntc_reboque_2 : '' ?>" placeholder="RNTC (ANTT)" class="form-control"></td>
                                                                    </td>
                                                            </tbody>
                                                        </table>
                                                    </div>

                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- collapse Totais -->
                                <div class="panel-group">
                                    <div class="panel panel-default card">
                                        <div class="panel-heading card-header">
                                            <h5 class="panel-title"><a data-toggle="collapse" href="#collapseTotais">Totais <span id="iColTotais"><i class="fas fa-angle-down"></i></span></a></h5>
                                        </div>
                                        <div id="collapseTotais" class="panel-collapse collapse card-body">
                                            <div class="panel-body">

                                                <!-- Tributos -->
                                                <div class="card">
                                                    <div class="card-header">
                                                        <div class="form-check">
                                                            <input class="form-check-input" type="checkbox" id="tributos" <?= isset($venda) ? ($venda->tributos == 'S' ? 'checked' : '') : 'checked' ?>>
                                                            <label for="tributos" class="form-check-label mb-2">Tributos</label>
                                                        </div>
                                                    </div>
                                                    <div id="dvTributos" class="card-body" <?= (isset($venda) && $venda->tributos != 'S') ? "style='display:none'" : '' ?>>
                                                        <!-- Tributos Federais -->
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Tributos Federais
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="base_ipi">Base de IPI</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="base_ipi" value="<?= (isset($venda)) ? number_format($venda->base_ipi, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="total_ipi">Valor de IPI</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="total_ipi" value="<?= (isset($venda)) ? number_format($venda->total_ipi, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <div class="form-check">
                                                                                <input class="form-check-input" type="checkbox" id="subtr_irff" <?= (isset($venda) && $venda->subtr_irff == 'S') ? 'checked' : '' ?>>
                                                                                <label for="subtr_irff" class="form-check-label mb-2">Total de IRRF</label>
                                                                            </div>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="irrf" value="<?= (isset($venda)) ? number_format($venda->irrf, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>" <?= (!isset($venda) || $venda->subtr_irff == 'N') ? 'readonly' : '' ?>>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <div class="form-check">
                                                                                <input class="form-check-input" type="checkbox" id="subtr_inss" <?= (isset($venda) && $venda->subtr_inss == 'S') ? 'checked' : '' ?>>
                                                                                <label for="subtr_inss" class="form-check-label mb-2">Total de INSS</label>
                                                                            </div>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="inss" value="<?= (isset($venda)) ? number_format($venda->inss, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>" <?= (!isset($venda) || $venda->subtr_inss == 'N') ? 'readonly' : '' ?>>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="confins_dest">Valor de CONFINS</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="confins_dest" value="<?= (isset($venda)) ? number_format($venda->confins_dest, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="pis_dest">Valor de PIS/PASEP</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="pis_dest" value="<?= (isset($venda)) ? number_format($venda->pis_dest, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="csll_dest">Total de CSLL</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="csll_dest" value="<?= (isset($venda)) ? number_format($venda->csll_dest, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <!-- Tributos Estaduais -->
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Tributos Estaduais
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="base_icms">Base de ICMS</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="base_icms" value="<?= (isset($venda)) ? number_format(0, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="valor_icms">Valor de ICMS</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="valor_icms" value="<?= (isset($venda)) ? number_format(0, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="valor_icms_sub">Valor de ICMS/ST</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="valor_icms_sub" value="<?= (isset($venda)) ? number_format($venda->valor_icms_sub, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="base_icms_sub">Base de ICMS/ST</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="base_icms_sub" value="<?= (isset($venda)) ? number_format($venda->base_icms_sub, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="valor_icms_rec">Valor de ICMS/Recolhimento</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="valor_icms_rec" value="<?= (isset($venda)) ? number_format($venda->valor_icms_rec, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="base_fcp">Base de FCP</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="base_fcp" value="<?= (isset($venda)) ? number_format($venda->base_fcp, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="valor_fcp">FCP</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="valor_fcp" value="<?= (isset($venda)) ? number_format($venda->valor_fcp, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="valor_difal">DIFAL</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="valor_difal">
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <!-- Tributos Municipais -->
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Tributos Municipais
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="base_issqn">Base de cálculo ISSQN</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="base_issqn" value="<?= (isset($venda)) ? number_format($venda->base_issqn, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="issqn">Total de ISSQN</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="issqn" value="<?= (isset($venda)) ? number_format($venda->issqn, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="issqn_retido">Total de ISSQN retido</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="issqn_retido" value="<?= (isset($venda)) ? number_format($venda->issqn_retido, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                <!-- Despesas -->
                                                <div class="card">
                                                    <div class="card-header">
                                                        Despesas
                                                    </div>
                                                    <div class="card-body">
                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="frete_seguro">Frete + Seguro</label>
                                                                    <input type="text" class="form-control decimalUnitVendas total_geral" id="frete_seguro" value="<?= (isset($venda)) ? number_format($venda->valor_frete + $venda->valor_seguro, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="outras_despesas">Outras despesas</label>
                                                                    <input type="text" class="form-control decimalUnitVendas total_geral" id="outras_despesas" value="<?= (isset($venda)) ? number_format($venda->outras_despesas, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                <!-- Produtos -->
                                                <div class="card">
                                                    <div class="card-header">
                                                        Produtos
                                                    </div>
                                                    <div class="card-body">
                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="qtde_produtos">Quantidade total</label>
                                                                    <input type="text" class="form-control decimalQtdeVendas" id="qtde_produtos" readonly>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="total_produtos">Total bruto </label>
                                                                    <input type="text" class="form-control decimalUnitVendas" id="total_produtos" value="<?= (isset($venda)) ? number_format($venda->total_produtos, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>" readonly>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="per_desconto_produto">% desconto </label>
                                                                    <input type="text" class="form-control decimalUnitVendas" id="per_desconto_produto" value="<?= (isset($venda)) ? number_format($venda->per_desconto_produto, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                    <span class="per_desc_max"></span>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="desconto_produto">Total de desconto </label>
                                                                    <input type="text" class="form-control decimalUnitVendas total_geral" id="desconto_produto" value="<?= (isset($venda)) ? number_format($venda->desconto_produto, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                <!-- Serviços -->
                                                <div class="card">
                                                    <div class="card-header">
                                                        Serviços
                                                    </div>
                                                    <div class="card-body">
                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="qtde_servicos">Quantidade total</label>
                                                                    <input type="text" class="form-control decimalQtdeVendas" id="qtde_servicos" readonly>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="total_servico">Total bruto </label>
                                                                    <input type="text" class="form-control decimalUnitVendas" id="total_servico" value="<?= (isset($venda)) ? number_format($venda->total_servico, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>" readonly>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="per_desconto_servico">% desconto </label>
                                                                    <input type="text" class="form-control decimalUnitVendas" id="per_desconto_servico" value="<?= (isset($venda)) ? number_format($venda->per_desconto_servico, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                    <span class="per_desc_max"></span>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="desconto_servico">Total de desconto </label>
                                                                    <input type="text" class="form-control decimalUnitVendas total_geral" id="desconto_servico" value="<?= (isset($venda)) ? number_format($venda->desconto_servico, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <!-- Orçamento -->
                                                <div class="card">
                                                    <div class="card-header">
                                                        Orçamento
                                                    </div>
                                                    <div class="card-body">
                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="adic_financeiro">Adicional financeiro</label>
                                                                    <input type="text" class="form-control decimalUnitVendas total_geral" id="adic_financeiro" value="<?= (isset($venda)) ? number_format($venda->adic_financeiro, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="total_geral">Total de orçamento</label>
                                                                    <input type="text" class="form-control decimalUnitVendas" id="total_geral" value="<?= isset($venda) ? number_format($venda->total_geral, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ',', '.') : '0,00' ?>" readonly>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- Collapse Parcelas -->
                                <div class="panel-group">
                                    <div class="panel panel-default card">
                                        <div class="panel-heading card-header">
                                            <h5 class="panel-title"><a data-toggle="collapse" href="#collapseParcelas">Parcelas <span id="iColParcelas"><i class="fas fa-angle-down"></i></span></a></h5>
                                        </div>
                                        <div id="collapseParcelas" class="panel-collapse collapse card-body">
                                            <div class="panel-body">
                                                <?php if (session()->get('user_data')['tipo'] != "T"): ?>
                                                    <div class="row mb-4">
                                                        <div class="col-sm-6">
                                                            <label for="forma_pagamento_id">Forma de pagamento <span class="text-danger font-weight-bold">*</span></label>

                                                            <div class="row">
                                                                <div class="col-sm-2" hidden>
                                                                    <div class="input-group">
                                                                        <input type="text" id="forma_pagamento_id" name="forma_pagamento_id" class="form-control" value="<?= (isset($venda->forma_pagamento)) ? $venda->forma_pagamento->codigo : '' ?>" required>
                                                                        <div id="forma_pagamento_spin" class="input-group-append" style="display:none">
                                                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="col-sm-12">
                                                                    <div class="input-group">
                                                                        <span class="form-control span_input" id="forma_pagamento"><?= (isset($venda->forma_pagamento)) ? $venda->forma_pagamento->descricao : '' ?></span>
                                                                        <div class="input-group-append">
                                                                            <button type="button" id="forma_pagamento_btn" class="btn btn-default">
                                                                                <i class="fa fa-search"></i>
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <p id="forma_pagamento_p" class="text-danger"></p>
                                                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                                                        </div>
                                                    </div>
                                                <?php endif ?>
                                                <div class="table-responsive">
                                                    <table class="table table-sm table-bordered table-striped">
                                                        <thead>
                                                            <tr>
                                                                <th>Parcela</th>
                                                                <th>Valor</th>
                                                                <th>Vencimento</th>
                                                                <th>Dia</th>
                                                                <th>Prazo</th>
                                                                <th>Tipo de recebimento</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody id="tb_parcelas">
                                                            <?php
                                                            if (isset($venda) && count($venda->parcelas) > 0) {
                                                                $semana = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

                                                                $cnt = 0;
                                                                foreach ($venda->parcelas as $parcela) {
                                                                    // echo "<pre>";
                                                                    // var_dump($parcela);
                                                                    // echo "</pre>";
                                                                    $data_inicio = new DateTime();
                                                                    $data_fim = new DateTime($parcela->vencimento);
                                                                    $dateInterval = $data_inicio->diff($data_fim);
                                                            ?>
                                                                    <tr>
                                                                        <td>
                                                                            <input type=hidden id="parcela_tp_receb_<?= $parcela->parcela ?>" value="<?= $parcela->tipo_receb->codigo ?>">
                                                                            <input type=hidden class="parcelas_seq" value="<?= $parcela->parcela ?>">
                                                                            <?= $parcela->parcela ?>
                                                                        </td>
                                                                        <td><input id="valor_parcela_<?= $cnt ?>" class="form-control form-control-sm decimalUnitVendas parcelas_valor" value="<?= number_format($parcela->valor, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ',', '.') ?>"></td>
                                                                        <td><input id="parcela_vencimento_<?= $cnt ?>" type="date" class="form-control form-control-sm parcelas_vencimento" value="<?= $parcela->vencimento ?>"></td>
                                                                        <td><span id="parcela_semana_<?= $cnt ?>"><?= $semana[date('w', strtotime($parcela->vencimento))] ?></span></td>
                                                                        <td><span id="parcela_span_<?= $cnt ?>"><?= $dateInterval->days + 1 ?></span></td>
                                                                        <td>
                                                                            <select id='parcela_tipo_recebimento_<?= $cnt ?>' class='form-control form-control-sm parcelas_tipo_recebimento'>
                                                                                <option value="<?= $parcela->tipo_receb->codigo ?>"><?= $parcela->tipo_receb->nome ?></option>
                                                                            </select>
                                                                        </td>
                                                                    </tr>
                                                            <?php
                                                                    $cnt++;
                                                                }
                                                            }
                                                            ?>
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- Grid Photos -->
                                <div class="col-md-12" id="div_fotos">
                                    <div class="card card-default">
                                        <div class="card-header">
                                            <h3 class="card-title">
                                                Fotos da Ordem de Serviço
                                            </h3>
                                        </div>
                                        <div class="card-body">
                                            <div class="row">
                                                <div class="col-md-3 mb-3">
                                                    <div id="caminho_fotos"></div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <!-- Exibição da Foto Grande -->
                                <!-- Lightbox para exibição da imagem ampliada -->
                                <div id="lightbox" style="display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); justify-content: center; align-items: center; z-index: 99999;">
                                    <div style="position: relative;">
                                        <button id="close-lightbox" style="position: absolute; top: 10px; right: 10px; background: rgba(0, 0, 0, 0.5); border: none; outline: none; font-size: 25px; color: white; cursor: pointer; border-radius: 50%; width: 35px; height: 35px; display: flex; align-items: center; justify-content: center;"><i class="bi bi-x"></i></button>
                                        <img id="lightbox-img" src="" style="max-width: 95vw; max-height: 95vh; border: 5px solid white; display: block;">
                                    </div>
                                </div>


                            </div>

                            <?php if (session()->get('user_data')['tipo'] == "T" && isset($venda)): ?>
                                <div class="form-check">
                                    <input class="form-check-input" type="checkbox" name="imprimir" id="imprimir" checked>
                                    <label for="imprimir" class="form-check-label mb-2">Imprimir via</label>
                                </div>
                            <?php endif ?>

                            <button type="button" id="salvar_btn" class="btn btn-primary mr-2">Salvar</button>

                            <?php if (session()->get('user_data')['tipo'] != "T"): ?>
                                <button type="button" id="salvar_finalizar_btn" class="btn btn-secondary">Salvar e Finalizar</button>
                            <?php endif ?>
                        </form>
                    </div>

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
                            <th id="teste_nome">Nome</th>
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

<!-- Setor de estoque -->
<div class="modal fade" id="modal-setEstoque" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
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
                <table id="datatable-dt_setEstoque" class="table" style="cursor:pointer">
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

<!-- Tipo pedido -->
<div class="modal fade" id="modal-tipo_pedido" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Tipo de pedido</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-tipo_pedido" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descricao</th>
                            <th>Ativo</th>
                            <th>Compras</th>
                            <th>Vendas</th>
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
                        <p id="produto_ref"></p>
                        <p id="preco_ref"></p>
                        <p id="estoque_real_ref"></p>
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

<!-- Produto Impostos -->
<div class="modal fade" id="modal-impostos" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Impostos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">

                <!-- Tributos Federais -->
                <div class="card">
                    <div class="card-header">
                        Tributos Federais
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de IPI</label>
                                    <span id="m_base_ipi"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de IPI</label>
                                    <span id="m_valor_ipi"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Regra PIS / CONFINS</label>
                                    <span id="m_regra_pis_cofins"></span>
                                </div>
                            </div>

                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de PIS</label>
                                    <span id="m_aliquota_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de PIS</label>
                                    <span id="m_incidencia_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de PIS</label>
                                    <span id="m_base_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de PIS</label>
                                    <span id="m_valor_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>CST PIS</label>
                                    <span id="m_cst_pis"></span>
                                </div>
                            </div>


                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de COFINS</label>
                                    <span id="m_aliquota_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de COFINS</label>
                                    <span id="m_incidencia_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de COFINS</label>
                                    <span id="m_base_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de COFINS</label>
                                    <span id="m_valor_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>CST COFINS</label>
                                    <span id="m_cst_cofins"></span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Tributos Estaduais -->
                <div class="card">
                    <div class="card-header">
                        Tributos Estaduais
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Regra ICMS</label>
                                    <span id="m_regra_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de ICMS</label>
                                    <span id="m_aliquota_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de ICMS</label>
                                    <span id="m_incidencia_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de ICMS</label>
                                    <span id="m_base_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de ICMS</label>
                                    <span id="m_valor_icms"></span>
                                </div>
                            </div>

                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de ICMS Subtração</label>
                                    <span id="m_aliquota_icms_subtracao"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de ICMS Subtração</label>
                                    <span id="m_incidencia_icms_subtracao"></span>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de ICMS ST</label>
                                    <span id="m_aliquota_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de ICMS ST</label>
                                    <span id="m_incidencia_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Margem de ICMS ST</label>
                                    <span id="m_margem_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Pauta de ICMS ST</label>
                                    <span id="m_pauta_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de ICMS ST</label>
                                    <span id="m_base_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de ICMS ST</label>
                                    <span id="m_valor_icmsst"></span>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Regra FCP</label>
                                    <span id="m_regra_fcp"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de FCP</label>
                                    <span id="m_aliquota_fcp"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de FCP</label>
                                    <span id="m_base_fcp"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de FCP</label>
                                    <span id="m_valor_fcp"></span>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label>Alíquota de DIFAL</label>
                                    <span id="m_aliquota_difal"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label>Base de DIFAL</label>
                                    <span id="m_base_difal"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label>Valor de DIFAL</label>
                                    <span id="m_valor_difal"></span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>


            </div>
            <div class="modal-footer">
                <input type="hidden" id="position">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Padronizado -->
<div class="modal fade" id="modal-padronizado" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Padronizado</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <!-- <div class="row">
                    <div class="col-sm-12">
                        <div class="form-group has-error">
                            <label for="tabela_ref">Tabela de Preços</label>
                            <div class="row">
                                <div class="col-sm-2">
                                    <div class="input-group">
                                        <input type="text" id="mp_tabela" class="form-control" value="<?= (isset($venda->tabela)) ? $venda->tabela->codigo : '' ?>">
                                        <div id="mp_tabela_spin" class="input-group-append" style="display:none">
                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-sm-10">
                                    <div class="input-group">
                                        <span class="form-control span_input" id="mp_tabela_ref"><?= (isset($venda->tabela)) ? $venda->tabela->descricao : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="mp_tabela_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="mp_tabela_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                </div> -->

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <label for="mp_padronizado">Padronizado</label>
                            <div class="row">
                                <div class="col-sm-12">
                                    <div class="input-group">
                                        <input type="text" id="padronizado_id" class="form-control">
                                        <div class="input-group-append">
                                            <button type="button" id="padronizado_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                    <div id="padronizado_spin" class="input-group-append" style="display:none">
                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                    </div>
                                </div>
                            </div>
                            <p id="padronizado_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="mp_quantidade">Quantidade</label>
                            <input type="text" class="form-control modalPadronizadoInput decimalQtdeVendas" id="mp_quantidade" name="mp_quantidade" placeholder="Quantidade" min="1">
                        </div>
                    </div>
                </div>

                <!-- <div class="row">
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_preco">Preço</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_preco" name="mp_preco" placeholder="Preço">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_per_desc">% de desc</label>
                            <div class="input-group">
                            <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_per_desc" name="mp_per_desc" placeholder="% de desconto">
                                <div class="input-group-prepend">
                                    <span class="input-group-text">%</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_desconto">Desconto</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_desconto" name="mp_desconto" placeholder="Desconto">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_total">Total</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_total" name="mp_total" placeholder="Total" readonly>
                            </div>
                        </div>
                    </div>
                </div> -->

                <div class="row">
                    <div class="col-sm-12">
                        <p id="padronizado_ref">
                        <p>
                        <p id="mp_preco_ref">
                        <p>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <input type="hidden" id="position">
                <button type="button" id="btnPadronizadoAdd" class="btn btn-primary">Adicionar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Servico -->
<div class="modal fade" id="modal-servico" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Serviço</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <label for="m_servico">Serviço</label>
                            <div class="input-group">
                                <input type="text" id="servico_id" class="form-control">
                                <div class="input-group-append">
                                    <button type="button" id="servico_btn" class="btn btn-default">
                                        <i class="fa fa-search"></i>
                                    </button>
                                </div>
                            </div>
                            <p id="servico_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_qtd">Quantidade</label>
                            <input type="text" class="form-control modalProdutoInput decimalQtdeVendas" id="m_servico_qtd" placeholder="Quantidade">
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_preco">Preço</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_servico_preco" placeholder="Preço">
                            </div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_per_desc">% de desc</label>
                            <div class="input-group">
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_servico_per_desc" placeholder="% de desconto">
                                <div class="input-group-prepend">
                                    <span class="input-group-text">%</span>
                                </div>
                            </div>
                            <span class="per_desc_max"></span>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_desconto">Desconto</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_servico_desconto" placeholder="Desconto">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_total">Total</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_servico_total" placeholder="Total" readonly>
                            </div>
                        </div>
                    </div>
                </div>

                <p id="servico_ref">
                <p>
                <p id="servico_preco_ref">
                <p>
            </div>
            <div class="modal-footer">
                <button type="button" id="btnServicoAdd" class="btn btn-primary">Adicionar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Produtos/Serviços das ultimas compras -->
<div class="modal fade" id="modal-produtos_servicos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modal_title-produtos_servicos">Produtos comprados pelo cliente</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-produtos_servicos" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Pedido</th>
                            <th>Data</th>
                            <th>Quantidade</th>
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

<!-- Tabela de preços -->
<div class="modal fade" id="modal-tabela_precos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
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

<!-- Marketplace Intermediador -->
<div class="modal fade" id="modal-marketplace" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Intermediador/Marketplace</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-marketplace" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasía</th>
                            <th>Tipo</th>
                            <th>Para o consumo</th>
                            <th>Contribuinte</th>
                            <th>Ativo</th>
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

<!-- Intermediador de pagamento -->
<div class="modal fade" id="modal-inter_pagamento" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Intermediador de pagamento</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-inter_pagamento" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasía</th>
                            <th>Tipo</th>
                            <th>Para o consumo</th>
                            <th>Contribuinte</th>
                            <th>Ativo</th>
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

<!-- Transportadora -->
<div class="modal fade" id="modal-transportadora" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Transportadora</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-transportadora" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasía</th>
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

<!-- Forma de pagamento -->
<div class="modal fade" id="modal-forma_pagamento" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Forma de pagamento</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-forma_pagamento" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Descrição</th>
                            <th>Prazo médio</th>
                            <th>Acréscimo</th>
                            <th>Desconto</th>
                            <th>Desc. máximo</th>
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
                <div class="alert alert-info py-2 px-3 mb-2 small">
                    <i class="fas fa-info-circle mr-1"></i> Busca por código, descrição, código de barras, código interno ou marca. Para busca exata, digite o código seguido de caractere especial (ex: <code>10.</code> ou <code>10#</code>).
                </div>
                <table id="datatable-add_product" class="table table-hover table-striped align-middle" style="cursor:pointer; width: 100%;">
                    <thead>
                        <tr>
                            <th style="width: 50px;">Foto</th>
                            <th style="width: 80px;">Cód.</th>
                            <th>Descrição</th>
                            <th>Marca</th>
                            <th style="width: 90px;">Estoque</th>
                            <th style="width: 100px;">Preço</th>
                            <th style="width: 90px;">Fracionável</th>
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

<!-- Add Padronizados -->
<div class="modal fade" id="modalAddPadronizado" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Padronizado</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-add_padronizado" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Preço</th>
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

<!-- Add Servicos -->
<div class="modal fade" id="modalAddServico" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Serviço</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-add_servico" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Grade</th>
                            <th>Preço</th>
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

<!-- <script type="module" src='/dist/js/pages/sales_new.js?v=0.1'></script> -->

<script>
    window.userId = <?= json_encode(session('user_data')['id'] ?? null) ?>;
    window.getSalesRedirectUrl = function(subpath) {
        subpath = (subpath !== undefined && subpath !== null ? String(subpath) : 'general/sales').replace(/^\/+/, '');
        var origin = window.location.origin;
        var pathname = window.location.pathname || '';
        var match = pathname.match(/^(.*?)(?:\/general)?\/sales(?:\/|$)/i);
        if (match && typeof match[1] === 'string') {
            var prefix = match[1].replace(/\/+$/, '');
            return origin + (prefix ? prefix : '') + (subpath ? '/' + subpath : '');
        }
        var segments = pathname.replace(/^\/+|\/+$/g, '').split('/');
        var systemRoutes = ['sales', 'general', 'auth', 'admin', 'financial', 'purchase', 'products', 'dashboard', 'ppcp', 'param'];
        if (segments.length > 0 && segments[0] && systemRoutes.indexOf(segments[0].toLowerCase()) === -1) {
            return origin + '/' + segments[0] + (subpath ? '/' + subpath : '');
        }
        return origin + (subpath ? '/' + subpath : '');
    };
    window.salesRedirectUrl = window.getSalesRedirectUrl('general/sales');
    window.salesWorkOrderRedirectUrl = window.getSalesRedirectUrl('general/sales/work_order');
    window.appBaseUrl = window.getSalesRedirectUrl('').replace(/\/+$/, '') + '/';
</script>
<?= $this->endSection() ?>