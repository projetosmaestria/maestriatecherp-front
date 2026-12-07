<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Fluxo de caixa realizado: só o que é exclusivo desta tela */
    .fc-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .fc-linha > .card { margin-bottom: 0; min-width: 0; }
    .fc-grafico { position: relative; height: 300px; }
    .fc-tabela td, .fc-tabela th { white-space: nowrap; }
    .fc-tabela td:first-child { white-space: normal; }
    .fc-negativo { color: var(--tn-erro); }
    .fc-composicao { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: .5rem 1rem; }
    .fc-composicao dt { font-size: .78rem; color: var(--tn-texto-2); font-weight: 600; }
    .fc-composicao dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; }
    @media (max-width: 576px) { .fc-grafico { height: 250px; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Fluxo de caixa realizado</h1>
                <small class="text-muted">O que entrou e saiu e o saldo conciliado das contas</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-fluxo-de-caixa-realizado', 'o fluxo de caixa realizado') ?>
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
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="fc_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="fc_periodo">Período</label>
                        <select id="fc_periodo" class="form-control">
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="fc_datas">
                        <label for="fc_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="fc_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="fc_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="fc_filial">Empresa</label>
                        <select id="fc_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="fc_contas">Contas (saldo)</label>
                        <select id="fc_contas" class="form-control" multiple style="width:100%"></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="fc_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="fc_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="mt-3 mb-2">
                    <span class="d-block tn-rotulo">Agrupar por</span>
                    <div class="pilulas" role="group" aria-label="Agrupar por">
                        <button type="button" class="btn btn-outline-secondary btn-sm fc-agrupar" data-agrupar="">Automático</button>
                        <button type="button" class="btn btn-outline-secondary btn-sm fc-agrupar" data-agrupar="dia">Dia</button>
                        <button type="button" class="btn btn-outline-secondary btn-sm fc-agrupar" data-agrupar="semana">Semana</button>
                        <button type="button" class="btn btn-outline-secondary btn-sm fc-agrupar" data-agrupar="mes">Mês</button>
                    </div>
                </div>
            </div>
        </div>

        <div id="fc_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="fc_painel">
            <div class="kpis mb-3" id="fc_kpis"></div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Recebido e pago <small class="text-muted" id="fc_sub_agrupar"></small></h2></div>
                <div class="card-body"><div class="fc-grafico"><canvas id="fc_grafico_fluxo" role="img" aria-label="Recebido, pago e resultado por período"></canvas></div></div>
            </div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Saldo conciliado das contas <small class="text-muted">· no fim de cada período</small></h2></div>
                <div class="card-body"><div class="fc-grafico"><canvas id="fc_grafico_saldo" role="img" aria-label="Saldo conciliado no fim de cada período"></canvas></div></div>
            </div>

            <div class="fc-linha mb-3">
                <div class="card" style="flex: 3 1 560px">
                    <div class="card-header"><h2 class="card-title">Contas <small class="text-muted">· movimento conciliado no período</small></h2></div>
                    <div class="card-body p-0"><div class="table-responsive" id="fc_contas_tabela"></div></div>
                </div>
                <div class="card" style="flex: 2 1 320px">
                    <div class="card-header"><h2 class="card-title">De onde vem e para onde vai</h2></div>
                    <div class="card-body"><dl class="fc-composicao mb-0" id="fc_composicao"></dl></div>
                </div>
            </div>

            <div class="fc-linha mb-3">
                <div class="card" style="flex: 1 1 420px">
                    <div class="card-header"><h2 class="card-title">Recebido por plano financeiro</h2></div>
                    <div class="card-body"><div class="fc-grafico"><canvas id="fc_grafico_planos_recebidos" role="img" aria-label="Planos financeiros que mais receberam"></canvas></div></div>
                </div>
                <div class="card" style="flex: 1 1 420px">
                    <div class="card-header"><h2 class="card-title">Pago por plano financeiro</h2></div>
                    <div class="card-body"><div class="fc-grafico"><canvas id="fc_grafico_planos_pagos" role="img" aria-label="Planos financeiros que mais pagaram"></canvas></div></div>
                </div>
            </div>

            <p class="text-muted small">Recebido e pago: títulos recebidos e pagos pela data do pagamento (sem os descontados, em cartório, caução, inadimplência ou agrupados) e cartões creditados, o mesmo cálculo do Fluxo de caixa e do Dashboard Financeiro. Os cheques compensados não somam de novo, porque o título pago com cheque já está no recebido ou no pago. Saldo: créditos menos débitos conciliados das contas escolhidas até a data, como em Contas movimento.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
