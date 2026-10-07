<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0 font-weight-bold">
                    <i class="fas fa-file-invoice-dollar mr-2 text-primary"></i>Conciliação Bancária OFX
                </h1>
            </div>
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item"><a href="<?= base_url('financial/conciliations') ?>">Conciliações</a></li>
                    <li class="breadcrumb-item active">Extrato OFX</li>
                </ol>
            </div>
        </div>
    </div>
</div>

<style>
    .ofx-card-filter {
        border-width: 1px;
        border-radius: 8px;
        cursor: pointer;
        transition: all 0.25s ease;
    }

    .ofx-card-filter:hover {
        transform: translateY(-3px);
        box-shadow: 0 6px 15px rgba(0, 0, 0, 0.1) !important;
    }

    .ofx-card-filter.active-filter {
        border-width: 2px !important;
        box-shadow: 0 6px 15px rgba(0, 0, 0, 0.15) !important;
    }

    .ofx-card-filter.card-success.active-filter { border-color: #28a745 !important; }
    .ofx-card-filter.card-warning.active-filter { border-color: #ffc107 !important; }
    .ofx-card-filter.card-danger.active-filter { border-color: #dc3545 !important; }
    .ofx-card-filter.card-primary.active-filter { border-color: #516480 !important; }

    .status-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        display: inline-block;
    }
    .dot-green { background-color: #28a745; }
    .dot-yellow { background-color: #ffc107; }
    .dot-red { background-color: #dc3545; }

    .section-ofx-title {
        font-size: 16px;
        font-weight: 700;
        color: #343a40;
        margin: 20px 0 10px;
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .font-mono {
        font-family: SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
    }

    /* Estilos compactos para tabelas dos modais com paginação */
    .modal-table-titulos {
        font-size: 11.5px !important;
    }

    .modal-table-titulos thead th {
        font-size: 11px !important;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: #495057;
        padding: 5px 8px !important;
        vertical-align: middle !important;
        white-space: nowrap;
        background-color: #f4f6f9;
    }

    .modal-table-titulos tbody td {
        font-size: 11.5px !important;
        padding: 5px 8px !important;
        vertical-align: middle !important;
        line-height: 1.3;
    }

    .modal-table-titulos .vinc-radio,
    .modal-table-titulos .multi-check {
        cursor: pointer;
        margin: 0;
        vertical-align: middle;
    }

    .pagination-sm .page-link {
        padding: 0.2rem 0.55rem;
        font-size: 0.78rem;
    }
</style>

<div class="content">
    <div class="container-fluid">
        <!-- Input oculto para carregar extrato por ID se informado -->
        <input type="hidden" id="extratoIdParam" value="<?= esc($extrato_id ?? '') ?>">

        <!-- Header Bar com Ações Principais -->
        <div class="card card-outline card-primary shadow-sm mb-3">
            <div class="card-body p-3">
                <div class="d-flex justify-content-between align-items-center flex-wrap">
                    <div>
                        <h4 class="mb-1 text-primary font-weight-bold" id="ofxBankName">Extrato Bancário</h4>
                        <div class="text-muted small">
                            <span id="ofxBankInfo"><i class="fas fa-university mr-1"></i> Carregando dados da conta...</span> • 
                            <span><i class="far fa-calendar-alt mr-1"></i> Período: <strong id="ofxPeriodo">-</strong></span> • 
                            <span><i class="fas fa-file-alt mr-1"></i> Arquivo: <strong id="ofxArquivoNome" class="badge badge-light border">-</strong></span>
                        </div>
                    </div>
                    <div class="mt-2 mt-sm-0">
                        <a href="<?= base_url('financial/conciliations') ?>" class="btn btn-default mr-2">
                            <i class="fas fa-arrow-left mr-1"></i> Voltar para Lista
                        </a>
                        <button type="button" class="btn btn-primary" data-toggle="modal" data-target="#modalImportarOfx">
                            <i class="fas fa-file-upload mr-1"></i> Importar Novo OFX
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- 4 CARDS DE RESUMO (KPIs) - Grade Responsiva Bootstrap -->
        <div class="row mb-3">
            <!-- Card 1: Localizados / Corrigidos -->
            <div class="col-xl-3 col-md-6 col-12 mb-3">
                <div class="card card-outline card-success shadow-sm mb-0 h-100 ofx-card-filter" id="card-ofx-matched" data-status="matched">
                    <div class="card-body p-3">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <div class="text-uppercase text-muted font-weight-bold" style="font-size: 11px; letter-spacing: 0.5px;">Localizados / Corrigidos</div>
                                <div class="font-weight-bold text-success my-1" style="font-size: 28px; line-height: 1.1;" id="ofxCountMatched">0</div>
                                <div class="text-muted font-weight-bold" style="font-size: 13px;" id="ofxTotalMatched">R$ 0,00</div>
                            </div>
                            <div class="text-success rounded-circle d-flex align-items-center justify-content-center" style="width: 50px; height: 50px; background-color: rgba(40, 167, 69, 0.12); font-size: 22px;">
                                <i class="fas fa-search-dollar"></i>
                            </div>
                        </div>
                        <div class="mt-2 pt-2 border-top text-muted small d-flex justify-content-between align-items-center">
                            <span>Identificados e vinculados</span>
                            <i class="fas fa-chevron-right text-success small"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Card 2: Divergências -->
            <div class="col-xl-3 col-md-6 col-12 mb-3">
                <div class="card card-outline card-warning shadow-sm mb-0 h-100 ofx-card-filter" id="card-ofx-partial" data-status="partial">
                    <div class="card-body p-3">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <div class="text-uppercase text-muted font-weight-bold" style="font-size: 11px; letter-spacing: 0.5px;">Divergências</div>
                                <div class="font-weight-bold text-warning my-1" style="font-size: 28px; line-height: 1.1;" id="ofxCountPartial">0</div>
                                <div class="text-muted font-weight-bold" style="font-size: 13px;" id="ofxTotalPartial">R$ 0,00</div>
                            </div>
                            <div class="text-warning rounded-circle d-flex align-items-center justify-content-center" style="width: 50px; height: 50px; background-color: rgba(255, 193, 7, 0.15); font-size: 22px;">
                                <i class="fas fa-exclamation-triangle"></i>
                            </div>
                        </div>
                        <div class="mt-2 pt-2 border-top text-muted small d-flex justify-content-between align-items-center">
                            <span>Diferença de juros/desconto</span>
                            <i class="fas fa-chevron-right text-warning small"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Card 3: Não Identificados -->
            <div class="col-xl-3 col-md-6 col-12 mb-3">
                <div class="card card-outline card-danger shadow-sm mb-0 h-100 ofx-card-filter" id="card-ofx-unmatched" data-status="unmatched">
                    <div class="card-body p-3">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <div class="text-uppercase text-muted font-weight-bold" style="font-size: 11px; letter-spacing: 0.5px;">Não Identificados</div>
                                <div class="font-weight-bold text-danger my-1" style="font-size: 28px; line-height: 1.1;" id="ofxCountUnmatched">0</div>
                                <div class="text-muted font-weight-bold" style="font-size: 13px;" id="ofxTotalUnmatched">R$ 0,00</div>
                            </div>
                            <div class="text-danger rounded-circle d-flex align-items-center justify-content-center" style="width: 50px; height: 50px; background-color: rgba(220, 53, 69, 0.12); font-size: 22px;">
                                <i class="fas fa-times-circle"></i>
                            </div>
                        </div>
                        <div class="mt-2 pt-2 border-top text-muted small d-flex justify-content-between align-items-center">
                            <span>Sem título localizado</span>
                            <i class="fas fa-chevron-right text-danger small"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Card 4: Total Extrato -->
            <div class="col-xl-3 col-md-6 col-12 mb-3">
                <div class="card card-outline card-primary shadow-sm mb-0 h-100 ofx-card-filter active-filter" id="card-ofx-total" data-status="all">
                    <div class="card-body p-3">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <div class="text-uppercase text-muted font-weight-bold" style="font-size: 11px; letter-spacing: 0.5px;">Total do Extrato</div>
                                <div class="font-weight-bold text-dark my-1" style="font-size: 28px; line-height: 1.1;" id="ofxCountTotal">0</div>
                                <div class="text-muted font-weight-bold" style="font-size: 13px;" id="ofxTotalValue">R$ 0,00</div>
                            </div>
                            <div class="text-primary rounded-circle d-flex align-items-center justify-content-center" style="width: 50px; height: 50px; background-color: rgba(81, 100, 128, 0.12); font-size: 22px;">
                                <i class="fas fa-receipt"></i>
                            </div>
                        </div>
                        <div class="mt-2 pt-2 border-top text-muted small d-flex justify-content-between align-items-center">
                            <span>Todos os lançamentos</span>
                            <i class="fas fa-chevron-right text-primary small"></i>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Barra de Filtros e Busca Rápida -->
        <div class="card shadow-sm mb-4 border-0">
            <div class="card-body p-2 bg-light rounded">
                <div class="d-flex justify-content-between align-items-center flex-wrap">
                    <div class="d-flex align-items-center flex-wrap mb-1 mb-sm-0">
                        <label class="mb-0 mr-2 small font-weight-bold text-muted"><i class="fas fa-filter mr-1"></i> Filtrar Tipo:</label>
                        <select id="ofxFilterType" class="form-control form-control-sm mr-3" style="width: 190px;">
                            <option value="all">Todos os Lançamentos</option>
                            <option value="credit">Recebimentos (Crédito)</option>
                            <option value="debit">Pagamentos (Débito)</option>
                        </select>
                    </div>
                    <div class="d-flex align-items-center">
                        <div class="input-group input-group-sm" style="width: 320px;">
                            <input type="text" id="ofxSearchInput" class="form-control" placeholder="Buscar lançamento, pessoa ou documento...">
                            <div class="input-group-append">
                                <span class="input-group-text"><i class="fas fa-search"></i></span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- SEÇÃO 1: Localizados Automaticamente / Corrigidos -->
        <div id="section-ofx-matched" class="mb-4">
            <div class="d-flex justify-content-between align-items-center flex-wrap mb-2">
                <div class="section-ofx-title m-0">
                    <span class="status-dot dot-green"></span>
                    <span>Localizados Automaticamente / Corrigidos</span>
                    <span class="badge badge-success px-2 py-1 ml-2" id="ofxBadgeMatched">0</span>
                </div>
                <div>
                    <button type="button" class="btn btn-sm btn-success font-weight-bold shadow-sm" id="btnConciliarBloco" title="Conciliar em lote todos os lançamentos deste bloco">
                        <i class="fas fa-check-double mr-1"></i> Conciliar
                    </button>
                </div>
            </div>
            <div class="table-responsive bg-white rounded border shadow-sm">
                <table class="table table-hover table-striped mb-0 table-sm" id="ofxMatchedTable">
                    <thead class="thead-light">
                        <tr>
                            <th class="text-center" style="width: 40px;">
                                <input type="checkbox" id="checkAllMatched">
                            </th>
                            <th>Data</th>
                            <th>Descrição Bancária</th>
                            <th class="text-right">Valor Banco</th>
                            <th>Título Vinculado</th>
                            <th class="text-right">Valor Título</th>
                            <th class="text-center">Status</th>
                            <th class="text-center">Ações</th>
                        </tr>
                    </thead>
                    <tbody id="ofxMatchedBody">
                        <tr><td colspan="8" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando conciliação...</td></tr>
                    </tbody>
                </table>
            </div>
        </div>

        <!-- SEÇÃO 2: Divergências de Valores -->
        <div id="section-ofx-partial" class="mb-4">
            <div class="section-ofx-title">
                <span class="status-dot dot-yellow"></span>
                <span>Com divergência de valores</span>
                <span class="badge badge-warning px-2 py-1 ml-2" id="ofxBadgePartial">0</span>
            </div>
            <div class="table-responsive bg-white rounded border shadow-sm">
                <table class="table table-hover table-striped mb-0 table-sm" id="ofxPartialTable">
                    <thead class="thead-light">
                        <tr>
                            <th class="text-center" style="width: 40px;">
                                <input type="checkbox" id="checkAllPartial">
                            </th>
                            <th>Data</th>
                            <th>Descrição Bancária</th>
                            <th class="text-right">Valor Banco</th>
                            <th>Título Sugerido</th>
                            <th class="text-right">Valor Título</th>
                            <th class="text-right">Diferença</th>
                            <th class="text-center">Ações</th>
                        </tr>
                    </thead>
                    <tbody id="ofxPartialBody">
                        <tr><td colspan="8" class="text-center text-muted py-4">Nenhuma divergência encontrada.</td></tr>
                    </tbody>
                </table>
            </div>
        </div>

        <!-- SEÇÃO 3: Não Identificados -->
        <div id="section-ofx-unmatched" class="mb-4">
            <div class="section-ofx-title">
                <span class="status-dot dot-red"></span>
                <span>Não identificados</span>
                <span class="badge badge-danger px-2 py-1 ml-2" id="ofxBadgeUnmatched">0</span>
            </div>
            <div class="table-responsive bg-white rounded border shadow-sm">
                <table class="table table-hover table-striped mb-0 table-sm" id="ofxUnmatchedTable">
                    <thead class="thead-light">
                        <tr>
                            <th class="text-center" style="width: 40px;">
                                <input type="checkbox" id="checkAllUnmatched">
                            </th>
                            <th>Data</th>
                            <th>Descrição Bancária</th>
                            <th class="text-right">Valor Banco</th>
                            <th class="text-center">Tipo</th>
                            <th class="text-center">Ações</th>
                        </tr>
                    </thead>
                    <tbody id="ofxUnmatchedBody">
                        <tr><td colspan="6" class="text-center text-muted py-4">Nenhum lançamento não identificado.</td></tr>
                    </tbody>
                </table>
        <!-- PAINEL FLUTUANTE DE AÇÕES EM LOTE (SELEÇÃO MÚLTIPLA) -->
        <div id="multiSelectPanel" class="bg-dark text-white p-3 rounded shadow-lg position-fixed" style="bottom: 25px; left: 50%; transform: translateX(-50%); z-index: 1040; display: none; min-width: 480px; max-width: 90vw;">
            <div class="d-flex justify-content-between align-items-center flex-wrap">
                <div class="mr-3 mb-1 mb-sm-0">
                    <i class="fas fa-check-circle text-success mr-2"></i>
                    <span id="selectedCount" class="font-weight-bold">0</span> selecionado(s) • Total: 
                    <strong id="selectedTotal" class="text-warning ml-1 font-mono">R$ 0,00</strong>
                </div>
                <div>
                    <button type="button" class="btn btn-sm btn-success font-weight-bold mr-2" id="btnConfirmSelected">
                        <i class="fas fa-check mr-1"></i> Confirmar Selecionados
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-light" id="btnClearSelected">
                        <i class="fas fa-times mr-1"></i> Limpar
                    </button>
                </div>
            </div>
        </div>

    </div>
</div>

<!-- MODAL: AJUSTE DE VALORES (DESCONTO, JUROS, MULTA) -->
<div class="modal fade" id="modalAjuste" tabindex="-1" role="dialog" aria-labelledby="modalAjusteLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered" role="document">
        <div class="modal-content">
            <div class="modal-header bg-light">
                <h5 class="modal-title font-weight-bold" id="modalAjusteLabel">
                    <i class="fas fa-sliders-h mr-2 text-warning"></i>Ajuste de Valores
                </h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <!-- Informações do Lançamento e do Título -->
                <div class="card bg-light border mb-3">
                    <div class="card-body p-3">
                        <div class="d-flex justify-content-between mb-2 pb-2 border-bottom">
                            <div>
                                <small class="text-muted d-block font-weight-bold">LANÇAMENTO BANCÁRIO</small>
                                <span id="ajusteDescBanco" class="font-weight-bold text-dark">-</span>
                            </div>
                            <div class="text-right">
                                <small class="text-muted d-block font-weight-bold">VALOR EXTRATO</small>
                                <span id="ajusteValorBanco" class="font-mono font-weight-bold badge badge-secondary px-2 py-1" style="font-size: 13px;">-</span>
                            </div>
                        </div>
                        <div class="d-flex justify-content-between">
                            <div>
                                <small class="text-muted d-block font-weight-bold">TÍTULO VINCULADO</small>
                                <span id="ajusteTitulo" class="font-weight-bold text-primary">-</span>
                            </div>
                            <div class="text-right">
                                <small class="text-muted d-block font-weight-bold">VALOR ORIGINAL</small>
                                <span id="ajusteValorTitulo" class="font-mono font-weight-bold badge badge-light border px-2 py-1" style="font-size: 13px;">-</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Inputs de Ajuste -->
                <div class="row">
                    <div class="col-4">
                        <div class="form-group mb-2">
                            <label for="ajusteDesconto" class="small font-weight-bold text-muted mb-1">Desconto (R$)</label>
                            <input type="number" id="ajusteDesconto" class="form-control form-control-sm font-mono" value="0.00" step="0.01" min="0">
                        </div>
                    </div>
                    <div class="col-4">
                        <div class="form-group mb-2">
                            <label for="ajusteJuros" class="small font-weight-bold text-muted mb-1">Juros (R$)</label>
                            <input type="number" id="ajusteJuros" class="form-control form-control-sm font-mono" value="0.00" step="0.01" min="0">
                        </div>
                    </div>
                    <div class="col-4">
                        <div class="form-group mb-2">
                            <label for="ajusteMulta" class="small font-weight-bold text-muted mb-1">Multa (R$)</label>
                            <input type="number" id="ajusteMulta" class="form-control form-control-sm font-mono" value="0.00" step="0.01" min="0">
                        </div>
                    </div>
                </div>

                <div class="form-group mb-3">
                    <label for="ajusteObs" class="small font-weight-bold text-muted mb-1">Observação do Ajuste</label>
                    <input type="text" id="ajusteObs" class="form-control form-control-sm" placeholder="Ex: Desconto por antecipação / Juros bancários">
                </div>

                <!-- Quadro Resumo do Cálculo em Tempo Real -->
                <div class="card mb-0 border shadow-none" style="background-color: #fdfdfd;">
                    <div class="card-body p-3 small">
                        <div class="d-flex justify-content-between mb-1">
                            <span class="text-muted">Valor Original do Título:</span>
                            <span id="sumOriginal" class="font-mono font-weight-bold">R$ 0,00</span>
                        </div>
                        <div class="d-flex justify-content-between mb-1">
                            <span class="text-muted">(-) Desconto:</span>
                            <span id="sumDesconto" class="font-mono text-danger font-weight-bold">R$ 0,00</span>
                        </div>
                        <div class="d-flex justify-content-between mb-1">
                            <span class="text-muted">(+) Juros:</span>
                            <span id="sumJuros" class="font-mono text-info font-weight-bold">R$ 0,00</span>
                        </div>
                        <div class="d-flex justify-content-between mb-1">
                            <span class="text-muted">(+) Multa:</span>
                            <span id="sumMulta" class="font-mono text-warning font-weight-bold">R$ 0,00</span>
                        </div>
                        <hr class="my-2">
                        <div class="d-flex justify-content-between mb-1 font-weight-bold">
                            <span>(=) Valor Ajustado:</span>
                            <span id="sumAjustado" class="font-mono text-dark">R$ 0,00</span>
                        </div>
                        <div class="d-flex justify-content-between mb-2 text-muted">
                            <span>Valor no Extrato Bancário:</span>
                            <span id="sumBanco" class="font-mono font-weight-bold">R$ 0,00</span>
                        </div>
                        <div id="sumDiffAlert" class="alert alert-success py-2 px-3 mb-0 d-flex justify-content-between align-items-center">
                            <span class="font-weight-bold" id="sumDiffText"><i class="fas fa-check-circle mr-1"></i> Valores Reconciliados</span>
                            <strong id="sumDiff" class="font-mono" style="font-size: 14px;">R$ 0,00</strong>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" id="btnSalvarAjuste" class="btn btn-success font-weight-bold">
                    <i class="fas fa-check mr-1"></i> Confirmar Ajuste e Conciliar
                </button>
            </div>
        </div>
    </div>
</div>

<!-- MODAL: VINCULAR LANÇAMENTO (INDIVIDUAL) -->
<div class="modal fade" id="modalVincular" tabindex="-1" role="dialog" aria-labelledby="modalVincularLabel" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-centered" role="document">
        <div class="modal-content">
            <div class="modal-header bg-light">
                <h5 class="modal-title font-weight-bold" id="modalVincularLabel">
                    <i class="fas fa-link mr-2 text-primary"></i>Vincular Lançamento a Título
                </h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <!-- Info do Banco -->
                <div class="card bg-light border mb-3">
                    <div class="card-body p-3">
                        <div class="row align-items-center">
                            <div class="col-md-6 mb-2 mb-md-0">
                                <small class="text-muted d-block font-weight-bold">LANÇAMENTO BANCÁRIO</small>
                                <span id="vincDescBanco" class="font-weight-bold text-dark">-</span>
                            </div>
                            <div class="col-md-3 col-6">
                                <small class="text-muted d-block font-weight-bold">DATA</small>
                                <span id="vincData" class="font-weight-bold">-</span>
                            </div>
                            <div class="col-md-3 col-6 text-md-right">
                                <small class="text-muted d-block font-weight-bold">VALOR NO EXTRATO</small>
                                <span id="vincValor" class="font-mono font-weight-bold badge badge-secondary px-2 py-1" style="font-size: 14px;">-</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Abas: Buscar Existente / Criar Novo -->
                <ul class="nav nav-tabs mb-3" id="vincTabs" role="tablist">
                    <li class="nav-item">
                        <a class="nav-link active font-weight-bold" id="tab-vinc-existente" data-toggle="tab" href="#panel-vinc-existente" role="tab">
                            <i class="fas fa-search mr-1"></i> Buscar Título no Sistema
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link font-weight-bold" id="tab-vinc-novo" data-toggle="tab" href="#panel-vinc-novo" role="tab">
                            <i class="fas fa-plus-circle mr-1"></i> Criar Novo Título Rápido
                        </a>
                    </li>
                </ul>

                <div class="tab-content" id="vincTabsContent">
                    <!-- ABA 1: Buscar Título Existente -->
                    <div class="tab-pane fade show active" id="panel-vinc-existente" role="tabpanel">
                        <div class="input-group input-group-sm mb-3">
                            <input type="text" id="vincBuscaInput" class="form-control" placeholder="Buscar por descrição, pessoa, número de documento ou valor...">
                            <div class="input-group-append">
                                <button type="button" id="btnBuscarTitulosVinc" class="btn btn-primary font-weight-bold">
                                    <i class="fas fa-search mr-1"></i> Buscar Títulos
                                </button>
                            </div>
                        </div>

                        <div class="table-responsive border rounded" style="max-height: 380px;">
                            <table class="table table-hover table-sm mb-0 modal-table-titulos">
                                <thead class="thead-light">
                                    <tr>
                                        <th style="width: 35px;" class="text-center"></th>
                                        <th style="width: 95px;">Vencimento</th>
                                        <th>Descrição / Histórico</th>
                                        <th>Pessoa (Fornecedor/Cliente)</th>
                                        <th style="width: 110px;">Documento</th>
                                        <th style="width: 100px;" class="text-right">Valor</th>
                                    </tr>
                                </thead>
                                <tbody id="vincResultadosBody">
                                    <tr>
                                        <td colspan="6" class="text-center text-muted py-4">
                                            <i class="fas fa-search mr-1"></i> Carregando títulos em aberto...
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <!-- Paginação do Modal Vincular (10 por página) -->
                        <div class="d-flex justify-content-between align-items-center mt-2 px-1" id="vincPaginationContainer" style="display: none !important;">
                            <span class="small text-muted" id="vincPaginationInfo">Mostrando 0 a 0 de 0 registros</span>
                            <ul class="pagination pagination-sm mb-0" id="vincPaginationNav"></ul>
                        </div>

                        <!-- Preview da Vinculação Selecionada -->
                        <div id="vincPreviewBox" class="alert alert-secondary mt-3 mb-0 py-2" style="display: none;">
                            <div class="d-flex justify-content-between align-items-center">
                                <div>
                                    <span class="font-weight-bold" id="vincPreviewMsg">Título selecionado</span>
                                    <div class="small text-muted" id="vincPreviewSub">Diferença calculada</div>
                                </div>
                                <span id="vincPreviewDiff" class="badge font-mono px-2 py-1 font-weight-bold" style="font-size: 13px;">R$ 0,00</span>
                            </div>
                        </div>
                    </div>

                    <!-- ABA 2: Criar Novo Título Rápido -->
                    <div class="tab-pane fade" id="panel-vinc-novo" role="tabpanel">
                        <div class="row">
                            <div class="col-md-4">
                                <div class="form-group mb-2">
                                    <label for="novoTipo" class="small font-weight-bold text-muted mb-1">Tipo de Título</label>
                                    <select id="novoTipo" class="form-control form-control-sm">
                                        <option value="pagar">Contas a Pagar</option>
                                        <option value="receber">Contas a Receber</option>
                                    </select>
                                </div>
                            </div>
                            <div class="col-md-8">
                                <div class="form-group mb-2">
                                    <label for="novoPessoa" class="small font-weight-bold text-muted mb-1">Fornecedor / Cliente</label>
                                    <input type="text" id="novoPessoa" class="form-control form-control-sm" placeholder="Nome ou razão social">
                                </div>
                            </div>
                        </div>
                        <div class="row">
                            <div class="col-md-6">
                                <div class="form-group mb-2">
                                    <label for="novoHistorico" class="small font-weight-bold text-muted mb-1">Descrição / Histórico</label>
                                    <input type="text" id="novoHistorico" class="form-control form-control-sm" placeholder="Descrição do lançamento">
                                </div>
                            </div>
                            <div class="col-md-3 col-6">
                                <div class="form-group mb-2">
                                    <label for="novoVencimento" class="small font-weight-bold text-muted mb-1">Vencimento</label>
                                    <input type="date" id="novoVencimento" class="form-control form-control-sm">
                                </div>
                            </div>
                            <div class="col-md-3 col-6">
                                <div class="form-group mb-2">
                                    <label for="novoValor" class="small font-weight-bold text-muted mb-1">Valor (R$)</label>
                                    <input type="number" id="novoValor" class="form-control form-control-sm font-mono" step="0.01" min="0">
                                </div>
                            </div>
                        </div>
                        <div class="row">
                            <div class="col-md-6">
                                <div class="form-group mb-2">
                                    <label for="novoDocumento" class="small font-weight-bold text-muted mb-1">Nº do Documento</label>
                                    <input type="text" id="novoDocumento" class="form-control form-control-sm" placeholder="Ex: NF-1234, DOC-987">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group mb-2">
                                    <label for="novoObs" class="small font-weight-bold text-muted mb-1">Observação Opcional</label>
                                    <input type="text" id="novoObs" class="form-control form-control-sm" placeholder="Observações adicionais">
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" id="btnConfirmarVinculo" class="btn btn-primary font-weight-bold">
                    <i class="fas fa-link mr-1"></i> Confirmar Vinculação
                </button>
            </div>
        </div>
    </div>
</div>

<!-- MODAL: ASSOCIAR MÚLTIPLOS TÍTULOS -->
<div class="modal fade" id="modalMultiplo" tabindex="-1" role="dialog" aria-labelledby="modalMultiploLabel" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-centered" role="document">
        <div class="modal-content">
            <div class="modal-header bg-light">
                <h5 class="modal-title font-weight-bold" id="modalMultiploLabel">
                    <i class="fas fa-layer-group mr-2 text-info"></i>Associar Múltiplos Títulos ao Lançamento
                </h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <!-- Info do Banco -->
                <div class="card bg-light border mb-3">
                    <div class="card-body p-3">
                        <div class="d-flex justify-content-between align-items-center flex-wrap">
                            <div>
                                <small class="text-muted d-block font-weight-bold">LANÇAMENTO DO EXTRATO</small>
                                <span id="multiDescBanco" class="font-weight-bold text-dark" style="font-size: 15px;">-</span>
                            </div>
                            <div class="text-right mt-2 mt-sm-0">
                                <small class="text-muted d-block font-weight-bold">VALOR TOTAL DO EXTRATO</small>
                                <span id="multiValorBanco" class="font-mono font-weight-bold text-primary" style="font-size: 20px;">R$ 0,00</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Campo de Busca de Títulos -->
                <div class="input-group input-group-sm mb-3">
                    <input type="text" id="multiBuscaInput" class="form-control" placeholder="Buscar títulos por descrição, pessoa, documento ou valor...">
                    <div class="input-group-append">
                        <button type="button" id="btnBuscarTitulosMulti" class="btn btn-primary font-weight-bold">
                            <i class="fas fa-search mr-1"></i> Filtrar
                        </button>
                    </div>
                </div>

                <!-- Tabela de Títulos Selecionáveis -->
                <div class="table-responsive border rounded" style="max-height: 360px;">
                    <table class="table table-hover table-sm mb-0 modal-table-titulos">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 35px;" class="text-center"></th>
                                <th style="width: 95px;">Vencimento</th>
                                <th>Descrição</th>
                                <th>Pessoa (Fornecedor/Cliente)</th>
                                <th style="width: 110px;">Documento</th>
                                <th style="width: 100px;" class="text-right">Valor</th>
                            </tr>
                        </thead>
                        <tbody id="multiResultsBody">
                            <tr>
                                <td colspan="6" class="text-center text-muted py-4">Carregando títulos disponíveis...</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Paginação do Modal Múltiplos (10 por página) -->
                <div class="d-flex justify-content-between align-items-center mt-2 px-1" id="multiPaginationContainer" style="display: none !important;">
                    <span class="small text-muted" id="multiPaginationInfo">Mostrando 0 a 0 de 0 registros</span>
                    <ul class="pagination pagination-sm mb-0" id="multiPaginationNav"></ul>
                </div>

                <!-- Resumo Dinâmico de Soma e Diferença -->
                <div class="card mt-3 mb-0 border bg-light">
                    <div class="card-body p-3 small">
                        <div class="d-flex justify-content-between mb-1">
                            <span class="text-muted">Valor do Extrato Bancário:</span>
                            <span id="multiSumBanco" class="font-mono font-weight-bold">R$ 0,00</span>
                        </div>
                        <div class="d-flex justify-content-between mb-1">
                            <span class="text-muted">Soma dos Títulos Selecionados (<span id="multiQtd" class="font-weight-bold">0</span> título(s)):</span>
                            <span id="multiSumTitulos" class="font-mono font-weight-bold text-primary">R$ 0,00</span>
                        </div>
                        <hr class="my-2">
                        <div id="multiDiffBox" class="alert alert-secondary py-2 px-3 mb-0 d-flex justify-content-between align-items-center">
                            <span class="font-weight-bold" id="multiDiffMsg">Diferença:</span>
                            <strong id="multiDiff" class="font-mono font-weight-bold" style="font-size: 14px;">R$ 0,00</strong>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" id="btnConfirmarMultiplo" class="btn btn-success font-weight-bold">
                    <i class="fas fa-check-circle mr-1"></i> Confirmar Associação Múltipla
                </button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Importar OFX -->
<div class="modal fade" id="modalImportarOfx" tabindex="-1" role="dialog" aria-labelledby="modalImportarOfxLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title font-weight-bold" id="modalImportarOfxLabel">
                    <i class="fas fa-file-invoice-dollar mr-2 text-primary"></i>Importar Extrato Bancário (OFX)
                </h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label for="ofxContaSelect" class="font-weight-bold">
                        <i class="fas fa-university mr-1 text-primary"></i>Conta Bancária da Empresa
                        <small class="text-muted">(Opcional - detecção automática)</small>
                    </label>
                    <select id="ofxContaSelect" class="form-control select2bs4" style="width: 100%;">
                        <option value="">Carregando contas bancárias...</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="ofxFileInput" class="font-weight-bold">
                        <i class="fas fa-file mr-1 text-primary"></i>Arquivo OFX (.ofx)
                    </label>
                    <div class="custom-file">
                        <input type="file" class="custom-file-input" id="ofxFileInput" accept=".ofx">
                        <label class="custom-file-label" for="ofxFileInput" id="ofxFileLabel">Selecione o arquivo .ofx...</label>
                    </div>
                    <small class="form-text text-muted mt-2">
                        Suporta extratos OFX de todos os bancos brasileiros (Itaú, Banco do Brasil, Bradesco, Santander, Sicoob, Sicredi, Caixa, etc.).
                    </small>
                </div>
                <div id="ofxUploadProgress" style="display: none;" class="alert alert-info text-center py-2 mb-0">
                    <div class="spinner-border spinner-border-sm text-primary mr-2" role="status"></div>
                    <strong>Importando transações e cruzando títulos financeiros...</strong>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" id="btnProcessarOfx" class="btn btn-primary font-weight-bold" disabled>
                    <i class="fas fa-upload mr-1"></i> Importar e Conciliar
                </button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>

