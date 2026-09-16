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
    height: 38px;
    box-sizing: border-box;
  }

  .filters-bar input:focus,
  .filters-bar select:focus {
    outline: none;
    border-color: #80bdff;
    box-shadow: 0 0 0 0.2rem rgba(0,123,255,0.25);
  }

  /* Padronização do Select2 no campo Projeto e no modal de Estoque por Setor */
  .filters-bar .select2-container,
  .modal-eng-setor-wrapper .select2-container {
    width: 100% !important;
  }

  .filters-bar .select2-container .select2-selection--single,
  .modal-eng-setor-wrapper .select2-container .select2-selection--single {
    height: 38px !important;
    background-color: #ffffff !important;
    border: 1px solid #ced4da !important;
    border-radius: 6px !important;
    padding: 0 !important;
    display: flex !important;
    align-items: center !important;
    outline: none !important;
    box-sizing: border-box !important;
    transition: border-color 0.15s ease-in-out, box-shadow 0.15s ease-in-out;
  }

  .filters-bar .select2-container .select2-selection--single .select2-selection__rendered,
  .modal-eng-setor-wrapper .select2-container .select2-selection--single .select2-selection__rendered {
    color: #495057 !important;
    font-size: 0.88rem !important;
    line-height: 36px !important;
    padding-left: 12px !important;
    padding-right: 32px !important;
    margin: 0 !important;
    width: 100% !important;
    display: block !important;
    white-space: nowrap !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
  }

  .filters-bar .select2-container .select2-selection--single .select2-selection__placeholder,
  .modal-eng-setor-wrapper .select2-container .select2-selection--single .select2-selection__placeholder {
    color: #6c757d !important;
  }

  .filters-bar .select2-container .select2-selection--single .select2-selection__arrow,
  .modal-eng-setor-wrapper .select2-container .select2-selection--single .select2-selection__arrow {
    height: 36px !important;
    right: 8px !important;
    top: 0 !important;
    bottom: 0 !important;
    margin: auto 0 !important;
    width: 20px !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
  }

  .filters-bar .select2-container .select2-selection--single .select2-selection__clear {
    color: #6c757d !important;
    font-size: 1.1rem !important;
    line-height: 36px !important;
    margin-right: 14px !important;
    font-weight: 700;
  }

  .filters-bar .select2-container .select2-selection--single .select2-selection__clear:hover {
    color: #dc3545 !important;
  }

  .filters-bar .select2-container.select2-container--focus .select2-selection--single,
  .filters-bar .select2-container.select2-container--open .select2-selection--single,
  .filters-bar .select2-container--default.select2-container--focus .select2-selection--single,
  .filters-bar .select2-container--default.select2-container--open .select2-selection--single,
  .filters-bar .select2-container--bootstrap4.select2-container--focus .select2-selection--single,
  .filters-bar .select2-container--bootstrap4.select2-container--open .select2-selection--single,
  .modal-eng-setor-wrapper .select2-container.select2-container--focus .select2-selection--single,
  .modal-eng-setor-wrapper .select2-container.select2-container--open .select2-selection--single,
  .modal-eng-setor-wrapper .select2-container--default.select2-container--focus .select2-selection--single,
  .modal-eng-setor-wrapper .select2-container--default.select2-container--open .select2-selection--single,
  .modal-eng-setor-wrapper .select2-container--bootstrap4.select2-container--focus .select2-selection--single,
  .modal-eng-setor-wrapper .select2-container--bootstrap4.select2-container--open .select2-selection--single {
    border-color: #80bdff !important;
    box-shadow: 0 0 0 0.2rem rgba(0, 123, 255, 0.25) !important;
    outline: none !important;
  }

  /* Dropdown do Select2 dos filtros e modais */
  .select2-dropdown {
    border: 1px solid #ced4da !important;
    border-radius: 6px !important;
    box-shadow: 0 0.25rem 0.5rem rgba(0, 0, 0, 0.1) !important;
    font-size: 0.88rem !important;
    z-index: 99999 !important;
  }

  .select2-dropdown .select2-search--dropdown {
    padding: 8px !important;
  }

  .select2-dropdown .select2-search--dropdown .select2-search__field {
    border: 1px solid #ced4da !important;
    border-radius: 4px !important;
    padding: 6px 10px !important;
    font-size: 0.88rem !important;
    outline: none !important;
  }

  .select2-dropdown .select2-search--dropdown .select2-search__field:focus {
    border-color: #80bdff !important;
    box-shadow: 0 0 0 0.2rem rgba(0, 123, 255, 0.25) !important;
  }

  .select2-dropdown .select2-results__option {
    padding: 6px 12px !important;
    font-size: 0.88rem !important;
  }

  .select2-dropdown .select2-results__option--highlighted[aria-selected] {
    background-color: #007bff !important;
    color: #ffffff !important;
  }

  .btn-apply-filters {
    background: #007bff;
    border: 1px solid #007bff;
    color: #ffffff;
    padding: 0 16px;
    height: 38px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    font-size: 0.85rem;
    cursor: pointer;
    font-weight: 600;
    transition: all 0.2s;
    white-space: nowrap;
    box-sizing: border-box;
  }
  .btn-apply-filters:hover { background: #0069d9; border-color: #0062cc; color: #ffffff; }

  .btn-clear-filters {
    background: #ffffff;
    border: 1px solid #ced4da;
    color: #6c757d;
    padding: 0 16px;
    height: 38px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    font-size: 0.85rem;
    cursor: pointer;
    font-weight: 600;
    transition: all 0.2s;
    white-space: nowrap;
    box-sizing: border-box;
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
  .board-card.card-atrasado { border-color: #f5c2c7; background: #fffdfd; }
  .board-card.card-atrasado:hover { border-color: #dc3545; box-shadow: 0 0.5rem 1rem rgba(220, 53, 69, 0.15); }

  /* Box de Alerta e Detalhes de Atraso nos Cards Kanban */
  .elapsed-label {
    font-size: 0.74rem;
    font-weight: 700;
    display: block;
    margin-bottom: 2px;
    letter-spacing: 0.3px;
  }

  .delay-sub-info {
    font-size: 0.72rem;
    font-weight: 600;
    color: #dc3545;
    white-space: nowrap;
  }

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

  .modal-bulk-apontamento {
    max-width: 740px !important;
    width: 95% !important;
    transition: max-width 0.2s ease;
  }
  .modal-bulk-apontamento.has-perda {
    max-width: 1000px !important;
  }

  .modal-ops-table-wrap {
    border: 1px solid #dee2e6;
    border-radius: 8px;
    max-height: 270px;
    overflow-y: auto;
    background: #ffffff;
    box-shadow: inset 0 1px 2px rgba(0,0,0,0.02);
  }

  .modal-ops-table {
    margin-bottom: 0;
    font-size: 0.84rem;
  }

  .modal-ops-table thead th {
    position: sticky;
    top: 0;
    background: #f8f9fa;
    color: #495057;
    font-size: 0.77rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    padding: 8px 12px;
    border-top: none;
    border-bottom: 1px solid #dee2e6;
    z-index: 2;
  }

  .modal-ops-table tbody td {
    padding: 8px 12px;
    vertical-align: middle;
    border-bottom: 1px solid #f1f3f5;
  }

  .modal-ops-table tbody tr:last-child td {
    border-bottom: none;
  }

  .modal-ops-table tbody tr:hover {
    background-color: #fbfcfd;
  }

  .modal-machine-input-group {
    display: flex !important;
    flex-direction: row !important;
    flex-wrap: nowrap !important;
    align-items: stretch !important;
    width: 100%;
    max-width: 250px;
  }

  .modal-machine-addon {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    background: #f8f9fa;
    border: 1px solid #ced4da;
    border-right: none;
    color: #6c757d;
    padding: 0 10px;
    height: 32px;
    font-size: 0.82rem;
    border-radius: 4px 0 0 4px;
    flex-shrink: 0;
  }

  .modal-op-maquina-select {
    flex: 1 1 auto !important;
    width: 100% !important;
    min-width: 0 !important;
    height: 32px !important;
    font-size: 0.82rem !important;
    padding: 2px 8px !important;
    margin: 0 !important;
    border: 1px solid #ced4da !important;
    border-radius: 0 4px 4px 0 !important;
    background-color: #ffffff !important;
    color: #495057 !important;
    font-weight: 500;
  }

  .modal-op-maquina-select:focus {
    border-color: #80bdff !important;
    box-shadow: 0 0 0 0.15rem rgba(0, 123, 255, 0.25) !important;
    outline: none !important;
  }

  /* Input group para Motivo de Perda */
  .modal-loss-input-group {
    display: flex !important;
    flex-direction: row !important;
    flex-wrap: nowrap !important;
    align-items: stretch !important;
    width: 100%;
    max-width: 250px;
  }

  .modal-loss-addon {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    background: #fff5f5;
    border: 1px solid #ced4da;
    border-right: none;
    color: #dc3545;
    padding: 0 10px;
    height: 32px;
    font-size: 0.82rem;
    border-radius: 4px 0 0 4px;
    flex-shrink: 0;
  }

  .modal-op-perda-select {
    flex: 1 1 auto !important;
    width: 100% !important;
    min-width: 0 !important;
    height: 32px !important;
    font-size: 0.82rem !important;
    padding: 2px 8px !important;
    margin: 0 !important;
    border: 1px solid #ced4da !important;
    border-radius: 0 4px 4px 0 !important;
    background-color: #ffffff !important;
    color: #495057 !important;
    font-weight: 500;
  }
  .modal-op-perda-select:focus {
    border-color: #f5c6cb !important;
    box-shadow: 0 0 0 0.15rem rgba(220, 53, 69, 0.25) !important;
    outline: none !important;
  }

  .modal-loss-qtd-wrap {
    transition: all 0.2s ease;
  }

  .modal-op-perda-qtd {
    height: 32px !important;
    font-size: 0.82rem !important;
    padding: 2px 4px !important;
    border: 1px solid #ced4da !important;
    border-radius: 4px !important;
    background-color: #fff8f8 !important;
    color: #dc3545 !important;
    font-weight: 700;
  }

  .modal-op-perda-qtd:focus {
    border-color: #f5c6cb !important;
    box-shadow: 0 0 0 0.15rem rgba(220, 53, 69, 0.25) !important;
    outline: none !important;
  }

  .modal-label { font-size: 0.82rem; color: #495057; margin-bottom: 4px; font-weight: 700; }

  .custom-modal select:not(.modal-op-maquina-select):not(.modal-op-perda-select), .custom-modal textarea {
    width: 100%;
    background: #ffffff;
    color: #495057;
    border: 1px solid #ced4da;
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 0.88rem;
    font-family: inherit;
  }
  .custom-modal select:not(.modal-op-maquina-select):not(.modal-op-perda-select):focus, .custom-modal textarea:focus { outline: none; border-color: #80bdff; box-shadow: 0 0 0 0.2rem rgba(0,123,255,0.25); }
  .custom-modal textarea { resize: none; min-height: 38px; }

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
  /* ===== MODAL ENGENHARIA DO PRODUTO ===== */
  .modal-engenharia {
    max-width: 960px;
    width: 95%;
  }

  .modal-header-custom {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 1px solid #dee2e6;
    padding-bottom: 12px;
    margin-bottom: 14px;
  }

  .modal-close-btn {
    background: none;
    border: none;
    font-size: 1.4rem;
    color: #6c757d;
    cursor: pointer;
    line-height: 1;
    padding: 2px 8px;
    border-radius: 4px;
  }
  .modal-close-btn:hover {
    background: #e9ecef;
    color: #212529;
  }

  .modal-eng-sector-bar {
    background: #f8f9fa;
    border: 1px solid #dee2e6;
    border-radius: 8px;
    padding: 10px 14px;
    margin-bottom: 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }

  .modal-eng-table-wrap {
    max-height: 420px;
    overflow-y: auto;
    border: 1px solid #dee2e6;
    border-radius: 6px;
    background: #ffffff;
  }

  .modal-eng-table {
    width: 100%;
    margin-bottom: 0;
    font-size: 0.85rem;
  }

  .modal-eng-table th {
    position: sticky;
    top: 0;
    background: #f1f3f5;
    z-index: 2;
    border-top: none;
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    padding: 8px 10px;
  }

  .modal-eng-table td {
    padding: 8px 10px;
    vertical-align: middle;
  }

  .board-card {
    cursor: pointer;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
  }
  .board-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 10px rgba(0,0,0,0.12);
  }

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
    <div class="custom-modal modal-bulk-apontamento">
        <div class="d-flex align-items-center justify-content-between mb-3 border-bottom pb-2">
            <div>
                <h3 class="m-0 font-weight-bold text-dark"><i class="fas fa-tasks text-primary mr-2"></i>Confirmar Apontamento em Lote</h3>
                <p class="modal-sub mb-0 mt-1">Confira as operações selecionadas e a máquina alocada para cada uma:</p>
            </div>
            <button type="button" class="modal-close-btn" id="btn-x-modal-bulk" title="Fechar">&times;</button>
        </div>
        
        <div class="modal-ops-table-wrap mb-3">
            <table class="table table-sm modal-ops-table mb-0">
                <thead>
                    <tr>
                        <th style="width: 140px;">OP / Pedido</th>
                        <th>Operação</th>
                        <th style="width: 230px;">Máquina Alocada</th>
                        <th class="th-perda-col" style="width: 320px; display: none;"><i class="fas fa-exclamation-triangle text-danger mr-1"></i>Motivo de Perda / Qtd</th>
                    </tr>
                </thead>
                <tbody id="modal-ops-list"></tbody>
            </table>
        </div>

        <div class="row mb-3">
            <div class="col-md-6">
                <label class="modal-label" for="modal-tipo"><i class="fas fa-play-circle mr-1 text-secondary"></i> Tipo de apontamento:</label>
                <select id="modal-tipo">
                    <option value="INICIO">Início</option>
                    <option value="PAUSA">Pausa</option>
                    <option value="FIM">Fim / Conclusão</option>
                </select>
            </div>
            <div class="col-md-6">
                <label class="modal-label" for="modal-obs"><i class="fas fa-comment-alt mr-1 text-secondary"></i> Observação (opcional):</label>
                <textarea id="modal-obs" placeholder="Informe uma observação..."></textarea>
            </div>
        </div>
        
        <div class="modal-actions pt-2 border-top">
            <button class="btn-cancel" id="btn-close-modal">Cancelar</button>
            <button class="btn-confirm" id="btn-confirm-bulk"><i class="fas fa-check mr-1"></i> Confirmar Apontamento</button>
        </div>
    </div>
</div>

<!-- Modal de Engenharia do Produto e Estoque por Setor -->
<div class="modal-overlay" id="modal-engenharia-overlay">
    <div class="custom-modal modal-engenharia">
        <div class="modal-header-custom">
            <div>
                <h3 class="m-0"><i class="fas fa-sitemap text-primary mr-2"></i>Engenharia do Produto</h3>
                <div class="modal-sub mt-1 mb-0">
                    <span id="modal-eng-prod-desc" class="font-weight-bold text-dark"></span>
                    <span id="modal-eng-prod-code" class="text-muted ml-2"></span>
                </div>
                <div class="d-flex align-items-center flex-wrap mt-2" style="gap: 10px;">
                    <span class="badge badge-info px-2 py-1 mr-2" id="modal-eng-op" style="font-size: 0.82rem;"></span>
                    <span class="badge badge-secondary px-2 py-1 mr-2" id="modal-eng-pedido" style="font-size: 0.82rem;"></span>
                    <span class="badge badge-light border px-2 py-1" id="modal-eng-qtd-op" style="font-size: 0.82rem;"></span>
                </div>
            </div>
            <button type="button" class="modal-close-btn" id="btn-x-modal-eng" title="Fechar">&times;</button>
        </div>

        <div class="modal-eng-sector-bar">
            <div class="d-flex flex-column" style="gap: 6px; flex: 1; max-width: 480px;">
                <label for="modal-eng-setor-select" class="mb-0 font-weight-bold" style="font-size: 0.88rem; color: #495057;">
                    <i class="fas fa-warehouse text-secondary mr-1"></i> Setor de Estoque:
                </label>
                <div class="modal-eng-setor-wrapper" style="width: 100%;">
                    <select id="modal-eng-setor-select" class="form-control select2" style="width: 100%;"></select>
                    <span id="modal-eng-setor-badge" class="badge badge-primary px-3 py-2" style="display: none; font-size: 0.85rem;"></span>
                </div>
            </div>
            <div id="modal-eng-status-resumo" class="text-muted small"></div>
        </div>

        <div class="position-relative">
            <div id="modal-eng-loading" class="text-center py-5" style="display: none;">
                <div class="spinner-border text-primary" role="status">
                    <span class="sr-only">Carregando componentes...</span>
                </div>
                <p class="text-muted mt-2 small">Carregando estrutura e estoques...</p>
            </div>

            <div class="modal-eng-table-wrap" id="modal-eng-content-wrap">
                <table class="table table-sm table-striped modal-eng-table mb-0">
                    <thead>
                        <tr>
                            <th style="width: 40px;" class="text-center">#</th>
                            <th style="width: 75px;">Cód.</th>
                            <th>Componente / Insumo</th>
                            <th style="width: 55px;" class="text-center">Unid.</th>
                            <th style="width: 85px;" class="text-right">Qtd. Estr.</th>
                            <th style="width: 100px;" class="text-right">Qtd. Nec. OP</th>
                            <th style="width: 105px;" class="text-right">Estoque Setor</th>
                            <th style="width: 90px;" class="text-right">Saldo</th>
                            <th style="width: 95px;" class="text-center">Situação</th>
                            <th style="width: 85px;">Local</th>
                        </tr>
                    </thead>
                    <tbody id="modal-eng-tbody"></tbody>
                </table>
            </div>
            <div id="modal-eng-empty" class="text-center text-muted py-4 border rounded mt-2" style="display: none;">
                <i class="fas fa-info-circle mr-1"></i> Nenhum componente cadastrado na engenharia deste produto.
            </div>
        </div>

        <div class="modal-actions mt-3">
            <button type="button" class="btn-cancel" id="btn-close-modal-eng">Fechar</button>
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
