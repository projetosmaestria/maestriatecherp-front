<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Plano contábil</h1>
                <p>Contas contábeis no padrão 00.00.000.000.0000.0000, usadas nos lotes de lançamentos e nos relatórios contábeis.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-plano-contabil', 'o plano contábil') ?>
                <button type="button" class="btn btn-outline-danger" data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled <?= bloqueio_permissao('064.06') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionadas
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnAcoesPlano">
                        <i class="fas fa-sitemap mr-1"></i> Ações do plano
                    </button>
                    <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_acoes_plano"></div>
                </div>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('064.04') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('064.04') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('064.04') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Plano em PDF</a>
                    </div>
                </div>
                <a href="<?= base_url('accounting/accounting_plan/create') ?>" class="btn btn-primary" id="btnNovaConta" <?= bloqueio_permissao('064.02') ?>>
                    <i class="fas fa-plus mr-1"></i> Nova conta
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('064.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('064.06', 'data-aviso-excluir') ?> <?= bloqueio_permissao('174.01', 'data-aviso-gerar') ?>>
    <div class="container-fluid">
        <div class="alert alert-info d-none" id="aviso_identico" role="status"></div>

        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-plano" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código contábil (01.01 ou 0101), nome ou reduzido">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo_conta">Tipo de conta</label>
                        <select id="filtro_tipo_conta" class="form-control">
                            <option value="">Todos</option>
                            <option value="A">Ativo</option>
                            <option value="P">Passivo</option>
                            <option value="R">Resultado</option>
                            <option value="L">Patrimônio líquido</option>
                            <option value="C">Compensação</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ana_sin">Sintética/analítica</label>
                        <select id="filtro_ana_sin" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="S">Sintéticas</option>
                            <option value="A">Analíticas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_deb_cre">Natureza</label>
                        <select id="filtro_deb_cre" class="form-control">
                            <option value="">Todas</option>
                            <option value="D">Devedora</option>
                            <option value="C">Credora</option>
                            <option value="N">Sem natureza</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativa">Situação</label>
                        <select id="filtro_ativa" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="S">Ativas</option>
                            <option value="N">Inativas</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da conta, inclusive os que não aparecem na grid (nível, subcontas, relatórios, ligação com o plano financeiro...)">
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
                <div id="datatable-list-plano"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->section('delete_content') ?>
<div class="row col-sm-12">
    <p class="mb-2">Remover definitivamente a(s) conta(s) selecionada(s)?</p>
    <p class="text-muted small mb-0">Conta com subcontas fora da seleção, com lançamentos contábeis, saldos, parâmetros ou ligada ao plano financeiro
        não pode ser removida; nesse caso nenhuma é removida e o caminho é inativar a conta.</p>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/delete') ?>

<?= $this->endSection() ?>
