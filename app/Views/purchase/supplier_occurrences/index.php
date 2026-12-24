<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Ocorrências de fornecedor</h1>
                <p>Reclamações, elogios, não conformidades, fraudes e auditorias dos fornecedores, com o plano de ação de cada uma.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ocorrencias-de-fornecedor', 'as ocorrências de fornecedor') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1030.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('1030.02') ?> href="<?= base_url('purchase/supplier_occurrences/create') ?>" id="btnNovaOcorrencia" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Nova ocorrência
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1030.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('1030.04', 'data-aviso-excluir') ?> <?= bloqueio_permissao('002.01', 'data-aviso-fornecedor') ?>
    <?= bloqueio_permissao('1030.06', 'data-aviso-encerrar') ?> <?= bloqueio_permissao('1030.05', 'data-aviso-imprimir') ?> <?= bloqueio_permissao('1030.02', 'data-aviso-nova') ?>
    <?= bloqueio_permissao('028.01', 'data-aviso-pedidos') ?> <?= bloqueio_permissao('027.01', 'data-aviso-orcamentos') ?> <?= bloqueio_permissao('033.01', 'data-aviso-notas') ?> <?= bloqueio_permissao('1029.01', 'data-aviso-avaliacao') ?>>
    <div class="container-fluid">
        <div class="alert alert-light border d-none" id="aviso_avaliacao_desligada" role="status">
            <i class="fas fa-info-circle mr-1 text-primary"></i>
            As ocorrências ficam registradas, mas só mudam a nota do fornecedor com a <b>avaliação de fornecedores</b> ligada
            (Parâmetros &gt; Parâmetros do sistema &gt; Compras: avaliação de fornecedores).
        </div>

        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-ocorrencias" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Fornecedor, CNPJ, descrição, plano, nº do pedido ou da nota">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="A">Abertas</option>
                            <option value="E">Encerradas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="">Todos</option>
                            <?php foreach ($tipos as $valor => $texto): ?>
                                <option value="<?= $valor ?>"><?= esc($texto) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicio">De</label>
                        <input type="date" id="filtro_data_inicio" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_fim">Até</label>
                        <input type="date" id="filtro_data_fim" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer dado da ocorrência ou do fornecedor, inclusive os que não aparecem na grid">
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
                <div class="d-flex flex-wrap justify-content-end align-items-center mb-2" style="gap:.5rem">
                    <button <?= bloqueio_permissao('1030.04') ?> type="button" id="btnRemoverSelecionados" class="btn btn-outline-danger btn-sm" disabled>
                        <i class="fas fa-trash-alt mr-1"></i> Remover <span id="qtd_selecionados"></span>
                    </button>
                </div>
                <div id="datatable-list-ocorrencias"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
