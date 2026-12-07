<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Descontos de cheques</h1>
                <p>Cheques pré-datados antecipados no banco ou na factoring: monte o desconto, efetue para lançar os créditos e os encargos ou estorne.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-descontos-de-cheques', 'os descontos de cheques') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnSelecionados" disabled>
                        <i class="fas fa-check-square mr-1"></i> <span>Selecionados</span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item" href="#" id="btnVisualizarSelecionados" <?= bloqueio_permissao('128.07') ?>><i class="fas fa-file-invoice-dollar fa-fw mr-2"></i>Visualizar descontos (PDF)</a>
                        <a class="dropdown-item text-danger" href="#" id="btnExcluirSelecionados" <?= bloqueio_permissao('128.06') ?>><i class="fas fa-trash-alt fa-fw mr-2"></i>Excluir descontos</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('128.07') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item" href="#" id="btnVisualizarFiltrados"><i class="fas fa-file-invoice-dollar text-primary mr-2"></i>Visualizar descontos com os cheques (PDF, até <?= \App\Controllers\Financial\Check_discounts::LIMITE_VISUALIZAR ?>)</a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('128.02') ?> href="<?= base_url('financial/check_discounts/create') ?>" class="btn btn-primary" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Novo desconto
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('128.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('128.04', 'data-aviso-efetuar') ?>
    <?= bloqueio_permissao('128.05', 'data-aviso-estornar') ?> <?= bloqueio_permissao('128.06', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('128.07', 'data-aviso-visualizar') ?> <?= bloqueio_permissao('103.01', 'data-aviso-cheque') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código, conta, fornecedor, histórico, nº do cheque ou valor">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <?php foreach ($situacoes as $codigo => $nome): ?>
                                <option value="<?= $codigo ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_conta_texto">Conta</label>
                        <div class="input-group">
                            <input type="text" id="filtro_conta_texto" class="form-control" readonly placeholder="Todas as contas">
                            <input type="hidden" id="filtro_conta">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarConta" title="Escolher a conta"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparConta" title="Todas as contas"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_fornecedor_texto">Fornecedor</label>
                        <div class="input-group">
                            <input type="text" id="filtro_fornecedor_texto" class="form-control" readonly placeholder="Todos os fornecedores">
                            <input type="hidden" id="filtro_fornecedor">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarFornecedor" title="Escolher o fornecedor"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparFornecedor" title="Todos os fornecedores"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_campo_data">Período pela</label>
                        <select id="filtro_campo_data" class="form-control">
                            <?php foreach ($campos_data as $chave => $rotulo): ?>
                                <option value="<?= $chave ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_valor_inicial">Total de</label>
                        <input type="text" id="filtro_valor_inicial" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                    </div>
                    <div class="form-group">
                        <label for="filtro_valor_final">até</label>
                        <input type="text" id="filtro_valor_final" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                    </div>
                    <div class="form-group filtro-largo d-none" id="grupo_filtro_filial">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control"><option value="">(Todas)</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do desconto e dos cheques">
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
