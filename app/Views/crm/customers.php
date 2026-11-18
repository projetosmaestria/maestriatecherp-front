<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Segmentação de clientes: só o que é exclusivo desta tela */
    .sc-pareto { display: flex; align-items: center; gap: 1rem; background: var(--tn-principal); color: #fff; border-radius: var(--tn-raio); padding: 1rem 1.25rem; }
    .sc-pareto .sc-pareto-num { font-size: 2rem; font-weight: 700; line-height: 1; white-space: nowrap; }
    .sc-pareto p { margin: 0; font-size: 1rem; }
    .sc-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .sc-linha > .card { margin-bottom: 0; min-width: 0; }
    .sc-grafico { position: relative; height: 290px; }
    .sc-classe { display: inline-block; min-width: 1.8rem; padding: .15rem .45rem; border-radius: .3rem; color: #fff; font-weight: 700; text-align: center; }
    .sc-classe.A { background: var(--tn-ok); } .sc-classe.B { background: #b45309; } .sc-classe.C { background: #64748b; }
    .sc-barra { position: relative; height: 6px; background: var(--tn-borda); border-radius: 3px; margin-top: 3px; min-width: 70px; }
    .sc-barra span { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 3px; background: var(--tn-principal); }
    #sc_tabela tbody tr { cursor: pointer; }
    #sc_tabela tbody tr.sc-escolhido td { background: var(--tn-claro) !important; }
    .sc-cliente { border-left: 4px solid var(--tn-principal); }
    .sc-chip { display: inline-flex; align-items: center; gap: .35rem; padding: .15rem .25rem .15rem .6rem; border-radius: 1rem; background: var(--tn-claro); color: var(--tn-texto); font-size: .85rem; font-weight: 600; }
    .sc-chip button { border: 0; background: transparent; color: var(--tn-texto-2); padding: 0 .35rem; line-height: 1; }
    .sc-cliente dl { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: .5rem 1rem; margin: 0; }
    .sc-cliente dt { font-size: .75rem; color: var(--tn-texto-2); font-weight: 600; }
    .sc-cliente dd { margin: 0; font-weight: 600; }
    @media (max-width: 576px) {
        .sc-grafico { height: 240px; }
        .sc-pareto { flex-direction: column; align-items: flex-start; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Segmentação de clientes</h1>
                <small class="text-muted">Pareto e curva ABC do faturamento por cliente</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-segmentacao-de-clientes', 'a segmentação de clientes') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Ranking com os filtros aplicados</h6>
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
                <form id="sc_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="sc_periodo">Período</label>
                        <select id="sc_periodo" class="form-control" <?= bloqueio_permissao('394.05', 'data-sem-permissao-periodo') ?>>
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="sc_datas">
                        <label for="sc_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="sc_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="sc_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="sc_filial">Empresa</label>
                        <select id="sc_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="sc_vendedor">Vendedor</label>
                        <select id="sc_vendedor" class="form-control"><option value="">Todos do escopo</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="sc_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="sc_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="mt-3 d-flex flex-wrap align-items-center mb-2" style="gap:.75rem 1.5rem">
                    <div>
                        <span class="d-block tn-rotulo">Percentual do faturamento (classe A)</span>
                        <div class="pilulas" role="group" aria-label="Percentual do faturamento">
                            <?php foreach ([60, 70, 80, 90] as $p): ?>
                                <button type="button" class="btn btn-outline-secondary btn-sm sc-pareto-btn" data-pareto="<?= $p ?>"><?= $p ?>%</button>
                            <?php endforeach ?>
                        </div>
                    </div>
                    <div>
                        <span class="d-block tn-rotulo">Vendas de</span>
                        <div class="pilulas" role="group" aria-label="Escopo das vendas">
                            <button type="button" class="btn btn-outline-secondary btn-sm sc-escopo" data-escopo="minhas">Minhas vendas</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm sc-escopo" data-escopo="departamento" <?= bloqueio_permissao('394.02', 'data-aviso') ?>>Meu departamento</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm sc-escopo" data-escopo="todos" <?= bloqueio_permissao('394.03', 'data-aviso') ?>>Todos os vendedores</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div id="sc_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="sc_painel" <?= bloqueio_permissao('394.04', 'data-aviso-lucro') ?>>
            <div class="sc-pareto mb-3" id="sc_destaque"></div>
            <div class="kpis mb-3" id="sc_kpis"></div>

            <div class="card sc-cliente d-none" id="sc_cliente"></div>

            <div class="sc-linha mb-3">
                <div class="card" style="flex: 3 1 560px">
                    <div class="card-header"><h2 class="card-title">Curva ABC <small class="text-muted">· faturamento e % acumulado dos maiores clientes</small></h2></div>
                    <div class="card-body"><div class="sc-grafico"><canvas id="sc_grafico_pareto" role="img" aria-label="Curva ABC dos clientes"></canvas></div></div>
                </div>
                <div class="card" style="flex: 2 1 380px">
                    <div class="card-header"><h2 class="card-title" id="sc_titulo_produtos">Faturamento por produto</h2></div>
                    <div class="card-body"><div class="sc-grafico"><canvas id="sc_grafico_produtos" role="img" aria-label="Os 10 produtos mais vendidos"></canvas></div></div>
                </div>
            </div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title" id="sc_titulo_mensal">Faturamento realizado × média do período</h2></div>
                <div class="card-body"><div class="sc-grafico" style="height:250px"><canvas id="sc_grafico_mensal" role="img" aria-label="Faturamento dos últimos 12 meses e a média"></canvas></div></div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title">Detalhamento Pareto · ranking</h2>
                    <div class="pilulas" role="group" aria-label="Filtrar por classe">
                        <button type="button" class="btn btn-outline-secondary btn-sm sc-classe-btn" data-classe="">Todas</button>
                        <button type="button" class="btn btn-outline-secondary btn-sm sc-classe-btn" data-classe="A">Classe A</button>
                        <button type="button" class="btn btn-outline-secondary btn-sm sc-classe-btn" data-classe="B">Classe B</button>
                        <button type="button" class="btn btn-outline-secondary btn-sm sc-classe-btn" data-classe="C">Classe C</button>
                    </div>
                </div>
                <div class="card-body">
                    <div class="form-group" style="max-width:420px">
                        <label for="sc_texto" class="sr-only">Buscar cliente</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="sc_texto" class="form-control" autocomplete="off" placeholder="Buscar cliente por nome, razão social, cidade ou código">
                        </div>
                    </div>
                    <div id="sc_grid"></div>
                </div>
            </div>
            <p class="text-muted small mt-2">Faturamento: total das notas não canceladas de transações com "Gerar BI". Classe A: clientes que somam o percentual escolhido; B: até 95%; C: o restante. Produtos: valor líquido dos itens. Clique num cliente para ver os gráficos e os dados só dele.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
