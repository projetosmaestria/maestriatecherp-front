<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
    /* Período vencido (data limite passou sem as férias completas), como o destaque do desktop */
    #datatable-ferias-lista tr.linha-vencida > td:first-child { box-shadow: inset 3px 0 0 #dc3545; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Controle de férias</h1>
                <p>Períodos aquisitivos dos colaboradores, a data limite para conceder as férias, o gozo e o abono pecuniário. Os vencidos aparecem em destaque.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-controle-de-ferias', 'o controle de férias') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('204.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('204.02') ?> href="<?= base_url('financial/vacations/create') ?>" class="btn btn-primary" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Lançar férias
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('204.02', 'data-aviso-novo') ?> <?= bloqueio_permissao('204.03', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('204.04', 'data-aviso-excluir') ?> <?= bloqueio_permissao('204.05', 'data-aviso-relatorios') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Colaborador, código, função ou departamento">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="A">Aberto</option>
                            <option value="P">Parcial</option>
                            <option value="T">Total</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vencimento">Vencimento</label>
                        <select id="filtro_vencimento" class="form-control">
                            <option value="">Todos</option>
                            <option value="vencidos">Somente vencidos</option>
                            <option value="a_vencer">A vencer</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_aquisicao_de">Aquisição terminada de</label>
                        <input type="date" id="filtro_aquisicao_de" class="form-control" title="Fim do período aquisitivo a partir de">
                    </div>
                    <div class="form-group">
                        <label for="filtro_aquisicao_ate">até</label>
                        <input type="date" id="filtro_aquisicao_ate" class="form-control" title="Fim do período aquisitivo até (o desktop abre com hoje)">
                    </div>
                    <div class="form-group">
                        <label for="filtro_departamento">Departamento</label>
                        <select id="filtro_departamento" class="form-control"><option value="">(Todos)</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_colaboradores">Colaboradores</label>
                        <select id="filtro_colaboradores" class="form-control">
                            <option value="">Ativos</option>
                            <option value="todos">Também inativos e desligados</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo das férias">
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
                        <button type="button" id="btnExcluirSelecionados" class="btn btn-outline-danger d-none" <?= bloqueio_permissao('204.04') ?>>
                            <i class="fas fa-trash-alt mr-1"></i> <span>Excluir</span>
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
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
