<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Cross-sell: só o que é exclusivo desta tela */
    .cs-destaque { background: var(--tn-principal); color: #fff; border-radius: var(--tn-raio); padding: 1rem 1.25rem; font-size: 1.05rem; }
    .cs-destaque strong { font-size: 1.15rem; }
    .cs-destaque p { margin: 0; }
    .cs-destaque p + p { margin-top: .35rem; font-size: .95rem; opacity: .9; }
    .cs-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .cs-linha > .card { margin-bottom: 0; min-width: 0; }
    .cs-grafico { position: relative; height: 340px; }
    .cs-forca { display: inline-block; min-width: 3.4rem; padding: .15rem .45rem; border-radius: .3rem; color: #fff; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
    .cs-forca.forte { background: var(--tn-ok); } .cs-forca.normal { background: var(--tn-principal); } .cs-forca.fraca { background: #94a3b8; }
    #cs_tabela tbody tr { cursor: pointer; }
    #cs_tabela_lista td:first-child { min-width: 210px; }
    .cs-item { min-width: 260px; flex: 2 1 300px; }
    /* No celular a coluna "Força" precisa caber no card: nome mais estreito e sem "% em todas as vendas" (está no gráfico) */
    @media (max-width: 576px) {
        .cs-grafico { height: 280px; }
        #cs_tabela_lista td:first-child { min-width: 0; }
        #cs_tabela_lista .cs-col-geral { display: none; }
        #cs_tabela_lista th, #cs_tabela_lista td { padding-left: .4rem; padding-right: .4rem; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Cross-sell</h1>
                <small class="text-muted">O que é vendido junto · análise de cesta de compras</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cross-sell', 'a análise de cross-sell') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Item analisado com os filtros aplicados</h6>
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
                <form id="cs_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="cs_periodo">Período</label>
                        <select id="cs_periodo" class="form-control" <?= bloqueio_permissao('394.05', 'data-sem-permissao-periodo') ?>>
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="cs_datas">
                        <label for="cs_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="cs_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="cs_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="cs_filial">Empresa</label>
                        <select id="cs_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="cs_vendedor">Vendedor</label>
                        <select id="cs_vendedor" class="form-control"><option value="">Todos do escopo</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="cs_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="cs_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="mt-3 d-flex flex-wrap align-items-end mb-2" style="gap:.75rem 1.5rem">
                    <div>
                        <span class="d-block tn-rotulo">Analisar</span>
                        <div class="pilulas" role="group" aria-label="O que analisar">
                            <button type="button" class="btn btn-outline-secondary btn-sm cs-tipo" data-tipo="grupo">Grupo</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm cs-tipo" data-tipo="marca">Marca</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm cs-tipo" data-tipo="produto">Produto</button>
                        </div>
                    </div>
                    <div class="cs-item">
                        <label for="cs_item" class="d-block tn-rotulo" id="cs_item_rotulo">Grupo analisado</label>
                        <select id="cs_item" class="form-control" style="width:100%"></select>
                    </div>
                    <div>
                        <span class="d-block tn-rotulo">O que vai junto, por</span>
                        <div class="pilulas" role="group" aria-label="Agrupar o que vai junto por">
                            <button type="button" class="btn btn-outline-secondary btn-sm cs-dimensao" data-dimensao="grupo">Grupo</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm cs-dimensao" data-dimensao="marca">Marca</button>
                        </div>
                    </div>
                    <div>
                        <span class="d-block tn-rotulo">Vendas de</span>
                        <div class="pilulas" role="group" aria-label="Escopo das vendas">
                            <button type="button" class="btn btn-outline-secondary btn-sm cs-escopo" data-escopo="minhas">Minhas vendas</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm cs-escopo" data-escopo="departamento" <?= bloqueio_permissao('394.02', 'data-aviso') ?>>Meu departamento</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm cs-escopo" data-escopo="todos" <?= bloqueio_permissao('394.03', 'data-aviso') ?>>Todos os vendedores</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div id="cs_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="cs_painel">
            <div class="kpis mb-3" id="cs_kpis"></div>
            <div class="cs-destaque mb-3" id="cs_destaque"></div>

            <div class="cs-linha mb-3">
                <div class="card" style="flex: 3 1 520px">
                    <div class="card-header"><h2 class="card-title">Cesta de compras <small class="text-muted">· quanto mais à direita, mais frequente; quanto mais alto, mais forte a associação</small></h2></div>
                    <div class="card-body"><div class="cs-grafico"><canvas id="cs_grafico_cesta" role="img" aria-label="Frequência e força da associação de cada grupo ou marca"></canvas></div></div>
                </div>
                <div class="card" style="flex: 2 1 360px">
                    <div class="card-header"><h2 class="card-title" id="cs_titulo_dimensao">Vendas casadas por grupo</h2></div>
                    <div class="card-body"><div class="cs-grafico"><canvas id="cs_grafico_dimensao" role="img" aria-label="Vendas casadas por grupo ou marca"></canvas></div></div>
                </div>
            </div>

            <div class="cs-linha mb-3">
                <div class="card" style="flex: 2 1 380px">
                    <div class="card-header"><h2 class="card-title">Vendas casadas por produto</h2></div>
                    <div class="card-body"><div class="cs-grafico" style="height:420px"><canvas id="cs_grafico_produtos" role="img" aria-label="Produtos mais vendidos junto"></canvas></div></div>
                </div>
                <div class="card" style="flex: 3 1 520px">
                    <div class="card-header"><h2 class="card-title" id="cs_titulo_tabela">O que vai junto</h2></div>
                    <div class="card-body p-0"><div class="table-responsive" id="cs_tabela"></div></div>
                </div>
            </div>

            <p class="text-muted small">Vendas: notas não canceladas de transações com "Gerar BI" que têm o item analisado; não conta as linhas do próprio item. Força (lift): % em que aparece junto ÷ % em que aparece em todas as vendas — acima de 1 aparece junto mais do que o normal (verde a partir de 1,5). Clique num grupo, marca ou produto para analisá-lo.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
