<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .prioridade-regra { display: inline-flex; align-items: center; justify-content: center; width: 1.6rem; height: 1.6rem; border-radius: 50%; font-weight: 600; font-size: .8rem; }
    .prioridade-1 { background: #fde8e8; color: #b42318; }
    .prioridade-2 { background: #fff4e0; color: #9a5b00; }
    .prioridade-3 { background: #e8f1fb; color: #1d5fa8; }
    .aplicacao-especifica { font-weight: 600; }
    .lista-curta { margin: 0; padding-left: 1rem; font-size: .8rem; color: #4b5563; }
    .etapas-excecao .badge { font-weight: 500; margin: 0 .2rem .2rem 0; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Exceções de bloqueio de vendas</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-excecoes-de-bloqueio-de-vendas', 'as exceções de bloqueio de vendas') ?>
                <button type="button" class="btn btn-outline-danger" id="btnExcluirSelecionados" disabled <?= bloqueio_permissao('361.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> <span>Excluir selecionadas</span>
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('361.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('361.02') ?> href="<?= base_url('general/sale_block_exceptions/create') ?>" class="btn btn-primary" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Nova exceção
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('361.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('361.02', 'data-aviso-copiar') ?>
    <?= bloqueio_permissao('361.04', 'data-aviso-excluir') ?> <?= bloqueio_permissao('361.03', 'data-aviso-ativar') ?> <?= bloqueio_permissao('361.03', 'data-aviso-inativar') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição ou código da exceção">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="S" selected>Ativas</option>
                            <option value="N">Inativas</option>
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições: etapas, validade, cliente, vendedor, produto e aplicação de cada lista">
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
                <p class="ajuda mb-0 mt-1">A exceção libera, nas etapas marcadas, a venda que os Parâmetros de bloqueio de vendas barrariam. Vale a exceção ativa que se encaixa no pedido, no cliente, nos itens e nas demais listas. A cor indica a prioridade: <span class="prioridade-regra prioridade-1">1</span> específica por produto ou serviço, <span class="prioridade-regra prioridade-2">2</span> condicional por produto, <span class="prioridade-regra prioridade-3">3</span> geral.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
