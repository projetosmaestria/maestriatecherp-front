<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php $kit = $kit ?? ['tipo' => 'P', 'rota' => 'general/standard_kits', 'titulo' => 'Padronizados', 'tela_grid' => 'padronizados', 'ajuda' => 'saxweb-padronizados', 'item' => 'produto']; ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1><?= esc($kit['titulo']) ?></h1>
            <div class="tela-acoes">
                <?= botao_ajuda($kit['ajuda'], $kit['tipo'] === 'S' ? 'os serviços padronizados' : 'os padronizados') ?>
                <button type="button" class="btn btn-outline-danger" id="btnExcluirSelecionados" disabled <?= bloqueio_permissao('015.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> <span>Excluir selecionados</span>
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('015.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('015.02') ?> href="<?= base_url($kit['rota'] . '/create') ?>" class="btn btn-primary" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Novo padronizado
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-tipo="<?= esc($kit['tipo']) ?>" data-rota="<?= esc($kit['rota']) ?>" data-tela-grid="<?= esc($kit['tela_grid']) ?>" data-item="<?= esc($kit['item']) ?>" <?= bloqueio_permissao('015.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('015.02', 'data-aviso-copiar') ?>
    <?= bloqueio_permissao('015.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, identificação, código de barras ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label class="d-block">&nbsp;</label>
                        <div class="custom-control custom-switch mt-2">
                            <input type="checkbox" class="custom-control-input" id="mostrar_inativos">
                            <label class="custom-control-label" for="mostrar_inativos">Mostrar inativos <span class="text-muted" id="qtd_inativos"></span></label>
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do padronizado, dos itens (<?= esc($kit['item']) ?>s) ou do e-commerce">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
