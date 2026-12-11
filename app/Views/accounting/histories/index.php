<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Histórico contábil</h1>
                <p>Textos padrão dos lançamentos contábeis, usados nos lotes, nas contas movimento e na integração contábil.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-historico-contabil', 'o histórico contábil') ?>
                <button type="button" class="btn btn-outline-danger" data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a href="<?= base_url('accounting/histories/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo histórico
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('164.01', 'data-aviso-lancamentos') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-historicos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código, descrição ou código relacional">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_em_uso">Uso</label>
                        <select id="filtro_em_uso" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S">Em uso</option>
                            <option value="N">Sem uso</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_imprimir">Imprime a descrição</label>
                        <select id="filtro_imprimir" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S">Sim</option>
                            <option value="N">Não</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do histórico, inclusive os que não aparecem na grid">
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
                <div id="datatable-list-histories"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->section('delete_content') ?>
<div class="row col-sm-12">
    <p class="mb-2">Remover definitivamente o(s) histórico(s) selecionado(s)?</p>
    <p class="text-muted small mb-0">Históricos usados em lançamentos, lotes, contas movimento ou parâmetros contábeis não podem ser removidos; nesse caso nenhum é removido.</p>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/delete') ?>

<?= $this->endSection() ?>
