<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Serviços: só o que é exclusivo desta tela */
    .sv-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .sv-linha > .card { margin-bottom: 0; min-width: 0; }
    .sv-grafico { position: relative; height: 290px; }
    .sv-grafico-meio { position: relative; height: 180px; }
    .sv-grafico-rotulo { font-size: .8rem; font-weight: 600; color: var(--tn-texto-2); margin: 0 0 .25rem; }
    .sv-tabela td, .sv-tabela th { white-space: nowrap; }
    .sv-tabela td:first-child { white-space: normal; min-width: 180px; }
    .sv-pareto { display: flex; align-items: center; gap: 1rem; background: var(--tn-principal); color: #fff; border-radius: var(--tn-raio); padding: 1rem 1.25rem; }
    .sv-pareto .sv-pareto-num { font-size: 2rem; font-weight: 700; line-height: 1; white-space: nowrap; }
    .sv-pareto p { margin: 0; font-size: 1rem; }
    .sv-classe { display: inline-block; min-width: 1.8rem; padding: .15rem .45rem; border-radius: .3rem; color: #fff; font-weight: 700; text-align: center; }
    .sv-classe.A { background: var(--tn-ok); } .sv-classe.B { background: #b45309; } .sv-classe.C { background: #64748b; }
    .sv-mov { white-space: nowrap; font-weight: 600; }
    .sv-mov.subiu { color: var(--tn-ok); } .sv-mov.desceu { color: var(--tn-erro); } .sv-mov.manteve, .sv-mov.novo { color: var(--tn-texto-2); }
    #sv_tabela_clientes tbody tr { cursor: pointer; }
    .sv-chip { display: inline-flex; align-items: center; gap: .35rem; padding: .15rem .25rem .15rem .6rem; border-radius: 1rem; background: var(--tn-claro); color: var(--tn-texto); font-size: .85rem; font-weight: 600; }
    .sv-chip button { border: 0; background: transparent; color: var(--tn-texto-2); padding: 0 .35rem; line-height: 1; }
    .sv-secao { font-size: 1.15rem; font-weight: 600; color: var(--tn-escuro); margin: 1.5rem 0 .75rem; }
    @media (max-width: 576px) {
        .sv-grafico { height: 240px; }
        .sv-grafico-meio { height: 150px; }
        .sv-pareto { flex-direction: column; align-items: flex-start; }
        .sv-linha > .card { flex-basis: 100% !important; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Serviços</h1>
                <small class="text-muted">Serviços faturados nas notas: faturamento, clientes, contratos e comparação com o ano anterior</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-analise-de-servicos', 'a análise de serviços') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Análise com os filtros aplicados</h6>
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
                <form id="sv_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="sv_periodo">Período</label>
                        <select id="sv_periodo" class="form-control" <?= bloqueio_permissao('394.05', 'data-sem-permissao-periodo') ?>>
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="sv_datas">
                        <label for="sv_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="sv_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="sv_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="sv_filial">Empresa</label>
                        <select id="sv_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="sv_vendedor">Vendedor</label>
                        <select id="sv_vendedor" class="form-control"><option value="">Todos do escopo</option></select>
                    </div>
                    <div class="form-group">
                        <label for="sv_grupo">Grupo de serviço</label>
                        <select id="sv_grupo" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="sv_servico">Serviço</label>
                        <select id="sv_servico" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="sv_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="sv_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="mt-3 d-flex flex-wrap align-items-center mb-2" style="gap:.75rem 1.5rem">
                    <div>
                        <span class="d-block tn-rotulo">Vendas de</span>
                        <div class="pilulas" role="group" aria-label="Escopo das vendas">
                            <button type="button" class="btn btn-outline-secondary btn-sm sv-escopo" data-escopo="minhas">Minhas vendas</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm sv-escopo" data-escopo="departamento" <?= bloqueio_permissao('394.02', 'data-aviso') ?>>Meu departamento</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm sv-escopo" data-escopo="todos" <?= bloqueio_permissao('394.03', 'data-aviso') ?>>Todos os vendedores</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div id="sv_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="sv_painel" <?= bloqueio_permissao('394.04', 'data-aviso-lucro') ?>>
            <div class="kpis mb-3" id="sv_kpis"></div>

            <div class="sv-linha mb-3">
                <div class="card" style="flex: 3 1 560px">
                    <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                        <h2 class="card-title">Evolução de vendas de serviços</h2>
                        <div class="pilulas" role="group" aria-label="Agrupar por">
                            <button type="button" class="btn btn-outline-secondary btn-sm sv-agrupar" data-agrupar="dias" title="Dias do período">Dia</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm sv-agrupar" data-agrupar="meses" title="12 meses até o fim do período">Mês</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm sv-agrupar" data-agrupar="anos" title="5 anos até o do fim do período">Ano</button>
                        </div>
                    </div>
                    <div class="card-body">
                        <p class="sv-grafico-rotulo" id="sv_rotulo_evolucao">Faturamento</p>
                        <div class="sv-grafico-meio"><canvas id="sv_grafico_evolucao" role="img" aria-label="Faturamento de serviços por período"></canvas></div>
                        <p class="sv-grafico-rotulo mt-2">Notas com serviço</p>
                        <div class="sv-grafico-meio" style="height:120px"><canvas id="sv_grafico_evolucao_notas" role="img" aria-label="Notas com serviço por período"></canvas></div>
                    </div>
                </div>
                <div class="card" style="flex: 2 1 380px">
                    <div class="card-header"><h2 class="card-title" id="sv_titulo_comparativo">Faturamento × ano anterior</h2></div>
                    <div class="card-body"><div class="sv-grafico"><canvas id="sv_grafico_comparativo" role="img" aria-label="Faturamento de cada mês comparado com o mesmo mês do ano anterior"></canvas></div></div>
                </div>
            </div>

            <div class="sv-linha mb-3">
                <div class="card" style="flex: 3 1 620px">
                    <div class="card-header"><h2 class="card-title">Serviços <small class="text-muted">· clique para filtrar</small></h2></div>
                    <div class="card-body p-0"><div class="table-responsive" id="sv_servicos"></div></div>
                </div>
                <div class="card" style="flex: 1 1 320px">
                    <div class="card-header"><h2 class="card-title">Por grupo</h2></div>
                    <div class="card-body p-0"><div class="table-responsive" id="sv_grupos"></div></div>
                </div>
            </div>

            <h2 class="sv-secao">Segmentação de clientes</h2>
            <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.75rem">
                <span class="tn-rotulo">Percentual do faturamento (classe A)</span>
                <div class="pilulas" role="group" aria-label="Percentual do faturamento">
                    <?php foreach ([60, 70, 80, 90] as $p): ?>
                        <button type="button" class="btn btn-outline-secondary btn-sm sv-pareto-btn" data-pareto="<?= $p ?>"><?= $p ?>%</button>
                    <?php endforeach ?>
                </div>
            </div>
            <div class="sv-pareto mb-3" id="sv_destaque"></div>
            <div class="sv-linha mb-3">
                <div class="card" style="flex: 2 1 420px">
                    <div class="card-header"><h2 class="card-title">Curva ABC <small class="text-muted">· os 30 maiores clientes por classe</small></h2></div>
                    <div class="card-body"><div class="sv-grafico"><canvas id="sv_grafico_pareto" role="img" aria-label="Faturamento dos maiores clientes, coloridos pela classe ABC"></canvas></div></div>
                </div>
                <div class="card" style="flex: 3 1 560px">
                    <div class="card-header"><h2 class="card-title">Ranking de clientes <small class="text-muted">· posição no mesmo período do ano anterior; clique para filtrar</small></h2></div>
                    <div class="card-body"><div id="sv_clientes"></div></div>
                </div>
            </div>

            <h2 class="sv-secao">Serviços recorrentes <small class="text-muted" style="font-size:.85rem;font-weight:400" id="sv_janela"></small></h2>
            <div class="kpis mb-3" id="sv_kpis_recorrentes"></div>
            <div class="sv-linha mb-3">
                <div class="card" style="flex: 2 1 380px">
                    <div class="card-header"><h2 class="card-title">Mensalidade por serviço <small class="text-muted">· contratos ativos</small></h2></div>
                    <div class="card-body"><div class="sv-grafico" id="sv_caixa_mensalidade"><canvas id="sv_grafico_mensalidade" role="img" aria-label="Receita mensal recorrente por serviço"></canvas></div></div>
                </div>
                <div class="card" style="flex: 3 1 560px">
                    <div class="card-header"><h2 class="card-title">Contratos e mensalidades</h2></div>
                    <div class="card-body"><div id="sv_recorrentes"></div></div>
                </div>
            </div>

            <p class="text-muted small">Serviços faturados: itens de serviço das notas não canceladas de transações com "Gerar BI" (as mesmas notas do painel de vendas). Faturamento: valor do item menos o desconto, sem impostos retidos. Ticket médio: faturamento ÷ notas com serviço. Cliente novo: a primeira nota com serviço dele é deste período. Lucro e margem: pelo custo médio do serviço lançado na nota (só aparecem quando há custo). Comparações com o mesmo período do mês anterior e do ano anterior. Classe A: clientes que somam o percentual escolhido; B: até 95%; C: o restante. Serviço recorrente: o mesmo serviço faturado para o mesmo cliente em pelo menos 3 dos 6 meses até o fim do período; mensalidade = valor faturado ÷ meses; ativo = faturado no último ou no penúltimo mês.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
