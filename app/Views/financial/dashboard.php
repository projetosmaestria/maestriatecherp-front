<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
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

    .comparativo-card {
        background: linear-gradient(135deg, var(--warning-color), #d35400);
        color: white;
    }

    .fluxo-card {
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

    .table th {
        border-top: none;
        font-weight: 600;
        color: #7f8c8d;
    }

    .valor-receber {
        color: var(--secondary-color);
        font-weight: 600;
    }

    .valor-pagar {
        color: var(--danger-color);
        font-weight: 600;
    }

    .saldo-conta {
        font-weight: 600;
    }

    .card-value {
        font-size: 1.8rem;
        font-weight: 700;
        margin: 10px 0;
    }

    .card-title {
        opacity: 0.9;
        font-size: 0.9rem;
        margin-bottom: 5px;
        float: none !important;
    }

    .card-icon {
        font-size: 2rem;
        opacity: 0.8;
    }

    .card-footer {
        background-color: rgba(0, 0, 0, 0.05);
        border-top: 1px solid rgba(0, 0, 0, 0.05);
        font-size: 0.8rem;
        padding: 10px 20px;
    }

    .filter-bar {
        background-color: white;
        border-radius: 10px;
        padding: 15px;
        margin-bottom: 20px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }

    .chart-container {
        position: relative;
        height: 300px;
    }

    .small-chart {
        height: 250px;
    }

    .nav-tabs .nav-link {
        border: none;
        color: #7f8c8d;
        font-weight: 600;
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
        height: 400px;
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

    .table-container tfoot td {
        position: sticky;
        bottom: 0;
        background-color: #f8f9fa;
        z-index: 10;
        box-shadow: 0 -2px 2px -1px rgba(0, 0, 0, 0.1);
    }

    .table-container::-webkit-scrollbar {
        width: 8px;
    }

    .table-container::-webkit-scrollbar-track {
        background: #f1f1f1;
        border-radius: 10px;
    }

    .table-container::-webkit-scrollbar-thumb {
        background: #888;
        border-radius: 10px;
    }

    .table-container::-webkit-scrollbar-thumb:hover {
        background: #555;
    }

    table th.text-end,
    table td.text-end {
        text-align: right !important;
    }

    tfoot td.text-end {
        text-align: right !important;
    }

    .nav-tabs-wrapper {
        padding: 0 20px;
        background-color: white;
        border-bottom: 1px solid rgba(0, 0, 0, 0.1);
    }

    .nav-tabs {
        border-bottom: none;
    }

    .nav-tabs .nav-link {
        border: none;
        color: #7f8c8d;
        font-weight: 600;
        padding: 12px 20px;
        position: relative;
    }

    .nav-tabs .nav-link.active {
        color: var(--primary-color);
        background-color: transparent;
    }

    .nav-tabs .nav-link.active:after {
        content: '';
        position: absolute;
        bottom: -1px;
        left: 0;
        right: 0;
        height: 3px;
        background-color: var(--primary-color);
    }

    .tab-content {
        border-radius: 0 0 10px 10px;
    }

    .valor-tpagar {
        white-space: nowrap; 
        text-overflow: ellipsis; 
        overflow: hidden; 
        display: inline-block;
        max-width: 100%;
        text-align: end;
    }

</style>

<!-- Main content -->
<div class="content">
    <div class="container-fluid">
        <!-- Filtros -->
        <div class="row mb-3">
            <div class="col-md-12">
                <!-- Barra de Filtros -->
                <div class="filter-bar">
                    <div class="row">
                        <div class="col">
                            <div class="form-group mb-0">
                                <label for="filial">Filial</label>
                                <select class="form-control" id="filial" name="filiais">
                                    <option value="">Todas as filiais</option>
                                </select>
                            </div>
                        </div>
                        <div class="col">
                            <div class="form-group has-error mb-0">
                                <label for="data-de">Data Inicial</label>
                                <input type="date" class="form-control" id="data-de" name="data_de" value="<?= date('Y-m-d') ?>">
                            </div>
                        </div>
                        <div class="col">
                            <div class="form-group has-error mb-0">
                                <label for="data-ate">Data Final</label>
                                <input type="date" class="form-control" id="data-ate" name="data_ate" value="<?= date('Y-m-t') ?>">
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
                        <div class="col-auto align-self-end">
                            <div class="form-group mb-0">
                                <label for="btn-limpar">&nbsp;</label>
                                <button class="btn btn-primary" id="btn-limpar" style="height: calc(2.25rem + 2px);">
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

        <!-- Cards Informativos -->
        <div class="row mb-4">
            <div class="col-md-6 col-lg-3">
                <div class="card total-card info-cards">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <div class="card-title">SALDO TOTAL</div>
                                <div class="card-value">R$ 42.589,75</div>
                                <div class="card-text">Disponível em contas</div>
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

            <div class="col-md-6 col-lg-3">
                <div class="card receita-card info-cards">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <div class="card-title">RECEBIDO NO PERÍODO</div>
                                <div class="card-value">R$ 12.450,00</div>
                                <div class="card-text">01/05 a 12/05</div>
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

            <div class="col-md-6 col-lg-3">
                <div class="card despesa-card info-cards">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <div class="card-title">PAGO NO PERÍODO</div>
                                <div class="card-value">R$ 8.720,50</div>
                                <div class="card-text">01/05 a 12/05</div>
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

            <div class="col-md-6 col-lg-3">
                <div class="card fluxo-card info-cards">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <div class="card-title">FLUXO DE CAIXA</div>
                                <div class="card-value">R$ 3.729,50</div>
                                <div class="card-text">Resultado no período</div>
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

        <!-- Tabelas de Detalhes -->

        <div class="row mt-4">
            <div class="col-lg-12">
                <div class="row">
                    <div class="col-lg-12">
                        <div class="card">
                            <div class="card-header d-flex align-items-center">
                                <span class="flex-grow-1"><i class="fas fa-file-invoice-dollar text-success me-2"></i> Contas Bancárias</span>
                                <button class="btn btn-sm btn-outline-success">Ver todas</button>
                            </div>
                            <div class="card-body p-0">
                                <div class="nav-tabs-wrapper">
                                    <ul class="nav nav-tabs" id="contasBancariasTabs" role="tablist">
                                        <li class="nav-item">
                                            <a class="nav-link active" id="normal-tab" data-toggle="tab" href="#normal" role="tab" aria-controls="normal" aria-selected="true">
                                                Banco/Caixas Normal
                                            </a>
                                        </li>
                                        <li class="nav-item" hidden>
                                            <a class="nav-link" id="conciliado-tab" data-toggle="tab" href="#conciliado" role="tab" aria-controls="conciliado" aria-selected="false">
                                                Banco/Caixas Conciliado
                                            </a>
                                        </li>
                                    </ul>
                                </div>
                                <div class="tab-content">
                                    <div class="tab-pane fade show active" id="normal" role="tabpanel" aria-labelledby="normal-tab">
                                        <div class="table-container">
                                            <table id="contasMvtoTable" class="table table-hover mb-0">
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
                                                <tfoot class="table-light">
                                                    <tr>
                                                        <td colspan="5" class="fw-bold">Saldo Total</td>
                                                        <td class="text-end fw-bold saldo-total saldo-conta">R$ 0,00</td>
                                                    </tr>
                                                </tfoot>
                                            </table>
                                        </div>
                                    </div>
                                    <div class="tab-pane fade" id="conciliado" role="tabpanel" aria-labelledby="conciliado-tab">
                                        <div class="table-container">
                                            <table id="contasConciliadoTable" class="table table-hover mb-0">
                                                <thead>
                                                    <tr>
                                                        <th>Cód.</th>
                                                        <th>Conta</th>
                                                        <th class="text-end">Saldo Anterior</th>
                                                        <th class="text-end">Entradas</th>
                                                        <th class="text-end">Saídas</th>
                                                        <th class="text-end">Saldo Conciliado</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <!-- Dados serão carregados aqui -->
                                                </tbody>
                                                <tfoot class="table-light">
                                                    <tr>
                                                        <td colspan="5" class="fw-bold">Saldo Total Conciliado</td>
                                                        <td class="text-end fw-bold saldo-total-conciliado">R$ 0,00</td>
                                                    </tr>
                                                </tfoot>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Contas a Receber e a Pagar -->
                <div class="row mt-4">
                    <div class="col-lg-6 mb-4">
                        <div class="card">
                            <div class="card-header d-flex align-items-center">
                                <span class="flex-grow-1"><i class="fas fa-file-invoice-dollar text-success me-2"></i> Contas a Receber</span>
                                <button class="btn btn-sm btn-outline-success">Ver todas</button>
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
                                        <tfoot class="table-light">
                                            <tr>
                                                <td colspan="3" class="fw-bold">Total a Receber</td>
                                                <td class="text-end fw-bold valor-receber">R$ 0,00</td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="col-lg-6 mb-4">
                        <div class="card">
                            <div class="card-header d-flex align-items-center">
                                <span class="flex-grow-1"><i class="fas fa-file-invoice text-danger me-2"></i> Contas a Pagar</span>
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
                                        <tfoot class="table-light">
                                            <tr>
                                                <td colspan="3" class="fw-bold">Total a Pagar</td>
                                                <td class="text-end fw-bold"><span class="valor-pagar">R$ 0,00</span></td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Gráficos -->
                <!-- Gráficos Principais -->
                <div class="row">
                    <div class="col-lg-8">
                        <div class="card">
                            <div class="card-header">
                                <ul class="nav nav-tabs card-header-tabs">
                                    <li class="nav-item">
                                        <a class="nav-link active" data-bs-toggle="tab" href="#fluxoReal">Fluxo de Caixa Real</a>
                                    </li>
                                    <li class="nav-item">
                                        <a class="nav-link" data-bs-toggle="tab" href="#fluxoPrevisto">Fluxo de Caixa Previsto</a>
                                    </li>
                                    <li class="nav-item">
                                        <a class="nav-link" data-bs-toggle="tab" href="#receitaDespesa">Receita vs Despesa</a>
                                    </li>
                                </ul>
                            </div>
                            <div class="card-body">
                                <div class="tab-content">
                                    <div class="tab-pane fade show active" id="fluxoReal">
                                        <div class="chart-container">
                                            <canvas id="realCashFlowChart"></canvas>
                                        </div>
                                    </div>
                                    <div class="tab-pane fade" id="fluxoPrevisto">
                                        <div class="chart-container">
                                            <canvas id="projectedCashFlowChart"></canvas>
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

                    <div class="col-lg-4">
                        <div class="card">
                            <div class="card-header">
                                <i class="fas fa-chart-pie me-2"></i> Composição das Despesas
                            </div>
                            <div class="card-body">
                                <div class="chart-container small-chart">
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
<?= $this->endSection() ?>