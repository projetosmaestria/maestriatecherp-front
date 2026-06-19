<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<!-- Cabeçalho da página -->
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0 font-weight-bold text-dark"><i class="fas fa-file-import text-primary mr-2"></i>Importador de Estruturas</h1>
            </div>
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="<?= base_url('modulos') ?>">Módulos</a></li>
                    <li class="breadcrumb-item"><a href="<?= base_url('ppcp/dashboard') ?>">PPCP</a></li>
                    <li class="breadcrumb-item">Cadastros</li>
                    <li class="breadcrumb-item active">Importador de Estruturas</li>
                </ol>
            </div>
        </div>
    </div>
</div>

<!-- Conteúdo principal -->
<div class="content">
    <div class="container-fluid">
        <!-- Indicador de Passos Moderno (Stepper) -->
        <div class="card shadow-sm border-0 mb-4">
            <div class="card-body py-4 bg-white rounded">
                <div class="stepper-wrapper d-flex align-items-center justify-content-between mx-auto" style="max-width: 900px;">
                    <!-- Passo 1 -->
                    <div class="stepper-item text-center flex-fill position-relative" id="step-0-indicator">
                        <div class="step-circle mx-auto active d-flex align-items-center justify-content-center">1</div>
                        <div class="step-title mt-2 font-weight-bold text-primary">Selecionar Pedido</div>
                    </div>
                    <div class="step-line flex-fill" id="step-connector-1"></div>
                    
                    <!-- Passo 2 -->
                    <div class="stepper-item text-center flex-fill position-relative" id="step-1-indicator">
                        <div class="step-circle mx-auto d-flex align-items-center justify-content-center">2</div>
                        <div class="step-title mt-2 text-muted">Importar Planilha</div>
                    </div>
                    <div class="step-line flex-fill" id="step-connector-2"></div>
                    
                    <!-- Passo 3 -->
                    <div class="stepper-item text-center flex-fill position-relative" id="step-2-indicator">
                        <div class="step-circle mx-auto d-flex align-items-center justify-content-center">3</div>
                        <div class="step-title mt-2 text-muted">Revisão e Cadastro</div>
                    </div>
                    <div class="step-line flex-fill" id="step-connector-3"></div>

                    <!-- Passo 4 -->
                    <div class="stepper-item text-center flex-fill position-relative" id="step-3-indicator">
                        <div class="step-circle mx-auto d-flex align-items-center justify-content-center">4</div>
                        <div class="step-title mt-2 text-muted">Gerar O.P.</div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Container Dinâmico dos Passos -->
        <div id="amplisign-flow-container">
            <!-- Passo 1: Busca de Pedidos na API -->
            <div id="panel-select-order" class="flow-panel">
                <div class="card shadow-sm border-0">
                    <div class="card-header bg-white border-0 py-3">
                        <h3 class="card-title font-weight-bold text-dark m-0"><i class="fas fa-search text-primary mr-2"></i> Selecionar Pedido de Venda</h3>
                    </div>
                    <div class="card-body pt-0">
                        <p class="text-muted mb-4">Busque e selecione um pedido ativo na lista abaixo. Você pode filtrar por cliente, código do pedido ou situação.</p>
                        
                        <!-- Barra de busca e Filtros -->
                        <div class="row mb-4 align-items-end">
                            <div class="col-md-6 col-sm-12 mb-3 mb-md-0">
                                <label class="form-label text-muted font-weight-bold small">BUSCA RÁPIDA</label>
                                <div class="input-group">
                                    <div class="input-group-prepend">
                                        <span class="input-group-text bg-light border-right-0">
                                            <i class="fas fa-search text-muted"></i>
                                        </span>
                                    </div>
                                    <input type="text" id="order-search-input" class="form-control border-left-0" placeholder="Buscar por código ou cliente..." autofocus>
                                    <div class="input-group-append" style="display:none;" id="btn-clear-search-wrap">
                                        <button class="btn btn-outline-secondary border-left-0" type="button" id="btn-clear-search">
                                            <i class="fas fa-times"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <div class="col-md-4 col-sm-12 mb-3 mb-md-0">
                                <label class="form-label text-muted font-weight-bold small">SITUAÇÃO DO PEDIDO</label>
                                <select id="order-status-filter" class="form-control">
                                    <option value="" selected>Todas as situações</option>
                                    <option value="AI">Aprovado Integral</option>
                                    <option value="AP">Aprovado Parcial</option>
                                    <option value="RE">Reprovado</option>
                                    <option value="FI">Faturado</option>
                                    <option value="FP">Faturado Parcial</option>
                                    <option value="BM">Baixa Manual</option>
                                    <option value="CA">Cancelado</option>
                                </select>
                            </div>
                            <div class="col-md-2 col-sm-12">
                                <button class="btn btn-primary btn-block text-white" id="btn-refresh-orders">
                                    <i class="fas fa-sync mr-1"></i> Atualizar
                                </button>
                            </div>
                        </div>

                        <!-- Tabela de Pedidos -->
                        <div class="table-responsive rounded border">
                            <table class="table table-hover align-middle m-0" id="table-search-orders">
                                <thead class="thead-light">
                                    <tr>
                                        <th style="width: 120px;">Código</th>
                                        <th>Cliente</th>
                                        <th style="width: 200px;">Vendedor</th>
                                        <th style="width: 140px; text-align: center;">Data Cadastro</th>
                                        <th style="width: 160px; text-align: center;">Situação</th>
                                        <th style="width: 120px; text-align: center;">Ações</th>
                                    </tr>
                                </thead>
                                <tbody id="order-table-body">
                                    <tr>
                                        <td colspan="6" class="text-center py-5 text-muted">
                                            <div class="spinner-border spinner-border text-primary mb-3" role="status"></div>
                                            <div>Carregando pedidos do sistema...</div>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <!-- Paginação e Itens por Página -->
                        <div class="d-flex align-items-center justify-content-between flex-wrap mt-3" id="orders-pagination-container">
                            <div class="d-flex align-items-center mb-2 mb-md-0">
                                <span class="text-muted small mr-2">Itens por página:</span>
                                <select id="order-page-size" class="form-control form-control-sm" style="width: 70px;">
                                    <option value="15" selected>15</option>
                                    <option value="25">25</option>
                                    <option value="50">50</option>
                                </select>
                                <span class="text-muted small ml-3" id="pagination-info">Mostrando 0-0 de 0 pedidos</span>
                            </div>
                            <nav aria-label="Navegação de páginas">
                                <ul class="pagination pagination-sm m-0" id="orders-pagination-list">
                                    <!-- Gerado dinamicamente -->
                                </ul>
                            </nav>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Passo 1.5: Seleção de Produto Base do Pedido -->
            <div id="panel-select-product" class="flow-panel" style="display: none;">
                <div class="card shadow-sm border-0">
                    <div class="card-header bg-white border-0 py-3 d-flex align-items-center">
                        <button class="btn btn-sm btn-light border" id="btn-back-to-orders">
                            <i class="fas fa-chevron-left mr-1"></i> Voltar
                        </button>
                        <div class="ml-3">
                            <h3 class="card-title font-weight-bold text-dark m-0"><i class="fas fa-cube text-primary mr-2"></i>Selecionar Produto Base</h3>
                        </div>
                    </div>
                    <div class="card-body pt-0">
                        <!-- Painel do Pedido Selecionado -->
                        <div class="bg-light p-3 rounded mb-4 d-flex align-items-center justify-content-between flex-wrap">
                            <div class="d-flex align-items-center">
                                <div class="bg-primary text-white p-3 rounded-circle mr-3 d-flex align-items-center justify-content-center" style="width: 50px; height: 50px;">
                                    <i class="fas fa-clipboard-list" style="font-size: 20px;"></i>
                                </div>
                                <div>
                                    <div class="font-weight-bold text-dark h5 mb-1" id="selected-order-badge-id"></div>
                                    <div class="text-muted" id="selected-order-client-name"></div>
                                </div>
                            </div>
                            <div>
                                <span class="badge px-3 py-2 text-white" id="selected-order-status" style="font-size: 13px;"></span>
                            </div>
                        </div>

                        <p class="text-muted mb-4">Selecione o produto do pedido abaixo que receberá a árvore de engenharia e roteiros.</p>
                        
                        <!-- Tabela de itens do pedido -->
                        <div class="table-responsive rounded border">
                            <table class="table table-hover align-middle m-0" id="table-order-products">
                                <thead class="thead-light">
                                    <tr>
                                        <th style="width: 150px;">Código do Item</th>
                                        <th>Descrição do Produto</th>
                                        <th style="width: 120px; text-align: right;">Quantidade</th>
                                        <th style="width: 120px; text-align: center;">Unidade</th>
                                        <th style="width: 160px; text-align: center;">Ações</th>
                                    </tr>
                                </thead>
                                <tbody id="product-table-body">
                                    <!-- Inserido dinamicamente -->
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Passo 2: Upload Zone -->
            <div id="panel-upload-file" class="flow-panel" style="display: none;">
                <div class="row justify-content-center">
                    <div class="col-lg-8 col-md-10 col-12">
                        <div class="card shadow-sm border-0 p-4">
                            <!-- Contexto do Pedido/Produto -->
                            <div class="d-flex align-items-center mb-4 bg-light p-3 rounded justify-content-between">
                                <div class="d-flex align-items-center text-muted" style="font-size: 14px;">
                                    <span id="upload-context-order" class="font-weight-bold text-dark"></span>
                                    <i class="fas fa-chevron-right mx-2 text-secondary" style="font-size: 10px;"></i>
                                    <span id="upload-context-product" class="text-truncate" style="max-width: 350px;"></span>
                                </div>
                                <button class="btn btn-sm btn-light border py-1" id="btn-back-to-products">
                                    <i class="fas fa-chevron-left mr-1"></i> Voltar
                                </button>
                            </div>

                            <div class="text-center mb-4">
                                <div class="upload-icon mb-3 text-primary d-inline-flex align-items-center justify-content-center" style="width: 70px; height: 70px; background: rgba(81, 100, 128, 0.1); border-radius: 50%;">
                                    <i class="fas fa-cloud-upload-alt" style="font-size: 32px; color: var(--primary);"></i>
                                </div>
                                <h4 class="font-weight-bold text-dark">Importar Planilha de Engenharia</h4>
                                <p class="text-muted">Selecione ou arraste a planilha contendo os componentes e as operações de roteiro.</p>
                            </div>

                            <!-- Alerta de Erro -->
                            <div class="alert alert-danger shadow-sm" id="upload-error-alert" style="display: none;">
                                <i class="fas fa-exclamation-circle mr-2"></i> <span id="upload-error-text"></span>
                            </div>

                            <!-- Zona de Dropzone Estilizada -->
                            <div class="upload-dropzone p-5 text-center border-dashed rounded mb-4" id="dropzone-file-container">
                                <input type="file" id="excel-file-input" accept=".xlsx,.xls,.ods,.csv" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; z-index: 10;">
                                <div id="dropzone-text-default">
                                    <h5 class="text-primary font-weight-bold mb-2">Clique para selecionar ou arraste o arquivo aqui</h5>
                                    <span class="text-muted small">Formatos suportados: .xlsx, .xls, .ods, .csv</span>
                                </div>
                                <div id="dropzone-text-loading" style="display: none;">
                                    <div class="spinner-border text-primary mb-3" role="status"></div>
                                    <h5 class="text-primary font-weight-bold mb-1">Processando Planilha...</h5>
                                    <span class="text-muted small">Lendo dados e montando árvore hierárquica</span>
                                </div>
                            </div>
                            
                            <div class="text-center mb-4">
                                <button class="btn btn-outline-primary btn-sm px-4" id="btn-download-sample">
                                    <i class="fas fa-download mr-1"></i> Baixar Planilha de Exemplo
                                </button>
                            </div>

                            <!-- Caixa explicativa sobre layout esperado -->
                            <div class="bg-light p-4 rounded border-left border-primary" style="font-size: 13.5px;">
                                <h5 class="font-weight-bold text-primary mb-3"><i class="fas fa-info-circle mr-2"></i>Formato Esperado do Arquivo</h5>
                                
                                <div class="row">
                                    <div class="col-md-6 mb-3 mb-md-0">
                                        <h6 class="font-weight-bold text-dark mb-2">Aba 1: "Produtos" (Componentes)</h6>
                                        <ul class="pl-3 mb-0 text-muted" style="list-style-type: decimal;">
                                            <li class="mb-1"><strong>Código hierárquico</strong> (ex: 1, 1.1, 1.1.2)</li>
                                            <li class="mb-1"><strong>Nome / Descrição</strong> do componente</li>
                                            <li class="mb-1"><strong>Unidade de medida</strong> (kg, un, m...)</li>
                                            <li class="mb-1"><strong>Quantidade</strong> necessária para o item pai</li>
                                            <li><strong>Descrição adicional</strong> (opcional)</li>
                                        </ul>
                                    </div>
                                    <div class="col-md-6">
                                        <h6 class="font-weight-bold text-dark mb-2">Aba 2: "Operações" (Roteiro)</h6>
                                        <ul class="pl-3 mb-0 text-muted" style="list-style-type: decimal;">
                                            <li class="mb-1"><strong>Código do componente</strong> correspondente</li>
                                            <li class="mb-1"><strong>Sequência da etapa</strong> (ex: 10, 20, 30)</li>
                                            <li class="mb-1"><strong>Nome da operação</strong> (ex: Corte, Solda)</li>
                                            <li class="mb-1"><strong>Tempo estimado</strong> em horas</li>
                                            <li><strong>Recurso / Máquina</strong> (opcional)</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Passo 3: Revisão da TreeTable -->
            <div id="panel-preview-tree" class="flow-panel" style="display: none;">
                <!-- Cabeçalho do preview -->
                <div class="card shadow-sm border-0 mb-3">
                    <div class="card-body d-flex align-items-center justify-content-between flex-wrap py-3 bg-white rounded">
                        <div>
                            <h4 class="font-weight-bold text-dark mb-1"><i class="fas fa-clipboard-check text-success mr-2"></i>Revisão de Componentes e Operações</h4>
                            <div class="d-flex align-items-center bg-light p-2 rounded mt-1" style="font-size: 14px; width: fit-content;">
                                <span class="font-weight-bold text-primary" id="preview-order-product-info"></span>
                            </div>
                        </div>
                        <div class="d-flex gap-2 ml-auto align-items-center mt-2 mt-md-0">
                            <button class="btn btn-light border mr-2" id="btn-back-to-upload">
                                <i class="fas fa-undo mr-1"></i> Nova Seleção
                            </button>
                            <button class="btn btn-success" id="btn-show-confirm-modal">
                                <i class="fas fa-check-double mr-1"></i> Confirmar e Gravar
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Painel de estatísticas -->
                <div class="row mb-3">
                    <div class="col-md-3 col-sm-6 col-12 mb-3 mb-md-0">
                        <div class="info-box shadow-sm border-0 m-0">
                            <span class="info-box-icon bg-primary text-white"><i class="fas fa-cubes"></i></span>
                            <div class="info-box-content">
                                <span class="info-box-text text-muted small">Total de Componentes</span>
                                <span class="info-box-number font-weight-bold text-dark" id="stat-total-products">0</span>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-3 col-sm-6 col-12 mb-3 mb-md-0">
                        <div class="info-box shadow-sm border-0 m-0">
                            <span class="info-box-icon bg-info text-white"><i class="fas fa-cogs"></i></span>
                            <div class="info-box-content">
                                <span class="info-box-text text-muted small">Total de Operações</span>
                                <span class="info-box-number font-weight-bold text-dark" id="stat-total-operations">0</span>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-3 col-sm-6 col-12 mb-3 mb-md-0">
                        <div class="info-box shadow-sm border-0 m-0">
                            <span class="info-box-icon bg-success text-white"><i class="fas fa-home"></i></span>
                            <div class="info-box-content">
                                <span class="info-box-text text-muted small">Componentes Raízes</span>
                                <span class="info-box-number font-weight-bold text-dark" id="stat-root-products">0</span>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-3 col-sm-6 col-12">
                        <div class="info-box shadow-sm border-0 m-0">
                            <span class="info-box-icon bg-warning text-dark"><i class="fas fa-layer-group"></i></span>
                            <div class="info-box-content">
                                <span class="info-box-text text-muted small">Profundidade Máxima</span>
                                <span class="info-box-number font-weight-bold text-dark" id="stat-max-level">0</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Legenda de Níveis Hierárquicos -->
                <div class="card shadow-sm border-0 mb-3">
                    <div class="card-header bg-white border-0 py-2">
                        <span class="text-muted font-weight-bold small text-uppercase">Legenda da Estrutura Hieárquica</span>
                    </div>
                    <div class="card-body pt-0 pb-3">
                        <div class="d-flex align-items-center flex-wrap" id="legend-badge-container" style="gap: 12px;">
                            <!-- Gerado dinamicamente -->
                        </div>
                    </div>
                </div>

                <!-- Barra de ferramentas -->
                <div class="card shadow-sm border-0 mb-3">
                    <div class="card-body py-2 d-flex align-items-center justify-content-between flex-wrap bg-white rounded">
                        <span class="text-muted small font-weight-bold" id="toolbar-summary-text">0 componentes visíveis</span>
                        <div class="ml-auto mt-2 mt-md-0">
                            <button class="btn btn-light border mr-2" id="btn-toggle-expand">
                                <i class="fas fa-angle-double-up mr-1"></i><span>Recolher Tudo</span>
                            </button>
                            <button class="btn btn-outline-secondary" id="btn-toggle-ops-visibility">
                                <i class="fas fa-eye-slash mr-1"></i><span>Ocultar Operações</span>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Tabela Principal TreeTable -->
                <div class="card shadow-sm border-0 mb-4">
                    <div class="card-body p-0">
                        <div class="table-responsive">
                            <table class="table table-hover table-valign-middle m-0" id="tree-table-main" style="min-width: 700px;">
                                <thead class="thead-light">
                                    <tr>
                                        <th style="width: 280px;" id="th-code">Código Hierárquico</th>
                                        <th id="th-name">Descrição do Componente</th>
                                        <th style="width: 120px; text-align: center;" id="th-unit">Unidade</th>
                                        <th style="width: 140px; text-align: right;" id="th-qty">Quantidade</th>
                                        <th id="th-desc">Observação / Nota</th>
                                    </tr>
                                </thead>
                                <tbody id="tree-table-body">
                                    <!-- Gerado dinamicamente -->
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Passo 4: Gerar O.P. -->
            <div id="panel-generate-op" class="flow-panel" style="display: none;">
                <div class="row justify-content-center">
                    <div class="col-lg-9 col-md-11 col-12">
                        <div class="card shadow-sm border-0 p-5 bg-white rounded">
                            <h4 class="font-weight-bold text-dark mb-2"><i class="fas fa-industry text-primary mr-2"></i>Gerar Ordens de Produção (OP)</h4>
                            <p class="text-muted mb-4" style="font-size: 13.5px;">Selecione os produtos da estrutura que deseja fabricar. A seleção de um produto gerará ordens de produção automáticas para ele e seus subprodutos que também possuam engenharia.</p>
                            
                            <!-- Botão de Ação Rápida no Topo -->
                            <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap">
                                <span class="text-muted font-weight-bold small text-uppercase">Itens Elegíveis para Produção</span>
                                <button type="button" class="btn btn-success btn-sm btn-generate-production-orders-action px-3 py-2" id="btn-generate-production-orders-top">
                                    <i class="fas fa-industry mr-2"></i> Gerar Ordens de Produção
                                </button>
                            </div>

                            <div class="table-responsive rounded border mb-4">
                                <table class="table table-hover align-middle m-0" id="table-op-products">
                                    <thead class="thead-light">
                                        <tr>
                                            <th style="width: 60px; text-align: center;">
                                                <input type="checkbox" id="chk-select-all-ops" checked>
                                            </th>
                                            <th style="width: 150px;">Cód. Produto</th>
                                            <th>Descrição do Produto</th>
                                            <th style="width: 140px; text-align: right;">Qtd. Padrão</th>
                                            <th style="width: 140px; text-align: center;">Qtd. Produzir</th>
                                        </tr>
                                    </thead>
                                    <tbody id="op-products-body">
                                        <!-- Gerado dinamicamente -->
                                    </tbody>
                                </table>
                            </div>
                            
                            <div class="d-flex justify-content-between align-items-center">
                                <button class="btn btn-light border" id="btn-skip-op">
                                    <i class="fas fa-arrow-right mr-1"></i> Pular esta etapa
                                </button>
                                <button class="btn btn-success px-4 py-2 btn-generate-production-orders-action" id="btn-generate-production-orders">
                                    <i class="fas fa-industry mr-2"></i> Gerar Ordens de Produção
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Passo 5: Sucesso -->
            <div id="panel-success" class="flow-panel" style="display: none;">
                <div class="row justify-content-center">
                    <div class="col-md-7 col-12">
                        <div class="card shadow-sm border-0 p-5 text-center bg-white rounded">
                            <div class="success-icon mb-4 text-success d-inline-flex align-items-center justify-content-center mx-auto" style="width: 90px; height: 90px; background: rgba(40, 167, 69, 0.1); border-radius: 50%;">
                                <i class="fas fa-check-circle" style="font-size: 52px; color: #28a745;"></i>
                            </div>
                            <h2 class="font-weight-bold text-success mb-2">Estrutura Importada com Sucesso!</h2>
                            <p class="text-muted mb-4 lead" id="success-screen-text">Os produtos e roteiro de produção foram gravados e estão disponíveis.</p>
                            
                            <button class="btn btn-primary px-4" id="btn-reset-flow">
                                <i class="fas fa-sync-alt mr-2"></i> Importar Nova Estrutura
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

