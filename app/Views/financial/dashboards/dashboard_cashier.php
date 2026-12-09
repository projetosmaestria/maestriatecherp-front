<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Financeiro > Dashboards > Dashboard Caixa (724). Montado por public/dist/js/financial/dashboards/dashboard_cashier.js com
 * GET /dashboard_caixa: o extrato conciliado das contas por plano financeiro no período (as mesmas entradas e saídas do
 * Dashboard Financeiro e de Contas movimento).
 */
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Dashboard Caixa</h1>
                <p>Entradas e saídas conciliadas nas contas, por plano financeiro</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-dashboard-caixa', 'o Dashboard Caixa') ?>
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
                <a <?= bloqueio_permissao('725.01') ?> href="<?= base_url('financial/annual_cashier') ?>" class="btn btn-outline-secondary"><i class="fas fa-calendar-alt mr-1"></i> Visão anual</a>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="xc_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="xc_periodo">Período</label>
                        <select id="xc_periodo" class="form-control">
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="xc_datas">
                        <label for="xc_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="xc_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="xc_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="xc_filial">Empresa</label>
                        <select id="xc_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="xc_projeto_texto">Projeto</label>
                        <div class="input-group">
                            <input type="hidden" id="xc_projeto">
                            <input type="text" id="xc_projeto_texto" class="form-control" readonly placeholder="Todos">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="xc_buscar_projeto" aria-label="Buscar projeto"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" id="xc_limpar_projeto" aria-label="Todos os projetos"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="xc_tipo_conta">Contas</label>
                        <select id="xc_tipo_conta" class="form-control" data-segmentos>
                            <option value="B" selected>Bancárias</option>
                            <option value="" data-rotulo="Bancárias e financeiras">Bancárias e financeiras</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="xc_planos">Planos</label>
                        <select id="xc_planos" class="form-control" data-segmentos>
                            <option value="N" selected>Com valor</option>
                            <option value="S">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="xc_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="xc_limpar" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div id="xc_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="xc_painel">
            <div class="kpis mb-3" id="xc_kpis"></div>

            <div class="dc-linha mb-3">
                <div class="card" style="flex: 3 1 560px">
                    <div class="card-header d-flex align-items-center justify-content-between flex-wrap" style="gap:.5rem">
                        <h2 class="card-title">Planos financeiros</h2>
                        <div class="btn-group btn-group-sm" role="group" aria-label="Níveis do plano financeiro">
                            <button type="button" class="btn btn-outline-secondary" id="xc_expandir"><i class="fas fa-plus-square mr-1"></i> Expandir todos</button>
                            <button type="button" class="btn btn-outline-secondary" id="xc_recolher"><i class="fas fa-minus-square mr-1"></i> Recolher</button>
                        </div>
                    </div>
                    <div class="card-body p-0"><div class="table-responsive" id="xc_arvore"></div></div>
                </div>
                <div class="card" style="flex: 2 1 340px">
                    <div class="card-header"><h2 class="card-title">Maiores saídas</h2></div>
                    <div class="card-body"><div class="dc-grafico"><canvas id="xc_grafico_saidas" role="img" aria-label="Planos financeiros com as maiores saídas do período"></canvas></div></div>
                </div>
            </div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Contas</h2></div>
                <div class="card-body p-0">
                    <div id="xc_aviso_projeto" class="alert alert-info m-3 d-none">O quadro de contas mostra todo o movimento das contas: o filtro de projeto vale só para os planos financeiros acima.</div>
                    <div class="table-responsive" id="xc_contas"></div>
                </div>
            </div>

            <p class="text-muted small">
                Os lançamentos conciliados nas contas bancárias e financeiras (sem caixa e transição), pela data da conciliação — as mesmas entradas e saídas do
                Dashboard Financeiro e de Contas movimento. Crédito é entrada e débito é saída; transferências entre contas aparecem no plano do lançamento.
                Lançamento com rateio conta pelo plano de cada rateio. Cada plano soma os planos abaixo dele. A empresa é a da conta.
            </p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
