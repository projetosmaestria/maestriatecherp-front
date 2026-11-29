<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Pedidos por produto</h1>
                <p>Quanto de cada produto está nos pedidos e orçamentos de venda: item a item ou somado por produto</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-pedidos-por-produto', 'o relatório de pedidos por produto') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('026.01') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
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
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nº do pedido, produto (nome, código, referência ou código de barras) ou cliente">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_visao">Visão</label>
                        <select id="filtro_visao" class="form-control" data-segmentos>
                            <option value="itens" data-rotulo="Itens">Item a item</option>
                            <option value="produto" data-rotulo="Por produto">Somado por produto</option>
                        </select>
                    </div>
                    <div class="form-group d-none" id="grupo_agrupar">
                        <label for="filtro_agrupar">Somar por</label>
                        <select id="filtro_agrupar" class="form-control">
                            <?php foreach ($agrupamentos as $valor => $rotulo): ?>
                                <option value="<?= esc($valor, 'attr') ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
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
                        <label for="filtro_data_base">Data usada no período</label>
                        <select id="filtro_data_base" class="form-control">
                            <?php foreach ($datas as $valor => $rotulo): ?>
                                <option value="<?= esc($valor, 'attr') ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_fase">Pedidos ou orçamentos</label>
                        <select id="filtro_fase" class="form-control" data-segmentos>
                            <option value="pedidos">Pedidos</option>
                            <option value="orcamentos">Orçamentos</option>
                            <option value="ambos" data-rotulo="Os dois">Pedidos e orçamentos</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" multiple data-placeholder="Padrão da fase">
                            <optgroup label="Pedidos" data-fase="P">
                                <?php foreach ($situacoes['P'] as $valor => $rotulo): ?>
                                    <option value="P:<?= esc($valor, 'attr') ?>"><?= esc($rotulo) ?></option>
                                <?php endforeach ?>
                            </optgroup>
                            <optgroup label="Orçamentos" data-fase="O">
                                <?php foreach ($situacoes['O'] as $valor => $rotulo): ?>
                                    <option value="O:<?= esc($valor, 'attr') ?>"><?= esc($rotulo) ?> (orçamento)</option>
                                <?php endforeach ?>
                            </optgroup>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control">
                            <?php foreach ($tipos as $valor => $rotulo): ?>
                                <option value="<?= esc($valor, 'attr') ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control">
                            <option value="">Todas as liberadas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor">Vendedor/técnico</label>
                        <select id="filtro_vendedor" class="form-control" data-placeholder="Todos">
                            <option value="">Todos</option>
                        </select>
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
                    <div class="form-group">
                        <label for="filtro_marca" id="rotulo_marca">Marca</label>
                        <select id="filtro_marca" class="form-control" data-placeholder="Todas">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_fornecedor_texto">Último fornecedor do produto</label>
                        <div class="input-group">
                            <input type="text" id="filtro_fornecedor_texto" class="form-control" readonly placeholder="Todos" title="Clique para escolher o fornecedor">
                            <input type="hidden" id="filtro_fornecedor">
                            <div class="input-group-append">
                                <button type="button" id="btnBuscarFornecedor" class="btn btn-outline-secondary" title="Escolher o fornecedor" aria-label="Escolher o fornecedor"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer informação do item, do pedido, do produto ou do cliente">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros (volta ao mês atual)">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Pedidos por produto">
            <div class="card-body">
                <div id="totais_relatorio" class="grid-subtitulo mb-2" aria-live="polite"></div>
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
