<?= $this->extend('templates/admin_template') ?>

<?php
$origem = $origem ?? service('request')->getGet('origem') ?? '';
$isOpenFinance = ($origem === 'open_finance');
?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0 font-weight-bold" id="pageTitleText">
                    <i class="fas <?= $isOpenFinance ? 'fa-university text-info' : 'fa-file-invoice-dollar text-primary' ?> mr-2" id="pageTitleIcon"></i>Conciliação Bancária <span id="pageTitleTermo"><?= $isOpenFinance ? 'Open Finance' : 'OFX' ?></span>
                </h1>
            </div>
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item"><a href="<?= base_url('financial/conciliations') ?>">Conciliações</a></li>
                    <li class="breadcrumb-item active" id="breadcrumbActiveText">Extrato <?= $isOpenFinance ? 'Open Finance' : 'OFX' ?></li>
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

    .badge-pagamento-ofx {
        background-color: #eb6b6b;
        color: #ffffff;
    }

    .border-ofx-separator {
        border-right: 2.5px solid #b8c2cc !important;
    }

    .th-ofx-group {
        background-color: #f1f5f9 !important;
        border-bottom: 1px solid #dee2e6 !important;
    }

    .th-sistema-group {
        background-color: #f8fafc !important;
        border-bottom: 1px solid #dee2e6 !important;
    }

    /* Centralização vertical perfeita para checkboxes customizados com label e ícones */
    .custom-checkbox-aligned {
        display: inline-flex !important;
        align-items: center !important;
        min-height: 1.5rem;
    }

    .custom-checkbox-aligned .custom-control-label {
        display: inline-flex !important;
        align-items: center !important;
        margin-bottom: 0 !important;
        line-height: 1.2 !important;
        cursor: pointer;
    }

    .custom-checkbox-aligned .custom-control-label::before,
    .custom-checkbox-aligned .custom-control-label::after {
        top: 50% !important;
        transform: translateY(-50%) !important;
    }
</style>

