<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Movimentação de produtos do inventário</h1>
                <p>As notas fiscais de cada produto desde o último inventário encerrado da empresa até a data, com o saldo nota a nota.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-movimentacao-de-produtos-do-inventario', 'a movimentação de produtos do inventário') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados e as notas</h6>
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
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-movimento" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_filial" class="obrigatorio">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data" class="obrigatorio">Movimentos até</label>
                        <input type="date" id="filtro_data" class="form-control" min="1901-01-01" max="2099-12-31">
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_produto_texto">Produto</label>
                        <div class="input-group">
                            <input type="hidden" id="filtro_produto">
                            <button type="button" id="filtro_produto_texto" class="form-control text-left text-truncate text-muted">Todos os produtos dos tipos marcados</button>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-default" id="filtro_produto_buscar" title="Buscar um produto"><i class="fa fa-search"></i></button>
                                <button type="button" class="btn btn-default d-none" id="filtro_produto_limpar" title="Voltar para todos os produtos"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_unidade">Unidade</label>
                        <select id="filtro_unidade" class="form-control" data-segmentos>
                            <option value="entrada" data-rotulo="Entrada">Padrão de entrada</option>
                            <option value="saida" data-rotulo="Saída">Padrão de saída</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Saldo</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="todas">Todos</option>
                            <option value="negativo">Negativo</option>
                            <option value="positivo">Positivo</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_sem_movimento">Sem inventário nem nota</label>
                        <select id="filtro_sem_movimento" class="form-control" data-segmentos>
                            <option value="N">Ocultar</option>
                            <option value="S">Exibir</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código, descrição, código de barras ou referência">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="dropdown">
                            <button type="button" id="btnTipos" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" data-boundary="viewport"
                                title="Tipos de produto que entram no relatório (sem produto escolhido)">
                                <i class="fas fa-tags mr-1"></i> Tipos <span class="badge badge-secondary" id="qtd_tipos"></span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right p-2" id="menu_tipos" style="min-width: 260px">
                                <div class="d-flex justify-content-between mb-2">
                                    <button type="button" class="btn btn-sm btn-link p-0" id="tipos_todos">Marcar todos</button>
                                    <button type="button" class="btn btn-sm btn-link p-0" id="tipos_nenhum">Desmarcar todos</button>
                                </div>
                                <div id="lista_tipos"></div>
                            </div>
                        </div>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div class="alert alert-warning d-none mb-3" id="alerta_movimento" role="alert"></div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="row mb-3 mx-0 px-2 pt-3">
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">Inventário base</div>
                        <div id="mov_inventario">—</div>
                    </div>
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">Período das notas</div>
                        <div id="mov_periodo">—</div>
                    </div>
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">Produtos</div>
                        <div id="mov_total" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">Com saldo negativo</div>
                        <div id="mov_negativos" class="grid-numero">—</div>
                    </div>
                </div>
                <div id="datatable-movimento"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
