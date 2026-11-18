<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Ordens de produção (CRM e BI): só o que é exclusivo desta tela */
    .op-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .op-linha > .card { margin-bottom: 0; min-width: 0; }
    .op-linha > .op-largo { flex: 2 1 520px; }
    .op-linha > .op-estreito { flex: 1 1 300px; }
    .op-grafico { position: relative; height: 320px; }
    .op-barra-lista { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; justify-content: space-between; }
    .op-lista .op-item { border-bottom: 1px solid var(--tn-borda); }
    .op-lista .op-item:nth-child(even) { background: var(--tn-fundo); }
    .op-cabeca { display: flex; align-items: center; gap: .75rem; padding: .6rem 1rem; cursor: pointer; }
    .op-cabeca:hover { background: var(--tn-claro); }
    .op-cabeca .op-seta { width: 1rem; color: var(--tn-texto-3); transition: transform .15s; }
    .op-item.aberto .op-seta { transform: rotate(90deg); }
    .op-cabeca .op-data { flex: 0 0 92px; }
    .op-cabeca .op-codigo { flex: 0 0 90px; }
    .op-cabeca .op-produto { flex: 1 1 auto; min-width: 0; }
    .op-cabeca .op-selos { flex: 0 0 auto; text-align: right; }
    .op-detalhe { display: none; padding: 0 1rem .8rem 2.75rem; }
    .op-item.aberto .op-detalhe { display: block; }
    .op-detalhe td, .op-detalhe th { white-space: nowrap; vertical-align: middle; }
    .op-previsto { color: var(--tn-texto-3); font-style: italic; }
    .op-progresso { height: 6px; background: var(--tn-borda); border-radius: 3px; overflow: hidden; width: 80px; display: inline-block; vertical-align: middle; }
    .op-progresso > span { display: block; height: 100%; background: #1baf7a; }
    @media (max-width: 576px) {
        .op-grafico { height: 280px; }
        .op-linha > .card { flex-basis: 100%; }
        .op-cabeca { flex-wrap: wrap; gap: .25rem .6rem; padding: .6rem .75rem; }
        .op-cabeca .op-data, .op-cabeca .op-codigo { flex: 0 0 auto; }
        .op-cabeca .op-produto { flex: 1 1 100%; order: 3; }
        .op-cabeca .op-selos { flex: 1 1 auto; order: 2; }
        .op-detalhe { padding: 0 .5rem .8rem; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Planejamento e controle de produção</h1>
                <small class="text-muted">Ordens de produção do período: quanto há para produzir, o que já foi produzido, o que está atrasado e em que etapa cada OP está</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-acompanhamento-de-ordens-de-producao', 'o acompanhamento das ordens de produção') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Painel com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Ordens de produção da lista</h6>
                        <a class="dropdown-item btn-exportar-lista" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar-lista" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar-lista" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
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
                <form id="op_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="op_periodo">Período</label>
                        <select id="op_periodo" class="form-control">
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="op_datas">
                        <label for="op_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="op_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="op_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="op_data_base">Pela data de</label>
                        <select id="op_data_base" class="form-control" data-segmentos>
                            <option value="inicio">Início da OP</option>
                            <option value="previsao">Previsão de término</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="op_situacao">Situação da OP</label>
                        <select id="op_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="A">Aberta</option>
                            <option value="E">Encerrada</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="op_filial">Empresa</label>
                        <select id="op_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="op_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="op_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div id="op_sem_acesso" class="alert alert-warning d-none" role="alert"></div>
        <div id="op_aviso" class="alert alert-info d-none" role="status"></div>

        <div id="op_painel">
            <div class="kpis mb-3" id="op_kpis"></div>

            <div class="op-linha mb-3">
                <div class="card op-largo">
                    <div class="card-header op-barra-lista">
                        <h2 class="card-title mb-0">OP por operação <small class="text-muted">· operações das OPs do período, por etapa e situação</small></h2>
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input" id="op_finalizadas">
                            <label class="custom-control-label" for="op_finalizadas">Mostrar as finalizadas</label>
                        </div>
                    </div>
                    <div class="card-body"><div class="op-grafico" id="op_caixa_etapas"><canvas id="op_grafico_etapas" role="img" aria-label="Operações por etapa e situação"></canvas></div></div>
                </div>
                <div class="card op-estreito">
                    <div class="card-header"><h2 class="card-title">OPs por situação</h2></div>
                    <div class="card-body"><div class="op-grafico"><canvas id="op_grafico_situacao" role="img" aria-label="OPs abertas e encerradas"></canvas></div></div>
                </div>
            </div>

            <div class="card mb-3">
                <div class="card-header op-barra-lista">
                    <h2 class="card-title mb-0">Ordens de produção <small class="text-muted" id="op_lista_total"></small></h2>
                    <small class="text-muted">Clique numa OP para ver as operações</small>
                </div>
                <div class="card-body p-0"><div class="op-lista" id="op_lista"></div></div>
                <div class="card-footer text-center"><button type="button" id="op_mais" class="btn btn-light border d-none">Carregar mais</button></div>
            </div>

            <p class="text-muted small">Entram as OPs com a data de início (ou a previsão de término, conforme o filtro) no período, das empresas liberadas para você e, sem a permissão "Visualiza Todas as Produções", só as que você criou. Quantidade produzida: a quantidade das OPs já encerradas (o mesmo critério da Tela inicial do PPCP). Em atraso: OPs em aberto com a previsão de término vencida. A situação de cada operação segue o Painel de operações: OP encerrada conta todas as operações como finalizadas; pausada já começou. Comparação com o período anterior do mesmo tamanho (este mês com o mês anterior, este ano com o ano anterior).</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