<div class="content">
    <div class="container-fluid">
        <!-- Input oculto para carregar extrato por ID se informado -->
        <input type="hidden" id="extratoIdParam" value="<?= esc($extrato_id ?? '') ?>">
        <!-- Input oculto para indicar a origem (ofx ou open_finance) -->
        <input type="hidden" id="origemParam" value="<?= esc($origem ?? '') ?>">

        <!-- Header Bar com Ações Principais -->
        <div class="card card-outline card-primary shadow-sm mb-3">
            <div class="card-body p-3">
                <div class="d-flex justify-content-between align-items-center flex-wrap">
                    <div>
                        <h4 class="mb-1 text-primary font-weight-bold" id="ofxBankName">Extrato Bancário</h4>
                        <div class="text-muted small">
                            <span id="ofxBankInfo"><i class="fas fa-university mr-1"></i> Carregando dados da conta...</span> • 
                            <span><i class="far fa-calendar-alt mr-1"></i> Período: <strong id="ofxPeriodo">-</strong></span> • 
                            <span><i class="fas <?= $isOpenFinance ? 'fa-university' : 'fa-file-alt' ?> mr-1" id="iconHeaderArquivo"></i> <span id="labelHeaderArquivo"><?= $isOpenFinance ? 'Origem' : 'Arquivo' ?></span>: <strong id="ofxArquivoNome" class="badge badge-light border"><?= $isOpenFinance ? 'Open Finance' : '-' ?></strong></span>
                        </div>
                    </div>
                    <div class="mt-2 mt-sm-0">
                        <a href="<?= base_url('financial/conciliations') ?>" class="btn btn-default mr-2">
                            <i class="fas fa-arrow-left mr-1"></i> Voltar para Lista
                        </a>
                        <button <?= bloqueio_permissao('120.02') ?> type="button" class="btn btn-primary font-weight-bold" data-toggle="modal" data-target="#modalImportarOfx" id="btnImportarOfxHeader" style="<?= $isOpenFinance ? 'display: none;' : '' ?>">
                            <i class="fas fa-file-upload mr-1"></i> Importar Novo OFX
                        </button>
                        <button <?= bloqueio_permissao('120.02') ?> type="button" class="btn btn-info font-weight-bold" id="btnSincronizarOpenFinanceHeader" style="<?= $isOpenFinance ? '' : 'display: none;' ?>" title="Sincronizar lançamentos do Open Finance">
                            <i class="fas fa-sync-alt mr-1"></i> Sincronizar Open Finance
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
                <div class="d-flex align-items-center flex-wrap" style="gap: 12px;">
                    <div class="input-group input-group-sm mr-2 my-1" style="width: 310px;">
                        <input type="text" id="ofxSearchInput" class="form-control" placeholder="Buscar lançamento, pessoa ou documento...">
                        <div class="input-group-append">
                            <span class="input-group-text"><i class="fas fa-search"></i></span>
                        </div>
                    </div>

                    <div class="d-flex align-items-center mr-3 my-1">
                        <label class="mb-0 mr-2 small font-weight-bold text-muted"><i class="fas fa-filter mr-1"></i> Tipo:</label>
                        <select id="ofxFilterType" class="form-control form-control-sm" style="width: 170px;">
                            <option value="all">Todos os Tipos</option>
                            <option value="credit">Recebimentos (Crédito)</option>
                            <option value="debit">Pagamentos (Débito)</option>
                        </select>
                    </div>

                    <div class="d-flex align-items-center mr-3 my-1">
                        <label class="mb-0 mr-2 small font-weight-bold text-muted"><i class="fas fa-check-circle mr-1"></i> Situação:</label>
                        <select id="ofxFilterConciliado" class="form-control form-control-sm" style="width: 175px;">
                            <option value="all">Todas as Situações</option>
                            <option value="nao_conciliado">Não Conciliados</option>
                            <option value="conciliado">Apenas Conciliados</option>
                        </select>
                    </div>

                    <div class="custom-control custom-checkbox custom-checkbox-aligned my-1">
                        <input type="checkbox" class="custom-control-input" id="ofxFilterBoleto" checked>
                        <label class="custom-control-label small font-weight-bold text-dark" for="ofxFilterBoleto" style="cursor: pointer;" title="Desmarque para ocultar recebimentos que possuem número de boleto vinculado.">
                            <i class="fas fa-barcode mr-1 text-primary"></i> Mostrar Recebimentos com Boleto
                        </label>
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
                    <button <?= bloqueio_permissao('120.06') ?> type="button" class="btn btn-sm btn-success font-weight-bold shadow-sm" id="btnConciliarBloco" title="Conciliar em lote todos os lançamentos deste bloco">
                        <i class="fas fa-check-double mr-1"></i> Conciliar
                    </button>
                </div>
            </div>
            <div class="table-responsive bg-white rounded border shadow-sm">
                <table class="table table-hover table-striped mb-0 table-sm" id="ofxMatchedTable">
                    <thead class="thead-light">
                        <tr class="text-muted" style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">
                            <th colspan="3" class="text-center border-ofx-separator py-1 th-ofx-group font-weight-bold text-primary">
                                <span class="label-origem-extrato"><i class="fas <?= $isOpenFinance ? 'fa-university' : 'fa-file-invoice' ?> mr-1"></i> Extrato Bancário (<?= $isOpenFinance ? 'Open Finance' : 'Arquivo OFX' ?>)</span>
                            </th>
                            <th colspan="3" class="text-center py-1 th-sistema-group font-weight-bold text-info">
                                <i class="fas fa-database mr-1"></i> Título no Sistema
                            </th>
                            <th rowspan="2" class="text-center align-middle" style="width: 130px;">Status</th>
                            <th rowspan="2" class="text-center align-middle" style="width: 70px;">Ações</th>
                        </tr>
                        <tr>
                            <th style="width: 95px;">Data</th>
                            <th>Descrição Bancária</th>
                            <th class="text-right border-ofx-separator" style="width: 130px;">Valor Banco</th>
                            <th style="width: 105px;">Vencimento</th>
                            <th>Título Vinculado</th>
                            <th class="text-right" style="width: 130px;">Valor Título</th>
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
                        <tr class="text-muted" style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">
                            <th colspan="3" class="text-center border-ofx-separator py-1 th-ofx-group font-weight-bold text-primary">
                                <span class="label-origem-extrato"><i class="fas <?= $isOpenFinance ? 'fa-university' : 'fa-file-invoice' ?> mr-1"></i> Extrato Bancário (<?= $isOpenFinance ? 'Open Finance' : 'Arquivo OFX' ?>)</span>
                            </th>
                            <th colspan="4" class="text-center py-1 th-sistema-group font-weight-bold text-info">
                                <i class="fas fa-database mr-1"></i> Título no Sistema
                            </th>
                            <th rowspan="2" class="text-center align-middle" style="width: 140px;">Ações</th>
                        </tr>
                        <tr>
                            <th style="width: 95px;">Data</th>
                            <th>Descrição Bancária</th>
                            <th class="text-right border-ofx-separator" style="width: 130px;">Valor Banco</th>
                            <th style="width: 105px;">Vencimento</th>
                            <th>Título Sugerido</th>
                            <th class="text-right" style="width: 130px;">Valor Título</th>
                            <th class="text-right" style="width: 120px;">Diferença</th>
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
            <div class="d-flex justify-content-between align-items-center flex-wrap mb-2">
                <div class="section-ofx-title m-0">
                    <span class="status-dot dot-red"></span>
                    <span>Não identificados</span>
                    <span class="badge badge-danger px-2 py-1 ml-2" id="ofxBadgeUnmatched">0</span>
                </div>
                <div>
                    <button type="button" class="btn btn-sm btn-primary font-weight-bold shadow-sm" id="btnVincularMultiplosNovo" style="display: none;" title="Vincular selecionados em novo título">
                        <i class="fas fa-plus-circle mr-1"></i> Vincular a Novo Título (<span id="unmatchedSelectedCount">0</span>)
                    </button>
                </div>
            </div>
            <div class="table-responsive bg-white rounded border shadow-sm">
                <table class="table table-hover table-striped mb-0 table-sm" id="ofxUnmatchedTable">
                    <thead class="thead-light">
                        <tr>
                            <th style="width: 35px;" class="text-center align-middle">
                                <input type="checkbox" id="checkAllUnmatched" title="Selecionar todos" style="cursor: pointer; width: 16px; height: 16px; vertical-align: middle;">
                            </th>
                            <th style="width: 95px;">Data</th>
                            <th>Descrição Bancária</th>
                            <th class="text-right" style="width: 130px;">Valor Banco</th>
                            <th class="text-center" style="width: 120px;">Tipo</th>
                            <th class="text-center" style="width: 170px;">Ações</th>
                        </tr>
                    </thead>
                    <tbody id="ofxUnmatchedBody">
                        <tr><td colspan="6" class="text-center text-muted py-4">Nenhum lançamento não identificado.</td></tr>
                    </tbody>
                </table>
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
                                <small class="text-muted d-block" id="ajusteVencimentoBox">Vencimento: <strong id="ajusteVencimento" class="text-dark font-mono">-</strong></small>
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
                    <i class="fas fa-check mr-1"></i> Confirmar Ajuste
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
                    <li class="nav-item" id="nav-item-vinc-existente">
                        <a class="nav-link active font-weight-bold" id="tab-vinc-existente" data-toggle="tab" href="#panel-vinc-existente" role="tab">
                            <i class="fas fa-search mr-1"></i> Buscar Título no Sistema
                        </a>
                    </li>
                    <li class="nav-item" id="nav-item-vinc-novo">
                        <a class="nav-link font-weight-bold" id="tab-vinc-novo" data-toggle="tab" href="#panel-vinc-novo" role="tab">
                            <i class="fas fa-plus-circle mr-1"></i> Criar Novo Título Rápido
                        </a>
                    </li>
                </ul>

                <div class="tab-content" id="vincTabsContent">
                    <!-- ABA 1: Buscar Título Existente -->
                    <div class="tab-pane fade show active" id="panel-vinc-existente" role="tabpanel">
                        <!-- Barra de Busca com Filtro por Vencimento e Dias -->
                        <div class="card bg-light border p-2 mb-3 shadow-none">
                            <div class="row align-items-center">
                                <div class="col-lg-4 col-md-12 mb-2 mb-lg-0">
                                    <div class="input-group input-group-sm">
                                        <div class="input-group-prepend">
                                            <span class="input-group-text bg-white"><i class="fas fa-search text-muted"></i></span>
                                        </div>
                                        <input type="text" id="vincBuscaInput" class="form-control" placeholder="Descrição, pessoa, docto ou valor...">
                                    </div>
                                </div>
                                <div class="col-lg-3 col-sm-6 mb-2 mb-lg-0">
                                    <div class="input-group input-group-sm">
                                        <div class="input-group-prepend">
                                            <span class="input-group-text bg-white text-muted" title="Data de Vencimento de Referência"><i class="far fa-calendar-alt mr-1"></i> Venc.</span>
                                        </div>
                                        <input type="date" id="vincDataVencimento" class="form-control" title="Data de Vencimento para busca de documentos">
                                    </div>
                                </div>
                                <div class="col-lg-3 col-sm-6 mb-2 mb-lg-0">
                                    <select id="vincFiltroDias" class="form-control form-control-sm" title="Intervalo de dias em relação ao vencimento">
                                        <option value="mais_menos_3">± 3 dias (3 antes e depois)</option>
                                        <option value="mais_3">+3 dias para frente</option>
                                        <option value="menos_3">-3 dias para trás</option>
                                        <option value="exata">Na data atual</option>
                                        <option value="todos">Todas as datas</option>
                                    </select>
                                </div>
                                <div class="col-lg-2 col-12">
                                    <button type="button" id="btnBuscarTitulosVinc" class="btn btn-sm btn-primary btn-block font-weight-bold">
                                        <i class="fas fa-search mr-1"></i> Buscar
                                    </button>
                                </div>
                            </div>
                            <div class="d-flex justify-content-between align-items-center mt-1 px-1 flex-wrap">
                                <div class="small text-muted" id="vincFiltroInfo" style="display: none;">
                                    <i class="fas fa-info-circle mr-1 text-primary"></i> <span id="vincDataRefTexto">-</span>
                                </div>
                                <div class="custom-control custom-checkbox custom-checkbox-aligned small ml-auto" id="vincFilterBoletoContainer">
                                    <input type="checkbox" class="custom-control-input" id="vincFilterBoleto" checked>
                                    <label class="custom-control-label font-weight-bold text-dark" for="vincFilterBoleto" style="cursor: pointer;" title="Desmarque para ocultar recebimentos que possuem número de boleto vinculado.">
                                        <i class="fas fa-barcode mr-1 text-primary"></i> Mostrar Recebimentos com Boleto
                                    </label>
                                </div>
                            </div>
                        </div>

                        <div class="table-responsive border rounded" style="max-height: 380px;">
                            <table class="table table-hover table-sm mb-0 modal-table-titulos">
                                <thead class="thead-light">
                                    <tr>
                                        <th style="width: 35px;" class="text-center"></th>
                                        <th style="width: 95px;">Vencimento</th>
                                        <th style="width: 110px;">Documento</th>
                                        <th id="thVincPessoa" style="width: 200px;">Fornecedor</th>
                                        <th style="width: 100px;" class="text-right">Valor</th>
                                        <th>Histórico</th>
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
                        <div id="vincMultiAviso" class="alert alert-info py-2 px-3 mb-3 small" style="display: none;">
                            <i class="fas fa-layer-group mr-1 text-primary"></i>
                            <strong>Vinculação de Múltiplos Lançamentos:</strong> Agrupando <span id="vincMultiQtd" class="font-weight-bold">0</span> lançamentos bancários não identificados. Para vincular múltiplos itens do extrato bancário, é necessário criar um novo título financeiro com o valor total consolidado.
                        </div>
                        <div class="row">
                            <div class="col-md-3">
                                <div class="form-group mb-2">
                                    <label for="novoTipo" class="small font-weight-bold text-muted mb-1">Tipo de Título <span class="text-danger">*</span></label>
                                    <select id="novoTipo" class="form-control form-control-sm" disabled style="background-color: #e9ecef; cursor: not-allowed;">
                                        <option value="pagar">Contas a Pagar</option>
                                        <option value="receber">Contas a Receber</option>
                                    </select>
                                    <small id="novoTipoAjuda" class="text-muted font-italic d-block mt-1" style="font-size: 10px;">Definido automaticamente pelo extrato bancário</small>
                                </div>
                            </div>
                            <div class="col-md-4">
                                <div class="form-group mb-2">
                                    <label for="novoFilial" class="small font-weight-bold text-muted mb-1">Filial / Empresa <span class="text-danger">*</span></label>
                                    <select id="novoFilial" class="form-control form-control-sm">
                                        <option value="">Carregando empresas...</option>
                                    </select>
                                </div>
                            </div>
                            <div class="col-md-2 col-6">
                                <div class="form-group mb-2">
                                    <label for="novoCompetencia" class="small font-weight-bold text-muted mb-1">Competência</label>
                                    <input type="text" id="novoCompetencia" class="form-control form-control-sm font-mono text-center" placeholder="MM/AAAA" maxlength="7">
                                </div>
                            </div>
                            <div class="col-md-3 col-6">
                                <div class="form-group mb-2">
                                    <label for="novoDataLancamento" class="small font-weight-bold text-muted mb-1">Data Lançamento</label>
                                    <input type="date" id="novoDataLancamento" class="form-control form-control-sm" readonly>
                                </div>
                            </div>
                        </div>

                        <!-- Fornecedor (Pagar) / Cliente (Receber) e Vendedor -->
                        <div class="row">
                            <div class="col-md-7">
                                <div class="form-group mb-2">
                                    <label class="small font-weight-bold text-muted mb-1" id="lblNovoPessoa">
                                        Fornecedor <span class="text-danger">*</span>
                                    </label>
                                    <div class="input-group input-group-sm">
                                        <input type="hidden" id="novoPessoaId">
                                        <input type="text" id="novoPessoaNome" class="form-control" placeholder="Clique na lupa para buscar..." readonly style="background-color: #fff; cursor: pointer;">
                                        <div class="input-group-append">
                                            <button type="button" id="btnBuscarPessoaNovo" class="btn btn-default" title="Buscar">
                                                <i class="fa fa-search"></i>
                                            </button>
                                            <button type="button" id="btnNovoPessoaModal" class="btn btn-success" title="Cadastrar Novo">
                                                <i class="fas fa-plus"></i>
                                            </button>
                                        </div>
                                    </div>
                                    <small id="novoPessoaHelp" class="text-muted font-italic"></small>
                                </div>
                            </div>
                            <div class="col-md-5">
                                <div class="form-group mb-2">
                                    <label class="small font-weight-bold text-muted mb-1" id="lblNovoVendedor">
                                        Vendedor
                                    </label>
                                    <div class="input-group input-group-sm">
                                        <input type="hidden" id="novoVendedorId">
                                        <input type="text" id="novoVendedorNome" class="form-control" placeholder="Selecione o vendedor..." readonly style="background-color: #fff; cursor: pointer;">
                                        <div class="input-group-append">
                                            <button type="button" id="btnBuscarVendedorNovo" class="btn btn-default" title="Buscar Vendedor">
                                                <i class="fa fa-search"></i>
                                            </button>
                                            <button type="button" id="btnLimparVendedorNovo" class="btn btn-outline-secondary" title="Limpar">
                                                <i class="fa fa-times"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Plano Financeiro e Centro de Custo -->
                        <div class="row">
                            <div class="col-md-6">
                                <div class="form-group mb-2">
                                    <label class="small font-weight-bold text-muted mb-1" id="lblNovoPlanoFin">Plano Financeiro <span class="text-danger">*</span></label>
                                    <div class="input-group input-group-sm">
                                        <input type="hidden" id="novoPlanoContaId">
                                        <input type="text" id="novoPlanoContaNome" class="form-control" placeholder="Selecione o plano financeiro..." readonly style="background-color: #fff; cursor: pointer;">
                                        <div class="input-group-append">
                                            <button type="button" id="btnBuscarPlanoContaNovo" class="btn btn-default" title="Buscar Plano Financeiro">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group mb-2">
                                    <label class="small font-weight-bold text-muted mb-1">Centro de Custo <span class="text-danger">*</span></label>
                                    <div class="input-group input-group-sm">
                                        <input type="hidden" id="novoCentroCustoId">
                                        <input type="text" id="novoCentroCustoNome" class="form-control" placeholder="Selecione o centro de custo..." readonly style="background-color: #fff; cursor: pointer;">
                                        <div class="input-group-append">
                                            <button type="button" id="btnBuscarCentroCustoNovo" class="btn btn-default" title="Buscar Centro de Custo">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Projeto e Atividades -->
                        <div class="row">
                            <div class="col-md-6">
                                <div class="form-group mb-2">
                                    <label class="small font-weight-bold text-muted mb-1">Projeto</label>
                                    <div class="input-group input-group-sm">
                                        <input type="hidden" id="novoProjetoId">
                                        <input type="text" id="novoProjetoNome" class="form-control" placeholder="Selecione um projeto (opcional)..." readonly style="background-color: #fff; cursor: pointer;">
                                        <div class="input-group-append">
                                            <button type="button" id="btnBuscarProjetoNovo" class="btn btn-default" title="Buscar Projeto">
                                                <i class="fa fa-search"></i>
                                            </button>
                                            <button type="button" id="btnLimparProjetoNovo" class="btn btn-outline-secondary" title="Limpar">
                                                <i class="fa fa-times"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group mb-2">
                                    <label class="small font-weight-bold text-muted mb-1">Atividades</label>
                                    <div class="input-group input-group-sm">
                                        <input type="hidden" id="novoAtividadeId">
                                        <input type="text" id="novoAtividadeNome" class="form-control" placeholder="Selecione a atividade..." readonly style="background-color: #fff; cursor: pointer;">
                                        <div class="input-group-append">
                                            <button type="button" id="btnBuscarAtividadeNovo" class="btn btn-default" title="Buscar Atividade">
                                                <i class="fa fa-search"></i>
                                            </button>
                                            <button type="button" id="btnLimparAtividadeNovo" class="btn btn-outline-secondary" title="Limpar">
                                                <i class="fa fa-times"></i>
                                            </button>
                                        </div>
                                    </div>
                                    <small id="novoAtividadeAviso" class="text-danger" style="display:none;">Selecione um projeto primeiro.</small>
                                </div>
                            </div>
                        </div>

                        <!-- Tipo de Pagamento -->
                        <div class="row">
                            <div class="col-12">
                                <div class="form-group mb-2">
                                    <label class="small font-weight-bold text-muted mb-1" id="lblNovoTipoPagto">
                                        Tipo de Pagamento <span class="text-danger">*</span>
                                    </label>
                                    <div class="input-group input-group-sm">
                                        <input type="hidden" id="novoTipoPagtoId">
                                        <input type="text" id="novoTipoPagtoNome" class="form-control" placeholder="Selecione o tipo..." readonly style="background-color: #fff; cursor: pointer;">
                                        <div class="input-group-append">
                                            <button type="button" id="btnBuscarTipoPagtoNovo" class="btn btn-default" title="Buscar Tipo">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Histórico -->
                        <div class="row">
                            <div class="col-12">
                                <div class="form-group mb-2">
                                    <label for="novoHistorico" class="small font-weight-bold text-muted mb-1">Histórico <span class="text-danger">*</span></label>
                                    <input type="text" id="novoHistorico" class="form-control form-control-sm" placeholder="Descrição ou histórico do lançamento financeiro" required>
                                </div>
                            </div>
                        </div>

                        <!-- Campos técnicos preenchidos automaticamente pelo extrato bancário (ocultos visualmente) -->
                        <div style="display: none;">
                            <input type="date" id="novoVencimento">
                            <input type="number" id="novoValor" step="0.01">
                            <input type="text" id="novoDocumento">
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

                <!-- Campo de Busca de Títulos com Filtro de Data -->
                <div class="card bg-light border p-2 mb-2 shadow-none">
                    <div class="row align-items-center">
                        <div class="col-lg-4 col-md-12 mb-2 mb-lg-0">
                            <div class="input-group input-group-sm">
                                <div class="input-group-prepend">
                                    <span class="input-group-text bg-white"><i class="fas fa-search text-muted"></i></span>
                                </div>
                                <input type="text" id="multiBuscaInput" class="form-control" placeholder="Descrição, pessoa, documento ou valor...">
                            </div>
                        </div>
                        <div class="col-lg-3 col-sm-6 mb-2 mb-lg-0">
                            <div class="input-group input-group-sm">
                                <div class="input-group-prepend">
                                    <span class="input-group-text bg-white text-muted" title="Data de Vencimento de Referência"><i class="far fa-calendar-alt mr-1"></i> Venc.</span>
                                </div>
                                <input type="date" id="multiDataVencimento" class="form-control" title="Data de Vencimento para busca">
                            </div>
                        </div>
                        <div class="col-lg-3 col-sm-6 mb-2 mb-lg-0">
                            <select id="multiFiltroDias" class="form-control form-control-sm" title="Intervalo de dias em relação ao vencimento">
                                <option value="mais_menos_3">± 3 dias (3 antes e depois)</option>
                                <option value="mais_3">+3 dias para frente</option>
                                <option value="menos_3">-3 dias para trás</option>
                                <option value="exata">Na data atual</option>
                                <option value="todos">Todas as datas</option>
                            </select>
                        </div>
                        <div class="col-lg-2 col-12">
                            <button type="button" id="btnBuscarTitulosMulti" class="btn btn-sm btn-primary btn-block font-weight-bold">
                                <i class="fas fa-search mr-1"></i> Filtrar
                            </button>
                        </div>
                    </div>
                    <div class="d-flex justify-content-between align-items-center mt-1 px-1 flex-wrap">
                        <div class="small text-muted" id="multiFiltroInfo" style="display: none;">
                            <i class="fas fa-info-circle mr-1 text-primary"></i> <span id="multiDataRefTexto">-</span>
                        </div>
                        <div class="custom-control custom-checkbox custom-checkbox-aligned small ml-auto" id="multiFilterBoletoContainer">
                            <input type="checkbox" class="custom-control-input" id="multiFilterBoleto" checked>
                            <label class="custom-control-label font-weight-bold text-dark" for="multiFilterBoleto" style="cursor: pointer;" title="Desmarque para ocultar recebimentos que possuem número de boleto vinculado.">
                                <i class="fas fa-barcode mr-1 text-primary"></i> Mostrar Recebimentos com Boleto
                            </label>
                        </div>
                    </div>
                </div>

                <!-- Tabela de Títulos Selecionáveis -->
                <div class="table-responsive border rounded" style="max-height: 360px;">
                    <table class="table table-hover table-sm mb-0 modal-table-titulos">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 35px;" class="text-center"></th>
                                <th style="width: 95px;">Vencimento</th>
                                <th style="width: 110px;">Documento</th>
                                <th id="thMultiPessoa" style="width: 200px;">Fornecedor</th>
                                <th style="width: 100px;" class="text-right">Valor</th>
                                <th>Histórico</th>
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

