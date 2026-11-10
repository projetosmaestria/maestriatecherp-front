<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Redes e bandeiras de cartão</h1>
                <p>Bandeiras de cada rede (adquirente) por tipo, usadas nos cartões das contas movimento e na baixa por link de pagamento.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-redes-e-bandeiras', 'o cadastro de redes e bandeiras de cartão') ?>
                <button type="button" id="btnRedes" class="btn btn-outline-secondary" title="Cadastrar, renomear e excluir redes">
                    <i class="fas fa-network-wired mr-1"></i> Redes
                </button>
                <button type="button" class="btn btn-outline-danger" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('1025.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionadas
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1025.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('1025.02') ?> href="<?= base_url('financial/card_brands/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Nova bandeira
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1025.02', 'data-aviso-novo') ?> <?= bloqueio_permissao('1025.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('1025.04', 'data-aviso-excluir') ?> data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>">
    <div class="container-fluid">
        <div id="aviso_sem_tabela" class="alert alert-warning d-none" role="alert">
            <i class="fas fa-database mr-2"></i><span class="texto"></span>
        </div>
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-bandeiras" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Bandeira, rede ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_rede">Rede</label>
                        <select id="filtro_rede" class="form-control">
                            <option value="" data-fixa>Todas</option>
                            <option value="0" data-fixa>(sem rede)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="01">Débito</option>
                            <option value="02">Crédito</option>
                            <option value="03">Voucher</option>
                            <option value="06" data-rotulo="PIX">PIX/QR Code</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da bandeira, inclusive os que não aparecem na grid">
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
        </div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="datatable-list-card-brands"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente a(s) bandeira(s) selecionada(s)?</p>
        <p class="text-muted small mb-0">Bandeiras usadas em cartões das contas movimento não podem ser removidas; nesse caso nenhuma é removida.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
