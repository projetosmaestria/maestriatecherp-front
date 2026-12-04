<?= $this->extend('templates/admin_template') ?>
<?= $this->section('content') ?>
<!DOCTYPE html>
<html lang="pt-BR">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dashboard Financeiro</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha1/dist/css/bootstrap.min.css" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css">
    <style>
        :root {
            --primary-color: #1e1d3f;
            --secondary-color: #1f8a4c;
            --danger-color: #c2412d;
            --warning-color: #b7791f;
            --dark-color: #1e1d3f;
            --light-color: #e3f5f4;
            --info-color: #4a6a82;
            --purple-color: #6b5b95;
        }

        body {
            font-size: 0.875rem;
        }

        .card-subvalue {
            border-top: 1px solid rgba(255, 255, 255, 0.2);
            padding-top: 5px;
            margin-top: 5px;
        }

        .card-subvalue small {
            opacity: 0.9;
            font-size: 0.6rem;
        }

        .a-receber-value {
            color: #e3f4ea;
            font-weight: 600;
        }

        .a-pagar-value {
            color: #fde8e6;
            font-weight: 600;
        }

        .previsao-saldo-value {
            color: #e3f5f4;
            font-weight: 600;
        }

        @media (max-width: 768px) {
            .card-subvalue small {
                font-size: 0.55rem;
            }

            .card-subvalue {
                padding-top: 3px;
                margin-top: 3px;
            }
        }

        .card {
            border-radius: 12px;
            box-shadow: 0 1px 2px rgba(16, 24, 40, .06), 0 1px 3px rgba(16, 24, 40, .04);
            margin-bottom: 15px;
            border: none;
        }

        .card-header {
            background-color: white;
            border-bottom: 1px solid rgba(0, 0, 0, 0.1);
            font-weight: 600;
            padding: 10px 15px;
            border-radius: 12px 12px 0 0 !important;
        }

        .card-value.empty {
            font-size: 0.9rem;
            color: #5b6b7c;
            font-weight: 500;
        }

        .card-text.empty {
            color: #8796a5;
            font-size: 0.7rem;
        }

        .total-card {
            background: linear-gradient(135deg, var(--primary-color), #2d2a5a);
            color: white;
        }

        .receita-card {
            background: linear-gradient(135deg, var(--secondary-color), #157f3d);
            color: white;
        }

        .despesa-card {
            background: linear-gradient(135deg, var(--danger-color), #912018);
            color: white;
        }

        .comparativo-card {
            background: linear-gradient(135deg, var(--warning-color), #8a5a14);
            color: white;
        }

        .fluxo-card {
            background: linear-gradient(135deg, var(--info-color), #1e1d3f);
            color: white;
        }

        .filial-card {
            background: linear-gradient(135deg, var(--purple-color), #54467a);
            color: white;
        }

        .positive {
            color: var(--secondary-color);
        }

        .negative {
            color: var(--danger-color);
        }

        .table th {
            border-top: none;
            font-weight: 600;
            color: #5b6b7c;
        }

        .valor-receber,
        .tcartao-receber {
            color: var(--secondary-color);
            font-weight: 600;
        }

        .valor-pagar,
        .cheque-pagar {
            color: var(--danger-color);
            font-weight: 600;
        }

        .card-value {
            white-space: nowrap;
        }

        .text-end {
            text-align: end;
        }

        .saldo-conta {
            font-weight: 600;
        }

        .card-value {
            font-size: 1.2rem;
            font-weight: 700;
            margin: 8px 0;
        }

        .card-title {
            opacity: 0.9;
            font-size: 0.7rem;
            margin-bottom: 5px;
            float: none !important;
        }

        .card-icon {
            font-size: 1.2rem;
            opacity: 0.8;
        }

        .card-footer {
            background-color: rgba(0, 0, 0, 0.05);
            border-top: 1px solid rgba(0, 0, 0, 0.05);
            font-size: 0.6rem;
            padding: 8px 15px;
        }

        .filter-bar {
            background-color: white;
            border-radius: 12px;
            padding: 10px;
            margin-bottom: 15px;
            box-shadow: 0 1px 2px rgba(16, 24, 40, .06), 0 1px 3px rgba(16, 24, 40, .04);
        }

        .chart-container {
            position: relative;
            height: 250px;
        }

        .nav-tabs .nav-link {
            border: none;
            color: #5b6b7c;
            font-weight: 600;
            padding: 8px 12px;
        }

        .nav-tabs .nav-link.active {
            color: var(--primary-color);
            border-bottom: 3px solid var(--primary-color);
            background: transparent;
        }

        .info-cards {
            cursor: grab;
            transition: all 0.2s ease;
            position: relative;
        }

        .info-cards:active {
            cursor: grabbing;
            transform: rotate(2deg);
            box-shadow: 0 5px 15px rgba(0, 0, 0, 0.2);
        }

        .info-cards:hover {
            transform: translateY(-2px);
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
        }

        .table-container {
            height: 300px;
            overflow-y: auto;
            position: relative;
            border-radius: 0.25rem;
            cursor: default;
        }

        .table-container thead th {
            position: sticky;
            top: 0;
            background-color: white;
            z-index: 10;
            box-shadow: 0 2px 2px -1px rgba(0, 0, 0, 0.1);
        }

        .table-footer {
            position: sticky;
            bottom: 0;
            background-color: #f4f6f8;
            padding: 10px 12px;
            border-top: 1px solid rgba(0, 0, 0, 0.1);
            box-shadow: 0 -2px 2px -1px rgba(0, 0, 0, 0.1);
            z-index: 10;
            border-radius: 0 0 0.25rem 0.25rem;
        }

        .footer-content {
            display: flex;
            justify-content: space-between;
            align-items: center;
        }

        .footer-label {
            font-weight: 600;
            color: #5b6b7c;
            font-size: 0.6rem;
        }

        .footer-value {
            font-weight: 600;
            font-size: 0.6rem;
        }

        @media (max-width: 768px) {
            .card-title {
                font-size: 0.9rem;
            }

            .incluir-transferencias-receber {
                font-size: 0.6rem;
            }

            .incluir-transferencias-pagar {
                font-size: 0.6rem;
            }

            .card-value {
                font-size: 1rem;
            }

            .card-text {
                font-size: 0.6rem;
            }

            .card {
                margin-bottom: 8px;
            }

            .card-body {
                padding: 8px;
            }

            .card-header {
                padding: 8px;
                font-size: 0.7rem;
            }

            .filter-bar {
                padding: 8px;
            }

            .table-container {
                height: 200px;
                font-size: 0.6rem;
            }

            .chart-container {
                height: 200px;
            }

            .nav-tabs .nav-link {
                padding: 6px 10px;
                font-size: 0.6rem;
            }

            .btn,
            .valor-pagar,
            .valor-receber,
            .cheque-pagar,
            .cheque-receber,
            .tcartao-receber,
            .footer-label,
            .tcheque-pagar {
                font-size: 0.6rem;
            }

            .form-check {
                font-size: 0.8125rem;
            }
        }

        /* Estilos para o Overlay de Carregamento Padronizado */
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
            border-top: 4px solid #06afa8;
            border-radius: 50%;
            width: 50px;
            height: 50px;
            animation: spin 1s linear infinite;
            margin: 0 auto 20px auto;
        }

        .loading-text {
            font-size: 1.2rem;
            font-weight: 500;
            
        }

        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }

        body.loading {
            overflow: hidden;
        }
    </style>
</head>

<body>
    <div class="content-header">
        <div class="container-fluid">
            <div class="row mb-2">
                <div class="col-sm-6">
                    <h1 class="m-0">Dashboard Financeiro</h1>
                </div>
                <div class="col-sm-6">
                    <ol class="breadcrumb float-sm-right">
                        <li class="breadcrumb-item"><a href="#">Home</a></li>
                        <li class="breadcrumb-item active">Dashboard Financeiro</li>
                    </ol>
                </div>
            </div>
        </div>
    </div>

    <div class="content">
        <div id="loading" class="loading-overlay" style="display: none;">
            <div class="loading-content">
                <div class="spinner-white"></div>
                <div class="loading-text">Carregando Dados...</div>
            </div>
        </div>
        <div class="container-fluid">
            <!-- Filtros -->
            <div class="row mb-3">
                <div class="col-md-12">
                    <div class="filter-bar">
                        <div class="row">
                            <div class="col-12 col-md">
                                <div class="form-group mb-2">
                                    <label for="filial">Filial</label>
                                    <select class="form-control form-control-sm select2" id="filial" name="filiais">
                                        <option value="">Todas as filiais</option>
                                    </select>
                                </div>
                                <div class="align-items-center mt-2">
                                    <div class="form-check form-switch mb-0">
                                        <input class="form-check-input" type="checkbox" id="todas-contas">
                                        <label class="form-check-label" for="todas-contas">Trazer todas as Contas Bancárias ativas</label>
                                    </div>
                                </div>
                            </div>
                            <div class="col-12 col-md">
                                <div class="form-group mb-2">
                                    <label for="projeto">Projeto</label>
                                    <select class="form-control form-control-sm select2" id="projeto" name="projetos">
                                        <option value="">Todos os Projetos</option>
                                    </select>
                                </div>
                            </div>
                            <div class="col-12 col-md">
                                <div class="form-group has-error mb-2">
                                    <label for="data-de">Data Inicial</label>
                                    <input type="date" class="form-control form-control-sm" id="data-de" name="data_de" value="<?= date('Y-m-d') ?>">
                                    <!-- Checkbox -->
                                    <div class="align-items-center mt-2">
                                        <div class="form-check form-switch mb-0">
                                            <input class="form-check-input" type="checkbox" id="filtrarPorDataInicial">
                                            <label class="form-check-label ms-2" for="filtrarPorDataInicial">Considerar para Pagamentos</label>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div class="col-12 col-md">
                                <div class="form-group has-error mb-2">
                                    <label for="data-ate">Data Final</label>
                                    <input type="date" class="form-control form-control-sm" id="data-ate" name="data_ate" value="<?= date('Y-m-t') ?>">
                                </div>
                            </div>
                            <div class="col-12 col-md">
                                <div class="form-group has-error mb-2">
                                    <label for="mes-ano">Por Período</label>
                                    <div class="input-group">
                                        <select class="form-control form-control-sm" id="mes" style="width: 50%;">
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
                                        <select class="form-control form-control-sm" id="ano" style="width: 50%;">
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
                            <div class="col-12 col-md-auto align-self-end">
                                <div class="form-group mb-2 d-flex" style="gap: 5px;">
                                    <button class="btn btn-primary btn-sm" id="btn-filtrar" style="height: calc(1.8rem + 2px); width: 100%;">
                                        <i class="fas fa-filter mr-1"></i> Filtrar
                                    </button>
                                    <button class="btn btn-secondary btn-sm" id="btn-limpar" style="height: calc(1.8rem + 2px); width: 100%;">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                                            <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z" />
                                            <path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708z" />
                                        </svg>
                                        Limpar
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Cards Informativos -->
            <div class="row mb-3">
                <div class="col-6 col-md-3">
                    <div class="card total-card info-cards">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center">
                                <div>
                                    <div class="card-title">SALDO ANTERIOR</div>
                                    <div class="card-value">R$ 0,00</div>
                                    <div class="card-text">&nbsp;</div>
                                    <div class="card-text">Saldo Anterior em contas</div>
                                    <div class="card-subvalue mt-1">
                                        <small>&nbsp;</small>
                                    </div>
                                </div>
                                <div class="card-icon">
                                    <i class="fas fa-piggy-bank"></i>
                                </div>
                            </div>
                        </div>
                        <div class="card-footer">
                            <i class="fas fa-sync-alt"></i> Atualizado agora
                        </div>
                    </div>
                </div>
                <!-- Card de Recebido no Período -->
                <div class="col-6 col-md-3">
                    <div class="card receita-card info-cards">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center">
                                <div>
                                    <div class="card-title">RECEBIDO NO PERÍODO</div>
                                    <div class="card-value">R$ 0,00</div>
                                    <div class="card-text">00/00 a 00/00</div>
                                    <!-- A Receber -->
                                    <div class="card-subvalue mt-1">
                                        <small>A Receber: <span class="a-receber-value">R$ 0,00</span></small>
                                    </div>
                                </div>
                                <div class="card-icon">
                                    <i class="fas fa-hand-holding-usd"></i>
                                </div>
                            </div>
                        </div>
                        <div class="card-footer">
                            <i class="fas fa-arrow-up positive"></i> 18,5% vs período anterior
                        </div>
                    </div>
                </div>

                <!-- Card de Pago no Período -->
                <div class="col-6 col-md-3">
                    <div class="card despesa-card info-cards">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center">
                                <div>
                                    <div class="card-title">PAGO NO PERÍODO</div>
                                    <div class="card-value">R$ 0,00</div>
                                    <div class="card-text">00/00 a 00/00</div>
                                    <!-- A Pagar -->
                                    <div class="card-subvalue mt-1">
                                        <small>A Pagar: <span class="a-pagar-value">R$ 0,00</span></small>
                                    </div>
                                </div>
                                <div class="card-icon">
                                    <i class="fas fa-file-invoice"></i>
                                </div>
                            </div>
                        </div>
                        <div class="card-footer">
                            <i class="fas fa-arrow-down negative"></i> 5,2% vs período anterior
                        </div>
                    </div>
                </div>

                <!-- Card de Saldo Final -->
                <div class="col-6 col-md-3">
                    <div class="card fluxo-card info-cards">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center">
                                <div>
                                    <div class="card-title">SALDO FINAL</div>
                                    <div class="card-value">R$ 0,00</div>
                                    <div class="card-text">Resultado no período</div>
                                    <!-- Previsão de Saldo -->
                                    <div class="card-subvalue mt-1">
                                        <small>Previsão: <span class="previsao-saldo-value">R$ 0,00</span></small>
                                    </div>
                                </div>
                                <div class="card-icon">
                                    <i class="fas fa-exchange-alt"></i>
                                </div>
                            </div>
                        </div>
                        <div class="card-footer">
                            <i class="fas fa-info-circle"></i> Receitas - Despesas
                        </div>
                    </div>
                </div>
            </div>

            <!-- Abas para Contas a Receber, a Pagar e Gráficos -->
            <ul class="nav nav-tabs" id="myTab" role="tablist">
                <li class="nav-item" role="presentation">
                    <button class="nav-link active" id="contas-tab" data-bs-toggle="tab" data-bs-target="#contas" type="button" role="tab">Contas Bancárias</button>
                </li>
                <li class="nav-item" role="presentation">
                    <button class="nav-link" id="receber-tab" data-bs-toggle="tab" data-bs-target="#receber" type="button" role="tab">A Receber</button>
                </li>
                <li class="nav-item" role="presentation">
                    <button class="nav-link" id="pagar-tab" data-bs-toggle="tab" data-bs-target="#pagar" type="button" role="tab">A Pagar</button>
                </li>
                <li class="nav-item" role="presentation">
                    <button class="nav-link" id="graficos-tab" data-bs-toggle="tab" data-bs-target="#graficos" type="button" role="tab">Gráficos</button>
                </li>
            </ul>

            <div class="tab-content" id="myTabContent">
                <div class="tab-pane fade show active mt-4 mt-3" id="contas" role="tabpanel">
                    <!-- Contas Bancárias -->
                    <div class="row">
                        <div class="col-lg-12">
                            <div class="card">
                                <div class="card-header d-flex align-items-center">
                                    <span class="flex-grow-1"><i class="fas fa-file-invoice-dollar text-success me-2"></i> Contas Bancárias</span>
                                    <button class="btn btn-sm btn-outline-success">Ver todas</button>
                                </div>
                                <div class="card-body p-0">
                                    <div class="table-container">
                                        <table id="contasConciliadoTable" class="table table-hover mb-0">
                                            <thead>
                                                <tr>
                                                    <th>Cód.</th>
                                                    <th>Conta</th>
                                                    <th class="text-end">Saldo Anterior</th>
                                                    <th class="text-end">Entradas</th>
                                                    <th class="text-end">Saídas</th>
                                                    <th class="text-end">Saldo</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <!-- Dados serão carregados aqui -->
                                            </tbody>
                                        </table>
                                        <div class="table-footer">
                                            <div class="footer-content">
                                                <span class="footer-label">Saldo Total Conciliado</span>
                                                <span class="footer-value text-end fw-bold saldo-total-conciliado">R$ 0,00</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Contas a Receber -->
                <div class="tab-pane fade show mt-4 mt-3" id="receber" role="tabpanel">
                    <div class="row">
                        <div class="col-12">
                            <div class="card">
                                <div class="card-header d-flex flex-wrap align-items-center">
                                    <span class="flex-grow-1">
                                        <i class="fas fa-file-invoice-dollar text-success me-2"></i> Contas a Receber
                                    </span>
                                    <div class="form-check form-switch mb-0 mb-md-0 me-3 small">
                                        <input class="form-check-input" type="checkbox" id="incluir-transferencias-receber">
                                        <label class="form-check-label incluir-transferencias" for="incluir-transferencias-receber">Inserir Transferências</label>
                                    </div>
                                    <button class="btn btn-sm btn-outline-success mt-2 mt-md-0 small">Ver todas</button>
                                </div>

                                <div class="card-body p-0">
                                    <div class="table-container">
                                        <table id="contasReceberTable" class="table table-hover mb-0">
                                            <thead>
                                                <tr>
                                                    <th>Documento</th>
                                                    <th>Cliente</th>
                                                    <th class="text-end">Vencimento</th>
                                                    <th class="text-end">Valor</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <!-- Dados serão carregados aqui -->
                                            </tbody>
                                        </table>
                                    </div>
                                    <div class="table-footer">
                                        <div class="footer-content">
                                            <span class="footer-label">Total a Receber</span>
                                            <span class="footer-value valor-receber">R$ 0,00</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="card">
                                <div class="card-header d-flex align-items-center">
                                    <span class="flex-grow-1"><i class="fas fa-credit-card text-success me-2"></i> Cartões a Receber</span>
                                    <button class="btn btn-sm btn-outline-success">Ver todos</button>
                                </div>
                                <div class="card-body p-0">
                                    <div class="table-container">
                                        <table id="cartaoReceberTable" class="table table-hover mb-0">
                                            <thead>
                                                <tr>
                                                    <th>Documento</th>
                                                    <th>Conta</th>
                                                    <th>Cartão</th>
                                                    <th>Data de Créd.</th>
                                                    <th class="text-end">Parcela</th>
                                                    <th>Cliente</th>
                                                    <th class="text-end">Tarifa(%)</th>
                                                    <th class="text-end">Valor c/ Tarifa</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <!-- Dados serão carregados aqui -->
                                            </tbody>
                                        </table>
                                    </div>
                                    <div class="table-footer">
                                        <div class="footer-content">
                                            <span class="footer-label">Total a Receber</span>
                                            <span class="footer-value tcartao-receber">R$ 0,00</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="card">
                                <div class="card-header">
                                    <ul class="nav nav-tabs card-header-tabs">
                                        <li class="nav-item">
                                            <a class="nav-link active" data-bs-toggle="tab" href="#chequesReceberTab">
                                                <i class="fas fa-money-check-alt text-success me-2"></i> Cheques a Receber
                                            </a>
                                        </li>
                                    </ul>
                                </div>
                                <div class="card-body p-0">
                                    <div class="tab-content">
                                        <div class="tab-pane fade show active" id="chequesReceberTab">
                                            <div class="table-container">
                                                <table id="chequesReceberTable" class="table table-hover mb-0">
                                                    <thead>
                                                        <tr>
                                                            <th>Agência</th>
                                                            <th>Conta</th>
                                                            <th class="text-end">Número</th>
                                                            <th class="text-end">Cliente</th>
                                                            <th class="text-end">Valor</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        <!-- Dados serão carregados aqui -->
                                                    </tbody>
                                                </table>
                                            </div>
                                            <div class="table-footer">
                                                <div class="footer-content">
                                                    <span class="footer-label">Total a Receber</span>
                                                    <span class="footer-value cheque-receber">R$ 0,00</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Contas a Pagar -->
                <div class="tab-pane fade mt-4 mt-3" id="pagar" role="tabpanel">
                    <div class="row">
                        <div class="col-12">
                            <div class="card">
                                <div class="card-header d-flex align-items-center">
                                    <span class="flex-grow-1"><i class="fas fa-file-invoice text-danger me-2"></i> Contas a Pagar</span>
                                    <div class="form-check form-switch mb-0 me-3">
                                        <input class="form-check-input" type="checkbox" id="incluir-transferencias-pagar">
                                        <label class="form-check-label mr-2" for="incluir-transferencias-pagar">Inserir Transferências na listagem</label>
                                    </div>
                                    <button class="btn btn-sm btn-outline-danger">Ver todas</button>
                                </div>
                                <div class="card-body p-0">
                                    <div class="table-container">
                                        <table id="contasPagarTable" class="table table-hover mb-0">
                                            <thead>
                                                <tr>
                                                    <th>Documento</th>
                                                    <th>Fornecedor</th>
                                                    <th class="text-end">Vencimento</th>
                                                    <th class="text-end">Valor</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <!-- Dados serão carregados aqui -->
                                            </tbody>
                                        </table>
                                    </div>
                                    <div class="table-footer">
                                        <div class="footer-content">
                                            <span class="footer-label">Total a Pagar</span>
                                            <span class="footer-value valor-pagar">R$ 0,00</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="card">
                                <div class="card-header">
                                    <ul class="nav nav-tabs card-header-tabs">
                                        <li class="nav-item">
                                            <a class="nav-link active" data-bs-toggle="tab" href="#chequesPagarTab">
                                                <i class="fas fa-money-check-alt text-danger me-2"></i> Cheques a Pagar
                                            </a>
                                        </li>
                                    </ul>
                                </div>
                                <div class="card-body p-0">
                                    <div class="tab-content">
                                        <div class="tab-pane fade show active" id="chequesPagarTab">
                                            <div class="table-container">
                                                <table id="chequesPagarTable" class="table table-hover mb-0">
                                                    <thead>
                                                        <tr>
                                                            <th>Agência</th>
                                                            <th>Conta</th>
                                                            <th>Número</th>
                                                            <th>Fornecedor</th>
                                                            <th>Vencimento</th>
                                                            <th class="text-end">Valor</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        <!-- Dados serão carregados aqui -->
                                                    </tbody>
                                                </table>
                                            </div>
                                            <div class="table-footer">
                                                <div class="footer-content">
                                                    <span class="footer-label">Total a Pagar</span>
                                                    <span class="footer-value tcheque-pagar">R$ 0,00</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Gráficos -->
                <div class="tab-pane fade mt-4 mt-3" id="graficos" role="tabpanel">
                    <div class="row">
                        <div class="col-12">
                            <div class="card">
                                <div class="card-header">
                                    <ul class="nav nav-tabs card-header-tabs">
                                        <li class="nav-item">
                                            <a class="nav-link active" data-bs-toggle="tab" href="#fluxoCaixa">Fluxo de Caixa</a>
                                        </li>
                                        <li class="nav-item">
                                            <a class="nav-link" data-bs-toggle="tab" href="#receitaDespesa">Receita vs Despesa</a>
                                        </li>
                                    </ul>
                                </div>
                                <div class="card-body">
                                    <div class="tab-content">
                                        <div class="tab-pane fade show active" id="fluxoCaixa">
                                            <div class="chart-container">
                                                <canvas id="cashFlowChart"></canvas>
                                            </div>
                                        </div>
                                        <div class="tab-pane fade" id="receitaDespesa">
                                            <div class="chart-container">
                                                <canvas id="incomeExpenseChart"></canvas>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="card">
                                <div class="card-header">
                                    <i class="fas fa-chart-pie me-2 p-2.5"></i> Composição das Despesas
                                </div>
                                <div class="card-body">
                                    <div class="chart-container">
                                        <canvas id="expensePieChart"></canvas>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Bootstrap JS Bundle with Popper -->
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0-alpha1/dist/js/bootstrap.bundle.min.js"></script>
    <!-- Chart.js -->
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <!-- Moment.js para datas -->
    <script src="https://cdnjs.cloudflare.com/ajax/libs/moment.js/2.29.1/moment.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/moment.js/2.29.1/locale/pt-br.min.js"></script>

    <!-- jQuery  -->
    <script src="<?= base_url() ?>/plugins/jquery/jquery.min.js"></script>
    <!-- Bootstrap -->
    <script src="<?= base_url() ?>/plugins/bootstrap/js/bootstrap.bundle.min.js"></script>
</body>

</html>
<?= $this->endSection() ?>