<!-- MODAL: DETALHES DO LANÇAMENTO LOCALIZADO (OFX X TÍTULO DO SISTEMA) -->
<div class="modal fade" id="modalDetalhesLocalizado" tabindex="-1" role="dialog" aria-labelledby="modalDetalhesLocalizadoLabel" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-centered" role="document">
        <div class="modal-content">
            <div class="modal-header bg-light">
                <h5 class="modal-title font-weight-bold" id="modalDetalhesLocalizadoLabel">
                    <i class="fas fa-balance-scale mr-2 text-success"></i>Detalhes da Conciliação
                </h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <div class="row">
                    <!-- LADO ESQUERDO: DADOS VINDOS DO OFX -->
                    <div class="col-md-6 mb-3 mb-md-0">
                        <div class="card card-outline card-primary shadow-none border h-100 mb-0">
                            <div class="card-header bg-light py-2 px-3">
                                <h6 class="card-title font-weight-bold text-primary mb-0" style="font-size: 14px;">
                                    <span id="detModalExtratoLabel"><i class="fas <?= $isOpenFinance ? 'fa-university' : 'fa-file-invoice' ?> mr-1"></i> Dados do Extrato (<?= $isOpenFinance ? 'Open Finance' : 'OFX' ?>)</span>
                                </h6>
                            </div>
                            <div class="card-body p-3 small">
                                <div class="mb-2 pb-2 border-bottom">
                                    <span class="text-muted d-block font-weight-bold">DESCRIÇÃO BANCÁRIA</span>
                                    <span id="detOfxDesc" class="font-weight-bold text-dark" style="font-size: 13.5px;">-</span>
                                </div>
                                <div class="row mb-2 pb-2 border-bottom">
                                    <div class="col-6">
                                        <span class="text-muted d-block font-weight-bold">DATA BANCO</span>
                                        <span id="detOfxData" class="font-weight-bold">-</span>
                                    </div>
                                    <div class="col-6">
                                        <span class="text-muted d-block font-weight-bold">TIPO</span>
                                        <span id="detOfxTipo">-</span>
                                    </div>
                                </div>
                                <div class="mb-2 pb-2 border-bottom">
                                    <span class="text-muted d-block font-weight-bold">VALOR NO EXTRATO</span>
                                    <span id="detOfxValor" class="font-mono font-weight-bold" style="font-size: 18px;">-</span>
                                </div>
                                <div class="row mb-1">
                                    <div class="col-12 mb-1">
                                        <span class="text-muted d-block font-weight-bold">ID DO REGISTRO (FITID)</span>
                                        <span id="detOfxFitid" class="font-mono text-muted">-</span>
                                    </div>
                                    <div class="col-12">
                                        <span class="text-muted d-block font-weight-bold">CONTA BANCÁRIA</span>
                                        <span id="detOfxConta" class="text-muted">-</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- LADO DIREITO: INFORMAÇÕES DO TÍTULO NO SISTEMA -->
                    <div class="col-md-6">
                        <div class="card card-outline card-success shadow-none border h-100 mb-0">
                            <div class="card-header bg-light py-2 px-3">
                                <h6 class="card-title font-weight-bold text-success mb-0" style="font-size: 14px;">
                                    <i class="fas fa-database mr-1"></i> Informações do Título (Sistema)
                                </h6>
                            </div>
                            <div class="card-body p-3 small">
                                <!-- Conteúdo para Título Único -->
                                <div id="detSingleContainer">
                                    <div class="mb-2 pb-2 border-bottom">
                                        <span class="text-muted d-block font-weight-bold">DOC / CLIENTE OU FORNECEDOR</span>
                                        <span id="detSisDocCliente" class="font-weight-bold text-dark" style="font-size: 13.5px;">-</span>
                                    </div>
                                    <div class="mb-2 pb-2 border-bottom">
                                        <span class="text-muted d-block font-weight-bold">HISTÓRICO / DESCRIÇÃO</span>
                                        <span id="detSisDesc" class="text-dark">-</span>
                                    </div>
                                    <div class="row mb-2 pb-2 border-bottom">
                                        <div class="col-6">
                                            <span class="text-muted d-block font-weight-bold">VENCIMENTO</span>
                                            <span id="detSisVencimento" class="font-weight-bold">-</span>
                                        </div>
                                        <div class="col-6">
                                            <span class="text-muted d-block font-weight-bold">VALOR DO TÍTULO</span>
                                            <span id="detSisValor" class="font-mono font-weight-bold" style="font-size: 18px;">-</span>
                                        </div>
                                    </div>
                                    <div class="row mb-2 pb-2 border-bottom">
                                        <div class="col-6">
                                            <span class="text-muted d-block font-weight-bold">STATUS NO SISTEMA</span>
                                            <div id="detSisSituacao" class="mt-1">-</div>
                                        </div>
                                        <div class="col-6" id="detSisValorPagoBox" style="display: none;">
                                            <span class="text-muted d-block font-weight-bold">VALOR / DATA BAIXA</span>
                                            <span id="detSisValorPago" class="font-mono text-dark font-weight-bold">-</span>
                                        </div>
                                    </div>
                                    <!-- Bloco de Ajuste (se houver) -->
                                    <div id="detSisAjusteBox" class="p-2 rounded bg-light border" style="display: none;">
                                        <span class="badge badge-warning mb-1"><i class="fas fa-sliders-h mr-1"></i> Ajuste Aplicado</span>
                                        <div id="detSisAjusteInfo" class="small text-muted"></div>
                                    </div>
                                </div>

                                <!-- Conteúdo para Múltiplos Títulos -->
                                <div id="detMultiContainer" style="display: none;">
                                    <div class="d-flex justify-content-between align-items-center mb-2">
                                        <span class="font-weight-bold text-dark" id="detMultiQtd">0 títulos associados</span>
                                        <strong id="detMultiTotal" class="font-mono text-primary font-weight-bold">R$ 0,00</strong>
                                    </div>
                                    <div class="table-responsive border rounded" style="max-height: 200px;">
                                        <table class="table table-sm table-hover mb-0" style="font-size: 11px;">
                                            <thead class="thead-light">
                                                <tr>
                                                    <th>Venc.</th>
                                                    <th>Doc / Pessoa</th>
                                                    <th class="text-right">Valor</th>
                                                </tr>
                                            </thead>
                                            <tbody id="detMultiBody"></tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- BANNER DE STATUS CONCILIADO -->
                <div id="detBannerBox" class="alert alert-success d-flex justify-content-between align-items-center mb-0 mt-3 py-2 px-3">
                    <div>
                        <i id="detBannerIcon" class="fas fa-check-circle mr-1"></i>
                        <span class="font-weight-bold" id="detBannerStatus">Lançamento Conciliado com Sucesso</span>
                        <div class="small text-muted" id="detBannerSub">Os valores bancário e do sistema estão reconciliados.</div>
                    </div>
                    <div class="text-right">
                        <span class="badge badge-success px-2 py-1 font-mono font-weight-bold" style="font-size: 13px;" id="detBannerValor">R$ 0,00</span>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-dismiss="modal">Fechar</button>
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

