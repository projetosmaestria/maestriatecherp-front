<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
    :root {
        --primary-color: #3498db;
        --secondary-color: #2ecc71;
        --danger-color: #e74c3c;
        --warning-color: #f39c12;
        --dark-color: #34495e;
        --light-color: #ecf0f1;
        --info-color: #1abc9c;
        --purple-color: #9b59b6;
    }

    /* Filtros */
    .filter-bar {
        background-color: white;
        border-radius: 10px;
        padding: 15px;
        margin-bottom: 20px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }

    .align-filter-items {
        display: flex;
    }

    /* Cards */
    .card {
        border-radius: 10px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        margin-bottom: 20px;
        border: none;
    }

    .card-header {
        background-color: white;
        border-bottom: 1px solid rgba(0, 0, 0, 0.1);
        font-weight: 600;
        padding: 15px 20px;
        border-radius: 10px 10px 0 0 !important;
    }

    .card-value.empty {
        font-size: 1.2rem;
        color: #7f8c8d;
        font-weight: 500;
    }

    .card-text.empty {
        color: #95a5a6;
        font-size: 0.85rem;
    }

    .total-card {
        background: linear-gradient(135deg, var(--primary-color), #2980b9);
        color: white;
    }

    .receita-card {
        background: linear-gradient(135deg, var(--secondary-color), #27ae60);
        color: white;
    }

    .despesa-card {
        background: linear-gradient(135deg, var(--danger-color), #c0392b);
        color: white;
    }

    .resultado-card {
        background: linear-gradient(135deg, var(--info-color), #16a085);
        color: white;
    }

    .filial-card {
        background: linear-gradient(135deg, var(--purple-color), #8e44ad);
        color: white;
    }

    .positive {
        color: var(--secondary-color);
    }

    .negative {
        color: var(--danger-color);
    }

    .text-end {
        text-align: end;
    }

    .saldo-conta {
        font-weight: 600;
    }

    .card-value {
        white-space: nowrap;
        font-size: 1.8rem;
        font-weight: 700;
        margin: 10px 0;
    }

    .card-title {
        opacity: 0.9;
        font-size: 1rem;
        margin-bottom: 5px;
        float: none !important;
    }

    .card-icon {
        font-size: 2rem;
        opacity: 0.8;
    }

    /* Tabela de Contas - Estilo Minimalista */
    .contas-card {
        background-color: white;
        border-radius: 10px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        margin-bottom: 20px;
        overflow: hidden;
        position: relative;
    }

    .contas-header {
        padding: 15px 20px;
        border-bottom: 1px solid #e9ecef;
        font-weight: 600;
        font-size: 1.2rem;
        background-color: white;
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    .contas-body {
        padding: 0;
        position: relative;
        overflow-x: auto;
    }

    .table-contas {
        width: 100%;
        border-collapse: collapse;
        margin: 0;
        font-family: inherit;
        min-width: 600px;
    }

    .table-contas thead th {
        background-color: #f8f9fa;
        padding: 12px 16px;
        text-align: left;
        font-weight: 600;
        color: #495057;
        border-bottom: 1px solid #e9ecef;
        white-space: nowrap;
    }

    .table-contas tbody td {
        padding: 12px 16px;
        border-bottom: 1px solid #e9ecef;
        vertical-align: top;
    }

    .table-contas tbody tr:last-child td {
        border-bottom: none;
    }

    .conta-titular {
        background-color: #f8f9fa;
        font-weight: 600;
    }

    .conta-operacional {
        background-color: white;
    }

    .conta-suboperacional {
        background-color: white;
    }

    .toggle-btn {
        cursor: pointer;
        margin-right: 8px;
        display: inline-block;
        width: 20px;
        text-align: center;
        color: #6c757d;
        font-family: inherit;
        font-weight: bold;
    }

    .valor-conta {
        font-weight: 500;
        text-align: right;
    }

    .badge {
        text-align: center;
    }

    .badge-tipo {
        font-size: 0.75rem;
        padding: 0.35em 0.65em;
        font-weight: 600;
    }

    .hidden-row {
        display: none;
    }

    .conta-nome {
        display: flex;
        align-items: center;
    }

    .nivel-1 {
        padding-left: 16px;
    }

    .nivel-2 {
        padding-left: 40px;
    }

    .nivel-3 {
        padding-left: 64px;
    }

    .conta-codigo {
        font-family: 'Courier New', monospace;
        margin-right: 8px;
        color: #6c757d;
        font-weight: 500;
    }

    .table-contas tbody tr:hover {
        background-color: #f8f9fa;
    }

    .loading-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.8);
        z-index: 9999;
        display: flex;
        justify-content: center;
        align-items: center;
        overflow: auto;
    }

    .loading-content {
        text-align: center;
        color: white;
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);

    }

    .spinner-white {
        border: 4px solid rgba(255, 255, 255, 0.3);
        border-top: 4px solid #ffffff;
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

    /* Garantir que o overlay fique acima de tudo */
    .loading-overlay {
        z-index: 99999;
    }

    .badge-tipo {
        font-size: 0.75rem;
        padding: 0.35em 0.65em;
        font-weight: 600;
        border-radius: 0.25rem;
    }

    .badge-success {
        background-color: var(--secondary-color);
        color: white;
    }

    .badge-danger {
        background-color: var(--danger-color);
        color: white;
    }

    .conta-operacional {
        display: table-row;
    }

    /* Estilo para quando estão escondidas */
    .conta-operacional[style*="display: none"] {
        display: none !important;
    }

    .nivel-0 {
        padding-left: 0px;
        font-weight: bold;
        background-color: #f8f9fa !important;
    }

    .nivel-1 {
        padding-left: 20px;
        font-weight: 600;
    }

    .nivel-2 {
        padding-left: 40px;
    }

    .nivel-3 {
        padding-left: 60px;
    }

    /* Destaque para valores positivos/negativos */
    .valor-positivo {
        color: var(--secondary-color);
        font-weight: bold;
    }

    .valor-negativo {
        color: var(--danger-color);
        font-weight: bold;
    }

    /* Indicador de sinal (C/D) */
    .sinal-conta {
        font-family: 'Courier New', monospace;
        font-weight: bold;
        margin-left: 5px;
    }

    .sinal-credito {
        color: var(--secondary-color);
    }

    .sinal-debito {
        color: var(--danger-color);
    }


    /* Estilos para a tabela de planos financeiros */
    .conta-nome {
        display: flex;
        align-items: center;
    }

    .nivel-1 {
        padding-left: 0px;
    }

    .nivel-2 {
        padding-left: 30px;
    }

    .nivel-3 {
        padding-left: 60px;
    }

    .nivel-4 {
        padding-left: 90px;
    }

    .nivel-5 {
        padding-left: 120px;
    }

    .toggle-btn {
        cursor: pointer;
        margin-right: 8px;
        display: inline-block;
        width: 20px;
        text-align: center;
        color: #6c757d;
        font-family: inherit;
        font-weight: bold;
        flex-shrink: 0;
    }

    .conta-codigo {
        font-family: 'Courier New', monospace;
        margin-right: 8px;
        color: #6c757d;
        font-weight: 500;
        flex-shrink: 0;
    }

    /* Garantir que as linhas operacionais tenham o mesmo estilo de exibição */
    .conta-operacional {
        display: table-row;
    }

    .conta-operacional[style*="display: none"] {
        display: none !important;
    }

    /* Estilo para quando estão escondidas */
    .hidden-row {
        display: none;
    }

    /* ========== MELHORIAS PARA MOBILE ========== */
    .mobile-scroll-indicator {
        display: none;
        position: sticky;
        left: 0;
        bottom: 0;
        width: 100%;
        background: linear-gradient(to right, var(--primary-color), #2980b9);
        color: white;
        padding: 8px 15px;
        text-align: center;
        font-size: 0.85rem;
        z-index: 10;
        box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.1);
    }

    .mobile-scroll-indicator i {
        margin-left: 5px;
        animation: bounce-horizontal 2s infinite;
    }

    @keyframes bounce-horizontal {

        0%,
        20%,
        50%,
        80%,
        100% {
            transform: translateX(0);
        }

        40% {
            transform: translateX(-5px);
        }

        60% {
            transform: translateX(-3px);
        }
    }

    .table-responsive-container {
        position: relative;
        overflow: hidden;
    }

    .table-scroll-shadow {
        position: absolute;
        top: 0;
        right: 0;
        width: 20px;
        height: 100%;
        background: linear-gradient(to right, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.8) 100%);
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.3s;
        z-index: 5;
    }

    .contas-body {
        position: relative;
    }

    /* Estilos para checkbox normal */
    .checkbox-container {
        margin-top: 10px;
    }

    .checkbox-label {
        display: flex;
        align-items: center;
        font-size: 13px;
        color: #495057;
        font-weight: 500;
        cursor: pointer;
    }

    .checkbox-label input[type="checkbox"] {
        margin-right: 8px;
        width: 16px;
        height: 16px;
        cursor: pointer;
    }

    /* Ajustes para a tabela em mobile */
    @media (max-width: 768px) {
        .mobile-scroll-indicator {
            display: block;
        }

        /* Ajustar hierarquia para melhor visualização em mobile */
        .nivel-1 {
            padding-left: 10px;
        }

        .nivel-2 {
            padding-left: 25px;
        }

        .nivel-3 {
            padding-left: 40px;
        }

        .nivel-4 {
            padding-left: 55px;
        }

        .nivel-5 {
            padding-left: 70px;
        }

        .conta-codigo {
            font-size: 0.8rem;
            margin-right: 5px;
        }

        .toggle-btn {
            width: 18px;
            font-size: 14px;
        }

        /* Melhorar a visualização dos valores */
        .valor-conta {
            font-size: 0.9rem;
        }

        /* Ajustar cabeçalho da tabela */
        .table-contas thead th {
            padding: 10px 12px;
            font-size: 0.9rem;
        }

        .table-contas tbody td {
            padding: 10px 12px;
        }

        /* Ajustar badges */
        .badge-tipo {
            font-size: 0.7rem;
            padding: 0.3em 0.5em;
        }

        /* Melhorar os cards informativos */
        .card-value {
            font-size: 1.5rem;
        }

        .card-title {
            font-size: 0.9rem;
        }

        .card-icon {
            font-size: 1.8rem;
        }

        /* Ajustar barra de filtros */
        .filter-bar {
            padding: 12px;
        }

        .align-filter-items {
            flex-direction: column;
            gap: 12px;
        }

        .align-filter-items .col,
        .align-filter-items .col-auto {
            width: 100%;
            margin-bottom: 0;
        }

        .input-group {
            flex-direction: row !important;
        }

        .input-group .form-control {
            width: 50% !important;
        }

        #btn-limpar {
            width: 100%;
        }
    }

    @media (max-width: 576px) {
        .card-value {
            font-size: 1.3rem;
        }

        .card-title {
            font-size: 0.85rem;
        }

        .contas-header {
            padding: 12px 15px;
            font-size: 1.1rem;
        }

        /* Ajustar grid dos cards */
        .row.mb-4 {
            margin-left: -5px;
            margin-right: -5px;
        }

        .row.mb-4>div {
            padding-left: 5px;
            padding-right: 5px;
        }

        /* Ajustar breadcrumb */
        .breadcrumb {
            padding: 0.75rem 0.5rem;
            font-size: 0.9rem;
        }

        /* Ajustar alerta */
        .alert {
            padding: 10px 15px;
            font-size: 0.85rem;
        }

        /* Ajustar título */
        .content-header h1 {
            font-size: 1.4rem;
        }
    }

    /* Indicador de scroll para a tabela */
    .scroll-hint {
        position: absolute;
        right: 10px;
        top: 50%;
        transform: translateY(-50%);
        background: rgba(0, 0, 0, 0.7);
        color: white;
        border-radius: 50%;
        width: 25px;
        height: 25px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        opacity: 0;
        transition: opacity 0.3s;
        z-index: 10;
    }

    .contas-body:hover .scroll-hint {
        opacity: 1;
    }

    /* Estilo para o header da tabela com ícone de informação */
    .info-tooltip {
        display: inline-flex;
        margin-left: 5px;
        cursor: help;
        color: #6c757d;
    }

    /* Estado de carregamento para mobile */
    body.loading {
        overflow: hidden;
        position: fixed;
        width: 100%;
    }

    .loading-content {
        text-align: center;
    }

    .loading-text {
        margin-top: 15px;
        font-size: 1.1rem;
    }

    /* Melhorias de acessibilidade para mobile */
    @media (max-width: 768px) {
        .toggle-btn {
            min-width: 24px;
            min-height: 24px;
            line-height: 24px;
        }

        /* Melhorar a área de toque para botões */
        .btn,
        .form-control,
        select {
            min-height: 44px;
        }

        /* Ajustar inputs para evitar zoom no iOS */
        .form-control {
            font-size: 16px;
        }
    }

    /* Estilo para o texto clicável */
    .conta-texto {
        flex-grow: 1;
    }

    .conta-texto:hover {
        color: var(--primary-color);
        text-decoration: underline;
    }

    /* Melhorar a área de clique para mobile */
    @media (max-width: 768px) {
        .conta-texto {
            padding: 8px 0;
        }

        .toggle-btn {
            min-width: 30px;
            min-height: 30px;
            display: flex;
            align-items: center;
            justify-content: center;
        }
    }

    /* Efeito visual para quando o item é clicável */
    .conta-nome {
        display: flex;
        align-items: center;
        cursor: default;
    }

    .conta-nome .conta-texto[style*="cursor: pointer"] {
        transition: color 0.2s ease;
    }

    .conta-nome .conta-texto[style*="cursor: pointer"]:hover {
        color: var(--primary-color);
    }
</style>

<div id="loading" class="loading-overlay" style="display: none;">
    <div class="loading-content">
        <div class="spinner-white"></div>
        <div class="loading-text">Carregando dados...</div>
    </div>
</div>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Dashboard Competência</h1>
            </div>
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item active">Dashboard Competência</li>
                </ol>
            </div>
        </div>
    </div>
</div>

<div class="content">
    <div class="container-fluid">
        <div class="row mb-3">
            <div class="col-md-12">
                <!-- Barra de Filtros -->
                <div class="filter-bar">
                    <div class="row align-filter-items">
                        <div class="col">
                            <div class="form-group mb-0">
                                <label for="filial">Filial</label>
                                <select class="form-control" id="filial" name="filiais">
                                    <option value="">Todas as filiais</option>
                                </select>
                            </div>
                            <div class="checkbox-container">
                                <label class="checkbox-label">
                                    <input type="checkbox" id="todos_planos">
                                    Trazer todos os Planos Financeiros Ativos
                                </label>
                            </div>
                        </div>
                        <div class="col">
                            <div class="form-group mb-0">
                                <label for="projeto">Projeto</label>
                                <select class="form-control" id="projeto" name="projetos">
                                    <option value="">Todos os Projetos</option>
                                </select>
                            </div>
                            <!-- NOVO CHECKBOX ADICIONADO AQUI -->
                            <div class="checkbox-container">
                                <label class="checkbox-label">
                                    <input type="checkbox" id="competencia_pagamento">
                                    Considerar competência em Data de Pagamento
                                </label>
                            </div>
                        </div>
                        <div class="col">
                            <div class="form-group has-error mb-0">
                                <label for="mes-ano">Por Período</label>
                                <div class="input-group">
                                    <select class="form-control" id="mes" style="width: 50%;">
                                        <?php
                                        $meses = [
                                            '01' => 'Janeiro',
                                            '02' => 'Fevereiro',
                                            '03' => 'Março',
                                            '04' => 'Abril',
                                            '05' => 'Maio',
                                            '06' => 'Junho',
                                            '07' => 'Julho',
                                            '08' => 'Agosto',
                                            '09' => 'Setembro',
                                            '10' => 'Outubro',
                                            '11' => 'Novembro',
                                            '12' => 'Dezembro'
                                        ];
                                        $mesAtual = date('m');
                                        foreach ($meses as $numero => $nome) {
                                            $selected = $numero == $mesAtual ? 'selected' : '';
                                            echo "<option value='$numero' $selected>$nome</option>";
                                        }
                                        ?>
                                    </select>
                                    <select class="form-control" id="ano" style="width: 50%;">
                                        <?php
                                        $anoAtual = date('Y');
                                        for ($i = $anoAtual - 4; $i <= $anoAtual + 2; $i++) {
                                            $selected = $i == $anoAtual ? 'selected' : '';
                                            echo "<option value='$i' $selected>$i</option>";
                                        }
                                        ?>
                                    </select>
                                </div>
                            </div>
                        </div>
                        <div class="col-auto">
                            <div class="form-group mb-0">
                                <label for="btn-limpar" style="opacity: 0;">&nbsp;</label>
                                <div class="d-flex align-items-end" style="height: 38px;">
                                    <button class="btn btn-primary" id="btn-limpar">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                                            <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z" />
                                            <path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708z" />
                                        </svg>
                                        Limpar Filtros
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Cards Informativos -->
        <div class="row mb-4">
            <!-- Card Receitas no Período -->
            <div class="col-md-6 col-lg-4">
                <div class="card receita-card info-cards">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <div class="card-title">RECEITAS</div>
                                <div class="card-value">R$ 0,00</div>
                                <div class="card-text">Competência 00/0000</div>
                            </div>
                            <div class="card-icon">
                                <i class="fas fa-hand-holding-usd"></i>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Card Despesas no Período -->
            <div class="col-md-6 col-lg-4">
                <div class="card despesa-card info-cards">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <div class="card-title">DESPESAS</div>
                                <div class="card-value">R$ 0,00</div>
                                <div class="card-text">Competência 00/0000</div>
                            </div>
                            <div class="card-icon">
                                <i class="fas fa-file-invoice-dollar"></i>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Card Resultado Operacional -->
            <div class="col-md-6 col-lg-4">
                <div class="card resultado-card info-cards">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <div class="card-title">RESULTADO OPERACIONAL</div>
                                <div class="card-value">R$ 0,00</div>
                                <div class="card-text">&nbsp;</div>
                            </div>
                            <div class="card-icon">
                                <i class="fas fa-exchange-alt"></i>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Tabela de Planos Financeiros -->
        <div class="row">
            <div class="col-12">
                <div class="contas-card">
                    <div class="contas-header">
                        Planos Financeiros
                    </div>
                    <div class="contas-body">
                        <div class="mobile-scroll-indicator">
                            <span>Arraste para o lado para ver mais informações</span>
                            <i class="fas fa-arrow-right"></i>
                        </div>
                        <table class="table-contas">
                            <thead>
                                <tr>
                                    <th style="width: 50%">Plano Financeiro</th>
                                    <th style="width: 25%; text-align: right;">Valor R$</th>
                                    <th style="width: 15%; text-align: center">Receita/Despesa</th>
                                </tr>
                            </thead>
                            <tbody>
                                <!-- Carregar dinamico os planos financeiros -->
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<script>
    function toggleContas(id, btn) {
        const element = document.getElementById(id);

        if (element.classList.contains('hidden-row')) {
            element.classList.remove('hidden-row');
            btn.textContent = '-';
        } else {
            element.classList.add('hidden-row');
            btn.textContent = '+';
        }
    }

    // Adicionar efeito de scroll na tabela para mobile
    document.addEventListener('DOMContentLoaded', function() {
        const tableContainer = document.querySelector('.contas-body');
        const tableShadow = document.querySelector('.table-scroll-shadow');

        if (tableContainer && tableShadow) {
            tableContainer.addEventListener('scroll', function() {
                // Ajustar a opacidade do shadow baseado na posição do scroll
                const scrollPercentage = (tableContainer.scrollLeft / (tableContainer.scrollWidth - tableContainer.clientWidth)) * 100;

                if (scrollPercentage > 5) {
                    tableShadow.style.opacity = '0.5';
                } else {
                    tableShadow.style.opacity = '0';
                }

                // Esconder o indicador de scroll móvel se o usuário já estiver rolando
                const mobileIndicator = document.querySelector('.mobile-scroll-indicator');
                if (scrollPercentage > 20 && mobileIndicator) {
                    mobileIndicator.style.opacity = '0.5';
                } else if (mobileIndicator) {
                    mobileIndicator.style.opacity = '1';
                }
            });

            // Adicionar listener para detectar toque na tabela (mobile)
            let touchStartX = 0;
            tableContainer.addEventListener('touchstart', function(e) {
                touchStartX = e.changedTouches[0].screenX;
            }, false);

            tableContainer.addEventListener('touchend', function(e) {
                const touchEndX = e.changedTouches[0].screenX;
                // Se o usuário deslizar horizontalmente, esconder o indicador
                if (Math.abs(touchEndX - touchStartX) > 30) {
                    const mobileIndicator = document.querySelector('.mobile-scroll-indicator');
                    if (mobileIndicator) {
                        mobileIndicator.style.opacity = '0';
                        setTimeout(() => {
                            mobileIndicator.style.display = 'none';
                        }, 300);
                    }
                }
            }, false);
        }

        // Verificar se é um dispositivo móvel
        function isMobileDevice() {
            return (typeof window.orientation !== "undefined") || (navigator.userAgent.indexOf('IEMobile') !== -1);
        }

        // Adicionar indicador de scroll para mobile
        if (isMobileDevice()) {
            const contasBody = document.querySelector('.contas-body');
            if (contasBody) {
                const scrollIndicator = document.createElement('div');
                scrollIndicator.className = 'mobile-scroll-indicator';
                scrollIndicator.innerHTML = '<span>Arraste para o lado para ver mais informações</span> <i class="fas fa-arrow-right"></i>';
                contasBody.appendChild(scrollIndicator);

                // Esconder o indicador após alguns segundos
                setTimeout(() => {
                    scrollIndicator.style.opacity = '0';
                    setTimeout(() => {
                        scrollIndicator.style.display = 'none';
                    }, 1000);
                }, 5000);
            }
        }
    });
</script>

<?= $this->endSection() ?>