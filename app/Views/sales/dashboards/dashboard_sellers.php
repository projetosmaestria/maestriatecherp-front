<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Obtém os dados do usuário autenticado na sessão
$userData = session()->get('user_data') ?? [];
$userId = $userData['id'] ?? null;
$userTipo = $userData['tipo'] ?? '';
$userSupervisor = $userData['supervisor'] ?? 'N';
$userDeptoId = $userData['departamento_id'] ?? null;

// Se o usuário possui supervisor == 'S', obrigatoriamente pode ver o dashboard completo
$supervisorStr = strtoupper(trim((string)$userSupervisor));
$isSupervisor = ($supervisorStr === 'S' || $userSupervisor === 1 || $userSupervisor === true);

// Validação de permissões:
// 017.83: Consegue selecionar qualquer departamento no filtro e qualquer vendedor desses departamentos
// 017.13 / 001.18: Consegue selecionar outros vendedores, mas não consegue selecionar outro departamento (apenas do departamento vinculado ao usuário logado)
$hasPermissao01783 = $isSupervisor || has_permission('017.83');
$hasPermissao01713 = has_permission('017.13') || has_permission('001.18');

// canSelectAllDepartments: verdadeiro apenas se tiver 017.83 (ou for supervisor)
$canSelectAllDepartments = $hasPermissao01783;

// canSelectOtherSellers: verdadeiro se tiver 017.83, 017.13 ou 001.18
$canSelectOtherSellers = $hasPermissao01783 || $hasPermissao01713;
?>
<script>
    // Define o contexto de permissões do usuário no frontend
    window.currentUser = {
        id: <?= json_encode($userId) ?>,
        nome: <?= json_encode($userData['nome'] ?? $userData['apelido'] ?? '') ?>,
        tipo: <?= json_encode($userTipo) ?>,
        supervisor: <?= json_encode($userSupervisor) ?>,
        isSupervisor: <?= json_encode($isSupervisor) ?>,
        departamentoId: <?= json_encode($userDeptoId) ?>,
        hasPermissao01783: <?= json_encode($hasPermissao01783) ?>,
        hasPermissao01713: <?= json_encode($hasPermissao01713) ?>,
        canSelectAllDepartments: <?= json_encode($canSelectAllDepartments) ?>,
        canSelectOtherSellers: <?= json_encode($canSelectOtherSellers) ?>,
        canViewOtherSellers: <?= json_encode($canSelectOtherSellers) ?>
    };
</script>
<style>
    :root {
        --primary-color: #375265;
        --secondary-color: #2ecc71;
        --danger-color: #e74c3c;
        --warning-color: #f39c12;
        --dark-color: #34495e;
        --light-color: #ecf0f1;
        --info-color: #1abc9c;
        --purple-color: #9b59b6;
    }

    /* Barra de filtros no mesmo cartão das telas novas (raio, borda e sombra de telas_nova.css) */
    .filter-bar {
        background-color: #fff;
        border-radius: var(--tn-raio, 12px);
        padding: 16px 18px;
        margin-bottom: 20px;
        box-shadow: var(--tn-sombra), 0 0 0 1px var(--tn-borda);
    }

    .card {
        margin-bottom: 20px;
    }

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

    .badge-fat-vendedor {
        background-color: #455a64;
        color: #ffffff;
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 4px;
        font-size: 0.85rem;
        display: inline-block;
    }

    .badge-meta-vendedor {
        background-color: #00c853;
        color: #ffffff;
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 4px;
        font-size: 0.85rem;
        display: inline-block;
    }

    .badge-nome-vendedor {
        background-color: #fff9db;
        color: #212529;
        font-weight: 700;
        padding: 4px 8px;
        border-radius: 4px;
        display: inline-block;
    }

    .chart-scroll-wrapper::-webkit-scrollbar {
        height: 5px;
    }

    .chart-scroll-wrapper::-webkit-scrollbar-track {
        background: #f1f2f6;
        border-radius: 4px;
    }

    .chart-scroll-wrapper::-webkit-scrollbar-thumb {
        background: #c5cbd5;
        border-radius: 4px;
    }

    .chart-scroll-wrapper::-webkit-scrollbar-thumb:hover {
        background: #9aa2b1;
    }

    .custom-control-legenda {
        display: inline-flex;
        align-items: center;
        min-height: 1.1rem;
        padding-left: 1.35rem;
        position: relative;
        vertical-align: middle;
    }

    .custom-control-legenda .custom-control-label {
        font-size: 0.78rem;
        line-height: 1.1rem;
        margin-bottom: 0;
        cursor: pointer;
        user-select: none;
        white-space: nowrap;
        display: inline-block;
    }

    .custom-control-legenda .custom-control-label::before,
    .custom-control-legenda .custom-control-label::after {
        top: 1px;
        left: -1.35rem;
        width: 0.95rem;
        height: 0.95rem;
        border-radius: 4px;
    }

    #chkLegendaVendedores:checked ~ .custom-control-label::before {
        background-color: #2ecc71;
        border-color: #2ecc71;
    }

    #chkConsiderarImpostos:checked ~ .custom-control-label::before,
    #chkConsiderarFrete:checked ~ .custom-control-label::before {
        background-color: #375265;
        border-color: #375265;
    }

    .btn-toggle-fat {
        color: #375265;
        border-color: #375265;
        background-color: transparent;
        transition: all 0.2s ease-in-out;
    }
    .btn-toggle-fat:hover {
        background-color: #f0f3f6;
        color: #2e4556;
        border-color: #375265;
    }
    .btn-toggle-fat.active {
        background-color: #375265 !important;
        border-color: #375265 !important;
        color: #ffffff !important;
        box-shadow: none !important;
    }
