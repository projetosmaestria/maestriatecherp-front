<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .situacao-lote { display: inline-block; padding: .15rem .55rem; border-radius: 1rem; font-size: .78rem; font-weight: 600; white-space: nowrap; }
    .situacao-ABERTO { background: #e8f1fb; color: #1d5fa8; }
    .situacao-CONFIRMADO { background: #e6f4ea; color: #1e7b34; }
    .situacao-EM_SEPARACAO { background: #fff4e0; color: #9a5b00; }
    .situacao-SEPARADO { background: #f1e8fb; color: #6b3fa0; }
    .situacao-FECHADO { background: #eef0f2; color: #5f6b76; }
    .filtro-situacoes .custom-control { margin-right: 1rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Formar lote</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-formar-lote', 'os lotes de pedidos') ?>
                <button type="button" class="btn btn-outline-danger" id="btnExcluirSelecionados" disabled <?= bloqueio_permissao('331.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> <span>Excluir selecionados</span>
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('331.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('331.02') ?> href="<?= base_url('general/order_lots/create') ?>" class="btn btn-primary" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Novo lote
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('331.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('331.04', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('331.06', 'data-aviso-imprimir') ?> <?= bloqueio_permissao('331.07', 'data-aviso-fechar') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Lote, descrição, entregador, motorista ou placa">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições: situação, datas, entregador, motorista, responsável, veículo, região e sub-região dos pedidos">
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
                <div class="filtro-situacoes d-flex flex-wrap align-items-center mb-1" id="filtro_situacoes" aria-label="Situações dos lotes"></div>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <p class="ajuda mb-0 mt-1">O lote junta orçamentos ou pedidos de venda de uma entrega. O caminho é: formar (aberto) → confirmar os pedidos → separar (no SAX desktop) → fechar. Clique na linha para ver os pedidos do lote.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
