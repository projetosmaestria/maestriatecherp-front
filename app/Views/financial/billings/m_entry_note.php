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

    /* Adicione isso ao seu CSS */
    .money {
        text-align: right;
    }

    #tabela-produtos th,
    #tabela-produtos td {
        vertical-align: middle;
    }

    #lista-produtos tr:hover {
        background-color: #f5f5f5;
    }

    .btn-acoes {
        white-space: nowrap;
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
                        <input type="hidden" id="decimal_prod_unit" value="2">
                        <input type="hidden" id="decimal_prod_qtde" value="1">
                        <input type="hidden" id="decimal_prod_unit_compras" value="2">
                        <input type="hidden" id="decimal_prod_qtde_compras" value="1">
                        <input type="hidden" id="decimal_prod_unit_vendas" value="2">
                        <input type="hidden" id="decimal_prod_qtde_vendas" value="1">
                        <input type="hidden" id="cobranca_frete" value="1">
                        <input type="hidden" id="valor_frete" name="valor_frete" value="0">
                        <input type="hidden" id="outras_despesas" name="outras_despesas" value="0">
                        <input type="hidden" id="valor_seguro" name="valor_seguro" value="0">
                        <input type="hidden" id="total_ipi" name="total_ipi" value="0">
                        <input type="hidden" id="valor_icms_sub" name="valor_icms_sub" value="0">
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
                                    <label for="transacao">Transação <span class="text-danger font-weight-bold">*</span></label>
                                    <select class="form-control" id="transacao" required></select>
                                </div>
                            </div>
                            <!-- Série -->
                            <div class="col-sm-2 parametro_campo" id="campo_serie">
                                <div class="form-group">
                                    <label for="serie">Série <span class="text-danger font-weight-bold">*</span></label>
                                    <select class="form-control" id="serie" required></select>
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
                                                    <button type="button" class="btn btn-success" id="novoClie" data-toggle="modal" data-target="#modal-novo_fornecedor" title="Novo fornecedor" disabled>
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
                                                <span class="form-control span_input" id="plano_financeiro" disabled ><?= (isset($venda->plano_financeiro)) ? $venda->plano_financeiro->nome : '' ?></span>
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
                                    <label for="centro_custo">Centro de custo <span class="text-danger font-weight-bold">*</span></label>
                                    <div class="row">
                                        <div class="col-sm-2" hidden>
                                            <div class="input-group">
                                                <input type="text" id="centro_custo_id" name="centro_custo_id" class="form-control" value="<?= (isset($venda->centro_custo)) ? $venda->centro_custo->codigo : '' ?>" required>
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

                <!-- Tabela Produtos -->
                <div class="card card-default parametro_campo disabled-section" id="campo_bloco_produtos">
                    <div class="card-header">
                        Produtos
                    </div>
                    <div class="card-body">
                        <div class="table-responsive">
                            <table class="table table-sm table-bordered table-striped" id="tabela-produtos">
                                <thead>
                                    <tr>
                                        <th width="5%">Código</th>
                                        <th width="35%">Descrição</th>
                                        <th width="10%">Quantidade</th>
                                        <th width="10%">Preço Unit.</th>
                                        <th width="10%">% Desc.</th>
                                        <th width="10%">Valor Desc.</th>
                                        <th width="10%">Total</th>
                                        <th width="10%">Ações</th>
                                    </tr>
                                </thead>
                                <tbody id="lista-produtos">
                                    <!-- Produtos serão adicionados aqui dinamicamente -->
                                </tbody>
                                <tfoot>
                                    <tr>
                                        <td colspan="6" class="text-right"><strong>Total R$:</strong></td>
                                        <td colspan="2"><input type="text" class="form-control" id="total_geral" value="0,00" readonly="" style="text-align: right;" inputmode="decimal"></td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                        <button type="button" class="btn btn-primary mt-3" id="btn-adicionar-produto">
                            <i class="fas fa-plus"></i> Adicionar Produto
                        </button>
                    </div>
                </div>

                <!-- Tabela Parcelas -->
                <div class="card card-default parametro_campo disabled-section" id="campo_bloco_parcelas">
                    <div class="card-header">
                        Parcelas
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-sm-4">
                                <div class="form-group has-error">
                                    <label for="forma_pagamento">Forma de pagamento <span class="text-danger font-weight-bold">*</span></label>
                                    <div class="row">
                                        <div class="col-sm-4" hidden>
                                            <div class="input-group">
                                                <input type="text" id="forma_pagamento_id" name="forma_pagamento_id" class="form-control" value="" required>
                                                <div id="forma_pagamento_spin" class="input-group-append" style="display:none">
                                                    <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="col-sm-12">
                                            <div class="input-group">
                                                <span class="form-control span_input" id="forma_pagamento"></span>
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
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm table-bordered table-striped">
                                <thead>
                                    <tr>
                                        <th width="10%">Parc</th>
                                        <th width="20%">Valor</th>
                                        <th width="20%">Vencimento</th>
                                        <th width="20%">Dia</th>
                                        <th width="10%">Prazo</th>
                                        <th width="20%">Tipo de recebimento</th>
                                    </tr>
                                </thead>
                                <tbody id="tb_parcelas">
                                    <!-- Parcels serão adicionadas aqui dinamicamente -->
                                </tbody>
                            </table>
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

<!-- Modal Produtos (atualizado) -->
<div class="modal fade" id="modal-produtos" tabindex="-1" role="dialog" aria-labelledby="modalProdutosLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modalProdutosLabel">Selecionar Produtos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <!-- <div class="alert alert-info mb-3" id="alerta-tabela-preco">
                    <i class="fas fa-info-circle"></i> Selecione uma tabela de preço para carregar os produtos disponíveis.
                </div>

                <div class="row mb-3">
                    <div class="col-md-12">
                        <div class="form-group">
                            <label for="filtro-tabela-preco">Tabela de Preço</label>
                            <select class="form-control" id="filtro-tabela-preco">
                                <option value="">Selecione uma tabela</option>
                            </select>
                        </div>
                    </div>
                </div> -->
                <div class="table-responsive">
                    <table class="table table-sm table-bordered table-striped table-hover" id="tabela-selecao-produtos">
                        <thead>
                            <tr>
                                <th width="10%">Código</th>
                                <th width="40%">Descrição</th>
                                <th width="15%">Custo</th>
                                <th width="15%">Estoque</th>
                                <th width="10%">Unidade</th>
                            </tr>
                        </thead>
                        <tbody id="lista-selecao-produtos">
                            <!-- <tr>
                                <td colspan="5" class="text-center">Selecione uma tabela de preço para carregar os produtos</td>
                            </tr> -->
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Quantidade/Preço -->
<div class="modal fade" id="modal-quantidade-preco" tabindex="-1" role="dialog" aria-labelledby="modalQuantidadePrecoLabel" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modalQuantidadePrecoLabel">Informar Quantidade e Preço</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <input type="hidden" id="produto-id">
                <input type="hidden" id="produto-codigo">
                <input type="hidden" id="produto-descricao">
                <input type="hidden" id="produto-unidade">
                <input type="hidden" id="produto-preco-base">

                <div class="form-group">
                    <label for="produto-quantidade">Quantidade</label>
                    <input type="number" class="form-control" id="produto-quantidade" min="0.01" step="0.01" value="1">
                </div>
                <div class="form-group">
                    <label for="produto-preco">Preço Unitário</label>
                    <input type="text" class="form-control money" id="produto-preco">
                </div>
                <div class="form-group">
                    <label for="produto-desconto-tipo">Tipo de Desconto</label>
                    <select class="form-control" id="produto-desconto-tipo">
                        <option value="porcentagem">Porcentagem</option>
                        <option value="valor">Valor</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="produto-desconto-valor">Valor do Desconto</label>
                    <input type="text" class="form-control money" id="produto-desconto-valor" value="0">
                </div>
                <div class="form-group">
                    <label for="produto-total">Total</label>
                    <input type="text" class="form-control" id="produto-total" readonly>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btn-confirmar-produto">Confirmar</button>
            </div>
        </div>
    </div>
</div>

<!-- Empresas -->
<div class="modal fade" id="modal-empresa" tabindex="-1" role="dialog" aria-labelledby="modal-empresa">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Empresas</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-empresas" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-empresas">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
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
                <div class="mb-2">
                    <input type="text" id="m_busca-fornecedores" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-fornecedores">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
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
                            <label for="novo_f_chave_pix">Chave Pix</label>
                            <input type="text" class="form-control" id="novo_f_chave_pix" name="novo_f_chave_pix" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-primary" id="novoFornecedor_btn">Salvar</button>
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
                            <label for="edit_f_chave_pix">Chave Pix</label>
                            <textarea class="form-control" id="edit_f_chave_pix" name="edit_f_chave_pix" rows="1"></textarea>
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
                <button type="button" class="close" data-bs-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-setor_estoque" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-setor_estoque">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-bs-dismiss="modal">Fechar</button>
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
                <div class="mb-2">
                    <input type="text" id="m_busca-centro_custo" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-centro_custo">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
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
                <div class="mb-2">
                    <input type="text" id="m_busca-vendedores" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-vendedores">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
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

<!-- Plano Financeiro -->
<div class="modal fade" id="modal-plano_financeiro" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Plano Financeiro</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-plano_financeiro" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-plano_financeiro">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Forma pagamento -->
<div class="modal fade" id="modal-forma_pagamento" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Forma Pagamento</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-forma_pagamento" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-forma_pagamento">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>

<?= $this->section('scripts') ?>
<?= $this->endSection() ?>