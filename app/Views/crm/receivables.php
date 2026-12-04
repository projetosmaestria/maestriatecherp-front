<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Contas a receber: só o que é exclusivo desta tela */
    .cr-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .cr-linha > .card { margin-bottom: 0; min-width: 0; }
    .cr-grafico { position: relative; height: 300px; }
    .cr-tabela td, .cr-tabela th { white-space: nowrap; }
    .cr-tabela td:first-child { white-space: normal; }
    .cr-atraso { color: var(--tn-erro); }
    @media (max-width: 576px) { .cr-grafico { height: 250px; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Contas a receber</h1>
                <small class="text-muted">Títulos pelo vencimento: o que entrou, o que falta e quem está em atraso</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-analise-do-contas-a-receber', 'a análise do contas a receber') ?>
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
                <form id="cr_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="cr_periodo">Vencimento</label>
                        <select id="cr_periodo" class="form-control">
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="cr_datas">
                        <label for="cr_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="cr_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="cr_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="cr_filial">Empresa</label>
                        <select id="cr_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="cr_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="cr_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div id="cr_sem_acesso" class="alert alert-warning d-none" role="alert"></div>
        <div id="cr_aviso" class="alert alert-info d-none" role="status"></div>

        <div id="cr_painel">
            <div class="kpis mb-3" id="cr_kpis"></div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Mês a mês <small class="text-muted">· 12 meses até o fim do período, pelo vencimento</small></h2></div>
                <div class="card-body"><div class="cr-grafico"><canvas id="cr_grafico_mensal" role="img" aria-label="A receber, recebido e vencido por mês"></canvas></div></div>
            </div>

            <div class="cr-linha mb-3">
                <div class="card" style="flex: 1 1 420px">
                    <div class="card-header"><h2 class="card-title">A receber por plano financeiro</h2></div>
                    <div class="card-body"><div class="cr-grafico"><canvas id="cr_grafico_planos" role="img" aria-label="Valor e pendente por plano financeiro"></canvas></div></div>
                </div>
                <div class="card" style="flex: 1 1 420px">
                    <div class="card-header"><h2 class="card-title">A receber por forma de pagamento</h2></div>
                    <div class="card-body"><div class="cr-grafico"><canvas id="cr_grafico_formas" role="img" aria-label="Valor e pendente por forma de pagamento"></canvas></div></div>
                </div>
            </div>

            <div class="cr-linha mb-3">
                <div class="card" style="flex: 1 1 420px">
                    <div class="card-header"><h2 class="card-title">Posição hoje <small class="text-muted">· tudo o que está em aberto, por atraso</small></h2></div>
                    <div class="card-body"><div class="cr-grafico"><canvas id="cr_grafico_posicao" role="img" aria-label="Títulos em aberto por faixa de atraso"></canvas></div></div>
                </div>
                <div class="card" style="flex: 1 1 420px">
                    <div class="card-header"><h2 class="card-title">A receber por tipo de recebimento</h2></div>
                    <div class="card-body"><div class="cr-grafico"><canvas id="cr_grafico_tipos" role="img" aria-label="Valor e pendente por tipo de recebimento"></canvas></div></div>
                </div>
            </div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Maiores devedores <small class="text-muted">· vencidos em aberto hoje</small></h2></div>
                <div class="card-body p-0"><div class="table-responsive" id="cr_devedores"></div></div>
            </div>

            <p class="text-muted small">Títulos do contas a receber pelo vencimento, sem os agrupados em outro título. Recebido: valor pago dos títulos baixados; em dia quando pagos até o vencimento. A vencer e vencido: títulos em aberto, comparando o vencimento com hoje. Provisão e inadimplência: títulos em aberto do período marcados assim no Maestria ERP. Posição hoje e maiores devedores: todos os títulos em aberto, qualquer que seja o vencimento. Atraso médio: dias de atraso dos recebidos, ponderados pelo valor. Comparação com o mesmo período um mês antes.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
