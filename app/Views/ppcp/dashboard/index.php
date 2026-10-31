<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Tela inicial do PPCP: só o que é exclusivo desta tela */
    .ti-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .ti-linha > .card { margin-bottom: 0; min-width: 0; flex: 1 1 420px; }
    .ti-grafico { position: relative; height: 280px; }
    .ti-bloco { font-size: .95rem; font-weight: 600; color: #4b5563; margin: 0 0 .5rem; }
    .ti-bloco small { font-weight: 400; }
    .ti-tabela td, .ti-tabela th { white-space: nowrap; vertical-align: middle; }
    .ti-tabela td.ti-produto { white-space: normal; min-width: 220px; }
    .ti-atraso { color: #b91c1c; font-weight: 600; }
    .ti-progresso { height: 6px; background: #e5e7eb; border-radius: 3px; overflow: hidden; min-width: 70px; }
    .ti-progresso > span { display: block; height: 100%; background: #2a78d6; }
    .ti-atalhos { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: .6rem; }
    .ti-atalho { display: flex; gap: .7rem; align-items: center; padding: .7rem .8rem; border: 1px solid #e2e7ee; border-radius: .6rem; color: inherit; background: #fff; }
    .ti-atalho:hover { text-decoration: none; border-color: #2a78d6; background: #f5f9ff; color: inherit; }
    .ti-atalho i { flex: 0 0 34px; height: 34px; border-radius: 50%; background: #3d5170; color: #fff; display: flex; align-items: center; justify-content: center; }
    .ti-atalho strong { display: block; font-size: .9rem; }
    .ti-atalho small { color: #6b7280; }
    @media (max-width: 576px) {
        .ti-grafico { height: 240px; }
        .ti-linha > .card { flex-basis: 100%; }
        .ti-atalhos { grid-template-columns: 1fr; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Tela inicial</h1>
                <small class="text-muted">PPCP: como estão as ordens de produção hoje e o que foi produzido no período</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ppcp-tela-inicial', 'a tela inicial do PPCP') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Painel com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('424.01') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('424.01') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('424.01') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('400.01', 'data-aviso-painel') ?> data-tem-ordens="<?= $tem_ordens ? '1' : '0' ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="ti_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="ti_periodo">Encerradas no período</label>
                        <select id="ti_periodo" class="form-control">
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="30dias">Últimos 30 dias</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group d-none" id="ti_datas">
                        <label for="ti_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="ti_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="ti_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="ti_filial">Empresa</label>
                        <select id="ti_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <button type="button" id="ti_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="tela-resumo" id="ti_resumo" aria-live="polite"></div>
            </div>
        </div>

        <div id="ti_sem_acesso" class="alert alert-warning d-none" role="alert"></div>
        <div id="ti_aviso" class="alert alert-info d-none" role="status"></div>

        <div id="ti_painel">
            <h2 class="ti-bloco">Posição de hoje <small class="text-muted">· OPs em aberto, qualquer que seja o período</small></h2>
            <div class="kpis mb-3" id="ti_kpis_hoje"></div>

            <h2 class="ti-bloco">Produção do período <small class="text-muted" id="ti_periodo_texto"></small></h2>
            <div class="kpis mb-3" id="ti_kpis_periodo"></div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Precisa de atenção <small class="text-muted" id="ti_atencao_total">· OPs em aberto atrasadas ou urgentes</small></h2></div>
                <div class="card-body p-0"><div class="table-responsive" id="ti_atencao"></div></div>
            </div>

            <div class="ti-linha mb-3">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">OPs encerradas por mês <small class="text-muted">· 12 meses até o fim do período</small></h2></div>
                    <div class="card-body"><div class="ti-grafico"><canvas id="ti_grafico_encerradas" role="img" aria-label="Quantidade de OPs encerradas por mês"></canvas></div></div>
                </div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Produzido e perdido por mês <small class="text-muted">· produzido das OPs encerradas; perdido delas e das em aberto (pelo apontamento)</small></h2></div>
                    <div class="card-body"><div class="ti-grafico"><canvas id="ti_grafico_producao" role="img" aria-label="Quantidade produzida e perdida por mês"></canvas></div></div>
                </div>
            </div>

            <div class="ti-linha mb-3">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Carga por célula de trabalho <small class="text-muted">· tempo previsto das operações ainda não finalizadas</small></h2></div>
                    <div class="card-body"><div class="ti-grafico" id="ti_caixa_celulas"><canvas id="ti_grafico_celulas" role="img" aria-label="Horas previstas por célula de trabalho"></canvas></div></div>
                </div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Perdas por motivo <small class="text-muted">· OPs encerradas no período e OPs em aberto com perda apontada no período</small></h2></div>
                    <div class="card-body"><div class="ti-grafico" id="ti_caixa_motivos"><canvas id="ti_grafico_motivos" role="img" aria-label="Registros de perda por motivo"></canvas></div></div>
                </div>
            </div>

            <p class="text-muted small">Posição de hoje: OPs em aberto. Em andamento: com pelo menos uma operação já iniciada (inclusive pausada); programadas: nenhuma operação iniciada. Atrasada: a previsão de término da OP já passou. Produção do período: OPs encerradas com data de término no período; produzido é a quantidade dessas OPs; perdido é a soma das perdas apontadas nas operações delas mais as perdas apontadas no período nas OPs ainda em aberto; % de perda = perdido ÷ (produzido + perdido); no prazo: encerradas até a previsão. Comparação com o período anterior do mesmo tamanho (este mês com o mês anterior, este ano com o ano anterior). Só entram as empresas liberadas para você e, sem a permissão "Visualiza Todas as Produções", só as OPs que você criou.</p>
        </div>

        <div class="card mb-3">
            <div class="card-header"><h2 class="card-title">Atalhos do PPCP</h2></div>
            <div class="card-body">
                <div class="ti-atalhos">
                    <?php foreach ($atalhos as [$rota, $titulo, $descricao, $icone, $permissao]): ?>
                        <a class="ti-atalho" href="<?= base_url($rota) ?>" <?= bloqueio_permissao($permissao) ?>>
                            <i class="fas <?= esc($icone) ?>" aria-hidden="true"></i>
                            <span><strong><?= esc($titulo) ?></strong><small><?= esc($descricao) ?></small></span>
                        </a>
                    <?php endforeach; ?>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
