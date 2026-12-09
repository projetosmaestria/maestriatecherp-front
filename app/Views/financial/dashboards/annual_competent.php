<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Financeiro > Dashboards > Dashboard Competência Anual (723). Montado por public/dist/js/financial/dashboards/annual_competent.js
 * com GET /dashboard_competence/anual, o mesmo cálculo do Dashboard Competência e do DRE Gerencial, mês a mês.
 */
$anoAtual = (int) date('Y');
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Dashboard Competência Anual</h1>
                <p>Receitas, despesas e resultado de cada mês do ano por plano financeiro</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-dashboard-competencia-anual', 'o Dashboard Competência Anual') ?>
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
                <a <?= bloqueio_permissao('722.01') ?> href="<?= base_url('financial/dashboard_competence') ?>" class="btn btn-outline-secondary"><i class="fas fa-calendar-day mr-1"></i> Visão do mês</a>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="ca_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group filtro-curto">
                        <label for="ca_ano">Ano</label>
                        <select id="ca_ano" class="form-control">
                            <?php for ($ano = $anoAtual + 1; $ano >= $anoAtual - 6; $ano--) : ?>
                                <option value="<?= $ano ?>" <?= $ano === $anoAtual ? 'selected' : '' ?>><?= $ano ?></option>
                            <?php endfor ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="ca_filial">Empresa</label>
                        <select id="ca_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="ca_projeto_texto">Projeto</label>
                        <div class="input-group">
                            <input type="hidden" id="ca_projeto">
                            <input type="text" id="ca_projeto_texto" class="form-control" readonly placeholder="Todos">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="ca_buscar_projeto" aria-label="Buscar projeto"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" id="ca_limpar_projeto" aria-label="Todos os projetos"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="ca_regime">Considerar</label>
                        <select id="ca_regime" class="form-control" data-segmentos>
                            <option value="N" selected>Competência</option>
                            <option value="S" data-rotulo="Pagamento">Data do pagamento</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="ca_planos">Planos</label>
                        <select id="ca_planos" class="form-control" data-segmentos>
                            <option value="N" selected>Com valor</option>
                            <option value="S">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="ca_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="ca_limpar" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div id="ca_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="ca_painel">
            <div class="kpis mb-3" id="ca_kpis"></div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Receitas, despesas e resultado por mês</h2></div>
                <div class="card-body"><div class="dc-grafico"><canvas id="ca_grafico" role="img" aria-label="Receitas, despesas e resultado de cada mês do ano"></canvas></div></div>
            </div>

            <div class="card mb-3">
                <div class="card-header d-flex align-items-center justify-content-between flex-wrap" style="gap:.5rem">
                    <h2 class="card-title">Planos financeiros mês a mês</h2>
                    <div class="d-flex align-items-center flex-wrap" style="gap:.5rem">
                        <select id="ca_mes_celular" class="form-control form-control-sm d-md-none da-seletor-mes" aria-label="Mês mostrado no celular"></select>
                        <div class="btn-group btn-group-sm" role="group" aria-label="Níveis do plano financeiro">
                            <button type="button" class="btn btn-outline-secondary" id="ca_expandir"><i class="fas fa-plus-square mr-1"></i> Expandir todos</button>
                            <button type="button" class="btn btn-outline-secondary" id="ca_recolher"><i class="fas fa-minus-square mr-1"></i> Recolher</button>
                        </div>
                    </div>
                </div>
                <div class="card-body p-0"><div class="table-responsive" id="ca_arvore"></div></div>
            </div>

            <p class="text-muted small">
                O mesmo cálculo do Dashboard Competência e do DRE Gerencial, mês a mês: títulos a receber (receitas) e a pagar (despesas) pela competência do título
                ou, em "Data do pagamento", pelo valor pago em cada mês. Título com rateio conta pelo plano de cada rateio. Cancelamentos e devoluções abatem a receita.
                Cada plano soma os planos abaixo dele.
            </p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