<!-- Modal de Confirmação -->
<div class="modal fade" id="modalConfirmCadastro" tabindex="-1" role="dialog" aria-labelledby="modalConfirmLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered" role="document">
        <div class="modal-content border-0 shadow-lg">
            <div class="modal-header bg-light py-3">
                <h5 class="modal-title font-weight-bold text-dark" id="modalConfirmLabel"><i class="fas fa-check-double text-success mr-2"></i>Confirmar Cadastro</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body text-center p-4">
                <div class="mb-3 text-success">
                    <i class="fas fa-check-circle" style="font-size: 48px;"></i>
                </div>
                <h5 class="font-weight-bold text-dark mb-2">Gravar Estrutura de Engenharia?</h5>
                <p class="text-muted mb-4">Os itens e roteiros serão vinculados ao produto base selecionado no sistema de forma permanente.</p>
                
                <div class="border rounded p-3 text-left bg-light mb-0" style="font-size: 14px;">
                    <div class="d-flex justify-content-between mb-2">
                        <span class="text-muted">Total de componentes:</span><span class="font-weight-bold text-dark" id="confirm-total-products">0</span>
                    </div>
                    <div class="d-flex justify-content-between mb-2">
                        <span class="text-muted">Componentes raízes:</span><span class="font-weight-bold text-dark" id="confirm-root-products">0</span>
                    </div>
                    <div class="d-flex justify-content-between mb-2">
                        <span class="text-muted">Níveis de hierarquia:</span><span class="font-weight-bold text-dark" id="confirm-max-levels">0</span>
                    </div>
                    <div class="d-flex justify-content-between" id="confirm-row-ops">
                        <span class="text-muted">Etapas do roteiro:</span><span class="font-weight-bold text-dark" id="confirm-total-operations">0</span>
                    </div>
                </div>
            </div>
            <div class="modal-footer bg-light">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-success text-white px-4" id="btn-modal-confirm-submit">
                    <i class="fas fa-check mr-1"></i> Gravar Estrutura
                </button>
            </div>
        </div>
    </div>
