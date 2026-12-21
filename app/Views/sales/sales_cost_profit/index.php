<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Vendas, custos e lucros: só o que é exclusivo desta tela */
    .vcl-abc { display: inline-block; min-width: 1.7rem; padding: .1rem .4rem; border-radius: .3rem; font-weight: 700; text-align: center; color: #fff; }
    .vcl-abc.A { background: var(--tn-ok, #15803d); } .vcl-abc.B { background: #b45309; } .vcl-abc.C { background: #64748b; }
    .vcl-negativo { color: var(--tn-erro, #b91c1c); font-weight: 600; }
    #vcl_tabela tfoot td { font-weight: 700; border-top: 2px solid var(--tn-principal, #375265); background: var(--tn-claro, #f3f6f9); }
    #vcl_tabela td.vcl-largo { min-width: 220px; }
    #vcl_kpis { grid-template-columns: repeat(auto-fill, minmax(175px, 1fr)); }
    body.tela-nova #vcl_opcoes.vcl-opcoes { min-width: 320px; padding: .75rem 1rem; }
    #vcl_selecao { font-size: .85rem; margin: -.25rem 0 .5rem; }
    #vcl_trilha .breadcrumb { background: transparent; padding: 0 0 .5rem; font-size: .9rem; flex-wrap: wrap; }
    #vcl_grafico_corpo .vcl-grafico { position: relative; height: 340px; }
    #menu_analises { min-width: 300px; max-height: 60vh; overflow-y: auto; }
    /* Prévia: faturamento mês a mês em barras */
    .vcl-mes { display: grid; grid-template-columns: 4.2rem 1fr auto; gap: .5rem; align-items: center; font-size: .8rem; margin-bottom: .2rem; }
    .vcl-mes-barra { background: #eef2f5; border-radius: .25rem; height: .55rem; overflow: hidden; }
    .vcl-mes-barra span { display: block; height: 100%; background: var(--tn-principal, #375265); }
    .vcl-mes-valor { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .vcl-mes-valor small { color: #64748b; margin-left: .35rem; }
    .vcl-opcoes .form-group { margin-bottom: .6rem; }
    @media (max-width: 576px) { #vcl_kpis { grid-template-columns: 1fr 1fr; } #vcl_tabela td.vcl-largo { min-width: 0; } body.tela-nova #vcl_opcoes.vcl-opcoes { min-width: 0; width: calc(100vw - 2rem); } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Vendas, custos e lucros</h1>
                <p>Faturamento, custo e lucro dos produtos e serviços vendidos, agrupados como você escolher, com o lucro esperado pelo preço de tabela e a curva ABC.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-vendas-custos-e-lucros', 'o relatório de vendas, custos e lucros') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros e o agrupamento atuais</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('321.01', 'data-aviso-produtos') ?> <?= bloqueio_permissao('337.01', 'data-aviso-servicos') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="vcl_filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="vcl_itens">Itens</label>
                        <select id="vcl_itens" class="form-control" data-segmentos>
                            <option value="produtos">Produtos</option>
                            <option value="servicos">Serviços</option>
                            <option value="tudo">Tudo</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="vcl_agrupar">Agrupar por</label>
                        <select id="vcl_agrupar" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="vcl_periodo">Período</label>
                        <select id="vcl_periodo" class="form-control">
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="vcl_datas">
                        <label for="vcl_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="vcl_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="vcl_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="vcl_filial">Empresa</label>
                        <select id="vcl_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="vcl_custo">Custo</label>
                        <select id="vcl_custo" class="form-control" data-segmentos>
                            <?php foreach ($custos as $valor => $nome): ?>
                                <option value="<?= $valor ?>" data-rotulo="<?= $valor === 'medio' ? 'Médio' : 'Último' ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="vcl_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="vcl_texto" class="form-control" autocomplete="off" placeholder="Nome ou código nas linhas do agrupamento">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="vcl_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="dropdown">
                            <button type="button" id="btnOpcoes" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" data-display="static" aria-expanded="false" title="Data, transações, frete e curva ABC">
                                <i class="fas fa-cog mr-1"></i> Opções <span class="badge badge-secondary d-none" id="vcl_opcoes_qtd"></span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right vcl-opcoes" id="vcl_opcoes" aria-labelledby="btnOpcoes">
                                <div class="form-group">
                                    <label for="vcl_tipo_data">Data considerada</label>
                                    <select id="vcl_tipo_data" class="form-control">
                                        <?php foreach ($datas as $valor => $nome): ?>
                                            <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                                        <?php endforeach ?>
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label for="vcl_transacoes">Vendas consideradas</label>
                                    <select id="vcl_transacoes" class="form-control">
                                        <?php foreach ($transacoes as $valor => $nome): ?>
                                            <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                                        <?php endforeach ?>
                                    </select>
                                    <small class="ajuda">Para tirar ou incluir uma transação (ex.: devolução de sucata, bonificação), use o filtro avançado "Transação".</small>
                                </div>
                                <div class="form-group">
                                    <label for="vcl_comparar">Comparar os quadros com</label>
                                    <select id="vcl_comparar" class="form-control">
                                        <?php foreach ($comparacoes as $valor => $nome): ?>
                                            <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                                        <?php endforeach ?>
                                    </select>
                                </div>
                                <div class="custom-control custom-checkbox mb-2">
                                    <input type="checkbox" class="custom-control-input" id="vcl_somar_frete">
                                    <label class="custom-control-label" for="vcl_somar_frete">Somar o frete ao faturamento</label>
                                </div>
                                <div class="form-group">
                                    <label for="vcl_abc_base">Curva ABC por</label>
                                    <select id="vcl_abc_base" class="form-control">
                                        <?php foreach ($bases_abc as $valor => $nome): ?>
                                            <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                                        <?php endforeach ?>
                                    </select>
                                </div>
                                <div class="form-group d-flex" style="gap:.5rem">
                                    <div>
                                        <label for="vcl_abc_a">Classe A até</label>
                                        <div class="input-group"><input type="number" id="vcl_abc_a" class="form-control" value="80" min="1" max="99" step="1"><div class="input-group-append"><span class="input-group-text">%</span></div></div>
                                    </div>
                                    <div>
                                        <label for="vcl_abc_b">Classe B mais</label>
                                        <div class="input-group"><input type="number" id="vcl_abc_b" class="form-control" value="15" min="0" max="98" step="1"><div class="input-group-append"><span class="input-group-text">%</span></div></div>
                                    </div>
                                </div>
                                <small class="ajuda d-block">A: as linhas que somam os primeiros <span id="vcl_abc_a_texto">80</span>% do acumulado; B: as seguintes até <span id="vcl_abc_ab_texto">95</span>%; C: o restante.</small>
                            </div>
                        </div>
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com produto, cliente, vendedor, transação e outros campos das vendas">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <div class="dropdown">
                            <button type="button" id="btnAnalises" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" title="Salvar e abrir análises (agrupamento, colunas, opções e filtros)">
                                <i class="fas fa-bookmark mr-1"></i> Análises
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_analises" aria-labelledby="btnAnalises"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </div>

        <div class="kpis mb-2" id="vcl_kpis" aria-live="polite"></div>
        <div class="alert alert-warning py-2 small d-none" id="vcl_sem_custo" role="status"></div>
        <p class="text-muted small mb-1" id="vcl_unidades"></p>
        <p class="text-muted small mb-3" id="vcl_comparacao"></p>

        <div class="card mb-3">
            <div class="card-header py-2">
                <a href="#vcl_grafico_corpo" class="d-flex align-items-center text-reset" data-toggle="collapse" role="button" aria-expanded="false" aria-controls="vcl_grafico_corpo">
                    <i class="fas fa-chart-bar mr-2 text-muted"></i><span id="vcl_grafico_titulo">10 maiores por lucro</span>
                    <i class="fas fa-angle-down ml-auto"></i>
                </a>
            </div>
            <div id="vcl_grafico_corpo" class="collapse">
                <div class="card-body"><div class="vcl-grafico"><canvas id="vcl_grafico" aria-label="Gráfico dos 10 maiores por lucro"></canvas></div></div>
            </div>
        </div>

        <nav id="vcl_trilha" class="d-none" aria-label="Detalhamento"></nav>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="vcl_grid"></div>
            </div>
        </div>
        <p class="text-muted small">
            Itens de produto e/ou de serviço (em "Itens") das notas não canceladas do período. Faturamento líquido = valor dos itens menos o desconto; custo = quantidade × custo
            gravado no item da nota (médio ou último); % de lucro = lucro ÷ faturamento líquido; lucro esperado = preço de tabela × quantidade − custo.
            Devoluções de venda entram com valores negativos, na data da devolução; a devolução de uma venda que não entra no relatório (ex.: venda entre lojas sem "Gerar BI") fica de fora. Os percentuais da linha de total são calculados sobre os totais.
            Clique numa linha para ver o resumo, o mês a mês e detalhar por outro agrupamento; o duplo clique detalha direto.
        </p>
    </div>
</div>

<?= $this->endSection() ?>
