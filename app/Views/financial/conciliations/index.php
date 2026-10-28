<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Grid harmônico para os filtros de conciliações */
    #filtros-conciliacao {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr)) auto;
        gap: .75rem;
        align-items: end;
    }
    #filtros-conciliacao .filtro-busca {
        grid-column: span 3;
    }
    #filtros-conciliacao .filtro-conta {
        grid-column: span 3;
    }
    #filtros-conciliacao .filtro-data {
        min-width: 0;
    }
    /* Alinhamento visual do Select2 Bootstrap 4 com os campos da tela */
    #filtros-conciliacao .select2-container--bootstrap4 .select2-selection--multiple {
        min-height: 38px;
        border: 1px solid #ced4da;
        padding: .2rem .35rem;
    }
    #filtros-conciliacao .select2-container--bootstrap4 .select2-selection--multiple .select2-selection__choice {
        background-color: #eef2f7;
        border: 1px solid #d1d5db;
        color: #1f2937;
        font-size: .8rem;
        padding: 2px 7px;
        margin-top: .15rem;
        margin-bottom: .15rem;
        border-radius: 4px;
    }
    #filtros-conciliacao .select2-container--bootstrap4 .select2-selection--multiple .select2-selection__choice__remove {
        color: #6b7280;
        margin-right: 5px;
        font-weight: bold;
    }
    #filtros-conciliacao .select2-container--bootstrap4 .select2-selection--multiple .select2-selection__choice__remove:hover {
        color: #dc3545;
    }
    #filtros-conciliacao .select2-container--bootstrap4 .select2-search--inline .select2-search__field {
        margin-top: 4px;
        font-size: .875rem;
    }

    /* Painel de saldos das contas */
    #painel-saldos-contas {
        border-left: 4px solid #007bff;
        transition: all .2s ease-in-out;
    }
    #tabela-saldos-contas thead th {
        font-size: .75rem;
        text-transform: uppercase;
        letter-spacing: .03em;
        color: #6b7280;
    }
    #tabela-saldos-contas tbody td {
        vertical-align: middle;
        padding: .5rem .75rem;
    }
    #tabela-saldos-contas tfoot td {
        vertical-align: middle;
        padding: .6rem .75rem;
        font-size: .875rem;
    }

    @media (max-width: 991.98px) {
        #filtros-conciliacao {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        #filtros-conciliacao .filtro-busca,
        #filtros-conciliacao .filtro-conta {
            grid-column: 1 / -1;
        }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Conciliações</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-conciliacao-bancaria', 'a conciliação bancária') ?>
                <!-- Saldo Anterior (exibido apenas quando o filtro for Conciliados) -->
                <div id="saldoAnteriorContainer" class="d-none align-items-center">
                    <span class="badge badge-light border px-2 py-1" style="font-size: .875rem;">
                        Saldo Anterior: <strong id="saldoAnteriorValor" class="text-primary ml-1">R$ 0,00</strong>
                    </span>
                </div>

                <!-- Ações de Conciliar / Desconciliar -->
                <div class="d-flex align-items-center" style="gap: .35rem;">
                    <input type="date" id="dataConciliacao" class="form-control" style="width: 145px; height: 38px;" title="Data de Conciliação">
                    <button <?= bloqueio_permissao('120.06') ?> type="button" id="btnConciliar" class="btn btn-success" disabled title="Conciliar lançamentos selecionados">
                        <i class="fas fa-check mr-1"></i> Conciliar
                    </button>
                    <button <?= bloqueio_permissao('120.07') ?> type="button" id="btnDesconciliar" class="btn btn-warning" style="display: none;" disabled title="Desconciliar lançamentos selecionados">
                        <i class="fas fa-undo mr-1"></i> Desconciliar
                    </button>
                </div>

                <!-- Botão Open Finance -->
                <button type="button" id="btnOpenFinance" class="btn btn-outline-info" disabled title="Open Finance">
                    <i class="fas fa-university mr-1"></i> Open Finance
                </button>

                <!-- Botão Unificado OFX: Importar e Extratos Já Importados -->
                <div class="btn-group">
                    <button <?= bloqueio_permissao('120.02') ?> type="button" id="btnImportarOfxModal" class="btn btn-outline-primary" data-toggle="modal" data-target="#modalImportarOfx" title="Importar arquivo OFX">
                        <i class="fas fa-file-upload mr-1"></i> Importar OFX
                    </button>
                    <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" title="Opções de OFX">
                        <span class="sr-only">Opções de OFX</span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item" href="javascript:void(0)" id="btnExtratosOfxImportados" data-toggle="modal" data-target="#modalExtratosImportadosOfx">
                            <i class="fas fa-history text-secondary mr-2"></i> Extratos OFX Importados
                        </a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-conciliacao" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-busca">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Documento, plano, cliente/fornecedor ou centro de custo">
                        </div>
                    </div>
                    <div class="form-group filtro-conta">
                        <div class="d-flex justify-content-between align-items-center">
                            <label for="filtro_conta" class="mb-0">Contas Bancárias</label>
                            <small class="text-muted">Multi-seleção permitida</small>
                        </div>
                        <select id="filtro_conta" class="form-control select2bs4" multiple="multiple" style="width: 100%;">
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_conciliado">Situação</label>
                        <select id="filtro_conciliado" class="form-control">
                            <option value="N" selected>Não conciliados</option>
                            <option value="S">Conciliados</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_origem">Origem</label>
                        <select id="filtro_origem" class="form-control">
                            <option value="todas" selected>Todas as origens</option>
                            <option value="R">Recebimento</option>
                            <option value="P">Pagamento</option>
                            <option value="D">Lanç. Direto</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Operação</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="" selected>Todas</option>
                            <option value="C">Entrada (Crédito)</option>
                            <option value="R">Saída (Débito)</option>
                        </select>
                    </div>
                    <div class="form-group filtro-data">
                        <label for="filtro_data_inicial">Data Inicial</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group filtro-data">
                        <label for="filtro_data_final">Data Final</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <!-- Resumo dos filtros e botão para ver tabela de saldos -->
                <div class="d-flex flex-wrap justify-content-between align-items-center mt-2" style="gap: .5rem;">
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <button type="button" class="btn btn-sm btn-link text-primary p-0 font-weight-bold" id="btnToggleTabelaTodasContas">
                        <i class="fas fa-table mr-1"></i> Ver saldos bancários (Sistema x Conciliado)
                    </button>
                </div>

                <!-- Painel de Saldos das Contas Selecionadas / Todas -->
                <div id="painel-saldos-contas" class="mt-3 p-3 bg-light border rounded shadow-sm" style="display: none;">
                    <div class="d-flex justify-content-between align-items-center mb-2">
                        <div>
                            <h6 class="font-weight-bold text-dark mb-0" id="titulo-painel-saldos">
                                <i class="fas fa-university text-primary mr-1"></i> Saldos das Contas Bancárias
                            </h6>
                            <small class="text-muted" id="subtitulo-painel-saldos">Comparativo entre o Saldo no Sistema e o Saldo Conciliado</small>
                        </div>
                        <button type="button" class="btn btn-xs btn-outline-secondary font-weight-bold px-2 py-1" id="btnFecharPainelSaldos" title="Fechar painel de saldos">
                            <i class="fas fa-times mr-1"></i> Fechar
                        </button>
                    </div>
                    <div class="table-responsive bg-white rounded border">
                        <table class="table table-sm table-hover mb-0" id="tabela-saldos-contas">
                            <thead class="thead-light">
                                <tr>
                                    <th>Conta Bancária</th>
                                    <th>Filial</th>
                                    <th>Titular</th>
                                    <th class="text-right">Saldo Sistema</th>
                                    <th class="text-right">Saldo Conciliado</th>
                                </tr>
                            </thead>
                            <tbody id="corpo-saldos-contas"></tbody>
                            <tfoot id="rodape-saldos-contas" class="bg-light font-weight-bold" style="display: none;"></tfoot>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card-body pt-0">
                <div id="datatable-list-conciliations"></div>
            </div>
        </div>
    </div>
</div>

<!-- Modal Importar OFX -->
<div class="modal fade" id="modalImportarOfx" tabindex="-1" role="dialog" aria-labelledby="modalImportarOfxLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered" role="document">
        <div class="modal-content shadow-sm">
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
                        <button <?= bloqueio_permissao('120.02') ?> type="button" id="btnSincronizarOpenFinanceAgora" class="btn btn-sm btn-primary font-weight-bold shadow-none">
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

<?= $this->endSection() ?>