</style>

<!-- Overlay de Carregamento -->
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
                <h1 class="m-0">Dashboard Vendedores</h1>
            </div>
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item"><a href="#">Financeiro</a></li>
                    <li class="breadcrumb-item active">Dashboard Vendedores</li>
                </ol>
            </div>
        </div>
    </div>
</div>

<!-- Conteúdo Principal -->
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
                                <select class="form-control select2" id="filial" name="filiais">
                                    <option value="">Todas as filiais</option>
                                </select>
                            </div>
                            <div class="custom-control custom-checkbox mt-2">
                                <input type="checkbox" class="custom-control-input" id="chkConsiderarImpostos" checked>
                                <label class="custom-control-label font-weight-bold text-dark small" for="chkConsiderarImpostos">Considerar impostos</label>
                            </div>
                        </div>
                        <div class="col">
                            <div class="form-group mb-0">
                                <label for="departamento">Departamento</label>
                                <select class="form-control select2" id="departamento" name="departamento">
                                    <option value="">Todos os departamentos</option>
                                </select>
                            </div>
                            <div class="custom-control custom-checkbox mt-2">
                                <input type="checkbox" class="custom-control-input" id="chkConsiderarFrete" checked>
                                <label class="custom-control-label font-weight-bold text-dark small" for="chkConsiderarFrete">Considerar frete</label>
                            </div>
                        </div>
                        <div class="col">
                            <div class="form-group mb-0">
                                <label for="vendedor">Vendedor</label>
                                <select class="form-control select2" id="vendedor" name="vendedor">
                                    <option value="">Todos os vendedores</option>
                                </select>
                            </div>
                        </div>
                        <div class="col">
                            <div class="form-group has-error mb-0">
                                <label for="mes-ano">Período</label>
                                <div class="input-group">
                                    <select class="form-control" id="mes" style="width: 60%;">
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
                                    <select class="form-control" id="ano" style="width: 40%;">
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
                        <div class="col-auto align-self-start">
                            <div class="form-group mb-0 d-flex" style="gap: 5px;">
                                <div>
                                    <label for="btn-filtrar" class="d-none d-md-block">&nbsp;</label>
                                    <button class="btn btn-primary" id="btn-filtrar" style="height: var(--tn-altura, 40px);">
                                        <i class="fas fa-filter mr-1"></i> Filtrar
                                    </button>
                                </div>
                                <div>
                                    <label for="btn-limpar" class="d-none d-md-block">&nbsp;</label>
                                    <button class="btn btn-secondary" id="btn-limpar" style="height: var(--tn-altura, 40px);">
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

        <!-- Card Termômetro de Faturamento e Meta -->
        <div class="row mb-4">
            <div class="col-lg-5 col-md-7 col-12 d-flex">
                <div class="card shadow-sm border-0 w-100" style="border-radius: 12px; background: #ffffff; overflow: hidden;">
                    <div class="card-body p-4">
                        <h5 class="text-muted font-weight-bold mb-3" style="color: #7f8c8d;">Faturamento</h5>
                        
                        <div class="row align-items-center">
                            <!-- Esquerda: Faturamento Realizado, Meta e Comparativo -->
                            <div class="col-7 pr-0">
                                <h2 id="card-faturamento-total" class="font-weight-bold text-dark mb-3" style="font-size: 2.1rem; color: #1a252f;">
                                    R$ 0,00
                                </h2>
                                
                                <div class="mb-2">
                                    <span class="text-muted font-weight-bold small">META: </span>
                                    <span id="card-meta-valor" class="font-weight-bold text-dark small">R$ 0,00</span>
                                </div>
                                <?php /* Realizado pelas regras de cada meta (o mesmo do Dashboard de metas): é a base do % da meta */ ?>
                                <div class="mb-2" title="Vendas dos vendedores com meta, pelas regras de cada meta (transações, devoluções, impostos e frete), como no Dashboard de metas">
                                    <span class="text-muted font-weight-bold small">REALIZADO DA META: </span>
                                    <span id="card-meta-realizado" class="font-weight-bold text-dark small">R$ 0,00</span>
                                    <span id="card-meta-situacao" class="ml-1"></span>
                                </div>
                                
                                <div class="small">
                                    <span id="card-meta-vs-ano" class="text-success font-weight-bold">0.00%</span> 
                                    <span class="text-muted font-weight-bold">Vs. ano anterior</span>
                                </div>
                            </div>

                            <!-- Direita: Medidor Termômetro de Meta (Gauge Chart) -->
                            <div class="col-5 text-center position-relative pl-0">
                                <div style="position: relative; width: 135px; height: 100px; margin: 0 auto;">
                                    <canvas id="chartGaugeMeta" width="135" height="100"></canvas>
                                    <div style="position: absolute; bottom: 8px; left: 0; right: 0; text-align: center;">
                                        <span id="card-meta-percent" class="font-weight-bold" style="font-size: 1.3rem; color: #00c853;">0.00%</span>
                                    </div>
                                    <span style="position: absolute; top: 10px; right: 2px; font-size: 0.7rem; font-weight: 600; color: #495057;">100%</span>
                                </div>
                                <div class="mt-1" style="font-size: 0.68rem; font-weight: 700; color: #7f8c8d; letter-spacing: 0.4px; white-space: nowrap;">
                                    % ATINGIMENTO META
                                </div>
                            </div>
                        </div>

                        <!-- Gráfico de Tendência (Sparkline) no rodapé do card -->
                        <div class="mt-3 pt-2" style="position: relative; width: 100%; height: 250px">
                            <canvas id="chartSparklineTrend" style="width: 100%; height: 100%;"></canvas>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Cards Adicionais (3 em cima, 2 em baixo) -->
            <div class="col-lg-7 col-md-5 col-12 d-flex flex-column">
                <div class="row flex-grow-1 mb-3">
                    <div class="col-4 d-flex">
                        <div class="card shadow-sm border-0 w-100 p-3 d-flex flex-column justify-content-between text-center" style="border-radius: 12px; background: #ffffff;">
                            <div>
                                <h6 class="text-muted font-weight-bold mb-1" style="color: #7f8c8d; font-size: 0.82rem;">Saldo em Conta</h6>
                                <h3 id="card-saldo-total" class="font-weight-bold text-dark mb-2" style="font-size: 1.8rem; color: #1a252f;">
                                    R$ 0,00
                                </h3>
                            </div>
                            <div class="small mt-auto">
                                <div class="mb-1" style="font-size: 0.75rem;">
                                    <span id="card-saldo-vs-mes" class="font-weight-bold text-success">0.00%</span> 
                                    <span class="text-muted">Vs. mês anterior</span>
                                </div>
                                <div style="font-size: 0.75rem;">
                                    <span id="card-saldo-vs-ano" class="font-weight-bold text-success">0.00%</span> 
                                    <span class="text-muted">Vs. ano anterior</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-4 d-flex">
                        <div class="card shadow-sm border-0 w-100 p-3 d-flex flex-column justify-content-between text-center" style="border-radius: 12px; background: #ffffff;">
                            <div>
                                <h6 class="text-muted font-weight-bold mb-1" style="color: #7f8c8d; font-size: 0.82rem;">Clientes Atendidos</h6>
                                <h3 id="card-clientes-total" class="font-weight-bold text-dark mb-2" style="font-size: 1.8rem; color: #1a252f;">
                                    0
                                </h3>
                            </div>
                            <div class="small mt-auto">
                                <div class="mb-1" style="font-size: 0.75rem;">
                                    <span id="card-clientes-vs-mes" class="font-weight-bold text-success">0.00%</span> 
                                    <span class="text-muted">Vs. mês anterior</span>
                                </div>
                                <div style="font-size: 0.75rem;">
                                    <span id="card-clientes-vs-ano" class="font-weight-bold text-success">0.00%</span> 
                                    <span class="text-muted">Vs. ano anterior</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-4 d-flex">
                        <div class="card shadow-sm border-0 w-100 p-3 d-flex flex-column justify-content-between text-center" style="border-radius: 12px; background: #ffffff;">
                            <div>
                                <h6 class="text-muted font-weight-bold mb-1" style="color: #7f8c8d; font-size: 0.82rem;">% Carteira</h6>
                                <h3 id="card-carteira-total" class="font-weight-bold text-dark mb-2" style="font-size: 1.8rem; color: #1a252f;">
                                    0.00%
                                </h3>
                            </div>
                            <div class="small mt-auto">
                                <div class="mb-1" style="font-size: 0.75rem;">
                                    <span id="card-carteira-vs-mes" class="font-weight-bold text-success">0.00%</span> 
                                    <span class="text-muted">Vs. mês anterior</span>
                                </div>
                                <div style="font-size: 0.75rem;">
                                    <span id="card-carteira-vs-ano" class="font-weight-bold text-success">0.00%</span> 
                                    <span class="text-muted">Vs. ano anterior</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="row flex-grow-1">
                    <div class="col-6 d-flex">
                        <div class="card shadow-sm border-0 w-100 p-3" style="border-radius: 12px; background: #ffffff;">
                            <div class="d-flex justify-content-between align-items-center mb-2">
                                <span class="font-weight-bold text-dark" style="font-size: 0.85rem;" id="titleFatDeptoFilial">
                                    <i class="fas fa-building text-primary mr-1" id="iconFatDeptoFilial"></i> 
                                    <span id="textFatDeptoFilial">Faturamento por Departamento</span>
                                </span>
                                <div class="btn-group btn-group-sm" role="group" aria-label="Alternar visão" id="groupToggleFatDeptoFilial">
                                    <button type="button" class="btn btn-outline-primary active btn-toggle-fat py-0 px-2 font-weight-bold" id="btnFatDepto" data-view="depto" style="font-size: 0.73rem; height: 24px; line-height: 22px;">
                                        Depto
                                    </button>
                                    <button type="button" class="btn btn-outline-primary btn-toggle-fat py-0 px-2 font-weight-bold" id="btnFatFilial" data-view="filial" style="font-size: 0.73rem; height: 24px; line-height: 22px;">
                                        Filial
                                    </button>
                                </div>
                            </div>
                            <div class="chart-scroll-wrapper" style="position: relative; height: 230px; width: 100%; overflow-x: auto; overflow-y: hidden;">
                                <div id="wrapperFatDepartamento" style="height: 100%; min-width: 100%;">
                                    <canvas id="chartFatDepartamento"></canvas>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-6 d-flex">
                        <div class="card shadow-sm border-0 w-100 p-3" style="border-radius: 12px; background: #ffffff;">
                            <div class="d-flex flex-wrap justify-content-between align-items-center mb-2" style="gap: 4px 8px;">
                                <span class="font-weight-bold text-dark" style="font-size: 0.85rem;">
                                    <i class="fas fa-user-tie text-success mr-1"></i> Faturamento por Vendedor
                                </span>
                                <div class="custom-control custom-checkbox custom-control-legenda">
                                    <input type="checkbox" class="custom-control-input" id="chkLegendaVendedores">
                                    <label class="custom-control-label text-muted font-weight-bold" for="chkLegendaVendedores">
                                        Ativar Legenda
                                    </label>
                                </div>
                            </div>
                            <div class="chart-scroll-wrapper" style="position: relative; height: 230px; width: 100%; overflow-x: auto; overflow-y: hidden;">
                                <div id="wrapperFatVendedor" style="height: 100%; min-width: 100%;">
                                    <canvas id="chartFatVendedor"></canvas>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <!-- Cards de Indicadores Secundários -->
        <div class="row mb-3">
            <div class="col d-flex">
                <div class="card shadow-sm border-0 w-100 p-2 text-center" style="border-radius: 12px; background: #ffffff;">
                    <h6 class="text-muted font-weight-bold mb-1" style="font-size: 0.75rem;">Dias do Mês</h6>
                    <h4 class="font-weight-bold text-dark mb-0" style="font-size: 1.2rem;" id="card-dias-mes">-</h4>
                </div>
            </div>
            <div class="col d-flex">
                <div class="card shadow-sm border-0 w-100 p-2 text-center" style="border-radius: 12px; background: #ffffff;">
                    <h6 class="text-muted font-weight-bold mb-1" style="font-size: 0.75rem;">Dias Trabalhados</h6>
                    <h4 class="font-weight-bold text-dark mb-0" style="font-size: 1.2rem;" id="card-dias-trabalhados">-</h4>
                </div>
            </div>
            <div class="col d-flex">
                <div class="card shadow-sm border-0 w-100 p-2 text-center" style="border-radius: 12px; background: #ffffff;">
                    <h6 class="text-muted font-weight-bold mb-1" style="font-size: 0.75rem;">Dias Úteis</h6>
                    <h4 class="font-weight-bold text-dark mb-0" style="font-size: 1.2rem;" id="card-dias-uteis">-</h4>
                </div>
            </div>
            <div class="col d-flex">
                <div class="card shadow-sm border-0 w-100 p-2 text-center" style="border-radius: 12px; background: #ffffff;">
                    <h6 class="text-muted font-weight-bold mb-1" style="font-size: 0.75rem;">Dias Restantes</h6>
                    <h4 class="font-weight-bold text-dark mb-0" style="font-size: 1.2rem;" id="card-dias-restantes">-</h4>
                </div>
            </div>
            <div class="col d-flex">
                <div class="card shadow-sm border-0 w-100 p-2 text-center" style="border-radius: 12px; background: #ffffff;">
                    <h6 class="text-muted font-weight-bold mb-1" style="font-size: 0.75rem;">Média por Dia</h6>
                    <h4 class="font-weight-bold text-dark mb-0" style="font-size: 1.2rem;" id="card-media-dia">-</h4>
                </div>
            </div>
            <div class="col d-flex">
                <div class="card shadow-sm border-0 w-100 p-2 text-center" style="border-radius: 12px; background: #ffffff;">
                    <h6 class="text-muted font-weight-bold mb-1" style="font-size: 0.75rem;">Valor Estimado</h6>
                    <h4 class="font-weight-bold text-dark mb-0" style="font-size: 1.2rem;" id="card-valor-estimado">-</h4>
                </div>
            </div>
        </div>

        <div class="row mb-4">
            <div class="col d-flex">
                <div class="card shadow-sm border-0 w-100 p-2 text-center" style="border-radius: 12px; background: #ffffff;">
                    <h6 class="text-muted font-weight-bold mb-1" style="font-size: 0.75rem;">Pedidos</h6>
                    <h4 class="font-weight-bold text-dark mb-0" style="font-size: 1.2rem;" id="card-pedidos">-</h4>
                </div>
            </div>
            <div class="col d-flex">
                <div class="card shadow-sm border-0 w-100 p-2 text-center" style="border-radius: 12px; background: #ffffff;">
                    <h6 class="text-muted font-weight-bold mb-1" style="font-size: 0.75rem;">Total de Pedidos</h6>
                    <h4 class="font-weight-bold text-dark mb-0" style="font-size: 1.2rem;" id="card-total-pedidos">-</h4>
                </div>
            </div>
            <div class="col d-flex">
                <div class="card shadow-sm border-0 w-100 p-2 text-center" style="border-radius: 12px; background: #ffffff;">
                    <h6 class="text-muted font-weight-bold mb-1" style="font-size: 0.75rem;">Ticket Médio</h6>
                    <h4 class="font-weight-bold text-dark mb-0" style="font-size: 1.2rem;" id="card-ticket-medio">-</h4>
                </div>
            </div>
            <div class="col d-flex">
                <div class="card shadow-sm border-0 w-100 p-2 text-center" style="border-radius: 12px; background: #ffffff;">
                    <h6 class="text-muted font-weight-bold mb-1" style="font-size: 0.75rem;">Produtos Vendidos</h6>
                    <h4 class="font-weight-bold text-dark mb-0" style="font-size: 1.2rem;" id="card-produtos-vendidos">-</h4>
                </div>
            </div>
            <div class="col d-flex">
                <div class="card shadow-sm border-0 w-100 p-2 text-center" style="border-radius: 12px; background: #ffffff;">
                    <h6 class="text-muted font-weight-bold mb-1" style="font-size: 0.75rem;">Positivação</h6>
                    <h4 class="font-weight-bold text-dark mb-0" style="font-size: 1.2rem;" id="card-positivacao">-</h4>
                </div>
            </div>
        </div>

        <!-- Gráfico Mês a Mês: Faturamento vs. Meta (Realizado, Teto da Meta e Faltante) -->
        <div class="row mb-4">
            <div class="col-12">
                <div class="card shadow-sm border-0">
                    <div class="card-header bg-white font-weight-bold d-flex justify-content-between align-items-center">
                        <span class="text-dark font-weight-bold">
                            <i class="fas fa-chart-bar text-success mr-2"></i> Evolução Mensal: Realizado da Meta vs. Teto da Meta e Faturamento
                        </span>
                    </div>
                    <div class="card-body p-3">
                        <div style="position: relative; height: 360px; width: 100%;">
                            <canvas id="chartEvolucaoMensal"></canvas>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Card Curva ABC de Faturamento por Cliente -->
        <div class="row mb-4">
            <div class="col-12">
                <div class="card shadow-sm border-0" style="border-radius: 12px; background: #ffffff;">
                    <div class="card-header bg-white font-weight-bold py-3">
                        <span class="text-dark font-weight-bold" style="font-size: 1.1rem;">
                            <i class="fas fa-list-ol text-primary mr-2"></i> Curva ABC de Faturamento por Cliente
                        </span>
                    </div>
                    <div class="card-body p-3">
                        <div class="table-responsive">
                            <table id="table-curva-abc" class="table table-hover table-striped border-0 w-100">
                                <thead>
                                    <tr class="bg-light">
                                        <th class="text-center" style="width: 70px;">Rank</th>
                                        <th style="width: 100px;">Código</th>
                                        <th>Cliente</th>
                                        <th class="th-abc-vendedor" style="min-width: 150px;">Vendedor</th>
                                        <th class="text-right" style="width: 180px;">Faturamento</th>
                                        <th class="text-right" style="width: 110px;">%</th>
                                        <th class="text-center" style="width: 90px;">ABC</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <!-- Preenchido dinamicamente via JavaScript -->
                                </tbody>
                                <tfoot>
                                    <tr class="bg-light font-weight-bold" style="border-top: 2px solid #dee2e6;">
                                        <td colspan="4" class="text-right text-dark font-weight-bold" id="td-abc-total-label">Total:</td>
                                        <td class="text-right text-dark font-weight-bold" id="total-abc-faturamento">R$ 0,00</td>
                                        <td class="text-right text-dark font-weight-bold" id="total-abc-porcentagem">0,00%</td>
                                        <td></td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                        <div class="d-flex justify-content-between align-items-center mt-3 px-2 flex-wrap">
                            <div class="small text-muted mb-2 mb-md-0" id="info-paginacao-abc">
                                Mostrando 0 a 0 de 0 registros
                            </div>
                            <div class="d-flex align-items-center flex-wrap">
                                <div class="d-flex align-items-center mr-3 mb-2 mb-md-0">
                                    <label for="select-abc-limit" class="mb-0 mr-2 small text-muted font-weight-bold">Exibir por página:</label>
                                    <select id="select-abc-limit" class="custom-select custom-select-sm" style="width: auto;">
                                        <option value="15" selected>15</option>
                                        <option value="20">20</option>
                                        <option value="50">50</option>
                                        <option value="100">100</option>
                                    </select>
                                </div>
                                <nav aria-label="Navegação da Curva ABC" class="mb-2 mb-md-0">
                                    <ul class="pagination pagination-sm mb-0" id="paginacao-abc">
                                        <!-- Links de paginação via JavaScript -->
                                    </ul>
                                </nav>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Card Desempenho dos Vendedores (Exibido apenas quando Todos os Vendedores estiver selecionado) -->
        <div class="row mb-4" id="row-tabela-vendedores" style="display: none;">
            <div class="col-12">
                <div class="card shadow-sm border-0" style="border-radius: 12px; background: #ffffff;">
                    <div class="card-header bg-white font-weight-bold py-3">
                        <span class="text-dark font-weight-bold" style="font-size: 1.1rem;">
                            <i class="fas fa-users text-primary mr-2"></i> Desempenho por Vendedor
                        </span>
                    </div>
                    <div class="card-body p-3">
                        <div class="table-responsive">
                            <table id="table-desempenho-vendedores" class="table table-hover border-0 w-100 mb-0">
                                <thead>
                                    <tr class="bg-light">
                                        <th style="min-width: 160px;">Vendedor</th>
                                        <th class="text-right" style="min-width: 140px;">Faturamento</th>
                                        <th class="text-right" style="min-width: 140px;">Meta</th>
                                        <th class="text-right" style="min-width: 140px;" title="Vendas pelas regras da meta, como no Dashboard de metas">Realizado da meta</th>
                                        <th class="text-center" style="min-width: 140px;">% atingido</th>
                                        <th class="text-right" style="min-width: 130px;">Saldo Vendedor</th>
                                        <th class="text-center" style="min-width: 90px;">Vendas</th>
                                        <th class="text-right" style="min-width: 130px;">Ticket Médio</th>
                                        <th class="text-center" style="min-width: 90px;">Clientes</th>
                                        <th class="text-center" style="min-width: 110px;">Prod. Vendidos</th>
                                        <th class="text-center" style="min-width: 100px;">Positivação</th>
                                        <th class="text-right" style="min-width: 130px;">Média por dia</th>
                                        <th class="text-right" style="min-width: 140px;">Valor Estimado</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <!-- Preenchido dinamicamente via JavaScript -->
                                </tbody>
                                <tfoot>
                                    <!-- Linha do Total Geral preenchida via JavaScript -->
                                </tfoot>
                            </table>
                        </div>
                        <div class="d-flex justify-content-between align-items-center mt-3 px-2 flex-wrap">
                            <div class="small text-muted mb-2 mb-md-0" id="info-paginacao-vendedores">
                                Mostrando 0 a 0 de 0 registros
                            </div>
                            <div class="d-flex align-items-center flex-wrap">
                                <div class="d-flex align-items-center mr-3 mb-2 mb-md-0">
                                    <label for="select-vendedores-limit" class="mb-0 mr-2 small text-muted font-weight-bold">Exibir por página:</label>
                                    <select id="select-vendedores-limit" class="custom-select custom-select-sm" style="width: auto;">
                                        <option value="15" selected>15</option>
                                        <option value="20">20</option>
                                        <option value="50">50</option>
                                        <option value="100">100</option>
                                    </select>
                                </div>
                                <nav aria-label="Navegação da Tabela de Vendedores" class="mb-2 mb-md-0">
                                    <ul class="pagination pagination-sm mb-0" id="paginacao-vendedores">
                                        <!-- Links de paginação via JavaScript -->
                                    </ul>
                                </nav>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

    </div>
</div>
<?= $this->endSection() ?>
