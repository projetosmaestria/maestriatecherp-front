<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Análise de retrabalhos: só o que é exclusivo da tela (grade dos gráficos e a tabela do Pareto) */
    .ra-grade { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem; }
    .ra-grade > .card { margin-bottom: 0; min-width: 0; }
    .ra-grafico { position: relative; height: 280px; }
    .ra-grafico.alto { height: 340px; }
    .ra-tabela td, .ra-tabela th { white-space: nowrap; }
    .ra-tabela td:first-child { white-space: normal; min-width: 140px; }
    .ra-detalhe summary { cursor: pointer; font-size: .85rem; color: #375265; margin-top: .5rem; }
    .ra-vazio { color: #6b7280; padding: 2rem 0; text-align: center; }
    #ra_kpis { grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); }
    @media (max-width: 991px) { .ra-grade { grid-template-columns: 1fr; } }
    @media (max-width: 576px) { #ra_kpis { grid-template-columns: 1fr 1fr; } .ra-grafico { height: 240px; } .ra-grafico.alto { height: 300px; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Análise de retrabalhos</h1>
                <p>Onde os retrabalhos nascem e quanto custam: Pareto por classificação, projetos, dealers, clientes, produtos e a evolução mês a mês.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-retrabalhos', 'o controle de retrabalhos') ?>
                <a href="<?= base_url('ppcp/reworks') ?>" class="btn btn-outline-secondary" id="btnRegistros"><i class="fas fa-list mr-1"></i> Ver os registros</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_busca">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_busca" class="form-control" autocomplete="off" placeholder="Pedido, cliente, dealer, cidade, produto ou descrição">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="A,P,E" data-rotulo="Em aberto">Em aberto (não resolvidos)</option>
                            <option value="R" data-rotulo="Resolvidos">Resolvidos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_classificacao">Classificação</label>
                        <select id="filtro_classificacao" class="form-control">
                            <option value="">Todas</option>
                            <option value="sem">Sem classificação</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_dealer">Dealer</label>
                        <select id="filtro_dealer" class="form-control">
                            <option value="">Todos</option>
                            <option value="sem">Sem dealer</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_projeto">Projeto</label>
                        <select id="filtro_projeto" class="form-control" multiple></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicio">Ocorrência de</label>
                        <input type="date" id="filtro_data_inicio" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_fim">até</label>
                        <input type="date" id="filtro_data_fim" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_medida">Medir por</label>
                        <select id="filtro_medida" class="form-control" data-segmentos>
                            <option value="quantidade">Quantidade</option>
                            <option value="custo_total">Custo</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do retrabalho">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </div>

        <div class="kpis mb-3" id="ra_kpis" aria-live="polite"></div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Pareto por classificação <small class="text-muted" id="ra_pareto_sub"></small></h2></div>
            <div class="card-body">
                <div class="row">
                    <div class="col-12 col-lg-6"><div class="ra-grafico alto"><canvas id="g_classificacao" role="img" aria-label="Retrabalhos por classificação"></canvas></div></div>
                    <div class="col-12 col-lg-6"><div class="table-responsive" id="t_classificacao"></div></div>
                </div>
            </div>
        </div>

        <div class="ra-grade mb-3">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Projetos com mais retrabalhos</h2></div>
                <div class="card-body"><div class="ra-grafico"><canvas id="g_projeto_qtd" role="img" aria-label="Projetos com mais retrabalhos"></canvas></div><div id="t_projeto_qtd"></div></div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Projetos com maior custo de retrabalho</h2></div>
                <div class="card-body"><div class="ra-grafico"><canvas id="g_projeto_custo" role="img" aria-label="Projetos com maior custo de retrabalho"></canvas></div><div id="t_projeto_custo"></div></div>
            </div>
        </div>

        <div class="ra-grade mb-3">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Evolução mensal</h2></div>
                <div class="card-body"><div class="ra-grafico"><canvas id="g_mes" role="img" aria-label="Retrabalhos por mês"></canvas></div><div id="t_mes"></div></div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Por situação</h2></div>
                <div class="card-body"><div class="ra-grafico"><canvas id="g_situacao" role="img" aria-label="Retrabalhos por situação"></canvas></div><div id="t_situacao"></div></div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Por dealer</h2></div>
                <div class="card-body"><div class="ra-grafico"><canvas id="g_dealer" role="img" aria-label="Retrabalhos por dealer"></canvas></div><div id="t_dealer"></div></div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Por cliente</h2></div>
                <div class="card-body"><div class="ra-grafico"><canvas id="g_cliente" role="img" aria-label="Retrabalhos por cliente"></canvas></div><div id="t_cliente"></div></div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Por produto</h2></div>
                <div class="card-body"><div class="ra-grafico"><canvas id="g_produto" role="img" aria-label="Retrabalhos por produto"></canvas></div><div id="t_produto"></div></div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Por subgrupo do produto</h2></div>
                <div class="card-body"><div class="ra-grafico"><canvas id="g_subgrupo" role="img" aria-label="Retrabalhos por subgrupo"></canvas></div><div id="t_subgrupo"></div></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
