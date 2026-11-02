<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Recebimentos</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Recebimentos</li>
                    <li class="breadcrumb-item active">Lançamentos/Baixas - Recebimentos</li>
                </ol>
            </div><!-- /.col -->
        </div><!-- /.row -->
    </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<style>
    /* Cards para mobile */
    .receipts-cards-container {
        display: none;
    }

    .receipt-card {
        border: 1px solid var(--tn-borda, #e3e8ee);
        border-radius: var(--tn-raio, 12px);
        margin-bottom: 12px;
        background-color: var(--tn-cartao, #fff);
        box-shadow: var(--tn-sombra);
        transition: all 0.3s ease;
    }

    .receipt-card:hover {
        box-shadow: var(--tn-sombra-flutuante);
    }

    .receipt-card-header {
        background-color: transparent;
        padding: 10px 15px;
        border-bottom: 1px solid var(--tn-borda-suave, #eef1f4);
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-radius: var(--tn-raio, 12px) var(--tn-raio, 12px) 0 0;
    }

    .receipt-card-body {
        padding: 15px;
    }

    .receipt-card-row {
        display: flex;
        margin-bottom: 8px;
        align-items: flex-start;
    }

    .receipt-card-label {
        font-weight: 500;
        min-width: 120px;
        color: var(--tn-texto-2, #5b6b7c);
        font-size: 0.9rem;
    }

    .receipt-card-value {
        flex: 1;
        color: var(--tn-texto, #1f2a37);
        font-size: 0.9rem;
        word-break: break-word;
    }

    .receipt-card-actions {
        display: flex;
        gap: 5px;
        flex-wrap: wrap;
        margin-top: 15px;
        padding-top: 15px;
        border-top: 1px solid var(--tn-borda-suave, #eef1f4);
    }

    /* Badges para cards */
    .receipt-card-badge {
        display: inline-block;
        padding: 0.25em 0.6em;
        font-size: 75%;
        font-weight: 600;
        line-height: 1;
        text-align: center;
        white-space: nowrap;
        vertical-align: baseline;
        border-radius: 10rem;
    }

    .receipt-card-badge-success {
        color: #fff;
        background-color: #28a745;
    }

    .receipt-card-badge-danger {
        color: #fff;
        background-color: #dc3545;
    }

    .receipt-card-badge-warning {
        color: #212529;
        background-color: #ffc107;
    }

    .receipt-card-badge-secondary {
        color: #fff;
        background-color: #6c757d;
    }

    /* Paginação para cards mobile */
    .receipts-cards-pagination {
        display: flex;
        justify-content: center;
        align-items: center;
        margin-top: 20px;
        padding: 10px;
        gap: 10px;
    }

    .receipts-cards-pagination .btn {
        padding: 5px 15px;
    }

    .receipts-cards-pagination .page-info {
        margin: 0 15px;
        font-size: 14px;
    }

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

    .header-actions a {
        width: 100% !important;
        margin-right: 0 !important;
        margin-bottom: 5px;
    }

    .header-actions .btn-group {
        width: 100%;
    }

    .header-actions .btn-group .btn {
        flex: 1;
    }

    /* Pendentes / Recebidos / Todos no visual do seletor segmentado (o JS marca .active) */
    .situacao-segmentos { margin: 0 .5rem .25rem 0; }
    body.tela-nova .tn-segmento.filtro-situacao.active {
        background: var(--tn-cartao, #fff);
        color: var(--tn-escuro, #2b3a4a);
        font-weight: 500;
        box-shadow: 0 1px 2px rgba(16, 24, 40, .12);
    }

    #badgeFiltrosAtivos {
        position: absolute;
        top: -6px;
        right: -6px;
    }

    /* Botões de exportação do DataTables movidos para o dropdown "Outras Opções" */
    .dataTables_wrapper .dt-buttons {
        display: none !important;
    }

    /* Linha da tabela com o detalhe aberto */
    .datatable-container table tbody tr.linha-selecionada {
        background-color: var(--tn-claro, #e8eef4) !important;
    }

    /* Indica que a linha é clicável (abre o detalhe) */
    .datatable-container table tbody tr td:not(:first-child):not(:last-child) {
        cursor: pointer;
    }

    /* Listagem mais densa com a Poppins: células mais baixas, sem esconder colunas */
    .datatable-container table {
        font-size: 12.5px;
    }

    .datatable-container table.dataTable thead th {
        font-size: 11.5px;
        font-weight: 600;
        color: var(--tn-texto-2, #5b6b7c);
        padding: 8px 14px 8px 6px;
        vertical-align: middle;
    }

    /* Setas de ordenação mais próximas do texto (o DataTables reserva 30px) */
    .datatable-container table.dataTable thead > tr > th:is(.sorting, .sorting_asc, .sorting_desc) {
        padding-right: 22px;
    }

    .datatable-container table.dataTable tbody td {
        padding: 6px 6px;
        vertical-align: middle;
        line-height: 1.35;
    }

    /* Valores e datas sem quebra; Filial e Cliente quebram só se faltar espaço */
    .datatable-container table.dataTable tbody td:nth-child(7),
    .datatable-container table.dataTable tbody td:nth-child(8),
    .datatable-container table.dataTable tbody td:nth-child(9),
    .datatable-container table.dataTable tbody td:nth-child(10),
    .datatable-container table.dataTable tfoot :is(th, td) {
        white-space: nowrap;
    }

    .datatable-container table.dataTable tbody td .btn-sm {
        padding: .15rem .55rem;
        font-size: 12.5px;
        line-height: 1.5;
    }

    .receipt-card-label,
    .receipt-card-value {
        font-size: 0.8rem;
    }

    #detalhe-conteudo {
        font-size: 0.85rem;
    }

    .modal-detalhe .modal-title {
        font-size: 1.1rem;
    }

    #detalhe-valor-destaque {
        font-size: 1.3rem !important;
    }

    /* Painel de detalhe do recebimento: modal deslizando pela direita */
    .modal-detalhe .modal-dialog {
        position: fixed;
        margin: 0;
        top: 0;
        right: 0;
        height: 100%;
        max-width: 460px;
        width: 100%;
    }

    .modal-detalhe.fade .modal-dialog {
        transition: transform 0.25s ease-out;
        transform: translateX(100%);
    }

    .modal-detalhe.show .modal-dialog {
        transform: translateX(0);
    }

    .modal-detalhe .modal-content {
        height: 100%;
        border-radius: 0;
        border: 0;
    }

    .modal-detalhe .modal-body {
        overflow-y: auto;
        position: relative;
    }

    .detalhe-secao-titulo {
        font-size: 12px;
        color: var(--tn-texto-2, #5b6b7c);
        font-weight: 600;
        border-bottom: 1px solid var(--tn-borda-suave, #eef1f4);
        padding-bottom: 6px;
        margin-bottom: 10px;
    }

    .detalhe-label {
        font-size: 11px;
        color: var(--tn-texto-3, #8796a5);
        margin-bottom: 2px;
        display: block;
    }

    .detalhe-timeline {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
    }

    .detalhe-timeline-item {
        flex: 1 1 0;
        display: flex;
        align-items: flex-start;
        gap: 8px;
        font-size: 0.85rem;
        min-width: 110px;
    }

    .detalhe-timeline-item i {
        color: var(--tn-borda-forte, #cfd8e2);
        margin-top: 3px;
    }

    .detalhe-timeline-item.concluido i {
        color: var(--tn-ok, #157f3d);
    }

    #detalhe-acoes .btn {
        margin-right: 5px;
        margin-bottom: 5px;
    }

    /* Responsividade */
    @media (max-width: 768px) {
        /* styles.css esconde todo .datatable-container no celular; aqui os cards ficam dentro dele */
        #datatable-list-receipt.datatable-container {
            display: block !important;
        }

        .datatable-container table {
            display: none !important;
        }

        .receipts-cards-container {
            display: block !important;
        }

        .receipt-card-row {
            flex-direction: column;
            margin-bottom: 10px;
        }

        .receipt-card-label {
            min-width: auto;
            margin-bottom: 3px;
        }

        .modal-detalhe .modal-dialog {
            max-width: 100%;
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
                        <div class="mb-7">
                            <div class="d-flex align-items-center justify-content-between flex-wrap">
                                <div class="d-flex align-items-center flex-wrap mr-1 mb-sm-1">
                                    <button type="button" onclick="verificarAcesso('novo', '<?= base_url('financial/receipts/create') ?>')" class="btn btn-primary mr-2">
                                        <i class="fas fa-plus"></i> Novo
                                    </button>
                                    <button type="button" class="btn btn-outline-success mr-2" <?= has_permission('102.08') ? 'id="btnBaixarSelecionados"' : bloqueio_permissao('102.08') ?> title="Baixar em dinheiro ou Pix os recebimentos marcados (no caixa aberto ou na conta)">
                                        <i class="fas fa-hand-holding-usd"></i> Baixar selecionados
                                    </button>
                                    <div class="btn-group">
                                        <button type="button" class="btn btn-default">Outras Opções</button>
                                        <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">
                                            <span class="sr-only">Toggle Dropdown</span>
                                        </button>
                                        <div class="dropdown-menu" id="menuOutrasOpcoes" role="menu" style="">
                                            <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalColumns">Colunas</button>
                                            <div class="dropdown-divider"></div>
                                            <div id="exportButtonsContainer"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="d-flex align-items-center flex-wrap buttons-grade">
                                    <div class="tn-segmentos situacao-segmentos" role="group" aria-label="Situação">
                                        <button type="button" class="tn-segmento filtro-situacao active" data-situacao="pendentes" id="btnFiltroRapidoPendentes">Pendentes</button>
                                        <button type="button" class="tn-segmento filtro-situacao" data-situacao="recebidos" id="btnFiltroRapidoRecebidos">Recebidos</button>
                                        <button type="button" class="tn-segmento filtro-situacao" data-situacao="todos" id="btnFiltroRapidoTodos">Todos</button>
                                    </div>
                                    <button type="button" class="btn btn-default mr-2 mb-1 position-relative" data-toggle="modal" data-target="#modalFiltroList">
                                        <i class="fas fa-filter"></i> Filtro (F8)
                                        <span id="badgeFiltrosAtivos" class="badge badge-primary" style="display:none;">0</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <!-- /.card-header -->
                    <div class="card-body">
                        <div class="datatable-container" id="datatable-list-receipt" <?= bloqueio_permissao('102.08', 'data-aviso-baixar') ?> <?= bloqueio_permissao('102.09', 'data-aviso-estornar-baixa') ?>></div>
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

<!-- Modal de detalhe do recebimento (painel lateral) -->
<div class="modal fade modal-detalhe" id="modalDetalheRecebimento" tabindex="-1" role="dialog" aria-labelledby="modalDetalheRecebimentoLabel" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header flex-column align-items-stretch border-bottom-0 pb-0">
                <div class="d-flex justify-content-between align-items-start w-100">
                    <div>
                        <h5 class="modal-title mb-1" id="modalDetalheRecebimentoLabel">Recebimento <span id="detalhe-codigo"></span></h5>
                        <span id="detalhe-situacao"></span>
                    </div>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="detalhe-valor-destaque mt-2">
                    <small class="text-muted d-block">Valor</small>
                    <span id="detalhe-valor-destaque" class="h3 mb-0 font-weight-bold"></span>
                </div>
                <div class="detalhe-acoes mt-2 mb-2" id="detalhe-acoes"></div>
            </div>
            <div class="modal-body overlay-wrapper p-0">
                <div class="overlay" id="detalhe-loading" style="display:none;">
                    <i class="fas fa-3x fa-sync fa-spin"></i>
                </div>
                <div id="detalhe-erro" class="alert alert-danger m-3" style="display:none;"></div>

                <div id="detalhe-conteudo" class="p-3">
                    <div class="detalhe-secao mb-4">
                        <h6 class="detalhe-secao-titulo"><i class="fas fa-id-card mr-2"></i>Identificação</h6>
                        <div class="row">
                            <div class="col-6">
                                <label class="detalhe-label">Documento</label>
                                <div id="box_documento"></div>
                            </div>
                            <div class="col-6">
                                <label class="detalhe-label">Núm. Bloqueto</label>
                                <div id="box_num_bloqueto"></div>
                            </div>
                        </div>
                        <div class="row">
                            <div class="col-6">
                                <label class="detalhe-label">Filial</label>
                                <div id="box_filial"></div>
                            </div>
                            <div class="col-6">
                                <label class="detalhe-label">Série</label>
                                <div id="box_serie"></div>
                            </div>
                        </div>
                    </div>

                    <div class="detalhe-secao mb-4">
                        <h6 class="detalhe-secao-titulo"><i class="fas fa-users mr-2"></i>Partes</h6>
                        <div class="row">
                            <div class="col-6">
                                <label class="detalhe-label">Cliente</label>
                                <div id="box_cliente"></div>
                            </div>
                            <div class="col-6">
                                <label class="detalhe-label">Vendedor</label>
                                <div id="box_vendedor"></div>
                            </div>
                        </div>
                    </div>

                    <div class="detalhe-secao mb-4">
                        <h6 class="detalhe-secao-titulo"><i class="fas fa-calendar-alt mr-2"></i>Datas</h6>
                        <div class="detalhe-timeline">
                            <div class="detalhe-timeline-item">
                                <i class="fas fa-hourglass-half"></i>
                                <div>
                                    <label class="detalhe-label">Vencimento</label>
                                    <div id="box_vencimento"></div>
                                </div>
                            </div>
                            <div class="detalhe-timeline-item">
                                <i class="fas fa-file-invoice"></i>
                                <div>
                                    <label class="detalhe-label">Lançamento</label>
                                    <div id="box_lancamento"></div>
                                </div>
                            </div>
                            <div class="detalhe-timeline-item" id="detalhe-linha-pagamento">
                                <i class="fas fa-check-circle"></i>
                                <div>
                                    <label class="detalhe-label">Pagamento</label>
                                    <div id="box_pagamento"></div>
                                </div>
                            </div>
                        </div>
                        <div class="row mt-2">
                            <div class="col-6">
                                <label class="detalhe-label">Competência</label>
                                <div id="box_competencia"></div>
                            </div>
                        </div>
                    </div>

                    <div class="detalhe-secao mb-4">
                        <h6 class="detalhe-secao-titulo"><i class="fas fa-dollar-sign mr-2"></i>Valores</h6>
                        <div class="row">
                            <div class="col-6">
                                <label class="detalhe-label">Valor</label>
                                <div id="box_valor"></div>
                            </div>
                            <div class="col-6">
                                <label class="detalhe-label">Acréscimo</label>
                                <div id="box_acrescimo"></div>
                            </div>
                        </div>
                        <div class="row">
                            <div class="col-6">
                                <label class="detalhe-label">Juros</label>
                                <div id="box_juros"></div>
                            </div>
                            <div class="col-6">
                                <label class="detalhe-label">Desconto</label>
                                <div id="box_desconto"></div>
                            </div>
                        </div>
                        <div class="row">
                            <div class="col-12">
                                <label class="detalhe-label">Valor + Acréscimo</label>
                                <div id="box_valor_acrescimo" class="font-weight-bold"></div>
                            </div>
                        </div>
                    </div>

                    <div class="detalhe-secao mb-4">
                        <h6 class="detalhe-secao-titulo"><i class="fas fa-tags mr-2"></i>Classificação Financeira</h6>
                        <div class="row">
                            <div class="col-6">
                                <label class="detalhe-label">Tipo de Recebimento</label>
                                <div id="box_tipo_recebimento"></div>
                            </div>
                            <div class="col-6">
                                <label class="detalhe-label">Plano Financeiro</label>
                                <div id="box_plano_financeiro"></div>
                            </div>
                        </div>
                        <div class="row">
                            <div class="col-6">
                                <label class="detalhe-label">Centro de Custo</label>
                                <div id="box_centro_custo"></div>
                            </div>
                        </div>
                        <div class="row">
                            <div class="col-6">
                                <label class="detalhe-label">Projeto</label>
                                <div id="box_projeto"></div>
                            </div>
                            <div class="col-6">
                                <label class="detalhe-label">Atividade</label>
                                <div id="box_atividade"></div>
                            </div>
                        </div>
                    </div>

                    <div class="detalhe-secao">
                        <h6 class="detalhe-secao-titulo"><i class="fas fa-align-left mr-2"></i>Histórico</h6>
                        <div id="box_historico"></div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Modal Filtro-->
<div class="modal fade" id="modalFiltroList" tabindex="-1" role="dialog" aria-labelledby="staticBackdrop" aria-hidden="true">
    <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="exampleModalLabel">Filtro</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body" style="height: 300px;">

                <div class="row">
                    <div class="col-xl-12">
                        <div class="kt-section kt-section--first">
                            <div class="kt-section__body">

                                <div class="row">
                                    <div class="form-group validated col-sm-12 col-lg-12">
                                        <label class="col-form-label">Buscar</label>
                                        <div class="">
                                            <input type="text" class="form-control" name="qtxt" value="" placeholder="Cliente, documento ou nº do bloqueto">
                                        </div>
                                    </div>
                                </div>
                                <div class="row">

                                    <div class="form-group col-sm-12 col-lg-6">
                                        <label class="col-form-label">Vencimento Inicial</label>
                                        <div class="">
                                            <div class="input-group">
                                                <input type="date" id="data_inicial" name="data_inicial" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="form-group col-sm-12 col-lg-6">
                                        <label class="col-form-label">Vencimento Final</label>
                                        <div class="">
                                            <div class="input-group">
                                                <input type="date" id="data_final" name="data_final" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                                            </div>
                                        </div>
                                    </div>

                                </div>

                                <div class="row">
                                    <div class="form-group validated col-sm-12 col-lg-6">
                                        <label class="col-form-label">Situação</label>
                                        <div class="">
                                            <select id="situacao" name="situacao" class="form-control no-clear">
                                                <option value="todos">Todos</option>
                                                <option value="pendentes" selected>Pendentes</option>
                                                <option value="recebidos">Recebidos</option>
                                                <option value="caucao">Caução</option>
                                                <option value="cartorio">Cartório</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div class="form-group validated col-sm-12 col-lg-6">
                                        <label class="col-form-label">Agrupamento</label>
                                        <div class="">
                                            <select id="agrupamento" name="agrupamento" class="form-control no-clear">
                                                <option value="gerado" selected>Gerados</option>
                                                <option value="originadores">Originadores</option>
                                            </select>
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
<?= $this->include('includes/modals/filters_list') ?>

<?= $this->section('columns_content') ?>
<div class="row">
    <div class="form-group">
        <div class="form-check">
            <input id="codigo" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
            <label for="codigo" class="form-check-label">Código</label>
        </div>
        <div class="form-check">
            <input id="filial" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
            <label for="filial" class="form-check-label">Filial</label>
        </div>
        <div class="form-check">
            <input id="documento" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
            <label for="documento" class="form-check-label">Documento</label>
        </div>
        <div class="form-check">
            <input id="num_bloqueto" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
            <label for="num_bloqueto" class="form-check-label">Núm. Bloqueto</label>
        </div>
        <div class="form-check">
            <input id="cliente" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
            <label for="cliente" class="form-check-label">Cliente</label>
        </div>
        <div class="form-check">
            <input id="valor" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
            <label for="valor" class="form-check-label">Valor</label>
        </div>
        <div class="form-check">
            <input id="vencimento" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
            <label for="vencimento" class="form-check-label">Vencimento</label>
        </div>
        <div class="form-check">
            <input id="lancamento" class="form-check-input toggle-vis" type="checkbox" data-column="8" checked>
            <label for="lancamento" class="form-check-label">Lançamento</label>
        </div>
        <div class="form-check">
            <input id="pamento" class="form-check-input toggle-vis" type="checkbox" data-column="9" checked>
            <label for="pagamento" class="form-check-label">Pagamento</label>
        </div>
        <div class="form-check">
            <input id="situacao" class="form-check-input toggle-vis" type="checkbox" data-column="10" checked>
            <label for="situacao" class="form-check-label">Situação</label>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/columns') ?>

<?= $this->endSection() ?>