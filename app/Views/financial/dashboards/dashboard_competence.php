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
        align-items: flex-end;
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
    }
    
    .contas-header {
        padding: 15px 20px;
        border-bottom: 1px solid #e9ecef;
        font-weight: 600;
        font-size: 1.2rem;
        background-color: white;
    }
    
    .contas-body {
        padding: 0;
    }
    
    .table-contas {
        width: 100%;
        border-collapse: collapse;
        margin: 0;
        font-family: inherit;
    }
    
    .table-contas thead th {
        background-color: #f8f9fa;
        padding: 12px 16px;
        text-align: left;
        font-weight: 600;
        color: #495057;
        border-bottom: 1px solid #e9ecef;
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
        font-family: 'Courier New', monospace;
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
    
    .nivel-1 { padding-left: 16px; }
    .nivel-2 { padding-left: 40px; }
    .nivel-3 { padding-left: 64px; }
    
    .conta-codigo {
        font-family: 'Courier New', monospace;
        margin-right: 8px;
        color: #6c757d;
        font-weight: 500;
    }
    
    .table-contas tbody tr:hover {
        background-color: #f8f9fa;
    }
</style>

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
    <div class="alert alert-warning alert-dismissible fade show" role="alert">
    <i class="fas fa-tools me-2"></i>
    <strong>Atenção!</strong> Esta tela está em manutenção. Algumas funcionalidades podem estar temporariamente indisponíveis.
</div>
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
                        </div>
                        <div class="col">
                            <div class="form-group mb-0">
                                <label for="projeto">Projeto</label>
                                <select class="form-control" id="projeto" name="projetos">
                                    <option value="">Todos os Projetos</option>
                                </select>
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

        <!-- Tabela de Contas -->
        <div class="row">
            <div class="col-12">
                <div class="contas-card">
                    <div class="contas-header">
                        Contas
                    </div>
                    <div class="contas-body">
                        <table class="table-contas">
                            <thead>
                                <tr>
                                    <th style="width: 50%">Conta</th>
                                    <th style="width: 25%">Valor R$</th>
                                    <th style="width: 15%">Receita/Despesa</th>
                                </tr>
                            </thead>
                            <tbody>
                                <!-- Conta Titular 01 -->
                                <tr class="conta-titular">
                                    <td>
                                        <div class="conta-nome nivel-1">
                                            <span class="toggle-btn" onclick="toggleContas('operacionais-01', this)">+</span>
                                            <span class="conta-codigo">01</span>
                                            <span>Receitas Operacionais</span>
                                        </div>
                                    </td>
                                    <td class="valor-conta">R$ 15.000,00</td>
                                    <td><span class="badge badge-success badge-tipo">C</span></td>
                                </tr>
                                <!-- Contas Operacionais da Titular 01 -->
                                <tr id="operacionais-01" class="hidden-row">
                                    <td colspan="3" style="padding: 0; border-bottom: 1px solid #e9ecef;">
                                        <table style="width: 100%">
                                            <!-- Conta Operacional 01.01 -->
                                            <tr class="conta-operacional">
                                                <td style="width: 60%;">
                                                    <div class="conta-nome nivel-2">
                                                        <span class="toggle-btn" onclick="toggleContas('suboperacionais-01-01', this)">+</span>
                                                        <span class="conta-codigo">01.01</span>
                                                        <span>Vendas de Produtos</span>
                                                    </div>
                                                </td>
                                                <td style="width: 25%;" class="valor-conta">R$ 12.000,00</td>
                                                <td style="width: 15%;"><span class="badge badge-success badge-tipo">C</span></td>
                                            </tr>
                                            <!-- Contas Suboperacionais da 01.01 -->
                                            <tr id="suboperacionais-01-01" class="hidden-row">
                                                <td colspan="3" style="padding: 0;">
                                                    <table style="width: 100%">
                                                        <tr class="conta-suboperacional">
                                                            <td style="width: 60%;">
                                                                <div class="conta-nome nivel-3">
                                                                    <span class="conta-codigo">01.01.001</span>
                                                                    <span>Venda de Produto A</span>
                                                                </div>
                                                            </td>
                                                            <td style="width: 25%;" class="valor-conta">R$ 7.000,00</td>
                                                            <td style="width: 15%;"><span class="badge badge-success badge-tipo">C</span></td>
                                                        </tr>
                                                        <tr class="conta-suboperacional">
                                                            <td>
                                                                <div class="conta-nome nivel-3">
                                                                    <span class="conta-codigo">01.01.002</span>
                                                                    <span>Venda de Produto B</span>
                                                                </div>
                                                            </td>
                                                            <td class="valor-conta">R$ 5.000,00</td>
                                                            <td><span class="badge badge-success badge-tipo">C</span></td>
                                                        </tr>
                                                    </table>
                                                </td>
                                            </tr>
                                            <!-- Conta Operacional 01.02 -->
                                            <tr class="conta-operacional">
                                                <td>
                                                    <div class="conta-nome nivel-2">
                                                        <span class="conta-codigo">01.02</span>
                                                        <span>Serviços Prestados</span>
                                                    </div>
                                                </td>
                                                <td class="valor-conta">R$ 3.000,00</td>
                                                <td><span class="badge badge-success badge-tipo">C</span></td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>

                                <!-- Conta Titular 02 -->
                                <tr class="conta-titular">
                                    <td>
                                        <div class="conta-nome nivel-1">
                                            <span class="toggle-btn" onclick="toggleContas('operacionais-02', this)">+</span>
                                            <span class="conta-codigo">02</span>
                                            <span>Despesas Operacionais</span>
                                        </div>
                                    </td>
                                    <td class="valor-conta">R$ 8.500,00</td>
                                    <td><span class="badge badge-danger badge-tipo">D</span></td>
                                </tr>
                                <!-- Contas Operacionais da Titular 02 -->
                                <tr id="operacionais-02" class="hidden-row">
                                    <td colspan="3" style="padding: 0; border-bottom: 1px solid #e9ecef;">
                                        <table style="width: 100%">
                                            <!-- Conta Operacional 02.01 -->
                                            <tr class="conta-operacional">
                                                <td style="width: 60%;">
                                                    <div class="conta-nome nivel-2">
                                                        <span class="toggle-btn" onclick="toggleContas('suboperacionais-02-01', this)">+</span>
                                                        <span class="conta-codigo">02.01</span>
                                                        <span>Despesas com Pessoal</span>
                                                    </div>
                                                </td>
                                                <td style="width: 25%;" class="valor-conta">R$ 5.000,00</td>
                                                <td style="width: 15%;"><span class="badge badge-danger badge-tipo">D</span></td>
                                            </tr>
                                            <!-- Contas Suboperacionais da 02.01 -->
                                            <tr id="suboperacionais-02-01" class="hidden-row">
                                                <td colspan="3" style="padding: 0;">
                                                    <table style="width: 100%">
                                                        <tr class="conta-suboperacional">
                                                            <td style="width: 60%;">
                                                                <div class="conta-nome nivel-3">
                                                                    <span class="conta-codigo">02.01.001</span>
                                                                    <span>Salários</span>
                                                                </div>
                                                            </td>
                                                            <td style="width: 25%;" class="valor-conta">R$ 3.500,00</td>
                                                            <td style="width: 15%;"><span class="badge badge-danger badge-tipo">D</span></td>
                                                        </tr>
                                                        <tr class="conta-suboperacional">
                                                            <td>
                                                                <div class="conta-nome nivel-3">
                                                                    <span class="conta-codigo">02.01.002</span>
                                                                    <span>Benefícios</span>
                                                                </div>
                                                            </td>
                                                            <td class="valor-conta">R$ 1.500,00</td>
                                                            <td><span class="badge badge-danger badge-tipo">D</span></td>
                                                        </tr>
                                                    </table>
                                                </td>
                                            </tr>
                                            <!-- Conta Operacional 02.02 -->
                                            <tr class="conta-operacional">
                                                <td>
                                                    <div class="conta-nome nivel-2">
                                                        <span class="conta-codigo">02.02</span>
                                                        <span>Despesas Administrativas</span>
                                                    </div>
                                                </td>
                                                <td class="valor-conta">R$ 3.500,00</td>
                                                <td><span class="badge badge-danger badge-tipo">D</span></td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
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
</script>

<?= $this->endSection() ?>