<!-- MODAL DE BUSCA: FORNECEDOR (CONTAS A PAGAR - PADRÃO ENTRY_NOTES) -->
<div class="modal fade" id="modal-busca-fornecedor-ofx" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg">
            <div class="modal-header bg-light py-2 d-flex justify-content-between align-items-center">
                <h5 class="modal-title font-weight-bold" style="font-size: 15px;">
                    <i class="fas fa-truck mr-1 text-primary"></i> Fornecedores
                </h5>
                <div>
                    <button type="button" class="btn btn-xs btn-success font-weight-bold mr-2" id="btnAbrirNovoFornecedorModal">
                        <i class="fas fa-plus mr-1"></i> Novo Fornecedor
                    </button>
                    <button type="button" class="close btn-fechar-reabrir-vinc" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
            </div>
            <div class="modal-body p-3">
                <div class="input-group input-group-sm mb-3">
                    <input type="text" id="buscaFornecedorInput" class="form-control" placeholder="Buscar por razão social, nome fantasia, CNPJ/CPF ou código...">
                    <div class="input-group-append">
                        <button type="button" id="btnFiltrarFornecedor" class="btn btn-primary font-weight-bold">
                            <i class="fas fa-search mr-1"></i> Filtrar
                        </button>
                    </div>
                </div>
                <div class="table-responsive border rounded" style="max-height: 380px;">
                    <table class="table table-sm table-hover mb-0" id="tabelaBuscaFornecedor">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 70px;">Cód.</th>
                                <th>Razão Social</th>
                                <th>Nome Fantasia</th>
                                <th style="width: 90px;">Pessoa</th>
                                <th style="width: 90px;" class="text-center">Consumo?</th>
                                <th style="width: 100px;" class="text-center">Contribuinte?</th>
                                <th style="width: 80px;" class="text-center">Ativo</th>
                                <th style="width: 70px;" class="text-center">Ações</th>
                            </tr>
                        </thead>
                        <tbody id="corpoBuscaFornecedor">
                            <tr><td colspan="8" class="text-center text-muted py-3">Carregando fornecedores...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer py-2">
                <button type="button" class="btn btn-sm btn-secondary btn-fechar-reabrir-vinc">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- MODAL DE BUSCA: CLIENTE (CONTAS A RECEBER - PADRÃO WORK_ORDER) -->
