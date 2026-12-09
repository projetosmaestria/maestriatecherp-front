<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Financeiro > Dashboards > Dashboard Financeiro (720). Montado por public/dist/js/financial/dashboards/dashboard_financial.js
 * com GET /painel_financeiro, que usa os mesmos cálculos de Contas movimento e do Fluxo de caixa. Uma única tela,
 * também no celular.
 */
?>

<style>
    /* Dashboard Financeiro: só o que é exclusivo desta tela */
    .df-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .df-linha > .card { margin-bottom: 0; min-width: 0; }
    .df-grafico { position: relative; height: 300px; }
    .df-tabela td, .df-tabela th { white-space: nowrap; vertical-align: middle; }
    .df-tabela td:first-child { white-space: normal; }
    .df-negativo { color: var(--tn-erro); }
    .df-grupo { font-size: .78rem; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: var(--tn-texto-2); margin: 0 0 .4rem; }
    .df-lista { max-height: 420px; overflow-y: auto; }
    .df-rodape-lista { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .25rem 1rem; font-size: .85rem; }
    @media (max-width: 576px) { .df-grafico { height: 250px; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Dashboard Financeiro</h1>
                <p>Saldo das contas, o que entrou e saiu e o que falta receber e pagar</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-dashboard-financeiro', 'o Dashboard Financeiro') ?>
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
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="df_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="df_periodo">Período</label>
                        <select id="df_periodo" class="form-control">
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="proximo_mes">Próximo mês</option>
                            <option value="30dias">Próximos 30 dias</option>
                            <option value="ano">Este ano</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="df_datas">
                        <label for="df_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="df_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="df_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="df_filial">Empresa</label>
                        <select id="df_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="df_projeto_texto">Projeto</label>
                        <div class="input-group">
                            <input type="hidden" id="df_projeto">
                            <input type="text" id="df_projeto_texto" class="form-control" readonly placeholder="Todos">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="df_buscar_projeto" aria-label="Buscar projeto"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" id="df_limpar_projeto" aria-label="Todos os projetos"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="df_tipo_conta">Contas</label>
                        <select id="df_tipo_conta" class="form-control" data-segmentos>
                            <option value="B" selected>Bancárias</option>
                            <option value="" data-rotulo="Bancárias e financeiras">Bancárias e financeiras</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="df_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="df_limpar" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div id="df_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="df_painel">
            <h2 class="df-grupo">Realizado no período</h2>
            <div class="kpis mb-3" id="df_kpis_realizado"></div>
            <h2 class="df-grupo" id="df_titulo_previsto">Previsto</h2>
            <div class="kpis mb-3" id="df_kpis_previsto"></div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Recebido e pago <small class="text-muted" id="df_sub_grafico"></small></h2></div>
                <div class="card-body"><div class="df-grafico"><canvas id="df_grafico_fluxo" role="img" aria-label="Recebido e pago no período e o que está previsto receber e pagar"></canvas></div></div>
            </div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Contas <small class="text-muted">· movimento conciliado no período, como em Contas movimento</small></h2></div>
                <div class="card-body p-0"><div class="table-responsive" id="df_contas"></div></div>
            </div>

            <div class="df-linha mb-3">
                <div class="card" style="flex: 1 1 420px">
                    <div class="card-header d-flex align-items-center justify-content-between flex-wrap" style="gap:.5rem">
                        <h2 class="card-title">A receber</h2>
                        <a <?= bloqueio_permissao('102.01') ?> href="<?= base_url('financial/receipts') ?>" class="btn btn-sm btn-outline-secondary" id="df_abrir_receber"><i class="fas fa-external-link-alt mr-1"></i> Recebimentos</a>
                    </div>
                    <div class="card-body p-0"><div class="table-responsive df-lista" id="df_lista_receber"></div></div>
                    <div class="card-footer df-rodape-lista" id="df_rodape_receber"></div>
                </div>
                <div class="card" style="flex: 1 1 420px">
                    <div class="card-header d-flex align-items-center justify-content-between flex-wrap" style="gap:.5rem">
                        <h2 class="card-title">A pagar</h2>
                        <a <?= bloqueio_permissao('115.01') ?> href="<?= base_url('financial/payments') ?>" class="btn btn-sm btn-outline-secondary" id="df_abrir_pagar"><i class="fas fa-external-link-alt mr-1"></i> Pagamentos</a>
                    </div>
                    <div class="card-body p-0"><div class="table-responsive df-lista" id="df_lista_pagar"></div></div>
                    <div class="card-footer df-rodape-lista" id="df_rodape_pagar"></div>
                </div>
            </div>

            <div class="df-linha mb-3">
                <div class="card" style="flex: 1 1 420px">
                    <div class="card-header"><h2 class="card-title">Recebido por plano financeiro</h2></div>
                    <div class="card-body"><div class="df-grafico"><canvas id="df_grafico_planos_recebidos" role="img" aria-label="Planos financeiros que mais receberam no período"></canvas></div></div>
                </div>
                <div class="card" style="flex: 1 1 420px">
                    <div class="card-header"><h2 class="card-title">Pago por plano financeiro</h2></div>
                    <div class="card-body"><div class="df-grafico"><canvas id="df_grafico_planos_pagos" role="img" aria-label="Planos financeiros que mais pagaram no período"></canvas></div></div>
                </div>
            </div>

            <p class="text-muted small">
                Os números são os mesmos das telas do sistema: o saldo das contas é o conciliado de Contas movimento (créditos menos débitos conciliados até a data);
                recebido e pago seguem o Fluxo de caixa realizado (títulos pela data do pagamento, sem os descontados, em cartório, caução, inadimplência ou agrupados,
                e os cartões creditados — os cheques compensados não somam de novo, porque o título pago com cheque já está no recebido ou no pago);
                a receber e a pagar seguem o Fluxo de caixa previsto, de hoje até a data final, com os vencidos em aberto (títulos a receber pela data de compensação do tipo de recebimento,
                cheques em carteira, cartões a creditar e cheques emitidos em aberto).
            </p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
