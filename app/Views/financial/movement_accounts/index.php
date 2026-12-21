<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Contas movimento</h1>
                <p>Contas bancárias, caixas e contas financeiras usadas nos recebimentos, pagamentos e na conciliação</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-contas-movimento', 'o cadastro de contas movimento') ?>
                <?php if (!empty($restrito)) { ?>
                    <!-- Só o acesso restrito: desliga na TecnoSpeed os cadastros repetidos da mesma conta bancária -->
                    <button type="button" class="btn btn-outline-warning" id="btnOpenFinanceRepetidos" title="Acesso restrito: confere e desliga na TecnoSpeed os cadastros repetidos das contas com Open Finance">
                        <i class="fas fa-broom mr-1"></i> Limpar repetidos do Open Finance
                    </button>
                <?php } ?>
                <button type="button" class="btn btn-outline-danger tn-remover" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('122.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionadas
                </button>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('122.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('122.02') ?> href="<?= base_url('financial/movement_accounts/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Nova conta movimento
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('122.03', 'data-aviso-alterar') ?><?= !empty($restrito) ? ' data-restrito="1"' : '' ?>>
    <div class="container-fluid">
        <div id="openFinanceAlertContainer"></div>
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-contas-movimento" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, titular, banco, agência, conta ou código (ex.: 12.)">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo_conta">Tipo de conta</label>
                        <select id="filtro_tipo_conta" class="form-control">
                            <option value="">Todos</option>
                            <option value="B">Bancária</option>
                            <option value="C">Caixa</option>
                            <option value="F">Financeiro</option>
                            <option value="T">Transição</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativa">Situação</label>
                        <select id="filtro_ativa" class="form-control" data-segmentos>
                            <option value="S" selected>Ativas</option>
                            <option value="N">Inativas</option>
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da conta movimento, inclusive os que não aparecem na grid">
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
                <div id="datatable-list-movement_accounts"></div>
            </div>
        </div>
    </div>
</div>

<!-- Modal Conector Open Finance -->
<div class="modal fade" id="modalOpenFinanceConnector" tabindex="-1" role="dialog" aria-labelledby="modalOpenFinanceConnectorLabel" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-dialog-centered" role="document">
        <div class="modal-content">
            <div class="modal-header text-white" style="background: linear-gradient(135deg, #375265 0%, #2b3a4a 100%);">
                <h5 class="modal-title d-flex align-items-center" id="modalOpenFinanceConnectorLabel">
                    <i class="fas fa-university mr-2 text-info"></i> Conector Open Finance
                </h5>
                <button type="button" class="close text-white ml-auto" data-dismiss="modal" aria-label="Close" style="opacity: 0.9;">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <p id="openFinanceStatusAbertura" class="mb-3">
                    O conector do Open Finance foi aberto em uma <b>nova aba do navegador</b> para autorização direta junto ao banco.
                </p>
                <div id="openFinanceAvisoPopup" class="alert alert-warning py-2 px-3 mb-3 d-none" role="alert">
                    <i class="fas fa-exclamation-triangle mr-1"></i>
                    O navegador bloqueou a abertura automática da aba. Clique em <b>Abrir conector do Open Finance</b> abaixo.
                </div>
                <ol class="pl-3 mb-3 small text-muted">
                    <li class="mb-1">Conclua a autorização da conta na aba do conector Open Finance.</li>
                    <li class="mb-1">Caso precise autorizar em outro dispositivo (ex.: celular), use o botão <b>Copiar link</b>.</li>
                    <li>Ao finalizar no banco, volte para esta janela e clique em <b>Concluir e verificar vínculo</b>.</li>
                </ol>
                <div class="d-flex flex-wrap" style="gap: 0.5rem;">
                    <a href="#" target="_blank" rel="noopener noreferrer" class="btn btn-info btn-sm" id="btnAbrirConectorOpenFinance">
                        <i class="fas fa-external-link-alt mr-1"></i> Abrir conector do Open Finance
                    </a>
                    <button type="button" class="btn btn-outline-secondary btn-sm" id="btnCopiarLinkOpenFinance">
                        <i class="fas fa-copy mr-1"></i> Copiar link
                    </button>
                </div>
            </div>
            <div class="modal-footer py-2 bg-light d-flex justify-content-between align-items-center">
                <small class="text-muted"><i class="fas fa-shield-alt text-success mr-1"></i> Conexão bancária segura com certificado digital.</small>
                <div>
                    <button type="button" class="btn btn-secondary btn-sm mr-1" data-dismiss="modal">Fechar</button>
                    <button type="button" class="btn btn-primary btn-sm" id="btnConcluirOpenFinance">
                        <i class="fas fa-check mr-1"></i> Concluir e verificar vínculo
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->section('delete_content') ?>
<div class="row col-sm-12">
    <p class="mb-2">Remover definitivamente a(s) conta(s) movimento selecionada(s)?</p>
    <p class="text-muted small mb-0">Contas com lançamentos, caixas, cartões, cheques, tipos de pagamento/recebimento, extratos importados ou Open Finance não podem ser removidas; nesses casos, inative o cadastro. Se alguma selecionada estiver em uso, nenhuma é removida.</p>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/delete') ?>

<?= $this->include('templates/webchat') ?>

<?= $this->endSection() ?>