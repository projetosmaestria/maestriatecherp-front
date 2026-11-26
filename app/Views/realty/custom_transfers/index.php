<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Repasse personalizado</h1>
                <p>Apure os repasses pagos aos proprietários por período ou por ordem de repasse e imprima o relatório por proprietário, com os tributos das NFS-e e os extras.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-repasse-personalizado', 'o repasse personalizado') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('457.01') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('457.01') ?> href="<?= base_url('realty/custom_transfers/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo repasse
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('457.01', 'data-aviso-repasse') ?> <?= bloqueio_permissao('456.01', 'data-aviso-ordem') ?>
    <?= bloqueio_permissao('002.01', 'data-aviso-proprietario') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-repasse" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Proprietário, locatário, usuário ou nº do relatório/ordem">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                            <option value="0">Relatórios de todas as empresas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_proprietario_texto">Proprietário</label>
                        <div class="input-group">
                            <input type="text" id="filtro_proprietario_texto" class="form-control" readonly placeholder="Todos os proprietários">
                            <input type="hidden" id="filtro_proprietario">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarProprietario" title="Escolher o proprietário"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparProprietario" title="Todos os proprietários"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_locatario_texto">Locatário</label>
                        <div class="input-group">
                            <input type="text" id="filtro_locatario_texto" class="form-control" readonly placeholder="Todos os locatários">
                            <input type="hidden" id="filtro_locatario">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarLocatario" title="Escolher o locatário"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparLocatario" title="Todos os locatários"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cadastro_inicio">Apurado de</label>
                        <input type="date" id="filtro_cadastro_inicio" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_cadastro_fim">até</label>
                        <input type="date" id="filtro_cadastro_fim" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do relatório, inclusive os que não aparecem na grid">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão">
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
                <div class="d-flex flex-wrap justify-content-between align-items-center mb-2" style="gap:.5rem">
                    <div id="totais_repasse" class="small" aria-live="polite"></div>
                    <button type="button" class="btn btn-outline-danger btn-sm" id="btnExcluirSelecionados" disabled title="Excluir os relatórios selecionados (itens e relatório)">
                        <i class="fas fa-trash-alt mr-1"></i> Excluir
                    </button>
                </div>
                <div id="datatable-list-repasse"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
