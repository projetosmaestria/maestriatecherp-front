<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Cartões: só o que é exclusivo desta tela */
    .ca-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .ca-linha > .card { margin-bottom: 0; min-width: 0; flex: 1 1 420px; }
    .ca-grafico { position: relative; height: 300px; }
    .ca-tabela td, .ca-tabela th { white-space: nowrap; }
    .ca-atraso { color: var(--tn-erro); }
    .ca-barra-lista { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; justify-content: space-between; }
    @media (max-width: 576px) { .ca-grafico { height: 250px; } .ca-linha > .card { flex-basis: 100%; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Cartões</h1>
                <small class="text-muted">Vendas no cartão de crédito e débito: valor bruto, taxas, o que já caiu na conta e o que falta receber</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-analise-de-cartoes', 'a análise de cartões') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Análise com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Lançamentos da lista</h6>
                        <a class="dropdown-item btn-exportar-lancamentos" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar-lancamentos" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar-lancamentos" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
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
                <form id="ca_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="ca_periodo">Período</label>
                        <select id="ca_periodo" class="form-control">
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="proximo_mes">Próximo mês</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="ca_datas">
                        <label for="ca_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="ca_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="ca_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="ca_data_base">Pela data de</label>
                        <select id="ca_data_base" class="form-control" data-segmentos>
                            <option value="lancamento">Lançamento</option>
                            <option value="credito">Crédito previsto</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="ca_filial">Empresa</label>
                        <select id="ca_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="ca_conta">Conta</label>
                        <select id="ca_conta" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="ca_cartao">Cartão</label>
                        <select id="ca_cartao" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="ca_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="ca_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div id="ca_sem_acesso" class="alert alert-warning d-none" role="alert"></div>
        <div id="ca_aviso" class="alert alert-info d-none" role="status"></div>

        <div id="ca_painel">
            <div class="kpis mb-3" id="ca_kpis"></div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Mês a mês <small class="text-muted">· 12 meses até o fim do período</small></h2></div>
                <div class="card-body"><div class="ca-grafico"><canvas id="ca_grafico_mensal" role="img" aria-label="Valor bruto, líquido e taxas por mês"></canvas></div></div>
            </div>

            <div class="ca-linha mb-3">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Por cartão <small class="text-muted">· clique numa barra para filtrar</small></h2></div>
                    <div class="card-body"><div class="ca-grafico"><canvas id="ca_grafico_cartoes" role="img" aria-label="Valor líquido e taxas por cartão"></canvas></div></div>
                </div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Crédito × débito</h2></div>
                    <div class="card-body"><div class="ca-grafico"><canvas id="ca_grafico_tipos" role="img" aria-label="Valor bruto no crédito e no débito"></canvas></div></div>
                </div>
            </div>

            <div class="ca-linha mb-3">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">A receber nas próximas 8 semanas <small class="text-muted">· pelo crédito previsto, a partir de hoje</small></h2></div>
                    <div class="card-body"><div class="ca-grafico"><canvas id="ca_grafico_semanas" role="img" aria-label="Valor líquido a receber por semana"></canvas></div></div>
                </div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Atrasados <small class="text-muted">· crédito previsto que passou sem baixa, por dias</small></h2></div>
                    <div class="card-body"><div class="ca-grafico"><canvas id="ca_grafico_atrasados" role="img" aria-label="Valor líquido atrasado por faixa de dias"></canvas></div></div>
                </div>
            </div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Por conta</h2></div>
                <div class="card-body p-0"><div class="table-responsive" id="ca_contas"></div></div>
            </div>

            <div class="card mb-3">
                <div class="card-header ca-barra-lista">
                    <h2 class="card-title mb-0">Lançamentos <small class="text-muted" id="ca_lista_total"></small></h2>
                    <select id="ca_situacao" class="form-control form-control-sm" style="max-width:220px" aria-label="Situação dos lançamentos">
                        <option value="">Todas as situações</option>
                        <option value="recebido">Recebidos</option>
                        <option value="a_receber">A receber</option>
                        <option value="atrasado">Atrasados</option>
                    </select>
                </div>
                <div class="card-body p-0"><div class="table-responsive" id="ca_lancamentos"></div></div>
                <div class="card-footer text-center"><button type="button" id="ca_mais" class="btn btn-light border d-none">Carregar mais</button></div>
            </div>

            <p class="text-muted small">Lançamentos de cartão (cada parcela é um lançamento), os mesmos do Movimento de cartões do SAX desktop, das contas das empresas liberadas para você. Bruto: valor da venda na parcela; líquido: o que a operadora deposita; taxas: bruto menos líquido. Recebido: lançamentos baixados (conciliados na conta). A receber: ainda não baixados, com crédito previsto a partir de hoje. Atrasado: não baixados com o crédito previsto já passado — a operadora não pagou ou falta conciliar. Agenda e atrasados mostram tudo o que está em aberto, qualquer que seja o período. Comparação com o mesmo período um mês antes.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