<div class="modal fade" id="modal-busca-cliente-ofx" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg">
            <div class="modal-header bg-light py-2 d-flex justify-content-between align-items-center">
                <h5 class="modal-title font-weight-bold" style="font-size: 15px;">
                    <i class="fas fa-user-tie mr-1 text-primary"></i> Clientes
                </h5>
                <div>
                    <button type="button" class="btn btn-xs btn-success font-weight-bold mr-2" id="btnAbrirNovoClienteModal">
                        <i class="fas fa-plus mr-1"></i> Novo Cliente
                    </button>
                    <button type="button" class="close btn-fechar-reabrir-vinc" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
            </div>
            <div class="modal-body p-3">
                <div class="input-group input-group-sm mb-3">
                    <input type="text" id="buscaClienteInput" class="form-control" placeholder="Buscar por nome, apelido, CPF/CNPJ ou código...">
                    <div class="input-group-append">
                        <button type="button" id="btnFiltrarCliente" class="btn btn-primary font-weight-bold">
                            <i class="fas fa-search mr-1"></i> Filtrar
                        </button>
                    </div>
                </div>
                <div class="table-responsive border rounded" style="max-height: 380px;">
                    <table class="table table-sm table-hover mb-0" id="tabelaBuscaCliente">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 70px;">Cód.</th>
                                <th>Nome / Razão Social</th>
                                <th>Apelido / Fantasia</th>
                                <th style="width: 140px;">CPF / CNPJ</th>
                                <th style="width: 120px;">Cidade / UF</th>
                                <th style="width: 80px;" class="text-center">Status</th>
                                <th style="width: 70px;" class="text-center">Ações</th>
                            </tr>
                        </thead>
                        <tbody id="corpoBuscaCliente">
                            <tr><td colspan="7" class="text-center text-muted py-3">Carregando clientes...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer py-2">
                <button type="button" class="btn btn-sm btn-secondary btn-fechar-reabrir-vinc">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- MODAL CADASTRO RÁPIDO: NOVO FORNECEDOR -->
<div class="modal fade" id="modal-novo_fornecedor" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg">
            <div class="modal-header bg-light py-2">
                <h5 class="modal-title font-weight-bold" style="font-size: 15px;">
                    <i class="fas fa-plus-circle mr-1 text-success"></i> Cadastrar Novo Fornecedor
                </h5>
                <button type="button" class="close btn-fechar-reabrir-vinc" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <div class="row">
                    <div class="col-md-2 col-6">
                        <div class="form-group mb-2">
                            <label class="small font-weight-bold text-muted mb-1">Tipo de Pessoa</label>
                            <div class="d-flex mt-1">
                                <div class="custom-control custom-radio mr-3">
                                    <input type="radio" id="fornTipoJ" name="fornTipo" class="custom-control-input" value="J" checked>
                                    <label class="custom-control-label small" for="fornTipoJ">Jurídica</label>
                                </div>
                                <div class="custom-control custom-radio">
                                    <input type="radio" id="fornTipoF" name="fornTipo" class="custom-control-input" value="F">
                                    <label class="custom-control-label small" for="fornTipoF">Física</label>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-3 col-6">
                        <div class="form-group mb-2">
                            <label for="fornDoc" class="small font-weight-bold text-muted mb-1">CNPJ / CPF <span class="text-danger">*</span></label>
                            <input type="text" id="fornDoc" class="form-control form-control-sm" placeholder="00.000.000/0000-00" required>
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="form-group mb-2">
                            <label for="fornRazao" class="small font-weight-bold text-muted mb-1">Razão Social / Nome <span class="text-danger">*</span></label>
                            <input type="text" id="fornRazao" class="form-control form-control-sm" placeholder="Razão social completa" required>
                        </div>
                    </div>
                    <div class="col-md-3">
                        <div class="form-group mb-2">
                            <label for="fornFantasia" class="small font-weight-bold text-muted mb-1">Nome Fantasia</label>
                            <input type="text" id="fornFantasia" class="form-control form-control-sm" placeholder="Nome comercial">
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-3">
                        <div class="form-group mb-2">
                            <label for="fornTelefone" class="small font-weight-bold text-muted mb-1">Telefone</label>
                            <input type="text" id="fornTelefone" class="form-control form-control-sm" placeholder="(00) 00000-0000">
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="form-group mb-2">
                            <label for="fornEmail" class="small font-weight-bold text-muted mb-1">E-mail</label>
                            <input type="email" id="fornEmail" class="form-control form-control-sm" placeholder="contato@empresa.com.br">
                        </div>
                    </div>
                    <div class="col-md-5">
                        <div class="form-group mb-2">
                            <label for="fornPix" class="small font-weight-bold text-muted mb-1">Chave PIX</label>
                            <input type="text" id="fornPix" class="form-control form-control-sm" placeholder="Chave PIX para pagamentos">
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-2">
                        <div class="form-group mb-2">
                            <label for="fornCep" class="small font-weight-bold text-muted mb-1">CEP</label>
                            <input type="text" id="fornCep" class="form-control form-control-sm" placeholder="00000-000">
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="form-group mb-2">
                            <label for="fornLogradouro" class="small font-weight-bold text-muted mb-1">Endereço / Logradouro</label>
                            <input type="text" id="fornLogradouro" class="form-control form-control-sm" placeholder="Rua / Avenida">
                        </div>
                    </div>
                    <div class="col-md-2">
                        <div class="form-group mb-2">
                            <label for="fornNumero" class="small font-weight-bold text-muted mb-1">Número</label>
                            <input type="text" id="fornNumero" class="form-control form-control-sm" placeholder="123">
                        </div>
                    </div>
                    <div class="col-md-2">
                        <div class="form-group mb-2">
                            <label for="fornBairro" class="small font-weight-bold text-muted mb-1">Bairro</label>
                            <input type="text" id="fornBairro" class="form-control form-control-sm" placeholder="Bairro">
                        </div>
                    </div>
                    <div class="col-md-2">
                        <div class="form-group mb-2">
                            <label for="fornCidade" class="small font-weight-bold text-muted mb-1">Cidade / UF</label>
                            <div class="input-group input-group-sm">
                                <input type="text" id="fornCidade" class="form-control" placeholder="Cidade">
                                <input type="text" id="fornEstado" class="form-control" placeholder="UF" maxlength="2" style="max-width: 45px; text-transform: uppercase;">
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer py-2">
                <button type="button" class="btn btn-sm btn-secondary btn-fechar-reabrir-vinc">Cancelar</button>
                <button type="button" id="btnSalvarNovoFornecedor" class="btn btn-sm btn-success font-weight-bold">
                    <i class="fas fa-check mr-1"></i> Salvar e Selecionar Fornecedor
                </button>
            </div>
        </div>
    </div>
