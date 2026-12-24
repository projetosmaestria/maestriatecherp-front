<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Necessidades de montagem</h1>
                <p>Itens de pedidos de venda que precisam ser montados, descontando o estoque do setor e o que já está em lote</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-necessidades-de-montagem', 'as necessidades de montagem') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('063.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header" id="cabecalho_exportar">Com os filtros e as quantidades da grid</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Relatório em PDF</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" data-modelo="pedido"><i class="fas fa-file-pdf text-danger mr-2"></i>Por pedido</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" data-modelo="produto"><i class="fas fa-file-pdf text-danger mr-2"></i>Por produto</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('063.02') ?> type="button" id="btnGerarLote" class="btn btn-primary" title="Abre um lote de montagem novo com os itens marcados, para revisar e salvar">
                        <i class="fas fa-dolly-flatbed mr-1"></i> Gerar lote <span id="qtd_lote"></span>
                    </button>
                    <button type="button" class="btn btn-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Mais opções do lote">
                        <span class="sr-only">Mais opções do lote</span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item" href="#" id="btnAcrescentarLote" <?= bloqueio_permissao('063.03') ?>><i class="fas fa-plus-square fa-fw mr-2 text-muted"></i>Acrescentar a um lote aberto</a>
                        <a class="dropdown-item" href="#" id="btnCriarMontagem" <?= bloqueio_permissao('063.02') ?>><i class="fas fa-cubes fa-fw mr-2 text-muted"></i>Criar Montagem com os itens marcados</a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item" href="<?= base_url('purchase/assembly_batch') ?>" <?= bloqueio_permissao('063.01') ?>><i class="fas fa-list fa-fw mr-2 text-muted"></i>Ver os lotes de montagem</a>
                    </div>
                </div>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('063.02', 'data-aviso-gerar') ?> <?= bloqueio_permissao('063.03', 'data-aviso-acrescentar') ?>
    <?= bloqueio_permissao('063.01', 'data-aviso-lotes') ?> <?= bloqueio_permissao('009.01', 'data-aviso-produto') ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-necessidade" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Pedido, ID interna, cliente, produto ou referência">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_setor">Setor de origem</label>
                        <select id="filtro_setor" class="form-control">
                            <option value="">Todos os setores</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Pedidos</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="aberto,parcial" selected data-rotulo="Abertos e parciais">Em aberto e faturados em parte</option>
                            <option value="aberto">Em aberto</option>
                            <option value="parcial" data-rotulo="Fat. parcial">Faturados em parte</option>
                            <option value="aberto,parcial,orcamento" data-rotulo="+ Orçamentos">Pedidos e orçamentos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control">
                            <option value="">Todas</option>
                            <option value="qualquer">(qualquer) — pedido sem empresa</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cliente_texto">Cliente</label>
                        <div class="input-group">
                            <input type="hidden" id="filtro_cliente">
                            <span id="filtro_cliente_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher o cliente">Todos</span>
                            <div class="input-group-append">
                                <button type="button" id="filtro_cliente_buscar" class="btn btn-default" title="Escolher o cliente"><i class="fa fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor_texto">Vendedor</label>
                        <div class="input-group">
                            <input type="hidden" id="filtro_vendedor">
                            <span id="filtro_vendedor_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher o vendedor">Todos</span>
                            <div class="input-group-append">
                                <button type="button" id="filtro_vendedor_buscar" class="btn btn-default" title="Escolher o vendedor"><i class="fa fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_cadastro_inicial">Cadastro de</label>
                        <input type="date" id="filtro_data_cadastro_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_cadastro_final">Cadastro até</label>
                        <input type="date" id="filtro_data_cadastro_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_periodo">Período dos pedidos</label>
                        <select id="filtro_periodo" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="90" data-rotulo="90 dias">Últimos 90 dias</option>
                            <option value="365" data-rotulo="1 ano">Último ano</option>
                            <option value="datas" data-rotulo="Datas">Pelas datas ao lado</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_pedido_inicial">Pedido de</label>
                        <input type="date" id="filtro_data_pedido_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_pedido_final">Pedido até</label>
                        <input type="date" id="filtro_data_pedido_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label class="d-block">Opções</label>
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input" id="filtro_considerar" checked>
                            <label class="custom-control-label" for="filtro_considerar" title="Desconta o estoque real do setor, o que está montando e o mínimo">Considerar estoque e montagens</label>
                        </div>
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input" id="filtro_acabados" checked>
                            <label class="custom-control-label" for="filtro_acabados">Só produtos acabados</label>
                        </div>
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input" id="filtro_destacados">
                            <label class="custom-control-label" for="filtro_destacados">Só pedidos destacados</label>
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com campos do pedido, do cliente, do produto e números da conta">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar os filtros e as quantidades editadas">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Necessidades de montagem">
            <div class="card-body">
                <div id="aviso_tela" class="alert alert-info py-2 small d-none" role="status"></div>
                <div id="datatable-list-necessidade-montagem"></div>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: "Montar" editável na grid */
    .nm-montar .input-group { min-width: 110px; max-width: 150px; margin-left: auto; }
    .nm-montar.nm-alterado .form-control { border-color: #375265; font-weight: 600; }
    .nm-conta td { border-top: 1px dashed #e5e9f0; padding: .3rem .25rem; }
</style>
<?= $this->endSection() ?>
