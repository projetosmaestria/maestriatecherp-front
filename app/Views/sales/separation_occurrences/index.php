<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Painel de estatísticas desta tela (rankings com barra de proporção); cabeçalho, filtros e grid seguem telas.css */
    #estatisticas .kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    @media (max-width: 767.98px) { #estatisticas .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } #estatisticas .kpi-valor { font-size: 1.15rem; } }
    .so-rankings { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: .75rem; margin-top: .75rem; }
    .so-ranking { margin: 0; }
    .so-ranking .card-body { padding: 12px 16px; }
    .so-ranking h2 { font-size: 0.9375rem; font-weight: 600; margin: 0 0 2px; color: var(--tn-escuro, #1e1d3f); }
    .so-ranking .so-ajuda { font-size: 0.75rem; color: var(--tn-texto-2, #5b6b7c); margin: 0 0 8px; }
    .so-lista { list-style: none; margin: 0; padding: 0; }
    .so-item { display: block; width: 100%; text-align: left; background: none; border: 0; border-radius: 8px; padding: 7px 8px; color: inherit; cursor: pointer; }
    .so-item:hover, .so-item:focus-visible { background: var(--tn-claro, #e3f5f4); outline: none; }
    .so-item.ativo { background: var(--tn-claro, #e3f5f4); box-shadow: inset 3px 0 0 var(--tn-principal, #1e1d3f); }
    .so-linha { display: flex; align-items: baseline; gap: .5rem; min-width: 0; }
    .so-pos { flex: 0 0 1.4rem; font-size: 0.75rem; color: var(--tn-texto-3, #8796a5); font-variant-numeric: tabular-nums; }
    .so-nome { flex: 1 1 auto; min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .so-valor { flex: 0 0 auto; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--tn-texto, #1f2a37); }
    .so-detalhe { display: block; margin: 2px 0 0 1.9rem; font-size: 0.75rem; color: var(--tn-texto-2, #5b6b7c); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .so-barra { display: block; height: 6px; margin: 5px 0 0 1.9rem; background: var(--tn-borda-suave, #eef1f4); border-radius: 4px; overflow: hidden; }
    .so-barra > span { display: block; height: 100%; background: var(--tn-principal, #1e1d3f); border-radius: 0 4px 4px 0; }
    .so-vazio { font-size: 0.8125rem; color: var(--tn-texto-2, #5b6b7c); padding: 8px; }
    .so-tipos { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .6rem; }
    .so-tipos .badge { font-weight: 500; font-size: 0.75rem; }
    .so-carregando { opacity: .55; transition: opacity .15s; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Ocorrências da separação</h1>
                <p>Leituras recusadas na separação dos pedidos de venda e na conferência do recebimento dos pedidos de compra: itens que mais geram erro e quem os separou ou conferiu</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ocorrencias-da-separacao', 'as ocorrências da separação') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('1017.02') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF (com o resumo)</a>
                    </div>
                </div>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código lido, produto, cliente, fornecedor, mensagem ou nº do pedido">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo_pedido">Tipo de pedido</label>
                        <select id="filtro_tipo_pedido" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="V" data-rotulo="Venda">Venda (separação)</option>
                            <option value="C" data-rotulo="Compra">Compra (conferência do recebimento)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Ocorrência</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="">Todas</option>
                            <?php foreach ($tipos as $valor => $rotulo): ?>
                                <option value="<?= esc($valor, 'attr') ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_usuario">Colaborador</label>
                        <select id="filtro_usuario" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_produto">Cód. produto</label>
                        <input type="text" inputmode="numeric" id="filtro_produto" class="form-control" autocomplete="off" placeholder="Todos">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_orcamento">Pedido</label>
                        <input type="text" inputmode="numeric" id="filtro_orcamento" class="form-control" autocomplete="off" placeholder="Todos">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer informação da ocorrência, do produto, do pedido ou da separação">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros (volta aos últimos 30 dias)">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <section id="estatisticas" aria-label="Estatísticas do período" aria-live="polite">
            <div class="kpis">
                <div class="kpi">
                    <div class="kpi-topo"><span class="kpi-icone"><i class="fas fa-box-open" aria-hidden="true"></i></span><span class="kpi-titulo">Separações e conferências</span></div>
                    <div class="kpi-valor" id="kpi_sessoes">—</div>
                    <div class="kpi-var kpi-neutro" id="kpi_sessoes_det">&nbsp;</div>
                </div>
                <div class="kpi">
                    <div class="kpi-topo"><span class="kpi-icone"><i class="fas fa-barcode" aria-hidden="true"></i></span><span class="kpi-titulo">Leituras aceitas</span></div>
                    <div class="kpi-valor" id="kpi_leituras">—</div>
                    <div class="kpi-var kpi-neutro" id="kpi_leituras_det">&nbsp;</div>
                </div>
                <div class="kpi">
                    <div class="kpi-topo"><span class="kpi-icone"><i class="fas fa-exclamation-triangle" aria-hidden="true"></i></span><span class="kpi-titulo">Ocorrências</span></div>
                    <div class="kpi-valor" id="kpi_ocorrencias">—</div>
                    <div class="kpi-var kpi-neutro" id="kpi_ocorrencias_det">&nbsp;</div>
                </div>
                <div class="kpi">
                    <div class="kpi-topo"><span class="kpi-icone"><i class="fas fa-percentage" aria-hidden="true"></i></span><span class="kpi-titulo">Taxa de erro</span></div>
                    <div class="kpi-valor" id="kpi_taxa">—</div>
                    <div class="kpi-var kpi-neutro" id="kpi_taxa_det">ocorrências ÷ leituras feitas</div>
                </div>
            </div>
            <div class="so-tipos" id="por_tipo"></div>
            <div class="so-rankings">
                <section class="card so-ranking" aria-labelledby="titulo_rank_produtos">
                    <div class="card-body">
                        <h2 id="titulo_rank_produtos">Produtos com mais ocorrências</h2>
                        <p class="so-ajuda">Clique em um produto para ver só as ocorrências dele na grid.</p>
                        <ol class="so-lista" id="rank_produtos"></ol>
                    </div>
                </section>
                <section class="card so-ranking" aria-labelledby="titulo_rank_colab">
                    <div class="card-body">
                        <h2 id="titulo_rank_colab">Colaboradores e taxa de erro</h2>
                        <p class="so-ajuda">Ocorrências de cada colaborador (na separação e na conferência do recebimento) e a parte das leituras dele que foi recusada. Clique para filtrar.</p>
                        <ol class="so-lista" id="rank_colaboradores"></ol>
                    </div>
                </section>
            </div>
        </section>

        <section class="card tn-card-grid mt-3" aria-label="Ocorrências">
            <div class="card-body">
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
