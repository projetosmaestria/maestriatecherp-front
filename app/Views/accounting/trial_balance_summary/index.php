<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Resumo do balancete</h1>
                <p>Saldo dos blocos de contas no fim do mês, lado a lado por empresa ou mês a mês, com as linhas de diferença entre os blocos.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-resumo-do-balancete', 'o resumo do balancete') ?>
                <a class="btn btn-outline-secondary" href="<?= base_url('accounting/trial_balance_blocks') ?>" <?= bloqueio_permissao('167.03') ?>>
                    <i class="fas fa-list mr-1"></i> Configurar blocos
                </a>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Resumo em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-resumo" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_modo">Resumo</label>
                        <select id="filtro_modo" class="form-control" data-segmentos>
                            <option value="mensal" data-rotulo="Mensal">Mensal (empresas lado a lado)</option>
                            <option value="anual" data-rotulo="Anual">Anual (mês a mês)</option>
                        </select>
                    </div>
                    <div class="form-group campo-mensal">
                        <label for="filtro_competencia" class="obrigatorio">Competência</label>
                        <input type="month" id="filtro_competencia" class="form-control" min="1901-01" max="2099-12">
                    </div>
                    <div class="form-group campo-anual filtro-curto">
                        <label for="filtro_exercicio" class="obrigatorio">Exercício</label>
                        <input type="number" id="filtro_exercicio" class="form-control" min="1901" max="2099" step="1" inputmode="numeric">
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar conta</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Bloco, código contábil, reduzido ou nome" title="Mostra os blocos e as contas encontradas; os totais e as diferenças continuam sendo os do resumo inteiro">
                        </div>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_filiais">Empresas</label>
                        <select id="filtro_filiais" class="form-control" multiple data-placeholder="Todas as liberadas para você"></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div class="alert alert-warning d-none mb-3" id="alerta_resumo" role="alert"></div>

        <div class="card d-none" id="sem_blocos">
            <div class="card-body text-center py-5">
                <i class="fas fa-layer-group fa-2x text-muted mb-3"></i>
                <h2 class="h5">Nenhum bloco configurado</h2>
                <p class="text-muted mb-3">O resumo mostra os blocos de contas que você escolher (por exemplo: Disponível, Contas a pagar, Contas a receber),<br class="d-none d-md-inline">
                    cada um somando ou subtraindo no resultado, com linhas de diferença entre eles.</p>
                <a class="btn btn-primary" href="<?= base_url('accounting/trial_balance_blocks') ?>" <?= bloqueio_permissao('167.03') ?>>
                    <i class="fas fa-plus mr-1"></i> Configurar os blocos
                </a>
            </div>
        </div>

        <div class="card tn-card-grid" id="card_resumo">
            <div class="card-body">
                <div class="row mb-2 mx-0 px-2 pt-3">
                    <div class="col-12 col-lg-5 mb-2">
                        <div class="text-muted small">Período</div>
                        <div id="res_periodo">—</div>
                    </div>
                    <div class="col-6 col-lg-3 mb-2">
                        <div class="text-muted small">Empresas</div>
                        <div id="res_empresas">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small">Blocos</div>
                        <div id="res_blocos" class="grid-numero">—</div>
                    </div>
                    <div class="col-12 col-lg-2 mb-2">
                        <div class="text-muted small">Situação</div>
                        <div id="res_situacao">—</div>
                    </div>
                </div>
                <div id="datatable-resumo"></div>
                <div class="small text-muted px-2 mt-2">
                    Saldo de cada conta no fim do mês, positivo do lado natural da conta (devedora com saldo devedor, credora com saldo credor) e
                    <span class="text-danger">negativo</span> quando invertido. Conta sintética soma todas as analíticas abaixo dela no plano; o total do bloco conta cada analítica uma vez.
                    Colunas com <i class="fas fa-lock-open text-warning"></i> têm competência não encerrada: o valor é calculado pelos lançamentos e pode mudar.
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
