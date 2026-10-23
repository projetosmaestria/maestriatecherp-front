<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Conciliações</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Conciliações</li>
                    <li class="breadcrumb-item active">Lista Conciliações</li>
                </ol>
            </div><!-- /.col -->
        </div><!-- /.row -->
    </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<style>
    /* Remove setas de reorganização/ordenação exclusivamente da coluna de checkbox */
    #datatable-conciliations thead th:first-child::before,
    #datatable-conciliations thead th:first-child::after,
    #datatable-conciliations thead th.dt-checkboxes-cell::before,
    #datatable-conciliations thead th.dt-checkboxes-cell::after,
    #datatable-conciliations thead th.dt-checkboxes-select-all::before,
    #datatable-conciliations thead th.dt-checkboxes-select-all::after,
    #datatable-conciliations thead th.no-sort::before,
    #datatable-conciliations thead th.no-sort::after {
        display: none !important;
        content: "" !important;
    }

    #datatable-conciliations thead th:first-child,
    #datatable-conciliations thead th.dt-checkboxes-cell,
    #datatable-conciliations thead th.dt-checkboxes-select-all,
    #datatable-conciliations thead th.no-sort {
        padding-right: 8px !important;
        background-image: none !important;
        cursor: default !important;
    }

    /* Estilos para desktop/tablet */
    .table-container {
        position: relative;
        overflow: auto;
    }

    .table-container {
        padding: 0 !important;
    }

    #tabelaContas {
        margin-bottom: 0;
        border-collapse: separate;
        border-spacing: 0;
    }

    #tabelaContas thead {
        position: sticky;
        top: 0;
        z-index: 10;
        margin: 0;
        padding: 0;
    }

    #tabelaContas thead th {
        background-color: #f8f9fa;
        border-bottom: 2px solid #dee2e6;
        vertical-align: middle;
        font-weight: 600;
        border-top: 0;
        position: relative;
    }

    #tabelaContas {
        border-top: 0;
    }

    #tabelaContas tbody tr:first-child td {
        border-top: 0;
    }

    #tabelaContas thead tr {
        margin: 0;
        padding: 0;
    }

    #tabelaContas tbody td {
        vertical-align: middle;
    }

    .mobile-card {
        border: 1px solid #dee2e6;
        border-radius: 0.25rem;
        margin-bottom: 1rem;
        background: white;
        position: relative;
        transition: all 0.2s;
        overflow: hidden;
        /* Adicionado para header */
    }

    .mobile-card.selected {
        border-color: #007bff;
        background-color: #f8faff;
        box-shadow: 0 0 0 0.2rem rgba(0, 123, 255, 0.25);
    }

    .mobile-card .card-header {
        background-color: #f8f9fa;
        padding: 10px 15px;
        border-bottom: 1px solid #dee2e6;
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .mobile-card .card-header-checkbox {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .mobile-card .card-body {
        padding: 15px;
        margin-left: 35px;
        /* Espaço para o checkbox */
    }

    .mobile-card .card-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 8px;
        padding-bottom: 8px;
        border-bottom: 1px solid #f0f0f0;
    }

    .mobile-card .card-row:last-child {
        border-bottom: none;
        margin-bottom: 0;
        padding-bottom: 0;
    }

    .mobile-card .card-label {
        font-weight: 600;
        color: #495057;
        min-width: 130px;
        font-size: 0.9rem;
    }

    .mobile-card .card-value {
        text-align: right;
        flex-grow: 1;
        color: #212529;
        font-size: 0.9rem;
        word-break: break-word;
        padding-left: 10px;
    }

    .mobile-card .entrada {
        color: #28a745;
        font-weight: bold;
    }

    .mobile-card .saida {
        color: #dc3545;
        font-weight: bold;
    }

    .mobile-card .saldo {
        color: #007bff;
        font-weight: bold;
    }

    /* Responsividade do header */
    @media (max-width: 768px) {
        .header-actions {
            flex-direction: column !important;
            align-items: stretch !important;
            gap: 10px;
        }

        .header-actions>div {
            width: 100% !important;
        }

        .header-actions .buttons-grade {
            display: flex;
            flex-direction: column;
            gap: 10px;
            margin-top: 5px !important;
        }

        .header-actions .buttons-grade>* {
            width: 100% !important;
            margin-right: 0 !important;
            margin-bottom: 5px;
        }

        .header-actions .input-group {
            width: 100% !important;
        }

        .header-actions .btn-group {
            width: 100%;
        }

        .header-actions .btn-group .btn {
            flex: 1;
        }

        .saldo-info {
            width: 100%;
            justify-content: center;
            margin-top: 5px;
            text-align: center;
            padding: 8px !important;
        }

        .dropdown-menu {
            position: absolute !important;
            z-index: 1000 !important;
            width: 100%;
        }
    }

    /* Paginação mobile */
    .mobile-pagination {
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 15px 0;
        flex-wrap: wrap;
        gap: 10px;
    }

    .mobile-pagination .page-info {
        margin: 0 15px;
        font-weight: 500;
        text-align: center;
        min-width: 120px;
    }

    /* Loader para mobile */
    .mobile-loader {
        text-align: center;
        padding: 40px 20px;
        color: #6c757d;
    }

    .mobile-loader .spinner-border {
        width: 3rem;
        height: 3rem;
    }

    /* Contador de selecionados mobile */
    .selected-counter {
        position: fixed;
        bottom: 20px;
        right: 20px;
        z-index: 1000;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
        border-radius: 50px;
        padding: 10px 20px;
        display: flex;
        align-items: center;
        gap: 8px;
    }

    /* Esconder elementos baseado na tela */
    @media (max-width: 768px) {
        .desktop-only {
            display: none !important;
        }
    }

    @media (min-width: 769px) {
        .mobile-only {
            display: none !important;
        }
    }

    /* Ajustes gerais para mobile */
    @media (max-width: 768px) {
        .card-header {
            padding: 0.75rem 1rem;
        }

        h1 {
            font-size: 1.5rem;
        }
    }
</style>

<!-- Main content -->
<div class="content">
    <div class="container-fluid">
        <div class="row">
            <div class="col-12">
                <div class="card">
                    <div class="card-header">
                        <div class="mb-3">
                            <div class="d-flex align-items-center justify-content-between flex-wrap header-actions">
                                <div class="d-flex align-items-center flex-wrap mr-1 mb-sm-1">
                                    <div class="btn-group">
                                        <button type="button" class="btn btn-default">Outras Opções</button>
                                        <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">
                                            <span class="sr-only">Toggle Dropdown</span>
                                        </button>
                                        <div class="dropdown-menu" role="menu" style="">
                                            <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalColumns">Colunas</button>
                                        </div>
                                    </div>
                                </div>

                                <div id="saldoAnteriorContainer" style="display: none;">
                                    <div class="d-flex align-items-center justify-content-end">
                                        <div class="saldo-info bg-light p-2 rounded border btn">
                                            <strong>Saldo Anterior:</strong>
                                            <span id="saldoAnteriorValor" class="ml-2 font-weight-bold text-primary">R$ 0,00</span>
                                        </div>
                                    </div>
                                </div>

                                <div class="d-flex align-items-center buttons-grade">
                                    <!-- Botão Unificado OFX: Importar e Extratos Já Importados -->
                                    <div class="btn-group mr-2">
                                        <button type="button" id="btnImportarOfxModal" class="btn btn-primary" data-toggle="modal" data-target="#modalImportarOfx" title="Importar arquivo OFX">
                                            <i class="fas fa-file-upload"></i> <span class="desktop-only">Importar OFX</span>
                                            <span class="mobile-only">OFX</span>
                                        </button>
                                        <button type="button" class="btn btn-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" title="Opções de OFX">
                                            <span class="sr-only">Opções de OFX</span>
                                        </button>
                                        <div class="dropdown-menu dropdown-menu-right shadow-sm">
                                            <a class="dropdown-item" href="javascript:void(0)" id="btnExtratosOfxImportados" data-toggle="modal" data-target="#modalExtratosImportadosOfx">
                                                <i class="fas fa-history mr-2 text-secondary"></i> Extratos OFX Importados
                                            </a>
                                        </div>
                                    </div>

                                    <!-- Botão Open Finance -->
                                    <button type="button" id="btnOpenFinance" class="btn btn-info mr-2" disabled title="Open Finance">
                                        <i class="fas fa-university"></i> <span class="desktop-only">Open Finance</span>
                                        <span class="mobile-only">Open Finance</span>
                                    </button>

                                    <!-- Campo para data de conciliação -->
                                    <div class="input-group mr-2" style="width: 180px;">
                                        <input type="date" id="dataConciliacao" class="form-control" placeholder="Data conciliação">
                                    </div>
                                    <!-- Botão de Conciliar/Desconciliar -->
                                    <button type="button" id="btnConciliar" class="btn btn-success mr-2" disabled>
                                        <i class="fas fa-check"></i> <span class="desktop-only">Conciliar</span>
                                        <span class="mobile-only">Conciliar</span>
                                    </button>
                                    <button type="button" id="btnDesconciliar" class="btn btn-warning mr-2" style="display: none;" disabled>
                                        <i class="fas fa-times"></i> <span class="desktop-only">Desconciliar</span>
                                        <span class="mobile-only">Desconciliar</span>
                                    </button>

                                    <button type="button" class="btn btn-default mr-2" data-toggle="modal" data-target="#modalFiltroList">
                                        <i class="fas fa-filter"></i> <span class="desktop-only">Filtro (F8)</span>
                                        <span class="mobile-only">Filtro</span>
                                    </button>
                                </div>
                            </div>
                        </div>

                    </div>
                    <!-- /.card-header -->
                    <div class="card-body">
                        <!-- Container para datatable (desktop) -->
                        <div class="datatable-container desktop-only" id="datatable-list-conciliations"></div>

                        <!-- Container para cards (mobile) -->
                        <div id="mobile-cards-container" class="mobile-only">
                            <div class="mobile-loader">
                                <div class="spinner-border text-primary" role="status">
                                    <span class="sr-only">Carregando...</span>
                                </div>
                                <p class="mt-2">Carregando registros...</p>
                            </div>
                        </div>

                        <!-- Paginação mobile -->
                        <div id="mobile-pagination" class="mobile-only mobile-pagination" style="display: none;">
                            <button id="prevPage" class="btn btn-outline-primary btn-sm" disabled>
                                <i class="fas fa-chevron-left"></i> Anterior
                            </button>
                            <span class="page-info mx-3">
                                Página <span id="currentPage">1</span> de <span id="totalPages">1</span>
                            </span>
                            <button id="nextPage" class="btn btn-outline-primary btn-sm" disabled>
                                Próxima <i class="fas fa-chevron-right"></i>
                            </button>
                        </div>
                    </div>
                    <!-- /.card-body -->
                </div>
                <!-- /.card -->
            </div>
            <!-- /.col -->
        </div>
        <!-- /.row -->
    </div>
    <!-- /.container-fluid -->
</div>
<!-- /.container -->

<!-- Modal Filtro-->
<div class="modal fade" id="modalFiltroList" tabindex="-1" role="dialog" aria-labelledby="staticBackdrop" aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="exampleModalLabel">Filtro</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-xl-12">
                        <div class="kt-section kt-section--first">
                            <div class="kt-section__body">
                                <div class="row">
                                    <div class="form-group validated col-sm-12 col-lg-12">
                                        <label class="col-form-label">Buscar</label>
                                        <div class="">
                                            <input type="text" class="form-control" name="qtxt" value="">
                                        </div>
                                    </div>
                                </div>
                                <div class="row">
                                    <div class="form-group col-sm-12 col-lg-6">
                                        <label class="col-form-label">Data Conciliação Inicial</label>
                                        <div class="">
                                            <div class="input-group">
                                                <input type="date" id="data_inicial" name="data_inicial" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="form-group col-sm-12 col-lg-6">
                                        <label class="col-form-label">Data Conciliação Final</label>
                                        <div class="">
                                            <div class="input-group">
                                                <input type="date" id="data_final" name="data_final" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div class="row">
                                    <div class="form-group validated col-sm-4 col-lg-4">
                                        <label class="col-form-label">Conciliado?</label>
                                        <div class="">
                                            <select id="conciliado" name="conciliado" class="form-control">
                                                <option value="">Todos</option>
                                                <option value="S">Sim</option>
                                                <option value="N" selected>Não</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div class="form-group validated col-sm-4 col-lg-4">
                                        <label class="col-form-label">Origem</label>
                                        <div class="">
                                            <select id="origem" name="origem" class="form-control">
                                                <option value="todas" selected>Todas</option>
                                                <option value="R">Recebimento</option>
                                                <option value="P">Pagamento</option>
                                                <option value="">Lanc. Direto</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div class="form-group validated col-sm-4 col-lg-4">
                                        <label class="col-form-label">Tipo</label>
                                        <div class="">
                                            <select id="tipo" name="tipo" class="form-control">
                                                <option value="" selected>Todos</option>
                                                <option value="C">Entrada</option>
                                                <option value="R">Saída</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                                <div class="row">
                                    <div class="form-group validated col-sm-12 col-lg-12">
                                        <label class="col-form-label">Contas</label>
                                        <div class="border p-0 rounded table-container" style="max-height: 300px;">
                                            <table id="tabelaContas" class="table table-sm table-hover mb-0">
                                                <thead class="thead-light">
                                                    <tr>
                                                        <th style="width: 30px;"></th>
                                                        <th>Filial</th>
                                                        <th>Código</th>
                                                        <th>Nome</th>
                                                        <th>Titular</th>
                                                        <th>Banco</th>
                                                        <th>Agência</th>
                                                        <th>Saldo Sistema</th>
                                                        <th>Saldo Conciliado</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <!-- As contas serão carregadas aqui  -->
                                                </tbody>
                                            </table>
                                            <input type="hidden" id="conta_id" name="conta_id" value="">
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" id="btnLimparBusca" class="btn btn-light-primary font-weight-bold" data-dismiss="modal">Limpar</button>
                <button type="button" id="btnBuscar" class="btn btn-primary font-weight-bold" data-dismiss="modal">Buscar</button>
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
                    <label for="ofxContaSelect" class="font-weight-bold">Conta Bancária <small class="text-muted">(Opcional - detecção automática)</small></label>
                    <select id="ofxContaSelect" class="form-control select2bs4" style="width: 100%;">
                        <option value="">Detectar automaticamente pelo extrato</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="ofxFileInput" class="font-weight-bold">Arquivo OFX (.ofx)</label>
                    <div class="custom-file">
                        <input type="file" class="custom-file-input" id="ofxFileInput" accept=".ofx">
                        <label class="custom-file-label" for="ofxFileInput" id="ofxFileLabel">Selecione o arquivo .ofx...</label>
                    </div>
                    <small class="form-text text-muted mt-2">
                        Suporta arquivos de extrato OFX padrão de bancos como Itaú, Bradesco, Banco do Brasil, Santander, Sicoob, Sicredi, Caixa, Inter, Nubank, etc.
                    </small>
                    <div class="mt-2 text-right">
                        <a href="javascript:void(0)" id="linkAbrirExtratosImportadosModal" class="text-primary small font-weight-bold">
                            <i class="fas fa-history mr-1"></i> Deseja continuar uma conciliação anterior? Ver extratos já importados
                        </a>
                    </div>
                </div>
                <div id="ofxUploadProgress" style="display: none;" class="alert alert-info text-center py-2 mb-0">
                    <div class="spinner-border spinner-border-sm text-primary mr-2" role="status"></div>
                    <strong>Importando transações e processando comparações com o financeiro...</strong>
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

<!-- Modal Extratos Já Importados (OFX) -->
<div class="modal fade" id="modalExtratosImportadosOfx" tabindex="-1" role="dialog" aria-labelledby="modalExtratosImportadosOfxLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content shadow-lg">
            <div class="modal-header bg-light py-2">
                <div>
                    <h5 class="modal-title font-weight-bold text-primary mb-0" id="modalExtratosImportadosOfxLabel">
                        <i class="fas fa-history mr-2"></i>Extratos OFX Importados
                    </h5>
                    <small class="text-muted">Selecione um arquivo OFX previamente importado para continuar a conciliação</small>
                </div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <div class="d-flex justify-content-between align-items-center flex-wrap mb-3" style="gap: 10px;">
                    <div class="input-group input-group-sm" style="max-width: 480px; flex: 1;">
                        <input type="text" id="buscaExtratoImportadoInput" class="form-control" placeholder="Buscar por arquivo OFX, conta bancária, banco ou período...">
                        <div class="input-group-append">
                            <span class="input-group-text"><i class="fas fa-search"></i></span>
                        </div>
                    </div>
                    <div>
                        <button type="button" id="btnRecarregarExtratosOfx" class="btn btn-sm btn-outline-secondary font-weight-bold">
                            <i class="fas fa-sync-alt mr-1"></i> Atualizar Lista
                        </button>
                    </div>
                </div>

                <div class="table-responsive border rounded" style="max-height: 420px;">
                    <table class="table table-hover table-striped table-sm mb-0" id="tabelaExtratosImportadosOfx">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 55px;" class="text-center">ID</th>
                                <th>Arquivo OFX</th>
                                <th>Conta Bancária</th>
                                <th style="width: 175px;">Período do Extrato</th>
                                <th style="width: 155px;">Data Importação</th>
                                <th style="width: 185px;">Lançamentos</th>
                                <th style="width: 135px;" class="text-center">Situação</th>
                                <th style="width: 110px;" class="text-center">Ação</th>
                            </tr>
                        </thead>
                        <tbody id="corpoExtratosImportadosOfx">
                            <tr>
                                <td colspan="8" class="text-center text-muted py-4">
                                    <i class="fas fa-spinner fa-spin mr-1"></i> Carregando extratos importados...
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer py-2 d-flex justify-content-between">
                <span class="text-muted small" id="infoQtdExtratosImportados">0 extrato(s) importado(s)</span>
                <button type="button" class="btn btn-secondary btn-sm font-weight-bold" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Contas Habilitadas no Open Finance -->
<div class="modal fade" id="modalContasOpenFinance" tabindex="-1" role="dialog" aria-labelledby="modalContasOpenFinanceLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered" role="document" style="max-width: 980px; width: 95%;">
        <div class="modal-content shadow-sm border-0">
            <div class="modal-header bg-light py-2 px-3 border-bottom">
                <div class="d-flex align-items-center">
                    <i class="fas fa-university text-primary mr-2" style="font-size: 1.15rem;"></i>
                    <div>
                        <h5 class="modal-title font-weight-bold text-dark mb-0" id="modalContasOpenFinanceLabel" style="font-size: 1rem;">
                            Contas Habilitadas no Open Finance
                        </h5>
                        <small class="text-muted">Movimentações bancárias e conciliação direta via Open Finance</small>
                    </div>
                </div>
                <button type="button" class="close text-secondary" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <!-- Barra de ferramentas superior: Resumo e Ações -->
                <div class="d-flex justify-content-between align-items-center flex-wrap mb-3 pb-2 border-bottom" style="gap: 10px;">
                    <div class="d-flex align-items-center">
                        <div class="d-inline-flex align-items-center bg-light border rounded px-3 py-1 mr-2">
                            <i class="fas fa-clock text-warning mr-2"></i>
                            <span class="text-muted mr-2 small font-weight-bold text-uppercase">Total Pendente:</span>
                            <span class="badge badge-warning text-dark font-weight-bold px-2 py-1" id="totalGeralPendentesOpenFinance" style="font-size: 0.9rem;">
                                0 pendentes
                            </span>
                        </div>
                        <small class="text-muted d-none d-md-inline">Soma de lançamentos pendentes em todas as contas</small>
                    </div>

                    <div class="d-flex align-items-center" style="gap: 6px;">
                        <button type="button" id="btnSincronizarOpenFinanceAgora" class="btn btn-sm btn-primary font-weight-bold shadow-none">
                            <i class="fas fa-sync-alt mr-1" id="iconSyncOpenFinance"></i> Sincronizar Agora (Teste)
                        </button>
                        <button type="button" id="btnRecarregarContasOpenFinance" class="btn btn-sm btn-outline-secondary font-weight-bold shadow-none" title="Atualizar dados da tabela">
                            <i class="fas fa-redo-alt mr-1"></i> Atualizar
                        </button>
                    </div>
                </div>

                <!-- Tabela de Contas Habilitadas -->
                <div class="table-responsive border rounded" style="max-height: 420px;">
                    <table class="table table-hover table-striped table-sm mb-0" id="tabelaContasOpenFinance">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 60px;" class="text-center">Código</th>
                                <th style="min-width: 150px;">Empresa / Filial</th>
                                <th style="min-width: 140px;">Conta Movimento</th>
                                <th style="min-width: 160px;">Banco / Agência / Conta</th>
                                <th style="width: 170px;" class="text-center">Lançamentos Pendentes</th>
                                <th style="width: 140px;" class="text-center">Última Sincronização</th>
                                <th style="width: 110px;" class="text-center">Ações</th>
                            </tr>
                        </thead>
                        <tbody id="corpoContasOpenFinance">
                            <tr>
                                <td colspan="7" class="text-center text-muted py-4">
                                    <div class="spinner-border text-info spinner-border-sm mr-2" role="status"></div>
                                    Carregando contas integradas...
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer py-2 px-3 bg-light border-top d-flex justify-content-between align-items-center">
                <small class="text-muted" id="infoContasOpenFinance">0 conta(s) encontrada(s)</small>
                <button type="button" class="btn btn-secondary btn-sm font-weight-bold px-3" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->include('includes/modals/filters_list') ?>

<?= $this->section('columns_content') ?>
<div class="row">
    <div class="form-group">
        <div class="form-check">
            <input id="codigo" class="form-check-input toggle-vis" type="checkbox" data-column="0" checked>
            <label for="codigo" class="form-check-label">Código</label>
        </div>
        <div class="form-check">
            <input id="documento" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
            <label for="documento" class="form-check-label">Documento</label>
        </div>
        <div class="form-check">
            <input id="lancamento" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
            <label for="lancamento" class="form-check-label">Lançamento</label>
        </div>
        <div class="form-check">
            <input id="conciliacao" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
            <label for="conciliacao" class="form-check-label">Conciliação</label>
        </div>
        <div class="form-check">
            <input id="plano_financeiro" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
            <label for="plano_financeiro" class="form-check-label">Plano Financeiro</label>
        </div>
        <div class="form-check">
            <input id="cliente" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
            <label for="cliente" class="form-check-label">Cliente</label>
        </div>
        <div class="form-check">
            <input id="origem" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
            <label for="origem" class="form-check-label">Origem</label>
        </div>
        <div class="form-check">
            <input id="entrada" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
            <label for="entrada" class="form-check-label">Entrada</label>
        </div>
        <div class="form-check">
            <input id="saida" class="form-check-input toggle-vis" type="checkbox" data-column="8" checked>
            <label for="saida" class="form-check-label">Saída</label>
        </div>
        <div class="form-check">
            <input id="saldo" class="form-check-input toggle-vis" type="checkbox" data-column="9" checked>
            <label for="saldo" class="form-check-label">Saldo</label>
        </div>
        <div class="form-check">
            <input id="centro_custo" class="form-check-input toggle-vis" type="checkbox" data-column="10" checked>
            <label for="centro_custo" class="form-check-label">Centro de Custo</label>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/columns') ?>

<?= $this->endSection() ?>