<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Corretor de estoque</h1>
                <p>Acerta o estoque do setor com a movimentação dos produtos (ou a movimentação com o estoque), como no SAX desktop</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-corretor-de-estoque', 'o corretor de estoque') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('379.03') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Relatório em PDF (selecionados ou filtrados)</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista das correções</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('379.02') ?> href="<?= base_url('purchase/stock_corrector/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Nova correção
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('379.03', 'data-aviso-relatorio') ?> <?= bloqueio_permissao('009.01', 'data-aviso-produto') ?>
    <?= bloqueio_permissao('051.01', 'data-aviso-movimentacao') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nº da correção, setor, responsável, grupo, marca ou observação">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_setor">Setor</label>
                        <select id="filtro_setor" class="form-control">
                            <option value="" selected>Todos os setores</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo de correção</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="" selected>Todos</option>
                            <?php foreach ($tipos as $valor => $rotulo): ?>
                                <option value="<?= esc($valor) ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_com_diferenca">Diferenças</label>
                        <select id="filtro_com_diferenca" class="form-control" data-segmentos>
                            <option value="" selected>Todas</option>
                            <option value="S" data-rotulo="Com">Com diferenças</option>
                            <option value="N" data-rotulo="Sem">Sem diferenças</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_responsavel">Responsável</label>
                        <select id="filtro_responsavel" class="form-control">
                            <option value="" selected>Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="" selected>Todas</option>
                            <?php foreach ($situacoes as $valor => $rotulo): ?>
                                <option value="<?= esc($valor) ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da correção, inclusive os que não aparecem na grid">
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
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
