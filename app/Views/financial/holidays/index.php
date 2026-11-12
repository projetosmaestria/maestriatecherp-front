<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Feriados</h1>
                <p>Dias sem expediente de cada empresa, usados pela cobrança automática e pelas aulas do Pedagógico.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-feriados', 'o cadastro de feriados') ?>
                <button type="button" class="btn btn-outline-danger" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('1026.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1026.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('1026.02') ?> href="<?= base_url('financial/holidays/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo feriado
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1026.03', 'data-aviso-alterar') ?> data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-feriados" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, empresa ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control" title="Feriados que terminam nesta data ou depois">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control" title="Feriados que começam nesta data ou antes">
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="ativos" selected>Ativos</option>
                            <option value="inativos">Inativos</option>
                            <option value="todos">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="administrativos" data-rotulo="Administrativos">Administrativos</option>
                            <option value="pedagogicos" data-rotulo="Pedagógico">Do Pedagógico</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do feriado, inclusive os que não aparecem na grid">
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
                <div id="datatable-list-holidays"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) feriado(s) selecionado(s)?</p>
        <p class="text-muted small mb-0">Feriados do Pedagógico (de turmas) só são removidos pelo SAX desktop, que recalcula a pré-pauta das aulas; se algum estiver na seleção, nenhum é removido.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
