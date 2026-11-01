<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Modelos de DRE</h1>
                <small class="text-muted">Estruturas de blocos, contas financeiras e fórmulas para cálculo de DRE</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-modelos-de-dre', 'o cadastro de modelos de DRE') ?>
                <a <?= bloqueio_permissao('149.01') ?> href="<?= base_url('financial/dre') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-chart-line mr-1"></i> DRE Gerencial
                </a>
                <a <?= bloqueio_permissao('1006.01') ?> href="<?= base_url('financial/dre_variables') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-cubes mr-1"></i> Variáveis
                </a>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1005.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('1005.02') ?> href="<?= base_url('financial/dre_models/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo Modelo
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1005.03', 'data-aviso-alterar') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-dre-modelos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Buscar por código, nome do modelo ou descrição">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
            <div class="card-body pt-0">
                <div id="datatable-list-dre_models"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
