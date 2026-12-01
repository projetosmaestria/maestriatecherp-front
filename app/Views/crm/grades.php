<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Segmentação de grade: só o que é exclusivo desta tela (base: crm/products.php) */
    .sp-pareto { display: flex; align-items: center; gap: 1rem; background: var(--tn-principal); color: #fff; border-radius: var(--tn-raio); padding: 1rem 1.25rem; }
    .sp-pareto .sp-pareto-num { font-size: 2rem; font-weight: 700; line-height: 1; white-space: nowrap; }
    .sp-pareto p { margin: 0; font-size: 1rem; }
    .sp-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .sp-linha > .card { margin-bottom: 0; min-width: 0; }
    .sp-grafico { position: relative; height: 290px; }
    .sp-classe { display: inline-block; min-width: 1.8rem; padding: .15rem .45rem; border-radius: .3rem; color: #fff; font-weight: 700; text-align: center; }
    .sp-classe.A { background: var(--tn-ok); } .sp-classe.B { background: #b45309; } .sp-classe.C { background: #64748b; }
    .sp-barra { position: relative; height: 6px; background: var(--tn-borda); border-radius: 3px; margin-top: 3px; min-width: 70px; }
    .sp-barra span { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 3px; background: var(--tn-principal); }
    #sp_tabela tbody tr { cursor: pointer; }
    /* Largura mínima só nas células de dados: no cabeçalho ela impede o responsive de recolher as colunas com a grid vazia (rolagem lateral) */
    #sp_tabela td.sp-largo { min-width: 240px; }
    @media (max-width: 576px) { #sp_tabela td.sp-largo { min-width: 0; } }
    #sp_tabela tbody tr.sp-escolhido td { background: var(--tn-claro) !important; }
    .sp-produto { border-left: 4px solid var(--tn-principal); }
    .sp-chip { display: inline-flex; align-items: center; gap: .35rem; padding: .15rem .25rem .15rem .6rem; border-radius: 1rem; background: var(--tn-claro); color: var(--tn-texto); font-size: .85rem; font-weight: 600; }
    .sp-chip button { border: 0; background: transparent; color: var(--tn-texto-2); padding: 0 .35rem; line-height: 1; }
    .sp-produto dl { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: .5rem 1rem; margin: 0; }
    .sp-produto dt { font-size: .75rem; color: var(--tn-texto-2); font-weight: 600; }
    .sp-produto dd { margin: 0; font-weight: 600; }
    .sg-tendencia { display: inline-flex; align-items: center; justify-content: center; width: 1.4rem; height: 1.4rem; border-radius: 50%; font-size: .7rem; }
    .sg-subiu { background: #dcfce7; color: #15803d; } .sg-caiu { background: #fee2e2; color: #b91c1c; }
    .sg-igual { background: var(--tn-claro); color: var(--tn-texto-2); } .sg-novo { background: #dbeafe; color: #1d4ed8; }
    .sp-produto dd .sg-tendencia { width: auto; height: auto; padding: .1rem .5rem; border-radius: 1rem; }
    @media (max-width: 576px) {
        .sp-grafico { height: 240px; }
        .sp-pareto { flex-direction: column; align-items: flex-start; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Segmentação de grade</h1>
                <small class="text-muted">Pareto e curva ABC do faturamento por grade do produto, com a posição no ano anterior</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-segmentacao-de-grade', 'a segmentação de grade') ?>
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
                <form id="sp_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="sp_periodo">Período</label>
                        <select id="sp_periodo" class="form-control" <?= bloqueio_permissao('394.05', 'data-sem-permissao-periodo') ?>>
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="sp_datas">
                        <label for="sp_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="sp_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="sp_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="sp_filial">Empresa</label>
                        <select id="sp_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="sp_vendedor">Vendedor</label>
                        <select id="sp_vendedor" class="form-control"><option value="">Todos do escopo</option></select>
                    </div>
                    <div class="form-group">
                        <label for="sp_marca">Marca</label>
                        <select id="sp_marca" class="form-control"><option value="">Todas</option><option value="0">Sem marca</option></select>
                    </div>
                    <div class="form-group">
                        <label for="sp_grupo">Grupo</label>
                        <select id="sp_grupo" class="form-control"><option value="">Todos</option><option value="0">Sem grupo</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="sp_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="sp_limpar" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="mt-3 d-flex flex-wrap align-items-center mb-2" style="gap:.75rem 1.5rem">
                    <div>
                        <span class="d-block tn-rotulo">Percentual do faturamento (classe A)</span>
                        <div class="pilulas" role="group" aria-label="Percentual do faturamento">
                            <?php foreach ([60, 70, 80, 90] as $p): ?>
                                <button type="button" class="btn btn-outline-secondary btn-sm sp-pareto-btn" data-pareto="<?= $p ?>"><?= $p ?>%</button>
                            <?php endforeach ?>
                        </div>
                    </div>
                    <div>
                        <span class="d-block tn-rotulo">Mostrar</span>
                        <div class="pilulas" role="group" aria-label="Grades e produtos sem grade">
                            <button type="button" class="btn btn-outline-secondary btn-sm sg-somente" data-somente="N">Grades e produtos sem grade</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm sg-somente" data-somente="S">Só produtos com grade</button>
                        </div>
                    </div>
                    <div>
                        <span class="d-block tn-rotulo">Vendas de</span>
                        <div class="pilulas" role="group" aria-label="Escopo das vendas">
                            <button type="button" class="btn btn-outline-secondary btn-sm sp-escopo" data-escopo="minhas">Minhas vendas</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm sp-escopo" data-escopo="departamento" <?= bloqueio_permissao('394.02', 'data-aviso') ?>>Meu departamento</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm sp-escopo" data-escopo="todos" <?= bloqueio_permissao('394.03', 'data-aviso') ?>>Todos os vendedores</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div id="sp_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="sp_painel" <?= bloqueio_permissao('394.04', 'data-aviso-lucro') ?>>
            <div class="sp-pareto mb-3" id="sp_destaque"></div>
            <div class="kpis mb-3" id="sp_kpis"></div>

            <div class="card sp-produto d-none" id="sp_produto"></div>

            <div class="sp-linha mb-3">
                <div class="card" style="flex: 3 1 560px">
                    <div class="card-header"><h2 class="card-title">Curva ABC <small class="text-muted">· faturamento e % acumulado das grades mais vendidas</small></h2></div>
                    <div class="card-body"><div class="sp-grafico"><canvas id="sp_grafico_pareto" role="img" aria-label="Curva ABC das grades"></canvas></div></div>
                </div>
                <div class="card" style="flex: 2 1 380px">
                    <div class="card-header"><h2 class="card-title" id="sp_titulo_clientes">Faturamento por cliente</h2></div>
                    <div class="card-body"><div class="sp-grafico"><canvas id="sp_grafico_clientes" role="img" aria-label="Os 10 clientes que mais compraram"></canvas></div></div>
                </div>
            </div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title" id="sp_titulo_mensal">Faturamento realizado × média do período</h2></div>
                <div class="card-body"><div class="sp-grafico" style="height:250px"><canvas id="sp_grafico_mensal" role="img" aria-label="Faturamento dos últimos 12 meses e a média"></canvas></div></div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title">Detalhamento Pareto · ranking</h2>
                    <div class="pilulas" role="group" aria-label="Filtrar por classe">
                        <button type="button" class="btn btn-outline-secondary btn-sm sp-classe-btn" data-classe="">Todas</button>
                        <button type="button" class="btn btn-outline-secondary btn-sm sp-classe-btn" data-classe="A">Classe A</button>
                        <button type="button" class="btn btn-outline-secondary btn-sm sp-classe-btn" data-classe="B">Classe B</button>
                        <button type="button" class="btn btn-outline-secondary btn-sm sp-classe-btn" data-classe="C">Classe C</button>
                    </div>
                </div>
                <div class="card-body">
                    <div class="form-group" style="max-width:420px">
                        <label for="sp_texto" class="sr-only">Buscar grade</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="sp_texto" class="form-control" autocomplete="off" placeholder="Buscar grade por descrição, código, marca ou grupo">
                        </div>
                    </div>
                    <div id="sp_grid"></div>
                </div>
            </div>
            <p class="text-muted small mt-2">Faturamento: valor líquido (valor dos itens menos o desconto) dos itens de produto das notas não canceladas de transações com "Gerar BI", somado pela grade do produto (as variações); produto sem grade entra como ele mesmo. Classe A: grades que somam o percentual escolhido; B: até 95%; C: o restante. "Ano ant.": posição no mesmo período do ano anterior (seta para cima: subiu; para baixo: caiu; estrela: não vendeu no ano anterior). Clique numa grade para ver os gráficos, os dados e as variações mais vendidas dela.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
