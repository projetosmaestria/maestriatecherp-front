<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<!-- Cabeçalho da página -->
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0 font-weight-bold text-dark"><i class="fas fa-industry text-primary mr-2"></i>Gerador de Ordens de Produção</h1>
            </div>
            <div class="col-sm-6">
                <div class="float-sm-right ml-2"><?= botao_ajuda('saxweb-gerador-de-ops', 'o gerador de ordens de produção') ?></div>
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="<?= base_url('modulos') ?>">Módulos</a></li>
                    <li class="breadcrumb-item"><a href="<?= base_url('ppcp/dashboard') ?>">PPCP</a></li>
                    <li class="breadcrumb-item active">Gerador de O.P.</li>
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
                <div class="stepper-wrapper d-flex align-items-center justify-content-between mx-auto" style="max-width: 600px;">
                    <!-- Passo 1 -->
                    <div class="stepper-item text-center flex-fill position-relative" id="step-0-indicator">
                        <div class="step-circle mx-auto active d-flex align-items-center justify-content-center">1</div>
                        <div class="step-title mt-2 font-weight-bold text-primary">Selecionar Pedido</div>
                    </div>
                    <div class="step-line flex-fill" id="step-connector-1"></div>
                    
                    <!-- Passo 2 -->
                    <div class="stepper-item text-center flex-fill position-relative" id="step-1-indicator">
                        <div class="step-circle mx-auto d-flex align-items-center justify-content-center">2</div>
                        <div class="step-title mt-2 text-muted">Gerar O.P.</div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Container Dinâmico dos Passos -->
        <div id="op-generator-flow-container">
            <!-- Passo 1: Busca de Pedidos na API -->
            <div id="panel-select-order" class="flow-panel">
                <div class="card shadow-sm border-0">
                    <div class="card-header bg-white border-0 py-3">
                        <h3 class="card-title font-weight-bold text-dark m-0"><i class="fas fa-search text-primary mr-2"></i> Selecionar Pedido de Venda</h3>
                    </div>
                    <div class="card-body pt-0">
                        <p class="text-muted mb-4">Busque e selecione um pedido ativo na lista abaixo para gerar as respectivas ordens de produção.</p>
                        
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
                                    <input type="text" id="order-search-input" class="form-control border-left-0" placeholder="Buscar por código, cód. interno ou cliente..." autofocus>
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
                                    <?php /* Só as situações que aceitam produção (como o desktop e o serviço da API): aprovado, faturado e baixa manual */ ?>
                                    <option value="" selected>Todas que aceitam produção</option>
                                    <option value="AI">Aprovado Integral</option>
                                    <option value="AP">Aprovado Parcial</option>
                                    <option value="FI">Faturado</option>
                                    <option value="FP">Faturado Parcial</option>
                                    <option value="BM">Baixa Manual</option>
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
                                        <th style="width: 120px;">Cód. Interno</th>
                                        <th>Cliente</th>
                                        <th style="width: 150px;">Marca</th>
                                        <th style="width: 200px;">Vendedor</th>
                                        <th style="width: 140px; text-align: center;">Data Cadastro</th>
                                        <th style="width: 160px; text-align: center;">Situação</th>
                                        <th style="width: 130px; text-align: center;">O.P. Geradas</th>
                                        <th style="width: 150px; text-align: center;">Status O.P.</th>
                                        <th style="width: 120px; text-align: center;">Ações</th>
                                    </tr>
                                </thead>
                                <tbody id="order-table-body">
                                    <tr>
                                        <td colspan="10" class="text-center py-5 text-muted">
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

            <!-- Passo 2: Gerar O.P. com Árvore de Engenharia -->
            <div id="panel-generate-op" class="flow-panel" style="display: none;">
                <div class="row justify-content-center">
                    <div class="col-12">
                        <div class="card shadow-sm border-0 p-4 bg-white rounded">
                            <div class="d-flex align-items-center mb-4 bg-light p-3 rounded justify-content-between">
                                <div class="d-flex align-items-center text-muted" style="font-size: 0.875rem;">
                                    <span id="selected-order-info" class="font-weight-bold text-dark"></span>
                                </div>
                                <button class="btn btn-sm btn-light border py-1" id="btn-back-to-orders">
                                    <i class="fas fa-chevron-left mr-1"></i> Voltar
                                </button>
                            </div>

                            <h4 class="font-weight-bold text-dark mb-2"><i class="fas fa-industry text-primary mr-2"></i>Gerar Ordens de Produção (OP)</h4>
                            <p class="text-muted mb-4" style="font-size: 0.8438rem;">Abaixo estão exibidos os produtos do pedido que possuem estrutura de engenharia importada. Expanda os nós e selecione quais subprodutos/componentes deseja fabricar e defina as quantidades.</p>
                            
                            <!-- Barra de ferramentas da TreeTable -->
                            <div class="card shadow-sm border-0 mb-3 bg-light">
                                <div class="card-body py-2 d-flex align-items-center justify-content-between flex-wrap rounded">
                                    <span class="text-muted small font-weight-bold" id="toolbar-summary-text">0 componentes na árvore</span>
                                    <div class="ml-auto mt-2 mt-md-0">
                                        <button class="btn btn-sm btn-light border mr-2" id="btn-toggle-expand">
                                            <i class="fas fa-angle-double-up mr-1"></i><span>Recolher Tudo</span>
                                        </button>
                                        <button class="btn btn-sm btn-outline-secondary mr-2" id="btn-toggle-ops-visibility">
                                            <i class="fas fa-eye-slash mr-1"></i><span>Ocultar Operações</span>
                                        </button>
                                        <button type="button" class="btn btn-sm btn-success btn-generate-production-orders-action" id="btn-generate-production-orders-top">
                                            <i class="fas fa-industry mr-2"></i> Gerar Ordens de Produção
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <!-- Tabela Principal TreeTable -->
                            <div class="table-responsive rounded border mb-4">
                                <table class="table table-hover table-valign-middle m-0" id="tree-table-main" style="min-width: 800px;">
                                    <thead class="thead-light">
                                        <tr>
                                            <th style="width: 250px;">Código Hierárquico</th>
                                            <th>Descrição do Produto / Componente</th>
                                            <th style="width: 100px; text-align: center;">Unidade</th>
                                            <th style="width: 140px; text-align: right;">Qtd. Padrão</th>
                                            <th style="width: 150px; text-align: center;">Qtd. Produzir</th>
                                            <th style="width: 160px; text-align: center;">Início (Previsão)</th>
                                            <th style="width: 160px; text-align: center;">Fim (Previsão)</th>
                                        </tr>
                                    </thead>
                                    <tbody id="op-products-body">
                                        <!-- Gerado dinamicamente via JS -->
                                    </tbody>
                                </table>
                            </div>
                            
                            <div class="d-flex justify-content-between align-items-center">
                                <button class="btn btn-light border" id="btn-cancel-op">
                                    <i class="fas fa-times mr-1"></i> Cancelar
                                </button>
                                <button class="btn btn-success px-4 py-2 btn-generate-production-orders-action" id="btn-generate-production-orders">
                                    <i class="fas fa-industry mr-2"></i> Gerar Ordens de Produção
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Passo 3: Sucesso -->
            <div id="panel-success" class="flow-panel" style="display: none;">
                <div class="row justify-content-center">
                    <div class="col-md-7 col-12">
                        <div class="card shadow-sm border-0 p-5 text-center bg-white rounded">
                            <div class="success-icon mb-4 text-success d-inline-flex align-items-center justify-content-center mx-auto" style="width: 90px; height: 90px; background: rgba(40, 167, 69, 0.1); border-radius: 50%;">
                                <i class="fas fa-check-circle" style="font-size: 3.25rem; color: #28a745;"></i>
                            </div>
                            <h2 class="font-weight-bold text-success mb-2">OPs Geradas com Sucesso!</h2>
                            <p class="text-muted mb-4 lead" id="success-screen-text">As ordens de produção foram geradas no sistema para os itens selecionados.</p>
                            
                            <button class="btn btn-primary px-4" id="btn-reset-flow">
                                <i class="fas fa-sync-alt mr-2"></i> Selecionar Outro Pedido
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Estilos Injetados -->
<style>
    :root {
        --primary: #375265;
        --primary-light: #758da6;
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
        font-size: 0.9375rem;
        border: 2px solid #e9ecef;
        transition: all 0.3s ease;
    }
    
    .step-circle.active {
        background-color: var(--primary);
        color: #fff;
        border-color: var(--primary);
        box-shadow: 0 0 0 3px rgba(55, 82, 101, 0.25);
    }
    
    .step-circle.completed {
        background-color: var(--success);
        color: #fff;
        border-color: var(--success);
    }
    
    .step-title {
        font-size: 0.8125rem;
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

    .table thead th {
        font-weight: 700;
        color: #495057;
        font-size: 0.7812rem;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        background-color: #f8f9fa;
        border-bottom: 2px solid #dee2e6;
    }
    
    .table td {
        font-size: 0.875rem;
        color: #212529;
        border-bottom: 1px solid #e9ecef;
    }

    /* Linhas Customizadas da TreeTable */
    .product-row {
        transition: background-color 0.15s ease;
    }
    
    .product-row:hover {
        background-color: rgba(55, 82, 101, 0.04) !important;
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
        font-size: 0.75rem;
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
        font-size: 0.6875rem;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 4px;
        border: 1px solid #ddd6fe;
        gap: 4px;
    }

    .op-name {
        font-size: 0.8125rem;
        color: #4b5563;
        font-weight: 500;
    }

    .op-meta {
        font-size: 0.7188rem;
        color: #6b7280;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        background: #f3f4f6;
        padding: 1px 6px;
        border-radius: 4px;
    }

    /* Botão Mostrar Operações */
    .ops-toggle-badge-btn {
        display: inline-flex;
        align-items: center;
        background: #f3f4f6;
        color: #4b5563;
        font-size: 0.6875rem;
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

    /* Input editável de tempo na linha de operação */
    .op-time-wrap {
        cursor: text;
        transition: background 0.15s, border-color 0.15s;
        align-items: center;
        gap: 5px;
    }

    .input-op-time {
        display: inline-block;
        width: 80px;
        font-size: 0.7188rem;
        font-weight: 600;
        color: #4b5563;
        background: #fff;
        border: 1px solid #ced4da;
        border-radius: 4px;
        padding: 2px 5px;
        cursor: text;
        transition: border-color 0.15s, box-shadow 0.15s, background 0.15s;
        font-family: 'Courier New', monospace;
    }

    .input-op-time:focus {
        background: #ede9fe !important;
        color: #5b21b6 !important;
        border-color: #a78bfa !important;
        box-shadow: 0 0 0 2px rgba(109, 40, 217, 0.18);
        outline: none;
    }

    .op-time-wrap:has(.input-op-time:focus) {
        background: #ede9fe;
        color: #5b21b6;
        border-color: #ddd6fe;
    }

    /* Campos de data de início e fim no produto */
    .input-product-start-date,
    .input-product-end-date {
        border-radius: 4px;
        transition: border-color 0.15s, box-shadow 0.15s, background-color 0.15s;
    }
    .input-product-start-date:focus {
        background-color: #fff !important;
        border-color: #f59e0b !important;
        box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.2);
        outline: none;
    }
    .input-product-end-date:focus {
        background-color: #fff !important;
        border-color: #ef4444 !important;
        box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.2);
        outline: none;
    }

    /* Select de célula de trabalho inline na linha de operação */
    .op-celula-wrap {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        background: #f0fdf4;
        border: 1px solid #bbf7d0;
        border-radius: 4px;
        padding: 5px 6px;
        margin-left: 4px;
    }

    .select-celula-op {
        border: none;
        background: transparent;
        font-size: 0.6875rem;
        color: #166534;
        font-weight: 600;
        cursor: pointer;
        outline: none;
        padding: 0;
    }

    .op-maquina-wrap {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        background: #eff6ff;
        border: 1px solid #bfdbfe;
        border-radius: 4px;
        padding: 5px 6px;
        margin-left: 4px;
    }

    .select-maquina-op {
        border: none;
        background: transparent;
        font-size: 0.6875rem;
        color: #1d4ed8;
        font-weight: 600;
        cursor: pointer;
        outline: none;
        padding: 0;
    }

    .op-recurso-wrap {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        background: #fdf4ff;
        border: 1px solid #fbcfe8;
        border-radius: 4px;
        padding: 5px 6px;
        margin-left: 4px;
    }

    .select-recurso-op {
        border: none;
        background: transparent;
        font-size: 0.6875rem;
        color: #be185d;
        font-weight: 600;
        cursor: pointer;
        outline: none;
        padding: 0;
    }

    .select-celula-op:focus {
        outline: 2px solid #86efac;
        border-radius: 3px;
    }

    /* Ajustes para o Select2 dentro da célula de trabalho */
    .op-celula-wrap .select2-container .select2-selection--single {
        background-color: transparent;
        border: none;
        height: auto;
        padding: 0;
    }
    
    .op-celula-wrap .select2-container .select2-selection--single .select2-selection__rendered {
        color: #166534;
        font-weight: 600;
        font-size: 0.6875rem;
        line-height: normal;
        padding-left: 2px;
    }
    
    .op-celula-wrap .select2-container--default .select2-selection--single .select2-selection__arrow {
        height: 100%;
        right: 0;
    }

    .op-celula-wrap .select2-container--default.select2-container--focus .select2-selection--single {
        border: none;
        outline: none;
    }

    /* Ajustes para o Select2 dentro da máquina */
    .op-maquina-wrap .select2-container .select2-selection--single {
        background-color: transparent;
        border: none;
        height: auto;
        padding: 0;
    }
    
    .op-maquina-wrap .select2-container .select2-selection--single .select2-selection__rendered {
        color: #1d4ed8;
        font-weight: 600;
        font-size: 0.6875rem;
        line-height: normal;
        padding-left: 2px;
    }
    
    .op-maquina-wrap .select2-container--default .select2-selection--single .select2-selection__arrow {
        height: 100%;
        right: 0;
    }

    .op-maquina-wrap .select2-container--default.select2-container--focus .select2-selection--single {
        border: none;
        outline: none;
    }

    /* Ajustes para o Select2 dentro de recurso */
    .op-recurso-wrap .select2-container .select2-selection--single {
        background-color: transparent;
        border: none;
        height: auto;
        padding: 0;
    }
    
    .op-recurso-wrap .select2-container .select2-selection--single .select2-selection__rendered {
        color: #be185d;
        font-weight: 600;
        font-size: 0.6875rem;
        line-height: normal;
        padding-left: 2px;
    }
    
    .op-recurso-wrap .select2-container--default .select2-selection--single .select2-selection__arrow {
        height: 100%;
        right: 0;
    }

    .op-recurso-wrap .select2-container--default.select2-container--focus .select2-selection--single {
        border: none;
        outline: none;
    }

    /* Mantém o cursor de texto/padrão nos cabeçalhos para indicar que não são ordenáveis */
    #tree-table-main thead th {
        cursor: default !important;
        user-select: none;
    }

    /* Reduz tamanho de fonte na TreeTable em telas menores para evitar quebra de linha entre checkbox e descrição */
    @media (max-width: 900px) {
        .product-name {
            font-size: 0.6562rem !important;
            white-space: nowrap !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            max-width: 220px !important;
            display: inline-block !important;
            vertical-align: middle !important;
        }

        .badge-code {
            font-size: 0.5938rem !important;
            padding: 2px 4px !important;
        }

        #tree-table-main .badge.badge-light.border {
            display: none !important;
        }

        #tree-table-main .table thead th {
            font-size: 0.625rem !important;
        }

        #tree-table-main .table td {
            font-size: 0.6562rem !important;
        }
    }
</style>
<?= $this->endSection() ?>
