<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Contas a pagar: só o que é exclusivo desta tela */
    .cp-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .cp-linha > .card { margin-bottom: 0; min-width: 0; flex: 1 1 420px; }
    .cp-grafico { position: relative; height: 300px; }
    .cp-tabela td, .cp-tabela th { white-space: nowrap; }
    .cp-tabela td:first-child { white-space: normal; }
    .cp-atraso { color: var(--tn-erro); }
    @media (max-width: 576px) { .cp-grafico { height: 250px; } .cp-linha > .card { flex-basis: 100%; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Contas a pagar</h1>
                <small class="text-muted">Títulos pelo vencimento: o que já foi pago, o que vence e o que está em atraso</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-analise-do-contas-a-pagar', 'a análise do contas a pagar') ?>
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
                <form id="cp_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="cp_periodo">Vencimento</label>
                        <select id="cp_periodo" class="form-control">
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="proximo_mes">Próximo mês</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="cp_datas">
                        <label for="cp_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="cp_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="cp_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="cp_filial">Empresa</label>
                        <select id="cp_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="cp_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="cp_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div id="cp_sem_acesso" class="alert alert-warning d-none" role="alert"></div>
        <div id="cp_aviso" class="alert alert-info d-none" role="status"></div>

        <div id="cp_painel">
            <div class="kpis mb-3" id="cp_kpis"></div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Mês a mês <small class="text-muted">· 12 meses até o fim do período, pelo vencimento</small></h2></div>
                <div class="card-body"><div class="cp-grafico"><canvas id="cp_grafico_mensal" role="img" aria-label="A pagar, pago e vencido por mês"></canvas></div></div>
            </div>

            <div class="cp-linha mb-3">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">A pagar por plano financeiro</h2></div>
                    <div class="card-body"><div class="cp-grafico"><canvas id="cp_grafico_planos" role="img" aria-label="Pago e em aberto por plano financeiro"></canvas></div></div>
                </div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">A pagar por forma de pagamento</h2></div>
                    <div class="card-body"><div class="cp-grafico"><canvas id="cp_grafico_formas" role="img" aria-label="Pago e em aberto por forma de pagamento"></canvas></div></div>
                </div>
            </div>

            <div class="cp-linha mb-3">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Posição hoje <small class="text-muted">· tudo o que está em aberto, por atraso</small></h2></div>
                    <div class="card-body"><div class="cp-grafico"><canvas id="cp_grafico_posicao" role="img" aria-label="Títulos em aberto por faixa de atraso"></canvas></div></div>
                </div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Próximas 8 semanas <small class="text-muted">· em aberto a partir de hoje</small></h2></div>
                    <div class="card-body"><div class="cp-grafico"><canvas id="cp_grafico_semanas" role="img" aria-label="Valor a pagar por semana nas próximas 8 semanas"></canvas></div></div>
                </div>
            </div>

            <div class="cp-linha mb-3">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">A pagar por centro de custo</h2></div>
                    <div class="card-body"><div class="cp-grafico"><canvas id="cp_grafico_centros" role="img" aria-label="Pago e em aberto por centro de custo"></canvas></div></div>
                </div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">A pagar por tipo de pagamento</h2></div>
                    <div class="card-body"><div class="cp-grafico"><canvas id="cp_grafico_tipos" role="img" aria-label="Pago e em aberto por tipo de pagamento"></canvas></div></div>
                </div>
            </div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Maiores fornecedores em aberto <small class="text-muted">· vencidos e a vencer, hoje</small></h2></div>
                <div class="card-body p-0"><div class="table-responsive" id="cp_fornecedores"></div></div>
            </div>

            <p class="text-muted small">Títulos do contas a pagar pelo vencimento, sem os agrupados em outro título e sem os planos financeiros que não entram no resultado (como remessas). Pago: valor pago dos títulos baixados; em dia quando pagos até o vencimento. A vencer e vencido: títulos em aberto, comparando o vencimento com hoje. Provisão: títulos em aberto do período marcados como provisão. Juros e descontos: dos títulos pagos do período. Forma de pagamento: a condição da nota de entrada ou do pedido de compra ligado a ela; títulos lançados à mão ficam em "Sem forma". Posição hoje, próximas semanas e maiores fornecedores: todos os títulos em aberto, qualquer que seja o vencimento. Atraso médio: dias de atraso dos pagos, ponderados pelo valor. Comparação com o mesmo período um mês antes.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