</div>

<!-- MODAL EDIÇÃO DIRETA: FORNECEDOR (PADRÃO ENTRY_NOTES / PAYMENTS) -->
<div class="modal fade" id="modal-edit_fornecedor" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg">
            <div class="modal-header bg-light py-2">
                <h5 class="modal-title font-weight-bold" style="font-size: 15px;">
                    <i class="fas fa-edit mr-1 text-warning"></i> Alteração de Fornecedor
                </h5>
                <button type="button" class="close btn-fechar-reabrir-vinc" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <div class="row">
                    <div class="col-md-2 col-6">
                        <div class="form-group mb-2">
                            <label class="small font-weight-bold text-muted mb-1">Código</label>
                            <input type="text" id="editFornCodigo" class="form-control form-control-sm font-weight-bold" readonly style="background-color: #f8f9fa;">
                        </div>
                    </div>
                    <div class="col-md-2 col-6">
                        <div class="form-group mb-2">
                            <label class="small font-weight-bold text-muted mb-1">Fis./Jur.</label>
                            <div class="d-flex mt-1">
                                <div class="custom-control custom-radio mr-3">
                                    <input type="radio" id="editFornTipoJ" name="editFornTipo" class="custom-control-input" value="J">
                                    <label class="custom-control-label small" for="editFornTipoJ">Jurídico</label>
                                </div>
                                <div class="custom-control custom-radio">
                                    <input type="radio" id="editFornTipoF" name="editFornTipo" class="custom-control-input" value="F">
                                    <label class="custom-control-label small" for="editFornTipoF">Físico</label>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-2 col-6">
                        <div class="form-group mb-2">
                            <label class="small font-weight-bold text-muted mb-1">Status</label>
                            <div class="d-flex mt-1">
                                <div class="custom-control custom-radio mr-3">
                                    <input type="radio" id="editFornAtivoS" name="editFornAtivo" class="custom-control-input" value="S">
                                    <label class="custom-control-label small" for="editFornAtivoS">Ativo</label>
                                </div>
                                <div class="custom-control custom-radio">
                                    <input type="radio" id="editFornAtivoN" name="editFornAtivo" class="custom-control-input" value="N">
                                    <label class="custom-control-label small" for="editFornAtivoN">Inativo</label>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-2 col-6">
                        <div class="form-group mb-2">
                            <label class="small font-weight-bold text-muted mb-1">Contribuinte?</label>
                            <div class="d-flex mt-1">
                                <div class="custom-control custom-radio mr-3">
                                    <input type="radio" id="editFornContribS" name="editFornContrib" class="custom-control-input" value="S">
                                    <label class="custom-control-label small" for="editFornContribS">Sim</label>
                                </div>
                                <div class="custom-control custom-radio">
                                    <input type="radio" id="editFornContribN" name="editFornContrib" class="custom-control-input" value="N">
                                    <label class="custom-control-label small" for="editFornContribN">Não</label>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="form-group mb-2">
                            <label for="editFornDoc" class="small font-weight-bold text-muted mb-1">CNPJ / CPF <span class="text-danger">*</span></label>
                            <input type="text" id="editFornDoc" class="form-control form-control-sm" required>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-6">
                        <div class="form-group mb-2">
                            <label for="editFornRazao" class="small font-weight-bold text-muted mb-1">Razão Social <span class="text-danger">*</span></label>
                            <input type="text" id="editFornRazao" class="form-control form-control-sm" required>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="form-group mb-2">
                            <label for="editFornFantasia" class="small font-weight-bold text-muted mb-1">Nome Fantasia</label>
                            <input type="text" id="editFornFantasia" class="form-control form-control-sm">
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-3">
                        <div class="form-group mb-2">
                            <label for="editFornTelefone" class="small font-weight-bold text-muted mb-1">Telefone</label>
                            <input type="text" id="editFornTelefone" class="form-control form-control-sm">
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="form-group mb-2">
                            <label for="editFornEmail" class="small font-weight-bold text-muted mb-1">E-mail</label>
                            <input type="email" id="editFornEmail" class="form-control form-control-sm">
                        </div>
                    </div>
                    <div class="col-md-5">
                        <div class="form-group mb-2">
                            <label for="editFornPix" class="small font-weight-bold text-muted mb-1">Chave PIX</label>
                            <input type="text" id="editFornPix" class="form-control form-control-sm">
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-2">
                        <div class="form-group mb-2">
                            <label for="editFornCep" class="small font-weight-bold text-muted mb-1">CEP</label>
                            <input type="text" id="editFornCep" class="form-control form-control-sm">
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="form-group mb-2">
                            <label for="editFornLogradouro" class="small font-weight-bold text-muted mb-1">Logradouro / Endereço</label>
                            <input type="text" id="editFornLogradouro" class="form-control form-control-sm">
                        </div>
                    </div>
                    <div class="col-md-2">
                        <div class="form-group mb-2">
                            <label for="editFornNumero" class="small font-weight-bold text-muted mb-1">Número</label>
                            <input type="text" id="editFornNumero" class="form-control form-control-sm">
                        </div>
                    </div>
                    <div class="col-md-2">
                        <div class="form-group mb-2">
                            <label for="editFornBairro" class="small font-weight-bold text-muted mb-1">Bairro</label>
                            <input type="text" id="editFornBairro" class="form-control form-control-sm">
                        </div>
                    </div>
                    <div class="col-md-2">
                        <div class="form-group mb-2">
                            <label for="editFornCidade" class="small font-weight-bold text-muted mb-1">Cidade / UF</label>
                            <div class="input-group input-group-sm">
                                <input type="text" id="editFornCidade" class="form-control">
                                <input type="text" id="editFornEstado" class="form-control" maxlength="2" style="max-width: 45px; text-transform: uppercase;">
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer py-2">
                <button type="button" class="btn btn-sm btn-secondary btn-fechar-reabrir-vinc">Cancelar</button>
                <button type="button" id="btnSalvarEditFornecedor" class="btn btn-sm btn-warning font-weight-bold">
                    <i class="fas fa-check mr-1"></i> Salvar Alterações e Selecionar
                </button>
            </div>
        </div>
    </div>
</div>

