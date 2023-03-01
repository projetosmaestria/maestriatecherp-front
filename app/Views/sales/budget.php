<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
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
                            <?php/* <li class="breadcrumb-item active"><?= (!isset($venda)) ? 'Criar Novo Orçamento' : 'Editar Novo Orçamento' ?></li> */?>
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
                                <h3 class="card-title"><?= (!isset($venda)) ? 'Criando Novo Orçamento' : 'Editando Orçamento id ' ?></h3>
                            </div>
                            <div class="card-body">
                                <form id="desc-form" class="needs-validation" onSubmit="return false" novalidate>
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
                                                <div class="input-group">
                                                    <input type="hidden" name="filial_id" value="<?= (isset($venda)) ? $venda->filial : '' ?>">
                                                    <input type="search" class="form-control" id="filial" name="filial" placeholder="Busque uma empresa" value="<?= (isset($venda)) ? $venda->filial : '' ?>" required>
                                                    <div class="input-group-append">
                                                        <button type="button" class="btn btn-default" onclick="getEmpresa()">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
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
                                                <input type="time" class="form-control" id="hora_cadastro" name="hora_cadastro" value="<?= (isset($venda)) ? $venda->hora_cadastro : date('H:i:s') ?>" required>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="row">
                                        <div class="col-sm-4">
                                            <div class="form-group has-error">
                                                <label for="cliente">Cliente <span class="text-danger font-weight-bold">*</span></label>
                                                <div class="input-group">
                                                    <input type="hidden" id="cliente_id" name="cliente_id" value="<?= (isset($venda)) ? $venda->cliente : '' ?>">
                                                    <input type="search" class="form-control" id="cliente" name="cliente" placeholder="Busque um cliente" value="<?= (isset($venda)) ? $venda->cliente : '' ?>" required>
                                                    <div class="input-group-append">
                                                        <button type="button" class="btn btn-default" onclick="getCliente()">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                                <div class="invalid-feedback">Por favor preencha o campo!</div>
                                            </div>
                                        </div>
                                        <div class="col-sm-4">
                                            <div class="form-group has-error">
                                                <label for="vendedor">Vendedor <span class="text-danger font-weight-bold">*</span></label>
                                                <div class="input-group">
                                                    <input type="hidden" id="vendedor_id" name="vendedor_id" value="<?= (isset($venda)) ? $venda->vendedor : '' ?>">
                                                    <input type="search" class="form-control" id="vendedor" name="vendedor" placeholder="Busque um vendedor" value="<?= (isset($venda)) ? $venda->vendedor : '' ?>" required>
                                                    <div class="input-group-append">
                                                        <button type="button" class="btn btn-default" onclick="getVendedor()">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                                <div class="invalid-feedback">Por favor preencha o campo!</div>
                                            </div>
                                        </div>
                                
                                        <div class="col-sm-2">
                                            <div class="form-group has-error">
                                                <label for="previsao_entrega">Data de Prev. Entrega <span class="text-danger font-weight-bold">*</span></label>
                                                <input type="date" class="form-control" id="previsao_entrega" name="previsao_entrega" value="<?= (isset($venda)) ? $venda->previsao_entrega : '' ?>" required>
                                            </div>
                                        </div>
                                        <div class="col-sm-2">
                                            <div class="form-group has-error">
                                                <label for="hora_previsao">Hora de Prev. Entrega <span class="text-danger font-weight-bold">*</span></label>
                                                <input type="time" class="form-control" id="hora_previsao" name="hora_previsao" value="<?= (isset($venda)) ? $venda->hora_previsao : '' ?>" required>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="row">
                                        <div class="col-sm-2">
                                            <div class="form-group has-error">
                                                <label for="contato">Contato</label>
                                                <input type="text" class="form-control" id="contato" name="contato" value="<?= (isset($venda)) ? $venda->contato : '' ?>">
                                            </div>
                                        </div>
                                        <div class="col-sm-3">
                                            <div class="form-group has-error">
                                                <label for="setor">Setor de estoque</label>
                                                <div class="input-group">
                                                    <input type="hidden" id="setEstoque_id" name="setEstoque_id" value="<?= (isset($venda)) ? $venda->setor : '' ?>">
                                                    <input type="search" class="form-control" id="setor" name="setor" placeholder="Setor de estoque" value="<?= (isset($venda)) ? $venda->setor : '' ?>">
                                                    <div class="input-group-append">
                                                        <button type="button" class="btn btn-default" onclick="getEstoque()">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                                <div class="invalid-feedback">Por favor preencha o campo!</div>
                                            </div>
                                        </div>
                                        <div class="col-sm-3">
                                            <div class="form-group has-error">
                                                <label for="centro_custo">Centro de custo</label>
                                                <div class="input-group">
                                                    <input type="hidden" id="centro_custo_id" name="centro_custo_id" value="<?= (isset($venda)) ? $venda->centro_custo : '' ?>">
                                                    <input type="search" class="form-control" id="centro_custo" name="centro_custo" placeholder="Centro de custo" value="<?= (isset($venda)) ? $venda->class_fiscal : '' ?>">
                                                    <div class="input-group-append">
                                                        <button type="button" class="btn btn-default" onclick="getCentroCusto()">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                                <div class="invalid-feedback">Por favor preencha o campo!</div>
                                            </div>
                                        </div>
                                        <div class="col-sm-2">
                                            <div class="form-group has-error">
                                                <label for="tipo_pedido_id">Tipo de pedido</label>
                                                <select id="tipo_pedido_id" id="tipo_pedido_id" name="tipo_pedido_id" class="form-control">
                                                    <option value=""></option>
                                                </select>
                                            </div>
                                        </div>
                                        <div class="col-sm-2">
                                            <div class="form-group has-error">
                                                <label for="tabela">Tabela de Preço</label>
                                                <div class="input-group">
                                                    <input type="hidden" name="tabela_id" value="<?= (isset($venda)) ? $venda->tabela : '' ?>">
                                                    <input type="search" class="form-control" id="tabela" name="tabela" placeholder="Tabela de Preço" value="<?= (isset($venda)) ? $venda->tabela : '' ?>">
                                                    <div class="input-group-append">
                                                        <button type="button" class="btn btn-default" onclick="getTabPreco()">
                                                            <i class="fa fa-search"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                                <div class="invalid-feedback">Por favor preencha o campo!</div>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Produtos -->
                                    <div class="card card-default">
                                        <div class="card-header">
                                            Produtos
                                        </div>
                                        <div class="card-body">
                                            <table class="table table-sm table-bordered table-striped">
                                                <tbhead>
                                                    <tr>
                                                        <th>Código</th>
                                                        <th>Descrição</th>
                                                        <th>Quant.</th>
                                                        <th>Unid.</th>
                                                        <th>Val. Unit.</th>
                                                        <th>Total</th>
                                                        <th></th>
                                                    </tr>
                                                </tbhead>
                                                <tbody id="datatable-produtos">
                                                </tbody>
                                            </table>
                                            
                                            <button class="btn btn-s btn-default mt-2" onclick="modalProduto()">
                                                <i class="fas fa-plus"></i> Adicionar
                                            </button>

                                        </div>
                                    </div>

                                    <!-- Serviços -->
                                    <div class="card card-default">
                                            <div class="card-header">
                                                    Serviços
                                            </div>
                                            <div class="card-body">
                                                    <table class="table table-sm table-bordered table-striped">
                                                            <tbody>
                                                                    <tr>
                                                                            <th>Código</th>
                                                                            <th>Descrição</th>
                                                                            <th>Quant.</th>
                                                                            <th>Unid.</th>
                                                                            <th>Val. Unit.</th>
                                                                            <th>Total</th>
                                                                            <th></th>
                                                                    </tr>
                                                            </tbody>
                                                    </table>
                                                    
                                                    <button class="btn btn-s btn-default mt-2">
                                                            <i class="fas fa-plus"></i> Adicionar
                                                    </button>

                                            </div>
                                    </div>

                                    <button type="button" class="btn btn-primary" onclick="save()">Salvar</button>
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

