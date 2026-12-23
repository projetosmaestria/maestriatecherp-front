<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>MDF-e</h1>
                <p>Manifestos eletrônicos de documentos fiscais: situação na SEFAZ, percurso, veículo, carga e XML.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-consulta-de-mdfe', 'a consulta de MDF-e') ?>
                <button type="button" class="btn btn-outline-danger" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('033.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('033.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button <?= bloqueio_permissao('033.20') ?> type="button" class="btn btn-outline-secondary" id="btnAbertosSefaz" title="Ver o que a SEFAZ tem autorizado e ainda não encerrado, inclusive de outro sistema">
                    <i class="fas fa-truck-loading mr-1"></i> MDF-e em aberto na SEFAZ
                </button>
                <button <?= bloqueio_permissao('033.20') ?> type="button" class="btn btn-outline-secondary" id="btnEncerrarXml" title="Encerrar um MDF-e a partir do arquivo XML autorizado">
                    <i class="fas fa-flag-checkered mr-1"></i> Encerrar por XML
                </button>
                <a <?= bloqueio_permissao('033.01') ?> href="<?= base_url('sales/mdfe/create') ?>" class="btn btn-primary"><i class="fas fa-plus mr-1"></i> Novo MDF-e</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>" <?= bloqueio_permissao('033.20', 'data-aviso-transmitir') ?> <?= bloqueio_permissao('033.03', 'data-aviso-cancelar') ?> <?= bloqueio_permissao('033.02', 'data-aviso-damdfe') ?> <?= bloqueio_permissao('033.01', 'data-aviso-alterar') ?>>
    <div class="container-fluid">
        <div class="alert alert-light border small mb-3" role="note">
            <i class="fas fa-info-circle text-info mr-1"></i>
            Clique em um MDF-e para ver a prévia. Em "Mais ações": transmitir, consultar na SEFAZ, encerrar, cancelar, imprimir o DAMDFE, baixar e recuperar o XML.
        </div>
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-mdfe" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número, chave de acesso ou placa">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Emissão de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_serie">Série</label>
                        <select id="filtro_serie" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_transacao">Transação</label>
                        <select id="filtro_transacao" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cancelada">Cancelados</label>
                        <select id="filtro_cancelada" class="form-control">
                            <option value="">Todos</option>
                            <option value="N">Não cancelados</option>
                            <option value="S">Só cancelados</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_situacoes">Situações</label>
                        <select id="filtro_situacoes" class="form-control" multiple data-placeholder="Todas"></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do MDF-e, inclusive os que não aparecem na grid">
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
                <div id="datatable-list-mdfe"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) MDF-e selecionado(s)?</p>
        <p class="text-muted small mb-0">Só MDF-e não transmitido ou rejeitado, sem protocolo na SEFAZ, pode ser removido (com condutores, CIOT, notas, trajeto, seguros e XML). Se algum selecionado não puder, nenhum é removido.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
