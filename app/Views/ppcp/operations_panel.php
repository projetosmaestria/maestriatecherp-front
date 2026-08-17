<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<!-- Estilos do Painel de Operações adaptados para o tema claro padrão do SaxWeb -->
<style>
  /* Garante altura mínima do container para manter o footer sempre no final da tela */
  .content-wrapper {
    min-height: calc(100vh - 114px) !important;
    display: flex !important;
    flex-direction: column !important;
  }
  .content-wrapper > .content {
    flex: 1 0 auto;
  }

  .op-panel-wrapper {
    background: transparent;
    color: #212529;
    min-height: calc(100vh - 220px);
  }

  /* ===== CABEÇALHO DO PAINEL ===== */
  .op-panel-header {
    background: #ffffff;
    padding: 16px 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-radius: 8px;
    box-shadow: 0 0.125rem 0.25rem rgba(0,0,0,0.075);
    margin-bottom: 20px;
    flex-wrap: wrap;
    gap: 12px;
    border: 1px solid #e9ecef;
  }

  .op-panel-header .left { display: flex; align-items: center; gap: 16px; }
  .op-panel-header h2 { font-size: 1.15rem; font-weight: 700; color: #343a40; margin: 0; }

  .op-panel-header select {
    background: #ffffff;
    color: #495057;
    border: 1px solid #ced4da;
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 0.88rem;
  }

  .op-panel-header .right { display: flex; align-items: center; gap: 16px; }

  #clock { font-size: 1.05rem; font-variant-numeric: tabular-nums; color: #6c757d; font-weight: 700; }

  .view-toggle {
    display: flex;
    background: #e9ecef;
    border-radius: 6px;
    padding: 2px;
    border: 1px solid #ced4da;
  }

  .view-toggle button {
    background: none;
    border: none;
    color: #495057;
    padding: 6px 14px;
    font-size: 0.85rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
    border-radius: 4px;
    transition: all 0.2s;
    font-weight: 600;
  }

  .view-toggle button.active { background: #007bff; color: #ffffff; }
  .view-toggle button:hover:not(.active) { background: #dee2e6; }

  /* ===== FILTROS ===== */
  .filters-card {
    background: #ffffff;
    border-radius: 8px;
    padding: 16px 20px;
    margin-bottom: 20px;
    box-shadow: 0 0.125rem 0.25rem rgba(0,0,0,0.075);
    border: 1px solid #e9ecef;
  }

  .filters-bar {
    display: flex;
    gap: 14px;
    flex-wrap: wrap;
    align-items: flex-end;
  }

  .filter-field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1;
    min-width: 150px;
  }

  .filter-field span {
    font-size: 0.72rem;
    color: #6c757d;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    font-weight: 700;
  }

  .filters-bar input,
  .filters-bar select {
    background: #ffffff;
    color: #495057;
    border: 1px solid #ced4da;
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 0.88rem;
    width: 100%;
  }

  .filters-bar input:focus,
  .filters-bar select:focus {
    outline: none;
    border-color: #80bdff;
    box-shadow: 0 0 0 0.2rem rgba(0,123,255,0.25);
  }

  .btn-apply-filters {
    background: #007bff;
    border: 1px solid #007bff;
    color: #ffffff;
    padding: 7px 16px;
    border-radius: 6px;
    font-size: 0.85rem;
    cursor: pointer;
    font-weight: 600;
    transition: all 0.2s;
    white-space: nowrap;
  }
  .btn-apply-filters:hover { background: #0069d9; border-color: #0062cc; color: #ffffff; }

  .btn-clear-filters {
    background: #ffffff;
    border: 1px solid #ced4da;
    color: #6c757d;
    padding: 7px 16px;
    border-radius: 6px;
    font-size: 0.85rem;
    cursor: pointer;
    font-weight: 600;
    transition: all 0.2s;
    white-space: nowrap;
  }
  .btn-clear-filters:hover { background: #e9ecef; color: #343a40; }

  /* ===== RESUMO ===== */
  .cell-summary {
    display: flex;
    gap: 14px;
    margin-bottom: 20px;
    flex-wrap: wrap;
  }

  .summary-card {
    padding: 12px 18px;
    border-radius: 8px;
    background: #ffffff;
    border: 1px solid #e9ecef;
    box-shadow: 0 0.125rem 0.25rem rgba(0,0,0,0.05);
    flex: 1;
    min-width: 130px;
  }

  .summary-card .label { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.5px; color: #6c757d; margin-bottom: 4px; font-weight: 700; }
  .summary-card .value { font-size: 1.4rem; font-weight: 800; }

  .summary-card.sc-total { border-left: 4px solid #6c757d; }
  .summary-card.sc-prog  { border-left: 4px solid #007bff; }
  .summary-card.sc-and   { border-left: 4px solid #fd7e14; }
  .summary-card.sc-atras { border-left: 4px solid #dc3545; }
  .summary-card.sc-fin   { border-left: 4px solid #28a745; }

  .summary-card.sc-total .value { color: #343a40; }
  .summary-card.sc-prog .value  { color: #007bff; }
  .summary-card.sc-and .value   { color: #fd7e14; }
  .summary-card.sc-atras .value { color: #dc3545; }
  .summary-card.sc-fin .value   { color: #28a745; }

  /* ===== BARRA DE AÇÃO EM LOTE ===== */
  .bulk-bar {
    display: none;
    background: #e7f1ff;
    border: 1px solid #b6d4fe;
    border-radius: 8px;
    padding: 12px 20px;
    align-items: center;
    gap: 16px;
    margin-bottom: 20px;
    flex-wrap: wrap;
  }
  .bulk-bar.visible { display: flex; }

  .bulk-count { font-size: 0.92rem; color: #084298; font-weight: 700; }

  .btn-apontar-sel {
    background: #0d6efd;
    color: white;
    border: none;
    padding: 7px 20px;
    border-radius: 6px;
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.2s;
  }
  .btn-apontar-sel:hover { background: #0b5ed7; }

  .btn-deselect {
    background: #ffffff;
    border: 1px solid #ced4da;
    color: #6c757d;
    padding: 6px 14px;
    border-radius: 6px;
    font-size: 0.85rem;
    cursor: pointer;
  }
  .btn-deselect:hover { background: #f8f9fa; color: #212529; }

  /* ===== KANBAN ===== */
  .kanban {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 18px;
    align-items: start;
  }

  .kanban-col {
    background: #f8f9fa;
    border: 1px solid #dee2e6;
    border-radius: 10px;
    overflow: hidden;
  }

  .kanban-col-header {
    padding: 12px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #ffffff;
    border-bottom: 1px solid #dee2e6;
  }

  .col-prog  .kanban-col-header { border-top: 4px solid #007bff; }
  .col-and   .kanban-col-header { border-top: 4px solid #fd7e14; }
  .col-atras .kanban-col-header { border-top: 4px solid #dc3545; }
  .col-fin   .kanban-col-header { border-top: 4px solid #28a745; }

  .col-title {
    font-size: 0.85rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .col-prog  .col-title { color: #007bff; }
  .col-and   .col-title { color: #fd7e14; }
  .col-atras .col-title { color: #dc3545; }
  .col-fin   .col-title { color: #28a745; }

  .col-count {
    font-size: 0.8rem;
    background: #e9ecef;
    border: 1px solid #ced4da;
    padding: 2px 10px;
    border-radius: 20px;
    color: #495057;
    font-weight: 700;
  }

  .kanban-col-body {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 100px;
  }

  .kanban-empty {
    text-align: center;
    padding: 24px 10px;
    color: #6c757d;
    font-size: 0.82rem;
    font-style: italic;
  }

  /* ===== CARDS KANBAN ===== */
  .board-card {
    background: #ffffff;
    border: 1px solid #dee2e6;
    border-radius: 8px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    box-shadow: 0 0.125rem 0.25rem rgba(0,0,0,0.05);
    transition: transform 0.15s, box-shadow 0.15s, border-color 0.2s;
  }

  .board-card:hover { transform: translateY(-2px); box-shadow: 0 0.5rem 1rem rgba(0,0,0,0.1); }
  .board-card.selected { border-color: #0d6efd; background: #f0f7ff; }

  .card-header-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .card-cb {
    width: 16px;
    height: 16px;
    accent-color: #0d6efd;
    cursor: pointer;
    flex-shrink: 0;
  }

  .op-code-badge {
    font-size: 0.73rem;
    color: #6c757d;
    font-weight: 700;
    letter-spacing: 0.5px;
  }

  .priority-badge {
    margin-left: auto;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.7rem;
    font-weight: 800;
    background: #f8f9fa;
    border: 1px solid #ced4da;
    color: #495057;
    flex-shrink: 0;
  }

  .op-name {
    font-size: 0.92rem;
    font-weight: 700;
    color: #212529;
    line-height: 1.35;
  }

  .op-meta {
    font-size: 0.76rem;
    color: #6c757d;
    display: flex;
    flex-direction: column;
    gap: 3px;
    line-height: 1.5;
  }

  .elapsed {
    font-size: 1.1rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }

  .col-prog  .elapsed { color: #007bff; }
  .col-and   .elapsed { color: #fd7e14; }
  .col-atras .elapsed { color: #dc3545; }
  .col-fin   .elapsed { color: #28a745; }

  .op-worker { font-size: 0.78rem; color: #6c757d; }

  /* ===== STATUS PILLS ===== */
  .status-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 10px;
    border-radius: 20px;
    font-size: 0.72rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    width: fit-content;
  }

  .status-pill .dot { width: 7px; height: 7px; border-radius: 50%; }

  .status-pill.programado   { background: #e7f1ff; color: #0d6efd; border: 1px solid #b6d4fe; }
  .status-pill.programado .dot   { background: #0d6efd; }
  .status-pill.em-andamento { background: #fff3cd; color: #664d03; border: 1px solid #ffecb5; }
  .status-pill.em-andamento .dot { background: #fd7e14; animation: blink 1.5s infinite; }
  .status-pill.finalizado   { background: #d1e7dd; color: #0f5132; border: 1px solid #badbcc; }
  .status-pill.finalizado .dot   { background: #198754; }
  .status-pill.atrasado     { background: #f8d7da; color: #842029; border: 1px solid #f5c2c7; }
  .status-pill.atrasado .dot     { background: #dc3545; animation: blink 1.5s infinite; }

  @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.3} }

  /* ===== LISTA ===== */
  .list-view { display: none; }
  .list-view.active { display: block; }
  .kanban { display: none; }
  .kanban.active { display: grid; }

  .list-controls {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 14px;
    flex-wrap: wrap;
  }

  .list-controls label {
    font-size: 0.85rem;
    color: #495057;
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-weight: 600;
  }

  .list-controls select {
    background: #ffffff;
    color: #495057;
    border: 1px solid #ced4da;
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 0.85rem;
  }

  .list-table { width: 100%; border-collapse: collapse; background: #ffffff; border-radius: 8px; overflow: hidden; border: 1px solid #dee2e6; }

  .list-table th {
    text-align: left;
    padding: 12px 14px;
    font-size: 0.74rem;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: #495057;
    background: #f8f9fa;
    border-bottom: 2px solid #dee2e6;
    position: sticky;
    top: 0;
    z-index: 1;
    font-weight: 700;
  }

  .list-table td {
    padding: 12px 14px;
    border-bottom: 1px solid #e9ecef;
    font-size: 0.88rem;
    vertical-align: middle;
    color: #212529;
  }

  .list-table tr:hover td { background: #f8f9fa; }
  .list-table tr.row-selected td { background: #e7f1ff !important; }

  .cb-col { width: 42px; text-align: center; }
  .list-table input[type="checkbox"] { accent-color: #0d6efd; cursor: pointer; }

  .op-code-cell { color: #6c757d; font-weight: 700; font-size: 0.85rem; }
  .op-name-cell { font-weight: 700; color: #212529; }
  .meta-cell    { color: #6c757d; font-size: 0.84rem; }

  .elapsed-cell {
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    font-size: 0.95rem;
  }
  .elapsed-cell.programado   { color: #007bff; }
  .elapsed-cell.em-andamento { color: #fd7e14; }
  .elapsed-cell.finalizado   { color: #28a745; }
  .elapsed-cell.atrasado     { color: #dc3545; }

  .worker-cell { color: #6c757d; font-size: 0.85rem; }

  /* Indicador lateral na lista */
  .list-table tbody tr td:first-child { position: relative; }
  .list-table tbody tr td:first-child::before {
    content: '';
    position: absolute;
    left: 0; top: 8px; bottom: 8px;
    width: 4px;
    border-radius: 2px;
  }
  .list-table tr.row-programado   td:first-child::before { background: #007bff; }
  .list-table tr.row-em-andamento td:first-child::before { background: #fd7e14; }
  .list-table tr.row-finalizado   td:first-child::before { background: #28a745; }
  .list-table tr.row-atrasado     td:first-child::before { background: #dc3545; }

  /* Linha de cabeçalho de grupo expansível/retrátil (Collapse) */
  .group-header-row {
    background: #e9ecef !important;
    cursor: pointer;
    user-select: none;
    transition: background 0.15s ease-in-out;
  }
  .group-header-row:hover {
    background: #dee2e6 !important;
  }
  .group-header-row td {
    font-weight: 700;
    font-size: 0.88rem;
    color: #343a40;
    padding: 10px 14px !important;
    border-bottom: 1px solid #ced4da;
    border-top: 2px solid #ced4da;
  }
  .group-toggle-icon {
    width: 16px;
    transition: transform 0.2s ease;
    color: #0d6efd;
  }

  /* ===== OVERLAY DE CARREGAMENTO (IGUAL AO DASHBOARD SELLERS) ===== */
  .loading-overlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.75);
    z-index: 99999;
    display: flex;
    justify-content: center;
    align-items: center;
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
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }

  body.loading {
    overflow: hidden;
  }

  /* ===== MODAL ===== */
  .modal-overlay {
    display: none;
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.5);
    z-index: 9999;
    align-items: center;
    justify-content: center;
  }
  .modal-overlay.open { display: flex; }

  .custom-modal {
    background: #ffffff;
    border: 1px solid #dee2e6;
    border-radius: 12px;
    padding: 24px;
    max-width: 520px;
    width: 92%;
    max-height: 85vh;
    overflow-y: auto;
    color: #212529;
    box-shadow: 0 0.5rem 1rem rgba(0,0,0,0.15);
  }

  .custom-modal h3 { font-size: 1.1rem; font-weight: 700; margin-bottom: 6px; color: #212529; }
  .custom-modal .modal-sub { font-size: 0.85rem; color: #6c757d; margin-bottom: 14px; }

  .modal-ops-list {
    list-style: none;
    border: 1px solid #dee2e6;
    border-radius: 6px;
    margin-bottom: 16px;
    padding: 0;
    max-height: 180px;
    overflow-y: auto;
    background: #f8f9fa;
  }

  .modal-ops-list li {
    padding: 8px 14px;
    border-bottom: 1px solid #e9ecef;
    font-size: 0.85rem;
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .modal-ops-list li:last-child { border-bottom: none; }
  .modal-ops-list .li-code { color: #6c757d; font-weight: 700; }
  .modal-ops-list .li-name { color: #212529; font-weight: 600; }
  .modal-ops-list .li-op   { color: #0d6efd; font-size: 0.78rem; margin-left: auto; font-weight: 600; }

  .modal-label { font-size: 0.82rem; color: #495057; margin-bottom: 6px; font-weight: 700; }

  .custom-modal select, .custom-modal textarea {
    width: 100%;
    background: #ffffff;
    color: #495057;
    border: 1px solid #ced4da;
    padding: 8px 12px;
    border-radius: 6px;
    font-size: 0.88rem;
    margin-bottom: 16px;
    font-family: inherit;
  }
  .custom-modal select:focus, .custom-modal textarea:focus { outline: none; border-color: #80bdff; box-shadow: 0 0 0 0.2rem rgba(0,123,255,0.25); }
  .custom-modal textarea { resize: vertical; min-height: 75px; }

  .modal-actions { display: flex; gap: 12px; justify-content: flex-end; margin-top: 8px; }

  .btn-confirm {
    background: #0d6efd;
    color: white;
    border: none;
    padding: 8px 24px;
    border-radius: 6px;
    font-size: 0.88rem;
    font-weight: 700;
    cursor: pointer;
  }
  .btn-confirm:hover { background: #0b5ed7; }

  .btn-cancel {
    background: #ffffff;
    border: 1px solid #ced4da;
    color: #6c757d;
    padding: 8px 18px;
    border-radius: 6px;
    font-size: 0.88rem;
    cursor: pointer;
    font-weight: 600;
  }
  .btn-cancel:hover { background: #e9ecef; color: #212529; }

  @media (max-width: 1100px) { .kanban { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 650px)  { .kanban { grid-template-columns: 1fr; } .filters-card { padding: 12px 14px; } }
</style>

<!-- Cabeçalho da Página (Breadcrumb Padrão SaxWeb) -->
<div class="content-header mb-2">
    <div class="container-fluid">
        <div class="row align-items-center">
            <div class="col-sm-6">
                <h1 class="m-0 font-weight-bold text-dark"><i class="fas fa-th-large text-primary mr-2"></i>Painel de Operações</h1>
            </div>
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="<?= base_url('modulos') ?>">Módulos</a></li>
                    <li class="breadcrumb-item"><a href="<?= base_url('ppcp/dashboard') ?>">PPCP</a></li>
                    <li class="breadcrumb-item active">Painel de Operações</li>
                </ol>
            </div>
        </div>
    </div>
</div>

<!-- Container Principal do Painel -->
<div class="content">
    <div class="container-fluid pb-4">
        <div class="op-panel-wrapper">
    <!-- Barra Superior de Controle -->
    <div class="op-panel-header">
        <div class="left">
            <h2>Painel de Operações</h2>
            <select id="cell-select">
                <option value="ALL" selected>Todas as Células</option>
            </select>
        </div>
        <div class="right">
            <div class="view-toggle">
                <button id="btn-board" class="active"><i class="fas fa-th-large"></i> Kanban</button>
                <button id="btn-list"><i class="fas fa-list"></i> Lista</button>
            </div>
            <div id="clock">00:00:00</div>
        </div>
    </div>

    <!-- Barra de Filtros -->
    <div class="filters-card">
        <div class="filters-bar">
            <div class="filter-field">
                <span>Data programada</span>
                <input type="date" id="filter-date">
            </div>
            <div class="filter-field">
                <span>Projeto</span>
                <select id="filter-projeto" class="form-control select2" style="width: 100%;">
                    <option value="">Todos os Projetos</option>
                </select>
            </div>
            <div class="filter-field">
                <span>Pedido</span>
                <input type="text" id="filter-pedido" placeholder="Pedido...">
            </div>
            <div class="filter-field">
                <span>Ordem de Produção</span>
                <input type="text" id="filter-op" placeholder="OP...">
            </div>
            <div class="d-flex align-items-center" style="gap: 8px;">
                <button class="btn-apply-filters" id="btn-filtrar"><i class="fas fa-filter mr-1"></i> Filtrar</button>
                <button class="btn-clear-filters" id="btn-clear-filters"><i class="fas fa-times mr-1"></i> Limpar filtros</button>
            </div>
        </div>
    </div>

    <!-- Cards de Resumo -->
    <div class="cell-summary" id="summary"></div>

    <!-- Barra de ações em lote -->
    <div class="bulk-bar" id="bulk-bar">
        <span class="bulk-count" id="bulk-count">0 selecionadas</span>
        <button class="btn-apontar-sel" id="btn-open-bulk-modal"><i class="fas fa-play mr-1"></i> Apontar Selecionadas</button>
        <button class="btn-deselect" id="btn-deselect-all">Desmarcar todas</button>
    </div>

    <!-- Conteúdo do Quadro / Lista -->
    <div class="op-panel-main">
        <!-- Kanban View -->
        <div class="kanban active" id="board-view"></div>

        <!-- List View -->
        <div class="list-view" id="list-view">
            <div class="list-controls">
                <label>
                    Agrupar por:
                    <select id="group-by">
                        <option value="none">Sem agrupamento</option>
                        <option value="cell">Célula</option>
                        <option value="stage">Etapa</option>
                        <option value="pedido">Pedido</option>
                    </select>
                </label>
            </div>
            <div class="table-responsive">
                <table class="list-table">
                    <thead>
                        <tr>
                            <th class="cb-col"><input type="checkbox" id="select-all-cb" title="Selecionar todos"></th>
                            <th>#</th>
                            <th>Código</th>
                            <th>Operação</th>
                            <th>Projeto</th>
                            <th>Pedido</th>
                            <th>Ord. Prod.</th>
                            <th>Célula</th>
                            <th>Status</th>
                            <th>Tempo</th>
                            <th>Operador</th>
                        </tr>
                    </thead>
                    <tbody id="list-body"></tbody>
                </table>
            </div>
        </div>
    </div>
</div>
</div>

<!-- Modal de confirmação de apontamento em lote -->
<div class="modal-overlay" id="modal-overlay">
    <div class="custom-modal">
        <h3>Confirmar Apontamento em Lote</h3>
        <p class="modal-sub">Operações que receberão o apontamento:</p>
        <ul class="modal-ops-list" id="modal-ops-list"></ul>
        
        <p class="modal-label">Tipo de apontamento:</p>
        <select id="modal-tipo">
            <option value="INICIO">Início</option>
            <option value="PAUSA">Pausa</option>
            <option value="FIM">Fim / Conclusão</option>
        </select>
        
        <p class="modal-label">Observação (opcional):</p>
        <textarea id="modal-obs" placeholder="Informe uma observação..."></textarea>
        
        <div class="modal-actions">
            <button class="btn-cancel" id="btn-close-modal">Cancelar</button>
            <button class="btn-confirm" id="btn-confirm-bulk"><i class="fas fa-check mr-1"></i> Confirmar Apontamento</button>
        </div>
    </div>
</div>

<!-- Overlay de Carregamento -->
<div id="loading" class="loading-overlay" style="display: none;">
    <div class="loading-content">
        <div class="spinner-white"></div>
        <div class="loading-text">Carregando dados...</div>
    </div>
</div>
<?= $this->endSection() ?>
