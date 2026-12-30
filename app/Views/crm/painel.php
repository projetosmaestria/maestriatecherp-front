<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Painel do CRM: só o que é exclusivo desta tela */
    .pc-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .pc-linha > .card { margin-bottom: 0; min-width: 0; }
    .pc-grafico { position: relative; height: 270px; }
    .pc-secao { font-size: .8rem; font-weight: 600; text-transform: none; color: var(--tn-texto-2); margin: 1rem 0 .5rem; }
    a.kpi, button.kpi { display: block; width: 100%; text-align: left; color: inherit; text-decoration: none; cursor: pointer; }
    a.kpi:hover, button.kpi:hover { border-color: var(--tn-principal); }
    a.kpi:focus-visible, button.kpi:focus-visible { outline: 2px solid var(--tn-principal); outline-offset: 2px; }
    .pc-cadeado { color: var(--tn-texto-2); }
    .pc-lista { list-style: none; margin: 0; padding: 0; }
    .pc-lista li { border-bottom: 1px solid var(--tn-borda); }
    .pc-lista li:last-child { border-bottom: 0; }
    .pc-lista a { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding: .55rem 0; color: inherit; text-decoration: none; }
    .pc-lista a:hover .grid-titulo { text-decoration: underline; }
    .pc-lista .pc-item { min-width: 0; }
    .pc-lista .grid-titulo, .pc-lista .grid-subtitulo { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pc-lista .pc-lado { flex: 0 0 auto; text-align: right; font-variant-numeric: tabular-nums; }
    .pc-atraso { color: var(--tn-erro); font-weight: 600; }
    .pc-vazio { color: var(--tn-texto-2); padding: 1.25rem 0; text-align: center; }
    .pc-barras { display: grid; gap: .6rem; }
    .pc-barra-topo { display: flex; justify-content: space-between; gap: .75rem; font-size: .85rem; }
    .pc-barra-topo span:last-child { font-variant-numeric: tabular-nums; color: var(--tn-texto-2); white-space: nowrap; }
    .pc-barra { height: 8px; border-radius: 4px; background: var(--tn-borda); overflow: hidden; }
    .pc-barra > span { display: block; height: 100%; border-radius: 4px; }
    .pc-bloqueado { text-align: center; padding: 1.5rem 1rem; color: var(--tn-texto-2); }
    @media (max-width: 576px) {
        .pc-grafico { height: 240px; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Painel do CRM</h1>
                <p>Leads, oportunidades e tarefas que pedem atenção hoje</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-painel-do-crm', 'o painel do CRM') ?>
                <a class="btn btn-outline-secondary pc-novo" href="<?= base_url('crm/oportunidades/create') ?>" <?= bloqueio_permissao('190.02') ?>>
                    <i class="fas fa-handshake mr-1"></i> <span>Nova oportunidade</span>
                </a>
                <a class="btn btn-primary pc-novo" href="<?= base_url('crm/leads/create') ?>" <?= bloqueio_permissao('191.02') ?>>
                    <i class="fas fa-plus mr-1"></i> <span>Novo lead</span>
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="pc_filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="pc_periodo">Período</label>
                        <select id="pc_periodo" class="form-control" data-segmentos>
                            <option value="30" data-rotulo="30 dias" selected>Últimos 30 dias</option>
                            <option value="90" data-rotulo="90 dias">Últimos 90 dias</option>
                            <option value="180" data-rotulo="6 meses">Últimos 180 dias</option>
                            <option value="365" data-rotulo="1 ano">Últimos 365 dias</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="pc_pessoa">Visão</label>
                        <select id="pc_pessoa" class="form-control" data-segmentos>
                            <option value="" data-rotulo="Todos" selected>Todos os que eu vejo</option>
                            <option value="eu" data-rotulo="Só os meus">Só os meus</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="pc_estrategia">Estratégia</label>
                        <select id="pc_estrategia" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="pc_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="pc_atualizar" class="btn btn-outline-primary" title="Buscar os números de novo">
                            <i class="fas fa-sync-alt mr-1"></i> Atualizar
                        </button>
                        <button type="button" id="pc_limpar" class="btn btn-light border" title="Voltar ao período e à visão padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div id="pc_painel" class="d-none">
            <h2 class="pc-secao">Precisa de atenção</h2>
            <div class="kpis" id="pc_atencao"></div>

            <h2 class="pc-secao" id="pc_titulo_periodo">No período</h2>
            <div class="kpis mb-3" id="pc_kpis"></div>

            <div class="pc-linha mb-3">
                <div class="card" style="flex: 1 1 420px">
                    <div class="card-header"><h2 class="card-title">Oportunidades em aberto por fase <small class="text-muted">· valor em negociação</small></h2></div>
                    <div class="card-body" id="pc_op_fase"><div class="pc-grafico"><canvas id="pc_grafico_op_fase" role="img" aria-label="Valor das oportunidades em aberto por fase"></canvas></div></div>
                </div>
                <div class="card" style="flex: 1 1 420px">
                    <div class="card-header"><h2 class="card-title">Leads em aberto por fase</h2></div>
                    <div class="card-body" id="pc_lead_fase"><div class="pc-grafico"><canvas id="pc_grafico_lead_fase" role="img" aria-label="Quantidade de leads em aberto por fase"></canvas></div></div>
                </div>
            </div>

            <div class="pc-linha mb-3">
                <div class="card" style="flex: 3 1 520px">
                    <div class="card-header"><h2 class="card-title">Evolução <small class="text-muted">· últimos 6 meses</small></h2></div>
                    <div class="card-body"><div class="pc-grafico"><canvas id="pc_grafico_evolucao" role="img" aria-label="Leads novos e convertidos, oportunidades novas e encerradas por mês"></canvas></div></div>
                </div>
                <div class="card" style="flex: 2 1 360px">
                    <div class="card-header"><h2 class="card-title">Leads novos por mídia <small class="text-muted">· no período</small></h2></div>
                    <div class="card-body" id="pc_lead_origem"><div class="pc-grafico"><canvas id="pc_grafico_origem" role="img" aria-label="Leads novos e convertidos por mídia"></canvas></div></div>
                </div>
            </div>

            <div class="pc-linha mb-3">
                <div class="card" style="flex: 1 1 320px">
                    <div class="card-header"><h2 class="card-title">Em negociação por colaborador</h2></div>
                    <div class="card-body" id="pc_colaboradores"></div>
                </div>
                <div class="card" style="flex: 1 1 320px">
                    <div class="card-header"><h2 class="card-title">Em negociação por probabilidade</h2></div>
                    <div class="card-body" id="pc_probabilidades"></div>
                </div>
                <div class="card" style="flex: 1 1 320px">
                    <div class="card-header"><h2 class="card-title">Encerradas por status <small class="text-muted">· no período</small></h2></div>
                    <div class="card-body" id="pc_status"></div>
                </div>
            </div>

            <div class="pc-linha mb-3">
                <div class="card" style="flex: 1 1 320px">
                    <div class="card-header"><h2 class="card-title">Próximas previsões de término</h2></div>
                    <div class="card-body py-2" id="pc_proximas"></div>
                </div>
                <div class="card" style="flex: 1 1 320px">
                    <div class="card-header"><h2 class="card-title">Retornos de leads pendentes</h2></div>
                    <div class="card-body py-2" id="pc_retornos"></div>
                </div>
                <div class="card" style="flex: 1 1 320px">
                    <div class="card-header"><h2 class="card-title">Minhas tarefas do CRM</h2></div>
                    <div class="card-body py-2" id="pc_tarefas"></div>
                </div>
            </div>

            <p class="ajuda mb-3" id="pc_nota"></p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
