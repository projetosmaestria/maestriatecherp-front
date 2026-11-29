<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Produtos locados</h1>
                <p>Quais séries estão com cada cliente, desde quando, e quais já voltaram</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-produtos-locados', 'o relatório de produtos locados') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('1042.02') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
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
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número de série, lote, produto, cliente ou nº da nota">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <?php foreach ($situacoes as $valor => $rotulo): ?>
                                <option value="<?= esc($valor, 'attr') ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_visao">Visão</label>
                        <select id="filtro_visao" class="form-control" data-segmentos>
                            <option value="itens" data-rotulo="Séries">Série a série</option>
                            <option value="produto" data-rotulo="Por produto">Somado por produto</option>
                            <option value="cliente" data-rotulo="Por cliente">Somado por cliente</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Locados de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control">
                            <option value="">Todas as liberadas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_transacao">Transação</label>
                        <select id="filtro_transacao" class="form-control" data-placeholder="Todas">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cliente_texto">Cliente</label>
                        <div class="input-group">
                            <input type="text" id="filtro_cliente_texto" class="form-control" readonly placeholder="Todos" title="Clique para escolher o cliente">
                            <input type="hidden" id="filtro_cliente">
                            <div class="input-group-append">
                                <button type="button" id="btnBuscarCliente" class="btn btn-outline-secondary" title="Escolher o cliente" aria-label="Escolher o cliente"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_produto_texto">Produtos</label>
                        <div class="input-group">
                            <input type="text" id="filtro_produto_texto" class="form-control" readonly placeholder="Todos" title="Clique para escolher um ou mais produtos">
                            <input type="hidden" id="filtro_produto">
                            <div class="input-group-append">
                                <button type="button" id="btnBuscarProduto" class="btn btn-outline-secondary" title="Acrescentar um produto" aria-label="Acrescentar um produto"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_grupo">Grupo</label>
                        <select id="filtro_grupo" class="form-control" data-placeholder="Todos">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer informação da locação, da nota, da série, do produto ou do cliente">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid desta visão (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros (volta aos locados, sem período)">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <div id="aviso_transacoes" class="alert alert-warning d-none" role="status"></div>

        <section class="card tn-card-grid" aria-label="Produtos locados">
            <div class="card-body">
                <div id="totais_relatorio" class="grid-subtitulo mb-2" aria-live="polite"></div>
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
