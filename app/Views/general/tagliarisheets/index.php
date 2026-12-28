<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Planilhas de emplacamento</h1>
                <p>Veículos emplacados na região, com o acompanhamento de cada venda.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda(\App\Controllers\General\TagliariSheets::AJUDA, 'as planilhas de emplacamento') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a <?= bloqueio_permissao('1075.05') ?> class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a <?= bloqueio_permissao('1075.05') ?> class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a <?= bloqueio_permissao('1075.05') ?> class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-secondary" id="btnAlterarSelecionados" disabled <?= bloqueio_permissao('1075.03') ?>
                    title="Marque os emplacamentos na lista para mudar a situação ou a sub-região de todos de uma vez">
                    <i class="fas fa-pen mr-1"></i> <span>Alterar selecionados</span>
                </button>
                <a <?= bloqueio_permissao('1075.02') ?> href="<?= base_url('general/TagliariSheets/importar') ?>" class="btn btn-primary" id="btnImportar">
                    <i class="fas fa-file-import mr-1"></i> Importar planilha
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1075.03', 'data-aviso-alterar') ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Chassi, placa, produto, proprietário, CPF/CNPJ ou cidade">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_mes">Mês</label>
                        <select id="filtro_mes" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_subregiao">Sub-região</label>
                        <select id="filtro_subregiao" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="" data-rotulo="Todas">Todas</option>
                            <option value="0" data-rotulo="Pendentes">Pendente</option>
                            <option value="1" data-rotulo="Vendidos">Vendido</option>
                            <option value="2" data-rotulo="Perdidos">Perdido</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da planilha e do acompanhamento">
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
                <p class="ajuda mb-0 mt-1 d-none" id="aviso_vendedor"></p>
            </div>
        </section>
        <section class="card tn-card-grid" aria-label="Emplacamentos">
            <div class="card-body"><div id="grid-lista"></div></div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