<!-- MODAL CADASTRO RÁPIDO: NOVO CLIENTE -->
<div class="modal fade" id="modal-novo_cliente" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg">
            <div class="modal-header bg-light py-2">
                <h5 class="modal-title font-weight-bold" style="font-size: 15px;">
                    <i class="fas fa-plus-circle mr-1 text-success"></i> Cadastrar Novo Cliente
                </h5>
                <button type="button" class="close btn-fechar-reabrir-vinc" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <div class="row">
                    <div class="col-md-2 col-6">
                        <div class="form-group mb-2">
                            <label class="small font-weight-bold text-muted mb-1">Tipo de Pessoa</label>
                            <div class="d-flex mt-1">
                                <div class="custom-control custom-radio mr-3">
                                    <input type="radio" id="clieTipoJ" name="clieTipo" class="custom-control-input" value="J" checked>
                                    <label class="custom-control-label small" for="clieTipoJ">Jurídica</label>
                                </div>
                                <div class="custom-control custom-radio">
                                    <input type="radio" id="clieTipoF" name="clieTipo" class="custom-control-input" value="F">
                                    <label class="custom-control-label small" for="clieTipoF">Física</label>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-3 col-6">
                        <div class="form-group mb-2">
                            <label for="clieDoc" class="small font-weight-bold text-muted mb-1">CPF / CNPJ <span class="text-danger">*</span></label>
                            <input type="text" id="clieDoc" class="form-control form-control-sm" placeholder="00.000.000/0000-00" required>
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="form-group mb-2">
                            <label for="clieNome" class="small font-weight-bold text-muted mb-1">Nome / Razão Social <span class="text-danger">*</span></label>
                            <input type="text" id="clieNome" class="form-control form-control-sm" placeholder="Nome completo ou razão social" required>
                        </div>
                    </div>
                    <div class="col-md-3">
                        <div class="form-group mb-2">
                            <label for="clieApelido" class="small font-weight-bold text-muted mb-1">Apelido / Fantasia</label>
                            <input type="text" id="clieApelido" class="form-control form-control-sm" placeholder="Nome fantasia">
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-3">
                        <div class="form-group mb-2">
                            <label for="clieTelefone" class="small font-weight-bold text-muted mb-1">Telefone</label>
                            <input type="text" id="clieTelefone" class="form-control form-control-sm" placeholder="(00) 00000-0000">
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="form-group mb-2">
                            <label for="clieEmail" class="small font-weight-bold text-muted mb-1">E-mail</label>
                            <input type="email" id="clieEmail" class="form-control form-control-sm" placeholder="cliente@email.com">
                        </div>
                    </div>
                    <div class="col-md-2">
                        <div class="form-group mb-2">
                            <label for="clieCep" class="small font-weight-bold text-muted mb-1">CEP</label>
                            <input type="text" id="clieCep" class="form-control form-control-sm" placeholder="00000-000">
                        </div>
                    </div>
                    <div class="col-md-3">
                        <div class="form-group mb-2">
                            <label for="clieCidade" class="small font-weight-bold text-muted mb-1">Cidade / UF</label>
                            <div class="input-group input-group-sm">
                                <input type="text" id="clieCidade" class="form-control" placeholder="Cidade">
                                <input type="text" id="clieEstado" class="form-control" placeholder="UF" maxlength="2" style="max-width: 45px; text-transform: uppercase;">
                            </div>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-6">
                        <div class="form-group mb-2">
                            <label for="clieLogradouro" class="small font-weight-bold text-muted mb-1">Logradouro / Endereço</label>
                            <input type="text" id="clieLogradouro" class="form-control form-control-sm" placeholder="Rua / Avenida">
                        </div>
                    </div>
                    <div class="col-md-2">
                        <div class="form-group mb-2">
                            <label for="clieNumero" class="small font-weight-bold text-muted mb-1">Número</label>
                            <input type="text" id="clieNumero" class="form-control form-control-sm" placeholder="123">
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="form-group mb-2">
                            <label for="clieBairro" class="small font-weight-bold text-muted mb-1">Bairro</label>
                            <input type="text" id="clieBairro" class="form-control form-control-sm" placeholder="Bairro">
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer py-2">
                <button type="button" class="btn btn-sm btn-secondary btn-fechar-reabrir-vinc">Cancelar</button>
                <button type="button" id="btnSalvarNovoCliente" class="btn btn-sm btn-success font-weight-bold">
                    <i class="fas fa-check mr-1"></i> Salvar e Selecionar Cliente
                </button>
            </div>
        </div>
    </div>
</div>

<!-- MODAL EDIÇÃO DIRETA: CLIENTE (PADRÃO WORK_ORDER / RECEIPTS) -->
<div class="modal fade" id="modal-edit_cliente" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg">
            <div class="modal-header bg-light py-2">
                <h5 class="modal-title font-weight-bold" style="font-size: 15px;">
                    <i class="fas fa-edit mr-1 text-warning"></i> Alteração de Cliente
                </h5>
                <button type="button" class="close btn-fechar-reabrir-vinc" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <div class="row">
                    <div class="col-md-2 col-6">
                        <div class="form-group mb-2">
                            <label class="small font-weight-bold text-muted mb-1">Código</label>
                            <input type="text" id="editClieCodigo" class="form-control form-control-sm font-weight-bold" readonly style="background-color: #f8f9fa;">
                        </div>
                    </div>
                    <div class="col-md-2 col-6">
                        <div class="form-group mb-2">
                            <label class="small font-weight-bold text-muted mb-1">Fis./Jur.</label>
                            <div class="d-flex mt-1">
                                <div class="custom-control custom-radio mr-3">
                                    <input type="radio" id="editClieTipoJ" name="editClieTipo" class="custom-control-input" value="J">
                                    <label class="custom-control-label small" for="editClieTipoJ">Jurídico</label>
                                </div>
                                <div class="custom-control custom-radio">
                                    <input type="radio" id="editClieTipoF" name="editClieTipo" class="custom-control-input" value="F">
                                    <label class="custom-control-label small" for="editClieTipoF">Físico</label>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-2 col-6">
                        <div class="form-group mb-2">
                            <label class="small font-weight-bold text-muted mb-1">Status</label>
                            <div class="d-flex mt-1">
                                <div class="custom-control custom-radio mr-3">
                                    <input type="radio" id="editClieAtivoS" name="editClieAtivo" class="custom-control-input" value="S">
                                    <label class="custom-control-label small" for="editClieAtivoS">Ativo</label>
                                </div>
                                <div class="custom-control custom-radio">
                                    <input type="radio" id="editClieAtivoN" name="editClieAtivo" class="custom-control-input" value="N">
                                    <label class="custom-control-label small" for="editClieAtivoN">Inativo</label>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="form-group mb-2">
                            <label for="editClieDoc" class="small font-weight-bold text-muted mb-1">CPF / CNPJ <span class="text-danger">*</span></label>
                            <input type="text" id="editClieDoc" class="form-control form-control-sm" required>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-6">
                        <div class="form-group mb-2">
                            <label for="editClieNome" class="small font-weight-bold text-muted mb-1">Nome / Razão Social <span class="text-danger">*</span></label>
                            <input type="text" id="editClieNome" class="form-control form-control-sm" required>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="form-group mb-2">
                            <label for="editClieApelido" class="small font-weight-bold text-muted mb-1">Apelido / Fantasia</label>
                            <input type="text" id="editClieApelido" class="form-control form-control-sm">
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-4">
                        <div class="form-group mb-2">
                            <label for="editClieTelefone" class="small font-weight-bold text-muted mb-1">Telefone</label>
                            <input type="text" id="editClieTelefone" class="form-control form-control-sm">
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="form-group mb-2">
                            <label for="editClieEmail" class="small font-weight-bold text-muted mb-1">E-mail</label>
                            <input type="email" id="editClieEmail" class="form-control form-control-sm">
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="form-group mb-2">
                            <label for="editClieCep" class="small font-weight-bold text-muted mb-1">CEP</label>
                            <input type="text" id="editClieCep" class="form-control form-control-sm">
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-6">
                        <div class="form-group mb-2">
                            <label for="editClieLogradouro" class="small font-weight-bold text-muted mb-1">Logradouro / Endereço</label>
                            <input type="text" id="editClieLogradouro" class="form-control form-control-sm">
                        </div>
                    </div>
                    <div class="col-md-2">
                        <div class="form-group mb-2">
                            <label for="editClieNumero" class="small font-weight-bold text-muted mb-1">Número</label>
                            <input type="text" id="editClieNumero" class="form-control form-control-sm">
                        </div>
                    </div>
                    <div class="col-md-2">
                        <div class="form-group mb-2">
                            <label for="editClieBairro" class="small font-weight-bold text-muted mb-1">Bairro</label>
                            <input type="text" id="editClieBairro" class="form-control form-control-sm">
                        </div>
                    </div>
                    <div class="col-md-2">
                        <div class="form-group mb-2">
                            <label for="editClieCidade" class="small font-weight-bold text-muted mb-1">Cidade / UF</label>
                            <div class="input-group input-group-sm">
                                <input type="text" id="editClieCidade" class="form-control">
                                <input type="text" id="editClieEstado" class="form-control" maxlength="2" style="max-width: 45px; text-transform: uppercase;">
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer py-2">
                <button type="button" class="btn btn-sm btn-secondary btn-fechar-reabrir-vinc">Cancelar</button>
                <button type="button" id="btnSalvarEditCliente" class="btn btn-sm btn-warning font-weight-bold">
                    <i class="fas fa-check mr-1"></i> Salvar Alterações e Selecionar
                </button>
            </div>
        </div>
    </div>
</div>

