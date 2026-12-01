<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Descontos de duplicatas</h1>
                <p>Borderôs de desconto de títulos a receber no banco: juros, IOF, contrato e o valor que entra na conta</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-descontos-de-duplicatas', 'os descontos de duplicatas') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnSelecionados" disabled>
                        <i class="fas fa-check-square mr-1"></i> <span>Selecionados</span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item text-danger" href="#" id="btnExcluirSelecionados" <?= bloqueio_permissao('129.06') ?>><i class="fas fa-trash-alt fa-fw mr-2"></i>Excluir descontos</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('129.07') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('129.02') ?> href="<?= base_url('financial/bill_discounts/create') ?>" class="btn btn-primary"><i class="fas fa-plus mr-1"></i> Novo desconto</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('129.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('129.04', 'data-aviso-efetuar') ?>
    <?= bloqueio_permissao('129.05', 'data-aviso-estornar') ?> <?= bloqueio_permissao('129.06', 'data-aviso-excluir') ?> <?= bloqueio_permissao('129.07', 'data-aviso-imprimir') ?> <?= bloqueio_permissao('129.07', 'data-aviso-imprimir-relatorio') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.4rem" id="situacoes" role="radiogroup" aria-label="Situação">
                    <button type="button" class="btn btn-sm btn-outline-secondary chip-situacao" data-situacao="" role="radio" aria-checked="true">Todos <span class="badge badge-light ml-1 qtd" data-qtd="todos">0</span></button>
                    <?php foreach ($situacoes as $codigo => $nome): ?>
                        <button type="button" class="btn btn-sm btn-outline-secondary chip-situacao" data-situacao="<?= $codigo ?>" role="radio" aria-checked="false">
                            <span class="selo-situacao selo-<?= $codigo ?>"></span><?= esc($nome) ?> <span class="badge badge-light ml-1 qtd" data-qtd="<?= $codigo ?>">0</span>
                        </button>
                    <?php endforeach ?>
                </div>
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código, empresa, fornecedor, conta ou histórico">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Desconto de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do desconto, da conta ou do fornecedor">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)"><i class="fas fa-columns mr-1"></i> Colunas</button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<style>
    .selo-situacao { display: inline-block; width: .65rem; height: .65rem; border-radius: 50%; margin-right: .35rem; vertical-align: middle; }
    .selo-A { background: #d97706; } .selo-D { background: #16a34a; }
    body.tela-nova .tela .chip-situacao[aria-checked="true"], .chip-situacao[aria-checked="true"] { background: #e8eef6; border-color: #3d5170; color: #1f2d3d; font-weight: 600; box-shadow: inset 0 0 0 1px #3d5170; }
</style>

<?= $this->endSection() ?>
