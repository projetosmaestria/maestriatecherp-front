<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Avaliação de fornecedores</h1>
                <p>Nota de 0 a 100 (IQF) e classe A, B, C ou D de cada fornecedor, calculadas a partir dos recebimentos dos pedidos de compra.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-avaliacao-de-fornecedores', 'a avaliação de fornecedores') ?>
                <a <?= bloqueio_permissao('1031.01') ?> href="<?= base_url('purchase/supplier_rating_settings') ?>" class="btn btn-outline-secondary" title="Categorias, pesos, faixas de nota e documentos da homologação">
                    <i class="fas fa-sliders-h mr-1"></i> Parametrização
                </a>
                <button <?= bloqueio_permissao('1029.03') ?> type="button" id="btnRecalcular" class="btn btn-outline-secondary" title="Refaz a avaliação de todos os meses desde o início, em segundo plano">
                    <i class="fas fa-sync-alt mr-1"></i> Recalcular
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1029.02') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('028.01', 'data-aviso-pedidos') ?> <?= bloqueio_permissao('002.01', 'data-aviso-fornecedor') ?> <?= bloqueio_permissao('1029.04', 'data-aviso-justificar') ?> <?= bloqueio_permissao('1030.02', 'data-aviso-registrar_ocorrencia') ?> <?= bloqueio_permissao('1030.01', 'data-aviso-ocorrencias') ?> <?= bloqueio_permissao('1029.02', 'data-aviso-scorecard') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-avaliacao" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome, razão social, CNPJ, cidade ou código do fornecedor">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_periodo">Mês</label>
                        <select id="filtro_periodo" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_categoria">Categoria</label>
                        <select id="filtro_categoria" class="form-control">
                            <option value="0">Geral (todas as categorias)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_classe">Classe</label>
                        <select id="filtro_classe" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="A">A</option>
                            <option value="B">B</option>
                            <option value="C">C</option>
                            <option value="D">D</option>
                            <option value="O" data-rotulo="Obs.">Em observação</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer nota, indicador ou dado do fornecedor, inclusive os que não aparecem na grid">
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

        <!-- Avaliação desligada: aviso no lugar da grid -->
        <div class="card af-desligada d-none" id="aviso_desligada">
            <div class="card-body d-flex flex-wrap align-items-start" style="gap:1rem">
                <i class="fas fa-power-off mt-1" aria-hidden="true"></i>
                <div style="flex:1 1 280px">
                    <h2 class="h5 mb-2">A avaliação de fornecedores está desligada</h2>
                    <p class="mb-2">Ela é um recurso opcional. Para ligar, abra <b>Parâmetros &gt; Parâmetros do sistema</b>, no bloco
                        <b>Compras: avaliação de fornecedores</b>, marque <b>Usar a avaliação de fornecedores</b> e informe o <b>Início do cálculo</b>
                        (a data a partir da qual os recebimentos contam).</p>
                    <p class="text-muted small mb-3">Depois de ligar, os recebimentos dos pedidos de compra passam a ser avaliados e a nota aparece aqui na próxima rotina
                        (a cada 10 minutos para o que mudou e todas as madrugadas para todos); para calcular tudo na hora, use <b>Recalcular</b>.
                        Antes, confira as categorias, os pesos e as faixas de nota em <b>Parametrização</b>.</p>
                    <a <?= bloqueio_permissao('076.01') ?> href="<?= base_url('param/parameters?busca=' . rawurlencode('avaliação de fornecedores')) ?>" class="btn btn-primary">
                        <i class="fas fa-cog mr-1"></i> Abrir os parâmetros do sistema
                    </a>
                </div>
            </div>
        </div>

        <div class="card tn-card-grid" id="card_grid">
            <div class="card-body">
                <div class="d-flex flex-wrap justify-content-between align-items-center mb-2 small text-muted" style="gap:.5rem">
                    <div id="info_calculo" aria-live="polite"></div>
                    <div>
                        <span class="af-classe af-classe-A">A</span> preferencial
                        <span class="af-classe af-classe-B ml-2">B</span> aprovado
                        <span class="af-classe af-classe-C ml-2">C</span> com restrição
                        <span class="af-classe af-classe-D ml-2">D</span> bloqueado ou em reavaliação
                    </div>
                </div>
                <div id="datatable-list-avaliacao"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