<!-- MODAL: SELECIONAR VENDEDOR / COMPRADOR (PADRÃO PAYMENTS/FORM) -->
<div class="modal fade" id="modal-vendedor" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg">
            <div class="modal-header bg-light py-2">
                <h5 class="modal-title font-weight-bold" style="font-size: 15px;">
                    <i class="fas fa-user-tag mr-1 text-primary"></i> Selecionar Vendedor
                </h5>
                <button type="button" class="close btn-fechar-reabrir-vinc" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <div class="input-group input-group-sm mb-3">
                    <input type="text" id="buscaVendedorInput" class="form-control" placeholder="Filtrar por código, nome ou apelido...">
                    <div class="input-group-append">
                        <span class="input-group-text"><i class="fas fa-search"></i></span>
                    </div>
                </div>
                <div class="table-responsive border rounded" style="max-height: 380px;">
                    <table class="table table-sm table-hover mb-0" id="tabelaBuscaVendedor">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 70px;">Cód.</th>
                                <th>Nome</th>
                                <th>Apelido</th>
                                <th>Cidade</th>
                                <th style="width: 70px;">Estado</th>
                                <th style="width: 100px;">Tipo</th>
                            </tr>
                        </thead>
                        <tbody id="corpoBuscaVendedor">
                            <tr><td colspan="6" class="text-center text-muted py-3">Carregando vendedores...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer py-2">
                <button type="button" class="btn btn-sm btn-secondary btn-fechar-reabrir-vinc">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- MODAL: SELECIONAR CENTRO DE CUSTO (PADRÃO PAYMENTS/FORM) -->
<div class="modal fade" id="modal-centro_custo" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg">
            <div class="modal-header bg-light py-2">
                <h5 class="modal-title font-weight-bold" style="font-size: 15px;">
                    <i class="fas fa-sitemap mr-1 text-primary"></i> Selecionar Centro de Custo
                </h5>
                <button type="button" class="close btn-fechar-reabrir-vinc" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <div class="input-group input-group-sm mb-3">
                    <input type="text" id="buscaCentroCustoInput" class="form-control" placeholder="Filtrar por código ou descrição...">
                    <div class="input-group-append">
                        <span class="input-group-text"><i class="fas fa-search"></i></span>
                    </div>
                </div>
                <div class="table-responsive border rounded" style="max-height: 380px;">
                    <table class="table table-sm table-hover mb-0" id="tabelaBuscaCentroCusto">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 80px;">Cód.</th>
                                <th>Descrição</th>
                                <th style="width: 100px;" class="text-center">Ativo</th>
                            </tr>
                        </thead>
                        <tbody id="corpoBuscaCentroCusto">
                            <tr><td colspan="3" class="text-center text-muted py-3">Carregando centros de custo...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer py-2">
                <button type="button" class="btn btn-sm btn-secondary btn-fechar-reabrir-vinc">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- MODAL: SELECIONAR PLANO FINANCEIRO (PADRÃO ENTRY_NOTE) -->
<div class="modal fade" id="modal-plano_financeiro" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg">
            <div class="modal-header bg-light py-2">
                <h5 class="modal-title font-weight-bold" style="font-size: 15px;">
                    <i class="fas fa-file-invoice mr-1 text-primary"></i> Selecionar Plano Financeiro
                </h5>
                <button type="button" class="close btn-fechar-reabrir-vinc" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <div class="input-group input-group-sm mb-3">
                    <input type="text" id="buscaPlanoFinInput" class="form-control" placeholder="Filtrar por código, código contábil ou descrição...">
                    <div class="input-group-append">
                        <span class="input-group-text"><i class="fas fa-search"></i></span>
                    </div>
                </div>
                <div class="table-responsive border rounded" style="max-height: 380px;">
                    <table class="table table-sm table-hover mb-0" id="tabelaBuscaPlanoFin">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 70px;">Cód.</th>
                                <th style="width: 140px;">Cód. Contábil</th>
                                <th>Descrição</th>
                                <th style="width: 100px;">Tipo Conta</th>
                                <th style="width: 80px;" class="text-center">Ativo</th>
                                <th style="width: 110px;" class="text-center">Data Cadastro</th>
                            </tr>
                        </thead>
                        <tbody id="corpoBuscaPlanoFin">
                            <tr><td colspan="6" class="text-center text-muted py-3">Carregando plano financeiro...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer py-2">
                <button type="button" class="btn btn-sm btn-secondary btn-fechar-reabrir-vinc">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- MODAL: SELECIONAR PROJETOS (PADRÃO PAYMENTS/FORM) -->
<div class="modal fade" id="modal-projetos" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg">
            <div class="modal-header bg-light py-2">
                <h5 class="modal-title font-weight-bold" style="font-size: 15px;">
                    <i class="fas fa-project-diagram mr-1 text-primary"></i> Selecionar Projeto
                </h5>
                <button type="button" class="close btn-fechar-reabrir-vinc" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <div class="input-group input-group-sm mb-3">
                    <input type="text" id="buscaProjetoInput" class="form-control" placeholder="Filtrar projetos...">
                    <div class="input-group-append">
                        <span class="input-group-text"><i class="fas fa-search"></i></span>
                    </div>
                </div>
                <div class="table-responsive border rounded" style="max-height: 380px;">
                    <table class="table table-sm table-hover mb-0" id="tabelaBuscaProjeto">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 80px;">Código</th>
                                <th>Descrição</th>
                                <th style="width: 90px;" class="text-center">Ativo?</th>
                            </tr>
                        </thead>
                        <tbody id="corpoBuscaProjeto">
                            <tr><td colspan="3" class="text-center text-muted py-3">Carregando projetos...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer py-2">
                <button type="button" class="btn btn-sm btn-secondary btn-fechar-reabrir-vinc">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- MODAL: SELECIONAR ATIVIDADES DO PROJETO (PADRÃO PAYMENTS/FORM) -->
<div class="modal fade" id="modal-atividades" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg">
            <div class="modal-header bg-light py-2">
                <h5 class="modal-title font-weight-bold" style="font-size: 15px;">
                    <i class="fas fa-tasks mr-1 text-primary"></i> Selecionar Atividade do Projeto
                </h5>
                <button type="button" class="close btn-fechar-reabrir-vinc" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <div class="input-group input-group-sm mb-3">
                    <input type="text" id="buscaAtividadeInput" class="form-control" placeholder="Filtrar atividades...">
                    <div class="input-group-append">
                        <span class="input-group-text"><i class="fas fa-search"></i></span>
                    </div>
                </div>
                <div class="table-responsive border rounded" style="max-height: 380px;">
                    <table class="table table-sm table-hover mb-0" id="tabelaBuscaAtividade">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 80px;">Código</th>
                                <th>Descrição</th>
                                <th style="width: 90px;" class="text-center">Ativo?</th>
                            </tr>
                        </thead>
                        <tbody id="corpoBuscaAtividade">
                            <tr><td colspan="3" class="text-center text-muted py-3">Carregando atividades...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer py-2">
                <button type="button" class="btn btn-sm btn-secondary btn-fechar-reabrir-vinc">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- MODAL: SELECIONAR TIPO DE RECEBIMENTO / PAGAMENTO (PADRÃO ENTRY_NOTES / RECEIPTS) -->
<div class="modal fade" id="modal-tipo_pagamento_ofx" tabindex="-1" role="dialog" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg">
            <div class="modal-header bg-light py-2">
                <h5 class="modal-title font-weight-bold" id="modalTipoPagtoTitulo" style="font-size: 15px;">
                    <i class="fas fa-money-check-alt mr-1 text-primary"></i> Selecionar Tipo de Pagamento
                </h5>
                <button type="button" class="close btn-fechar-reabrir-vinc" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <div class="input-group input-group-sm mb-3">
                    <input type="text" id="buscaTipoPagtoInput" class="form-control" placeholder="Filtrar por código ou descrição...">
                    <div class="input-group-append">
                        <span class="input-group-text"><i class="fas fa-search"></i></span>
                    </div>
                </div>
                <div class="table-responsive border rounded" style="max-height: 380px;">
                    <table class="table table-sm table-hover mb-0" id="tabelaBuscaTipoPagto">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 80px;">Cód.</th>
                                <th>Descrição / Nome</th>
                                <th style="width: 140px;">Tipo de Juros</th>
                                <th style="width: 100px;" class="text-center">Cobrança?</th>
                                <th style="width: 90px;" class="text-center">Ativo?</th>
                            </tr>
                        </thead>
                        <tbody id="corpoBuscaTipoPagto">
                            <tr><td colspan="5" class="text-center text-muted py-3">Carregando tipos...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer py-2">
                <button type="button" class="btn btn-sm btn-secondary btn-fechar-reabrir-vinc">Fechar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>

