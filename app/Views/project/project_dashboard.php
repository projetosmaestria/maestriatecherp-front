<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div id="loading" class="loading-overlay" style="display: none;">
    <div class="loading-content">
        <div class="spinner-white"></div>
        <div class="loading-text">Carregando dados...</div>
    </div>
</div>
<!-- Cabeçalho da página -->
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0 font-weight-bold text-dark">
                    <i class="fas fa-project-diagram text-primary mr-2"></i>Dashboard de Projetos
                </h1>
            </div>
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="<?= base_url('modulos') ?>">Módulos</a></li>
                    <li class="breadcrumb-item active">Dashboard de Projetos</li>
                </ol>
            </div>
        </div>
    </div>
</div>

<!-- Conteúdo principal -->
<div class="content">
    <div class="container-fluid">
        
        <!-- Barra de Filtros com Seletor e Informações de Projetos -->
        <div class="filter-bar card shadow-sm border-0 mb-4 bg-white rounded">
            <div class="card-body p-3">
                <!-- Filtros Principais do Projeto -->
                <div class="row align-items-end">
                    <!-- Filial -->
                    <div class="col-md-2 col-sm-6 mb-3 mb-md-0">
                        <div class="form-group mb-0">
                            <label class="font-weight-bold text-muted small" for="filialSelect">FILIAL</label>
                            <select class="form-control" id="filialSelect" onchange="onFilialChange(this.value)">
                                <option value="">Todas as filiais</option>
                            </select>
                        </div>
                    </div>
                    <!-- Projeto -->
                    <div class="col-md-3 col-sm-6 mb-3 mb-md-0">
                        <div class="form-group mb-0">
                            <label class="font-weight-bold text-muted small" for="projectSelect">PROJETO</label>
                            <select class="form-control select2" id="projectSelect" onchange="onProjectChange(this.value)" disabled>
                                <option value="">— Selecione a Filial primeiro —</option>
                            </select>
                        </div>
                    </div>
                    <!-- Atividade -->
                    <div class="col-md-3 col-sm-6 mb-3 mb-md-0">
                        <div class="form-group mb-0">
                            <label class="font-weight-bold text-muted small" for="activitySelect">ATIVIDADE</label>
                            <select class="form-control select2" id="activitySelect" disabled>
                                <option value="">— Selecione a atividade —</option>
                            </select>
                        </div>
                    </div>
                    <!-- Período De -->
                    <div class="col-md-2 col-sm-6 mb-3 mb-md-0">
                        <div class="form-group mb-0">
                            <label class="font-weight-bold text-muted small" for="periodoDe">PERÍODO DE</label>
                            <input type="date" class="form-control" id="periodoDe">
                        </div>
                    </div>
                    <!-- Período Até -->
                    <div class="col-md-2 col-sm-6 mb-3 mb-md-0">
                        <div class="form-group mb-0">
                            <label class="font-weight-bold text-muted small" for="periodoAte">PERÍODO ATÉ</label>
                            <input type="date" class="form-control" id="periodoAte">
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Badge de status do projeto no topo (deslocado da barra de filtros) -->
        <div class="d-flex justify-content-end mb-3">
            <div id="projectStatusBadge" style="display:none;" class="badge badge-pill p-2 px-3 font-weight-bold"></div>
        </div>

        <!-- Banner do Projeto -->
        <div class="card text-white mb-4 shadow-sm border-0" id="projectBanner" style="background: linear-gradient(135deg, #375265 0%, #2b3f4e 100%); display: none; border-radius: 8px;">
            <div class="card-body p-4">
                <div class="d-flex justify-content-between align-items-start flex-wrap">
                    <div>
                        <h3 id="bannerTitle" class="font-weight-bold mb-1">—</h3>
                        <p id="bannerSub" class="mb-0 text-white-50 font-weight-light">—</p>
                    </div>
                    <div class="d-flex text-right flex-wrap mt-3 mt-md-0" id="bannerMeta" style="gap: 24px;">
                        <!-- Preenchido via JS -->
                    </div>
                </div>
            </div>
        </div>

        <!-- Grid de KPIs -->
        <div class="row" id="kpiGrid" style="display: none;">
            <!-- Preenchido via JS -->
        </div>

        <!-- Abas e Tabelas de Detalhes -->
        <div class="card shadow-sm border-0 mb-4" id="mainContentCard" style="display: none; border-radius: 8px; overflow: hidden;">
            <div class="card-header p-0 border-bottom-0 bg-white">
                <ul class="nav nav-tabs nav-justified" id="projectDashboardTabs" role="tablist">
                    <li class="nav-item">
                        <a class="nav-link active py-3 font-weight-bold" id="revenues-tab" data-toggle="pill" href="#tab-revenues" role="tab" aria-controls="tab-revenues" aria-selected="true">
                            <i class="fas fa-hand-holding-usd text-success mr-1"></i> Receitas <span class="badge badge-pill badge-success ml-1" id="revCount">0</span>
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link py-3 font-weight-bold" id="expenses-tab" data-toggle="pill" href="#tab-expenses" role="tab" aria-controls="tab-expenses" aria-selected="false">
                            <i class="fas fa-money-bill-wave text-danger mr-1"></i> Despesas <span class="badge badge-pill badge-danger ml-1" id="expCount">0</span>
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link py-3 font-weight-bold" id="orders-tab" data-toggle="pill" href="#tab-orders" role="tab" aria-controls="tab-orders" aria-selected="false">
                            <i class="fas fa-file-invoice-dollar text-primary mr-1"></i> Orçamentos & Pedidos <span class="badge badge-pill badge-primary ml-1" id="ordCount">0</span>
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link py-3 font-weight-bold" id="production-tab" data-toggle="pill" href="#tab-production" role="tab" aria-controls="tab-production" aria-selected="false">
                            <i class="fas fa-industry text-info mr-1"></i> Ordens de Produção
                        </a>
                    </li>
                </ul>
            </div>
            <div class="card-body p-0 bg-white">
                <div class="tab-content" id="projectDashboardTabsContent">
                    
                    <!-- TAB: RECEITAS -->
                    <div class="tab-pane fade show active" id="tab-revenues" role="tabpanel" aria-labelledby="revenues-tab">
                        <div class="card-header bg-white py-3 border-0 d-flex justify-content-between align-items-end flex-wrap" style="gap: 15px;">
                            <div class="d-flex align-items-end flex-wrap" style="gap: 15px; flex-grow: 1; max-width: 90%;">
                                <div class="form-group mb-0" style="min-width: 250px; max-width: 400px;">
                                    <label class="font-weight-bold text-muted small mb-1" for="revTextSearch">BUSCA POR TEXTO</label>
                                    <input type="text" class="form-control" id="revTextSearch" placeholder="Buscar nas receitas...">
                                </div>
                                <div class="form-group mb-0" style="min-width: 250px; max-width: 400px;">
                                    <label class="font-weight-bold text-muted small mb-1" for="revCcSelect">CENTRO DE CUSTO</label>
                                    <select class="form-control select2" id="revCcSelect" multiple="multiple" data-placeholder="Todos os centros de custo"></select>
                                </div>
                                <div class="form-group mb-0" style="min-width: 250px; max-width: 400px;">
                                    <label class="font-weight-bold text-muted small mb-1" for="revPlanoSelect">PLANO FINANCEIRO</label>
                                    <select class="form-control select2" id="revPlanoSelect" multiple="multiple" data-placeholder="Todos os planos financeiros"></select>
                                </div>
                                <div class="form-group mb-0" style="min-width: 200px; max-width: 300px;">
                                    <label class="font-weight-bold text-muted small mb-1" for="revStatusSelect">SITUAÇÃO</label>
                                    <select class="form-control" id="revStatusSelect">
                                        <option value="todos" selected>Todos</option>
                                        <option value="pendentes">Pendentes</option>
                                        <option value="recebidos">Recebidos</option>
                                        <option value="caucao">Caução</option>
                                        <option value="cartorio">Cartório</option>
                                    </select>
                                </div>
                                <div class="form-group mb-0" style="min-width: 200px; max-width: 300px;">
                                    <label class="font-weight-bold text-muted small mb-1" for="revDateTypeSelect">FILTRAR DATA POR</label>
                                    <select class="form-control" id="revDateTypeSelect">
                                        <option value="vencimento" selected>Vencimento</option>
                                        <option value="lancamento">Lançamento</option>
                                        <option value="recebido">Recebido</option>
                                    </select>
                                </div>
                                <div class="form-group mb-0">
                                    <label class="font-weight-bold text-muted small mb-1">&nbsp;</label>
                                    <button class="btn btn-outline-success d-flex align-items-center" id="btnExportRevenues" style="height: 38px;">
                                        <i class="fas fa-file-excel mr-2"></i>Exportar Excel
                                    </button>
                                </div>
                            </div>
                            <div class="text-right pb-1 d-flex align-items-center" style="gap: 12px;">
                                <div>
                                    <span class="text-muted small mr-1 font-weight-bold">TOTAL:</span>
                                    <span id="revTotalChip" class="font-weight-bold text-success" style="font-size:18px;"></span>
                                </div>
                                <button class="btn btn-sm btn-outline-success" onclick="window.open('/financial/receipts', '_blank')">Ver todas</button>
                            </div>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-hover align-middle m-0 border-top">
                                <thead class="thead-light">
                                    <tr>
                                        <th style="width: 180px;">Documento</th>
                                        <th>Cliente</th>
                                        <th>Centro Custo</th>
                                        <th style="width: 110px;">Vencimento</th>
                                        <th class="text-right" style="width: 130px;">Valor</th>
                                        <th class="text-right" style="width: 130px;">Valor Pago</th>
                                        <th class="text-center" style="width: 120px;">Status</th>
                                    </tr>
                                </thead>
                                <tbody id="revenuesBody"></tbody>
                                <tfoot id="revenuesFoot"></tfoot>
                            </table>
                        </div>
                        <div class="d-flex justify-content-between align-items-center p-3 border-top bg-light flex-wrap" style="gap: 15px;">
                            <div class="d-flex align-items-center" style="gap: 10px;">
                                <span class="text-muted small font-weight-bold text-uppercase">Registros por página:</span>
                                <select class="form-control form-control-sm" id="revPageSizeSelect" style="width: 75px; height: 31px;">
                                    <option value="15" selected>15</option>
                                    <option value="25">25</option>
                                    <option value="50">50</option>
                                    <option value="100">100</option>
                                </select>
                            </div>
                            <nav>
                                <ul class="pagination pagination-sm m-0" id="revPagination"></ul>
                            </nav>
                        </div>
                    </div>

                    <!-- TAB: DESPESAS -->
                    <div class="tab-pane fade" id="tab-expenses" role="tabpanel" aria-labelledby="expenses-tab">
                        <div class="card-header bg-white py-3 border-0 d-flex justify-content-between align-items-end flex-wrap" style="gap: 15px;">
                            <div class="d-flex align-items-end flex-wrap" style="gap: 15px; flex-grow: 1; max-width: 90%;">
                                <div class="form-group mb-0" style="min-width: 250px; max-width: 400px;">
                                    <label class="font-weight-bold text-muted small mb-1" for="expTextSearch">BUSCA POR TEXTO</label>
                                    <input type="text" class="form-control" id="expTextSearch" placeholder="Buscar nas despesas...">
                                </div>
                                <div class="form-group mb-0" style="min-width: 250px; max-width: 400px;">
                                    <label class="font-weight-bold text-muted small mb-1" for="expCcSelect">CENTRO DE CUSTO</label>
                                    <select class="form-control select2" id="expCcSelect" multiple="multiple" data-placeholder="Todos os centros de custo"></select>
                                </div>
                                <div class="form-group mb-0" style="min-width: 250px; max-width: 400px;">
                                    <label class="font-weight-bold text-muted small mb-1" for="expPlanoSelect">PLANO FINANCEIRO</label>
                                    <select class="form-control select2" id="expPlanoSelect" multiple="multiple" data-placeholder="Todos os planos financeiros"></select>
                                </div>
                                <div class="form-group mb-0" style="min-width: 200px; max-width: 300px;">
                                    <label class="font-weight-bold text-muted small mb-1" for="expStatusSelect">SITUAÇÃO</label>
                                    <select class="form-control" id="expStatusSelect">
                                        <option value="todos" selected>Todos</option>
                                        <option value="pendentes">Pendentes</option>
                                        <option value="recebidos">Pagos</option>
                                    </select>
                                </div>
                                <div class="form-group mb-0" style="min-width: 200px; max-width: 300px;">
                                    <label class="font-weight-bold text-muted small mb-1" for="expDateTypeSelect">FILTRAR DATA POR</label>
                                    <select class="form-control" id="expDateTypeSelect">
                                        <option value="vencimento" selected>Vencimento</option>
                                        <option value="lancamento">Lançamento</option>
                                        <option value="pagamento">Pagamento</option>
                                    </select>
                                </div>
                                <div class="form-group mb-0">
                                    <label class="font-weight-bold text-muted small mb-1">&nbsp;</label>
                                    <button class="btn btn-outline-success d-flex align-items-center" id="btnExportExpenses" style="height: 38px;">
                                        <i class="fas fa-file-excel mr-2"></i>Exportar Excel
                                    </button>
                                </div>
                            </div>
                            <div class="text-right pb-1 d-flex align-items-center" style="gap: 12px;">
                                <div>
                                    <span class="text-muted small mr-1 font-weight-bold">TOTAL:</span>
                                    <span id="expTotalChip" class="font-weight-bold text-danger" style="font-size:18px;"></span>
                                </div>
                                <button class="btn btn-sm btn-outline-danger" onclick="window.open('/financial/payments', '_blank')">Ver todas</button>
                            </div>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-hover align-middle m-0 border-top">
                                <thead class="thead-light">
                                    <tr>
                                        <th style="width: 180px;">Documento</th>
                                        <th>Fornecedor</th>
                                        <th>Centro Custo</th>
                                        <th style="width: 110px;">Vencimento</th>
                                        <th class="text-right" style="width: 130px;">Valor</th>
                                        <th class="text-right" style="width: 130px;">Valor Pago</th>
                                        <th class="text-center" style="width: 120px;">Status</th>
                                    </tr>
                                </thead>
                                <tbody id="expensesBody"></tbody>
                                <tfoot id="expensesFoot"></tfoot>
                            </table>
                        </div>
                        <div class="d-flex justify-content-between align-items-center p-3 border-top bg-light flex-wrap" style="gap: 15px;">
                            <div class="d-flex align-items-center" style="gap: 10px;">
                                <span class="text-muted small font-weight-bold text-uppercase">Registros por página:</span>
                                <select class="form-control form-control-sm" id="expPageSizeSelect" style="width: 75px; height: 31px;">
                                    <option value="15" selected>15</option>
                                    <option value="25">25</option>
                                    <option value="50">50</option>
                                    <option value="100">100</option>
                                </select>
                            </div>
                            <nav>
                                <ul class="pagination pagination-sm m-0" id="expPagination"></ul>
                            </nav>
                        </div>
                    </div>

                    <!-- TAB: ORÇAMENTOS & PEDIDOS -->
                    <div class="tab-pane fade" id="tab-orders" role="tabpanel" aria-labelledby="orders-tab">
                        <div class="card-header bg-white py-3 border-0 d-flex justify-content-between align-items-end flex-wrap" style="gap: 15px;">
                            <div class="d-flex align-items-end flex-wrap" style="gap: 15px; flex-grow: 1;">
                                <div class="form-group mb-0" style="min-width: 300px; max-width: 400px;">
                                    <label class="font-weight-bold text-muted small mb-1" for="orderStatusFilter">SITUAÇÃO</label>
                                    <select class="form-control" id="orderStatusFilter">
                                        <option value="ativos" selected>Todos menos Finalizados/Cancelados</option>
                                        <option value="todos">Todos</option>
                                        <option value="EA">Orçamento</option>
                                        <option value="AI">Aprovado Integral</option>
                                        <option value="AP">Aprovado Parcial</option>
                                        <option value="RE">Reprovado</option>
                                        <option value="FI">Faturado Integral</option>
                                        <option value="FP">Faturado Parcial</option>
                                        <option value="BM">Baixa Manual</option>
                                        <option value="CA">Cancelado</option>
                                    </select>
                                </div>
                            </div>
                            <div class="text-right pb-1 d-flex align-items-center" style="gap: 12px;">
                                <div>
                                    <span class="text-muted small mr-1 font-weight-bold">TOTAL APROVADOS:</span>
                                    <span id="ordTotalChip" class="font-weight-bold text-primary" style="font-size:18px;">—</span>
                                </div>
                            </div>
                        </div>
                        <div class="card-body pt-0" id="ordersBody"></div>
                        <div class="d-flex justify-content-between align-items-center p-3 border-top bg-light flex-wrap" style="gap: 15px;">
                            <div class="d-flex align-items-center" style="gap: 10px;">
                                <span class="text-muted small font-weight-bold text-uppercase">Registros por página:</span>
                                <select class="form-control form-control-sm" id="ordPageSizeSelect" style="width: 75px; height: 31px;">
                                    <option value="15" selected>15</option>
                                    <option value="25">25</option>
                                    <option value="50">50</option>
                                    <option value="100">100</option>
                                </select>
                            </div>
                            <nav>
                                <ul class="pagination pagination-sm m-0" id="ordPagination"></ul>
                            </nav>
                        </div>
                    </div>

                    <!-- TAB: ORDENS DE PRODUÇÃO -->
                    <div class="tab-pane fade" id="tab-production" role="tabpanel" aria-labelledby="production-tab">
                        <div class="card-header bg-white py-3 border-0 d-flex align-items-center flex-wrap" style="gap: 15px;">
                            <h3 class="card-title font-weight-bold text-dark mb-0 mr-2">
                                Ordens de Produção <span class="badge badge-pill badge-info ml-2" id="prodCount">0</span>
                            </h3>
                            <button onclick="toggleAllNodes()" id="expandBtn" class="btn btn-sm btn-outline-secondary">
                                <i class="fas fa-angle-double-down mr-1"></i>Expandir Tudo
                            </button>
                        </div>
                        <div class="card-body p-0">
                            <div class="table-responsive">
                                <table class="table-contas">
                                    <thead>
                                        <tr>
                                            <th style="width: 45%;">Ordem de Produção / Produto</th>
                                            <th style="width: 10%;">Qtd</th>
                                            <th style="width: 15%; text-align: center;">Período</th>
                                            <th style="width: 10%; text-align: center;">Progresso</th>
                                            <th style="width: 10%; text-align: right;">Custo Prev.</th>
                                            <th style="width: 5%; text-align: center;">Status</th>
                                            <th style="width: 5%; text-align: center;">Operações</th>
                                        </tr>
                                    </thead>
                                    <tbody id="productionBody"></tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </div>

        <!-- Placeholder Inicial -->
        <div id="placeholder" class="card shadow-sm border-0 py-5 bg-white rounded mb-4">
            <div class="card-body text-center py-5">
                <div style="font-size: 64px;" class="text-muted mb-3">
                    <i class="far fa-folder-open"></i>
                </div>
                <h4 class="font-weight-bold text-dark mb-2">Nenhum projeto selecionado</h4>
                <p class="text-muted mb-0">Escolha um projeto na lista acima para visualizar as informações consolidadas no dashboard.</p>
            </div>
        </div>

    </div>