<!-- Cliente -->
<div class="modal fade" id="modal-cliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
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
                            <th>Nome</th>
                            <th>CPF/CNPJ</th>
                            <th>RG</th>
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
                            <th>Filial</th>
                            <th>Nome</th>
                            <th>Estoque Atual</th>
                            <th>Estoque Real Vendas</th>
                            <th>Ativo</th>
                            <th>Data de Cadastro</th>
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
                    <button type="button" class="close" data-bs-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body">
                    <table id="datatable-dt_setEstoque" class="table">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Setor</th>
                            </tr>
                        </thead>
                        <tbody>
                        </tbody>
                    </table>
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
                <table id="datatable-centro_custo" class="table" style="cursor:pointer">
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

<!-- Produto -->
<div class="modal fade" id="modal-produto" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Produto</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-6">
                        <div class="form-group has-error">
                            <label for="m_produto">Produto</label>
                            <div class="input-group">
                                <input type="hidden" id="produto_id">
                                <input type="search" class="form-control" id="produto_ref" name="produto_ref" placeholder="Produto">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-default" onclick="getProdutos()">
                                        <i class="fa fa-search"></i>
                                    </button>
                                </div>
                            </div>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-6">
                        <div class="form-group">
                            <label for="m_quantidade">Quantidade</label>
                            <input type="number" class="form-control" id="m_quantidade" name="m_quantidade" placeholder="Quantidade" min="1">
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-primary" onclick="modalProdutoSalvar()">Ok</button>
            </div>
        </div>
    </div>
</div>

<!-- Add Produtos -->
<div class="modal fade" id="modalAddProduct" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Centro de custo</h5>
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