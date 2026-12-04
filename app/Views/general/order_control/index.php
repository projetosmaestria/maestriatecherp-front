<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<!-- Style -->
<style>
    :root {
        --color-pedido: #3498db;
        --color-faturado: #f39c12;
        --color-transito: #9b59b6;
        --color-entregue: #2ecc71;
        --color-btn: #1e1d3f;
        --color-btn-hover: #2d2a5a;
        --color-status-ok: #2ecc71;
        --color-status-warning: #f39c12;
        --color-status-danger: #e74c3c;
    }

    .kanban-board {
        display: flex;
        gap: 15px;
        overflow-x: auto;
        padding-bottom: 20px;
    }

    .kanban-column {
        flex: 1;
        min-width: 280px;
        background-color: var(--tn-cartao);
        border-radius: var(--tn-raio);
        box-shadow: var(--tn-sombra), 0 0 0 1px var(--tn-borda);
        padding: 15px;
        transition: all 0.3s ease;
    }

    .kanban-column.drag-over {
        background-color: var(--tn-fundo);
        box-shadow: 0 0 0 2px var(--color-pedido);
    }

    .column-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 15px;
        padding-bottom: 10px;
        border-bottom: 1px solid var(--tn-borda-suave);
    }

    .column-title {
        font-weight: 600;
        font-size: 0.9375rem;
        display: flex;
        align-items: center;
    }

    .column-count {
        background-color: var(--tn-fundo);
        color: var(--tn-texto-2);
        padding: 2px 8px;
        border-radius: 10px;
        font-size: 0.75rem;
        margin-left: 8px;
    }

    .pedido .column-title {
        color: var(--color-pedido);
    }

    .faturado .column-title {
        color: var(--color-faturado);
    }

    .transito .column-title {
        color: var(--color-transito);
    }

    .entregue .column-title {
        color: var(--color-entregue);
    }

    .kanban-cards {
        display: flex;
        flex-direction: column;
        gap: 15px;
        min-height: 100px;
    }

    .kanban-card {
        background-color: var(--tn-cartao);
        border-radius: var(--tn-raio-campo);
        box-shadow: var(--tn-sombra), 0 0 0 1px var(--tn-borda);
        padding: 15px;
        border-top: 4px solid var(--tn-borda-forte);
        cursor: grab;
        transition: all 0.2s ease;
        position: relative;
    }

    .kanban-card:active {
        cursor: grabbing;
        transform: rotate(2deg);
        box-shadow: var(--tn-sombra-flutuante);
    }

    .kanban-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
    }

    .kanban-card.dragging {
        opacity: 0.5;
        background-color: var(--tn-fundo);
    }

    .kanban-card.pedido {
        border-top-color: var(--color-pedido);
    }

    .kanban-card.faturado {
        border-top-color: var(--color-faturado);
    }

    .kanban-card.transito {
        border-top-color: var(--color-transito);
    }

    .kanban-card.entregue {
        border-top-color: var(--color-entregue);
    }

    .card-filial {
        font-size: 0.75rem;
        font-weight: 600;
        background-color: var(--tn-fundo);
        padding: 2px 8px;
        border-radius: 10px;
    }

    .card-numero {
        font-weight: 600;
        font-size: 1rem;
        color: var(--tn-escuro);
    }

    .card-cliente {
        font-size: 0.875rem;
        color: var(--tn-texto-2);
        margin-bottom: 8px;
    }

    .card-info {
        display: flex;
        flex-direction: column;
        gap: 5px;
        font-size: 0.8125rem;
        color: var(--tn-texto-2);
    }

    .card-info-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    .card-info-label {
        font-weight: 500;
    }

    .card-header-content {
        display: flex;
        justify-content: space-between;
        align-items: center;
        width: 100%;
        padding: .75rem 0 !important;
    }

    .card-filial {
        font-size: 0.75rem;
        font-weight: 600;
        background-color: var(--tn-fundo);
        padding: 2px 8px;
        border-radius: 10px;
        margin-right: 8px;
        /* Espaço entre filial e situação */
    }

    .card-situacao {
        font-size: 0.75rem;
        padding: 2px 8px;
        border-radius: 10px;
        color: white;
        font-weight: 500;
    }

    /* Mantenha suas classes de status existentes */
    .status-pedido {
        background-color: var(--color-pedido);
    }

    .status-faturado {
        background-color: var(--color-faturado);
    }

    .status-transito {
        background-color: var(--color-transito);
    }

    .status-entregue {
        background-color: var(--color-entregue);
    }

    .status-indicator {
        display: inline-block;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        margin-left: 8px;
    }

    .status-ok {
        background-color: var(--color-status-ok);
    }

    .status-warning {
        background-color: var(--color-status-warning);
    }

    .status-danger {
        background-color: var(--color-status-danger);
    }

    @media (max-width: 1200px) {
        .kanban-board {
            flex-direction: column;
        }

        .kanban-column {
            width: 100%;
        }

        .header-content {
            flex-direction: column;
            align-items: flex-start;
            gap: 10px;
        }

        .logo {
            width: 100%;
            max-width: 400px;
            height: auto;
            aspect-ratio: 4/1;
        }
    }

    .status-indicator {
        display: inline-block;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        margin-right: 5px;
    }

    .status-ok {
        background-color: var(--color-status-ok);
        /* Verde */
    }

    .status-warning {
        background-color: var(--color-status-warning);
        /* Amarelo */
    }

    .status-danger {
        background-color: var(--color-status-danger);
        /* Vermelho */
    }

    /* Overlay */
    .kanban-loading-overlay {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(255, 255, 255, 0.85);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 100;
        border-radius: var(--tn-raio);
        transition: opacity 0.3s ease;
    }

    .kanban-loading-spinner {
        width: 50px;
        height: 50px;
        position: relative;
    }

    .kanban-loading-spinner::before {
        content: "";
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        border-radius: 50%;
        border: 3px solid transparent;
        border-top-color: var(--tn-principal);
        border-right-color: var(--tn-principal);
        animation: spin 0.8s linear infinite;
    }

    .kanban-loading-spinner::after {
        content: "";
        position: absolute;
        top: 5px;
        left: 5px;
        right: 5px;
        bottom: 5px;
        border-radius: 50%;
        border: 3px solid transparent;
        border-top-color: var(--tn-medio);
        animation: spinReverse 1.2s linear infinite;
    }

    @keyframes spin {
        0% {
            transform: rotate(0deg);
        }

        100% {
            transform: rotate(360deg);
        }
    }

    @keyframes spinReverse {
        0% {
            transform: rotate(0deg);
        }

        100% {
            transform: rotate(-360deg);
        }
    }

    /* Estilos para o toggle switch */
    .toggle-switch {
        position: relative;
        display: inline-block;
        width: 50px;
        height: 24px;
    }

    .toggle-switch input {
        opacity: 0;
        width: 0;
        height: 0;
    }

    .toggle-slider {
        position: absolute;
        cursor: pointer;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background-color: var(--tn-borda-forte);
        transition: .4s;
        border-radius: 24px;
    }

    .toggle-slider:before {
        position: absolute;
        content: "";
        height: 16px;
        width: 16px;
        left: 4px;
        bottom: 4px;
        background-color: white;
        transition: .4s;
        border-radius: 50%;
    }

    input:checked+.toggle-slider {
        background-color: var(--color-btn);
    }

    input:checked+.toggle-slider:before {
        transform: translateX(26px);
    }

    .toggle-label {
        color: var(--tn-texto-2);
        cursor: pointer;
        user-select: none;
        font-weight: 500;
    }

    /* Efeito hover */
    .toggle-switch:hover .toggle-slider {
        box-shadow: 0 0 5px rgba(0, 0, 0, 0.2);
    }

    /* Efeito quando está checked */
    input:checked+.toggle-slider {
        box-shadow: 0 0 5px var(--color-btn-hover);
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Controle de Pedidos</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Controle de Pedidos</li>
                    <li class="breadcrumb-item active">Listar Controle de Pedidos</li>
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
                        <!-- Filtros -->
                        <div class="row align-items-end">
                            <div class="col-6 col-md">
                                <div class="form-group mb-0">
                                    <label for="filial">Filial</label>
                                    <select class="form-control" id="filial" name="filiais">
                                        <option value="">Todas as filiais</option>
                                    </select>
                                </div>
                            </div>
                            <div class="col-6 col-md">
                                <div class="form-group mb-0">
                                    <label for="projeto">Projeto</label>
                                    <select class="form-control" id="projeto">
                                        <option value="">Todos os projetos</option>
                                    </select>
                                </div>
                            </div>
                            <div class="col-6 col-md">
                                <div class="form-group has-error mb-0">
                                    <label for="data_de">Período de</label>
                                    <input type="date" class="form-control" id="data-de" name="data_de" value="<?= date('Y-m-d', strtotime('-1 month')) ?>">
                                </div>
                            </div>
                            <div class="col-6 col-md">
                                <div class="form-group has-error mb-0">
                                    <label for="data-ate">Até</label>
                                    <input type="date" class="form-control" id="data-ate" name="data_ate" value="<?= date('Y-m-d') ?>">
                                </div>
                            </div>
                            <div class="col-12 col-md-auto align-self-end mt-2 mt-md-0">
                                <div class="form-group mb-0">
                                    <label for="btn-limpar" class="d-none d-md-block">&nbsp;</label>
                                    <button class="btn btn-light border" id="btn-limpar">
                                        <i class="fas fa-eraser mr-1" aria-hidden="true"></i>
                                        Limpar filtros
                                    </button>
                                </div>
                            </div>
                        </div>
                        <!-- No card-header, após a div com class="row align-items-end" -->
                        <div class="row">
                            <div class="col-auto ml-auto">
                                <div class="d-flex align-items-center p-2">
                                    <label class="toggle-switch">
                                        <input type="checkbox" id="autoRefreshSwitch">
                                        <span class="toggle-slider"></span>
                                    </label>
                                    <label for="autoRefreshSwitch" class="toggle-label ms-2 p-2">Atualização automática</label>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="card-body">
                        <div class="kanban-container">
                            <div class="kanban-board" id="kanban-board">
                                <div class="kanban-column pedido" data-status="pedido">
                                    <div class="column-header">
                                        <div class="column-title">Pedido <span class="column-count" id="count-pedido">0</span></div>
                                    </div>
                                    <div class="kanban-cards" id="pedido-cards"></div>
                                </div>
                                <div class="kanban-column faturado" data-status="faturado">
                                    <div class="column-header">
                                        <div class="column-title">Faturado <span class="column-count" id="count-faturado">0</span></div>
                                    </div>
                                    <div class="kanban-cards" id="faturado-cards"></div>
                                </div>

                                <div class="kanban-column transito" data-status="transito">
                                    <div class="column-header">
                                        <div class="column-title">Em trânsito <span class="column-count" id="count-transito">0</span></div>
                                    </div>
                                    <div class="kanban-cards" id="transito-cards"></div>
                                </div>

                                <div class="kanban-column entregue" data-status="entregue">
                                    <div class="column-header">
                                        <div class="column-title">Entregue <span class="column-count" id="count-entregue">0</span></div>
                                    </div>
                                    <div class="kanban-cards" id="entregue-cards"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>


<?= $this->endSection() ?>