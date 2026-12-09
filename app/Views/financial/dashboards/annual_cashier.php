<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Financeiro > Dashboards > Dashboard Caixa Anual (725). Montado por public/dist/js/financial/dashboards/annual_cashier.js com
 * GET /dashboard_caixa/anual: o extrato conciliado das contas por plano financeiro, mês a mês (o mesmo do Dashboard Caixa).
 */
$anoAtual = (int) date('Y');
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Dashboard Caixa Anual</h1>
                <p>Entradas e saídas conciliadas nas contas, mês a mês, por plano financeiro</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-dashboard-caixa-anual', 'o Dashboard Caixa Anual') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('724.01') ?> href="<?= base_url('financial/dashboard_cashier') ?>" class="btn btn-outline-secondary"><i class="fas fa-calendar-day mr-1"></i> Visão do período</a>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="xa_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group filtro-curto">
                        <label for="xa_ano">Ano</label>
                        <select id="xa_ano" class="form-control">
                            <?php for ($ano = $anoAtual + 1; $ano >= $anoAtual - 6; $ano--) : ?>
                                <option value="<?= $ano ?>" <?= $ano === $anoAtual ? 'selected' : '' ?>><?= $ano ?></option>
                            <?php endfor ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="xa_filial">Empresa</label>
                        <select id="xa_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="xa_projeto_texto">Projeto</label>
                        <div class="input-group">
                            <input type="hidden" id="xa_projeto">
                            <input type="text" id="xa_projeto_texto" class="form-control" readonly placeholder="Todos">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="xa_buscar_projeto" aria-label="Buscar projeto"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" id="xa_limpar_projeto" aria-label="Todos os projetos"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="xa_tipo_conta">Contas</label>
                        <select id="xa_tipo_conta" class="form-control" data-segmentos>
                            <option value="B" selected>Bancárias</option>
                            <option value="" data-rotulo="Bancárias e financeiras">Bancárias e financeiras</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="xa_planos">Planos</label>
                        <select id="xa_planos" class="form-control" data-segmentos>
                            <option value="N" selected>Com valor</option>
                            <option value="S">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="xa_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="xa_limpar" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div id="xa_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="xa_painel">
            <div class="kpis mb-3" id="xa_kpis"></div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Entradas, saídas e resultado por mês</h2></div>
                <div class="card-body"><div class="dc-grafico"><canvas id="xa_grafico" role="img" aria-label="Entradas, saídas e resultado de cada mês do ano"></canvas></div></div>
            </div>

            <div class="card mb-3">
                <div class="card-header d-flex align-items-center justify-content-between flex-wrap" style="gap:.5rem">
                    <h2 class="card-title">Planos financeiros mês a mês</h2>
                    <div class="d-flex align-items-center flex-wrap" style="gap:.5rem">
                        <select id="xa_mes_celular" class="form-control form-control-sm d-md-none da-seletor-mes" aria-label="Mês mostrado no celular"></select>
                        <div class="btn-group btn-group-sm" role="group" aria-label="Níveis do plano financeiro">
                            <button type="button" class="btn btn-outline-secondary" id="xa_expandir"><i class="fas fa-plus-square mr-1"></i> Expandir todos</button>
                            <button type="button" class="btn btn-outline-secondary" id="xa_recolher"><i class="fas fa-minus-square mr-1"></i> Recolher</button>
                        </div>
                    </div>
                </div>
                <div class="card-body p-0"><div class="table-responsive" id="xa_arvore"></div></div>
            </div>

            <p class="text-muted small">
                Os lançamentos conciliados nas contas bancárias e financeiras (sem caixa e transição), pela data da conciliação — os mesmos números do Dashboard Caixa,
                do Dashboard Financeiro e de Contas movimento. Crédito é entrada e débito é saída; transferências entre contas aparecem no plano do lançamento.
                Lançamento com rateio conta pelo plano de cada rateio. Cada plano soma os planos abaixo dele. A empresa é a da conta.
            </p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
