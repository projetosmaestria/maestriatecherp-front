<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Variáveis do DRE</h1>
                <small class="text-muted">Parâmetros e variáveis contábeis dinâmicas (ex: CMV) utilizadas nas fórmulas do DRE</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-variaveis-do-dre', 'a consulta de variáveis do DRE') ?>
                <a <?= bloqueio_permissao('149.01') ?> href="<?= base_url('financial/dre') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-chart-line mr-1"></i> DRE Gerencial
                </a>
                <a <?= bloqueio_permissao('1005.01') ?> href="<?= base_url('financial/dre_models') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-layer-group mr-1"></i> Modelos
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-dre-variaveis" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Buscar por código, nome ou identificador">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control">
                            <option value="S" selected>Ativas</option>
                            <option value="N">Inativas</option>
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
            </div>
            <div class="card-body pt-0">
                <div id="datatable-list-dre_variables"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