</div>

<!-- Estilizações locais para a Árvore de OPs e Chips do Dashboard -->
<style>
    /* Barra de Filtros Customizada (Estilo dashboard_competence.php) */
    .filter-bar {
        background-color: white;
        border-radius: 10px;
        padding: 15px;
        margin-bottom: 20px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }
    .filter-bar .form-group label {
        margin-bottom: 5px;
    }
    .select2-container--bootstrap4 .select2-selection--multiple {
        min-height: 38px !important;
        padding: 2px 6px !important;
        display: flex !important;
        align-items: center !important;
        flex-wrap: wrap !important;
    }
    .select2-container--bootstrap4 .select2-selection--multiple .select2-selection__choice {
        background-color: #375265 !important;
        border-color: #375265 !important;
        color: #fff !important;
        padding: 1px 6px !important;
        border-radius: 4px !important;
        font-size: 11px !important;
        margin: 2px 3px 2px 0 !important;
        line-height: 1.4 !important;
        display: inline-flex !important;
        align-items: center !important;
    }
    .select2-container--bootstrap4 .select2-selection--multiple .select2-selection__choice__remove {
        color: rgba(255, 255, 255, 0.7) !important;
        margin-right: 4px !important;
        font-size: 11px !important;
    }
    .select2-container--bootstrap4 .select2-selection--multiple .select2-selection__choice__remove:hover {
        color: #fff !important;
    }
    .select2-container--bootstrap4 .select2-selection--multiple .select2-search__field {
        margin: 2px 0 !important;
        height: 22px !important;
        line-height: 22px !important;
        font-size: 13px !important;
    }

    /* Status Badges Customizados */
    .badge-andamento { background-color: #e0f2fe; color: #0369a1; }
    .badge-concluido { background-color: #dcfce7; color: #14532d; }
    .badge-planejamento { background-color: #f3e8ff; color: #6b21a8; }
    .badge-pausado { background-color: #fef3c7; color: #92400e; }

    /* Chips de Categorias */
    .chip-material { background-color: #fef3c7; color: #92400e; padding: 3px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; }
    .chip-servico { background-color: #e0f2fe; color: #0369a1; padding: 3px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; }
    .chip-logistica { background-color: #f3e8ff; color: #6b21a8; padding: 3px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; }
    .chip-overhead { background-color: #fce7f3; color: #9d174d; padding: 3px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; }
    .chip-maoobra { background-color: #dcfce7; color: #14532d; padding: 3px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; }

    /* Árvore de OPs (Hierarquia) */
    .prod-tree { font-size: 13px; }
    .tree-node { margin: 0; }
    .tree-node-header {
        display: flex;
        align-items: center;
        gap: 0;
        padding: 8px 0;
        cursor: pointer;
        user-select: none;
    }
    .tree-indent { display: flex; align-items: stretch; }
    .tree-indent-unit {
        width: 24px;
        min-height: 100%;
        display: flex;
        justify-content: center;
        flex-shrink: 0;
    }
    .tree-indent-unit .vline {
        width: 1px;
        background: #e2e6ea;
        margin: 0 auto;
    }
    .tree-connector {
        width: 24px;
        display: flex;
        align-items: center;
        position: relative;
        flex-shrink: 0;
    }
    .tree-connector::before {
        content: '';
        position: absolute;
        left: 0; top: 50%;
        width: 16px;
        height: 1px;
        background: #e2e6ea;
    }
    .tree-toggle-btn {
        width: 20px; height: 20px;
        border: 1px solid #ced4da;
        border-radius: 4px;
        background: #ffffff;
        display: flex; align-items: center; justify-content: center;
        font-size: 11px;
        font-weight: bold;
        cursor: pointer;
        flex-shrink: 0;
        transition: all .15s;
    }
    .tree-toggle-btn:hover { background: #eff6ff; border-color: #2563eb; color: #2563eb; }
    .tree-node-content {
        flex: 1;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 6px 12px;
        border-radius: 6px;
        transition: background .12s;
        flex-wrap: wrap;
    }
    .tree-node-header:hover .tree-node-content { background: #f8f9fb; }
    .tree-node-content .op-id {
        font-size: 11px;
        font-weight: 700;
        color: #adb5bd;
        min-width: 80px;
    }
    .tree-node-content .op-product { font-weight: 600; flex: 1; min-width: 160px; }
    .tree-node-content .op-qty { color: #6c757d; font-size: 12.5px; }
    .tree-node-content .op-date { color: #6c757d; font-size: 12px; white-space: nowrap; }
    .tree-node-content .op-cost { font-weight: 700; color: #28a745; white-space: nowrap; }
    .tree-children { display: block; }
    .tree-children.collapsed { display: none; }

    /* Barra de Progresso interna da Árvore */
    .progress-bar-wrap { display: flex; align-items: center; gap: 8px; min-width: 120px; }
    .tree-progress-bar {
        flex: 1;
        height: 6px;
        background: #e9ecef;
        border-radius: 10px;
        overflow: hidden;
    }
    .tree-progress-bar-fill {
        height: 100%;
        border-radius: 10px;
        transition: width .3s;
    }
    .prog-success { background-color: #28a745; }
    .prog-warning { background-color: #ffc107; }
    .prog-info { background-color: #17a2b8; }
    .prog-danger { background-color: #dc3545; }
    .progress-label { font-size: 11px; font-weight: 700; color: #6c757d; white-space: nowrap; }

    /* Painel de Operações da Ordem de Produção */
    .ops-toggle-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 11px;
        padding: 4px 10px;
        border: 1px solid #ced4da;
        border-radius: 20px;
        cursor: pointer;
        background: #ffffff;
        color: #495057;
        white-space: nowrap;
        font-family: inherit;
        font-weight: 600;
        transition: all .15s;
        flex-shrink: 0;
    }
    .ops-toggle-btn:hover, .ops-toggle-btn.active { background: #e8f0fe; color: #1a73e8; border-color: #1a73e8; }
    .ops-panel {
        background: #fafbff;
        border-top: 1px solid #e8f0fe;
        border-bottom: 1px solid #dee2e6;
    }
    .ops-panel.ops-hidden { display: none; }
    .ops-table { width: 100%; border-collapse: collapse; font-size: 12px; }
    .ops-table th {
        padding: 8px 12px;
        text-align: left;
        font-size: 10px;
        font-weight: 700;
        color: #495057;
        text-transform: uppercase;
        letter-spacing: .4px;
        background: #f1f3f9;
        border-bottom: 1px solid #dee2e6;
    }
    .ops-table td { padding: 8px 12px; border-bottom: 1px solid #dee2e6; vertical-align: middle; }
    .ops-table tr:last-child td { border-bottom: none; }
    .ops-table tbody tr:hover td { background: #f8f9fc; }
    .op-seq { font-weight: 700; color: #adb5bd; font-size: 11px; }

    /* Sum-bar de Despesas por Categoria */
    .sum-bar {
        display: flex;
        gap: 24px;
        padding: 14px 20px;
        background-color: #f8f9fa;
        border-top: 1px solid #dee2e6;
        font-size: 13px;
        flex-wrap: wrap;
        border-radius: 0 0 8px 8px;
    }
    .sum-bar-item .slabel { color: #6c757d; font-size: 11px; font-weight: 600; text-transform: uppercase; }
    .sum-bar-item .svalue { font-weight: 700; font-size: 15px; }

    /* Blocos de Orçamentos/Pedidos */
    .order-block {
        border: 1px solid #dee2e6;
        border-radius: 8px;
        overflow: hidden;
        margin-bottom: 16px;
        box-shadow: 0 1px 3px rgba(0,0,0,.05);
    }
    .order-block:last-child { margin-bottom: 0; }
    .order-block-header {
        background-color: #f8f9fa;
        padding: 12px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        border-bottom: 1px solid #dee2e6;
    }
    .order-block-title { font-weight: 700; font-size: 14px; display: flex; align-items: center; gap: 8px; }
    .order-meta { font-size: 12.5px; color: #495057; display: flex; gap: 16px; flex-wrap: wrap; }
    .order-meta span { display: flex; align-items: center; gap: 4px; }

    /* Estilos de gradientes nos KPIs baseados no dashboard_competence.php */
    .total-card {
        background: linear-gradient(135deg, #3498db, #2980b9);
    }
    .receita-card {
        background: linear-gradient(135deg, #2ecc71, #27ae60);
    }
    .despesa-card {
        background: linear-gradient(135deg, #e74c3c, #c0392b);
    }
    .resultado-card {
        background: linear-gradient(135deg, #1abc9c, #16a085);
    }
    .filial-card {
        background: linear-gradient(135deg, #9b59b6, #8e44ad);
    }
    .alerta-card {
        background: linear-gradient(135deg, #f39c12, #d35400);
    }

    .info-cards {
        border-radius: 10px !important;
        border: none !important;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1) !important;
        color: white !important;
        position: relative !important;
        overflow: hidden !important;
        min-height: 110px !important;
    }

    .info-cards .card-body {
        padding: 15px !important;
        position: relative !important;
        z-index: 2 !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: space-between !important;
        height: 100% !important;
    }

    .kpi-title {
        font-size: 0.75rem !important;
        opacity: 0.85;
        font-weight: 700;
        letter-spacing: 0.5px;
        margin-bottom: 2px !important;
        text-align: left !important;
        float: none !important;
        display: block !important;
    }

    .kpi-value {
        font-size: 1.35rem !important;
        font-weight: 700;
        margin: 5px 0 !important;
        white-space: nowrap;
        text-align: left !important;
        display: block !important;
    }

    .kpi-text {
        font-size: 0.72rem !important;
        opacity: 0.75;
        text-align: left !important;
        display: block !important;
    }

    .kpi-icon {
        position: absolute !important;
        right: 12px !important;
        bottom: 8px !important;
        font-size: 2.2rem !important;
        opacity: 0.18 !important;
        z-index: 1 !important;
        pointer-events: none !important;
    }

    /* Aumenta o tamanho das fontes das abas */
    #projectDashboardTabs .nav-link {
        font-size: 1.05rem !important;
        padding-top: 15px !important;
        padding-bottom: 15px !important;
    }

    /* Estilos do table-contas baseados no dashboard_competence.php */
    .table-contas {
        width: 100% !important;
        border-collapse: collapse !important;
        margin: 0 !important;
        font-family: inherit !important;
    }
    .table-contas thead th {
        background-color: #f8f9fa !important;
        padding: 12px 16px !important;
        text-align: left !important;
        font-weight: 600 !important;
        color: #495057 !important;
        border-bottom: 1px solid #e9ecef !important;
        white-space: nowrap !important;
    }
    .table-contas tbody td {
        padding: 12px 16px !important;
        border-bottom: 1px solid #e9ecef !important;
        vertical-align: middle !important;
    }
    .table-contas tbody tr:last-child td {
        border-bottom: none !important;
    }
    .table-contas tbody tr:hover {
        background-color: #f8f9fa !important;
    }
    .conta-titular {
        background-color: #f8f9fa !important;
        font-weight: 600 !important;
    }
    .conta-operacional {
        background-color: white !important;
    }
    .toggle-btn {
        cursor: pointer !important;
        margin-right: 8px !important;
        display: inline-block !important;
        width: 20px !important;
        text-align: center !important;
        color: #6c757d !important;
        font-family: inherit !important;
        font-weight: bold !important;
        flex-shrink: 0 !important;
    }
    .conta-codigo {
        font-family: inherit !important;
        margin-right: 8px !important;
        color: #495057 !important;
        font-weight: bold !important;
        flex-shrink: 0 !important;
    }
    .hidden-row {
        display: none !important;
    }
    body.loading {
        overflow: hidden;
        position: fixed;
        width: 100%;
    }
    .loading-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.8);
        z-index: 99999;
        display: flex;
        justify-content: center;
        align-items: center;
        overflow: auto;
    }
    .loading-content {
        text-align: center;
        color: white;
    }
    .spinner-white {
        border: 4px solid rgba(255, 255, 255, 0.3);
        border-top: 4px solid #758DA6;
        border-radius: 50%;
        width: 50px;
        height: 50px;
        animation: spin 1s linear infinite;
        margin: 0 auto 20px auto;
    }
    .loading-text {
        font-size: 1.2rem;
        font-weight: 500;
        letter-spacing: 0.5px;
    }
    @keyframes spin {
        0% {
            transform: rotate(0deg);
        }
        100% {
            transform: rotate(360deg);
        }
    }
</style>

<!-- Controle do Dashboard e Dados -->
<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"></script>
<script type="module" src="<?= base_url('dist/project/project_dashboard.js') ?>"></script>
<?= $this->endSection() ?>