</div>

<!-- Modal de Confirmação de Reinício -->
<div class="modal fade" id="modalConfirmReset" tabindex="-1" role="dialog" aria-labelledby="modalConfirmResetLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered" role="document">
        <div class="modal-content border-0 shadow-lg">
            <div class="modal-header bg-light py-3">
                <h5 class="modal-title font-weight-bold text-dark" id="modalConfirmResetLabel"><i class="fas fa-undo text-warning mr-2"></i>Nova Seleção</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body text-center p-4">
                <div class="mb-3 text-warning">
                    <i class="fas fa-exclamation-circle" style="font-size: 48px;"></i>
                </div>
                <h5 class="font-weight-bold text-dark mb-2">Deseja reiniciar a seleção?</h5>
                <p class="text-muted mb-0">Esta ação irá descartar a planilha importada atual e retornará à tela de busca de pedidos.</p>
            </div>
            <div class="modal-footer bg-light">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-warning text-white px-4" id="btn-modal-reset-confirm">
                    <i class="fas fa-undo mr-1"></i> Sim, Reiniciar
                </button>
            </div>
        </div>
    </div>
</div>

<!-- Estilos Injetados da View para Layout Hierárquico -->
<style>
    /* Variáveis Globais de Cores */
    :root {
        --primary: #516480;
        --primary-light: #6E86A9;
        --success: #28a745;
        --info: #17a2b8;
        --warning: #ffc107;
        --danger: #dc3545;
    }

    /* Stepper Moderno */
    .stepper-wrapper {
        margin-bottom: 0px;
    }
    
    .stepper-item {
        position: relative;
        z-index: 2;
    }
    
    .step-circle {
        width: 38px;
        height: 38px;
        border-radius: 50%;
        background-color: #f1f3f5;
        color: #adb5bd;
        font-weight: 700;
        font-size: 15px;
        border: 2px solid #e9ecef;
        transition: all 0.3s ease;
    }
    
    .step-circle.active {
        background-color: var(--primary);
        color: #fff;
        border-color: var(--primary);
        box-shadow: 0 0 0 3px rgba(81, 100, 128, 0.25);
    }
    
    .step-circle.completed {
        background-color: var(--success);
        color: #fff;
        border-color: var(--success);
    }
    
    .step-title {
        font-size: 13px;
        font-weight: 500;
        transition: color 0.3s ease;
    }
    
    .step-line {
        height: 2px;
        background-color: #e9ecef;
        margin-top: -24px;
        position: relative;
        z-index: 1;
        transition: background-color 0.3s ease;
    }
    
    .step-line.active {
        background-color: var(--success);
    }

    /* Transições dos Painéis */
    .flow-panel {
        animation: slideInUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }

    @keyframes slideInUp {
        from { opacity: 0; transform: translateY(15px); }
        to { opacity: 1; transform: translateY(0); }
    }

    /* Estilos das Tabelas */
    .table thead th {
        font-weight: 700;
        color: #495057;
        font-size: 12.5px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        background-color: #f8f9fa;
        border-bottom: 2px solid #dee2e6;
    }
    
    .table td {
        font-size: 14px;
        color: #212529;
        border-bottom: 1px solid #e9ecef;
    }

    /* Zona de Upload (Drag & Drop) */
    .upload-dropzone {
        border: 2px dashed #b8c4d4;
        background-color: #fcfdfe;
        transition: all 0.25s ease;
        position: relative;
        overflow: hidden;
    }
    
    .upload-dropzone:hover {
        border-color: var(--primary);
        background-color: #f4f6f9;
    }

    /* Linhas Customizadas da TreeTable */
    .product-row {
        transition: background-color 0.15s ease;
    }
    
    .product-row:hover {
        background-color: rgba(81, 100, 128, 0.04) !important;
    }

    /* Cores dos níveis da hierarquia na TreeTable (Paleta Elegante) */
    .text-level-0 { color: #1e3a8a !important; font-weight: 700 !important; }
    .text-level-1 { color: #047857 !important; font-weight: 600 !important; }
    .text-level-2 { color: #b45309 !important; }
    .text-level-3 { color: #6d28d9 !important; }
    .text-level-4 { color: #0369a1 !important; }
    .text-level-5 { color: #be185d !important; }
    .text-level-other { color: #4b5563 !important; }

    /* Badges de códigos da TreeTable */
    .badge-code {
        font-family: 'Courier New', Courier, monospace;
        font-weight: 700;
        font-size: 12px;
        padding: 4px 8px;
        border-radius: 4px;
        display: inline-block;
    }
    
    .badge-code-0 { background: #dbeafe; color: #1e40af; }
    .badge-code-1 { background: #d1fae5; color: #065f46; }
    .badge-code-2 { background: #fef3c7; color: #92400e; }
    .badge-code-3 { background: #ede9fe; color: #5b21b6; }
    .badge-code-4 { background: #e0f2fe; color: #075985; }
    .badge-code-5 { background: #fce7f3; color: #9d174d; }
    .badge-code-other { background: #f3f4f6; color: #374151; }

    /* Linhas de Operações (Roteiro) */
    .op-row {
        background-color: #fafbfc;
    }
    
    .op-row td {
        padding: 6px 12px 6px 45px !important;
        border-bottom: 1px dashed #e9ecef;
    }

    .op-row-content {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 12px;
    }

    .op-seq-badge {
        display: inline-flex;
        align-items: center;
        background: #f5f3ff;
        color: #6d28d9;
        font-size: 11px;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 4px;
        border: 1px solid #ddd6fe;
        gap: 4px;
    }

    .op-name {
        font-size: 13px;
        color: #4b5563;
        font-weight: 500;
    }

    .op-meta {
        font-size: 11.5px;
        color: #6b7280;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        background: #f3f4f6;
        padding: 1px 6px;
        border-radius: 4px;
    }

    /* Botão Toggle da TreeTable */
    .toggle-tree-btn {
        width: 22px;
        height: 22px;
        border-radius: 4px;
        border: 1px solid #ced4da;
        background: white;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        color: #6b7280;
        transition: all 0.15s ease;
        padding: 0;
        margin-right: 8px;
        vertical-align: middle;
    }

    .toggle-tree-btn:hover {
        border-color: var(--primary);
        color: var(--primary);
        background: #f4f6f9;
    }

    /* Botão Mostrar Operações */
    .ops-toggle-badge-btn {
        display: inline-flex;
        align-items: center;
        background: #f3f4f6;
        color: #4b5563;
        font-size: 11px;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 4px;
        border: 1px solid #ced4da;
        cursor: pointer;
        gap: 4px;
        transition: all 0.15s ease;
        outline: none;
    }

    .ops-toggle-badge-btn:hover, .ops-toggle-badge-btn.active {
        background: #ede9fe;
        color: #6d28d9;
        border-color: #ddd6fe;
    }

    /* Guia visual da árvore */
    .tree-guide-line {
        display: inline-block;
        border-left: 1.5px dotted #ccc;
        height: 22px;
        margin-right: 6px;
        vertical-align: middle;
    }
</style>

<!-- Inclusão do SheetJS via CDN -->
<script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>
<?= $this->endSection() ?>
