<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Contas Movimento</h1>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-contas-movimento', 'o cadastro de contas movimento') ?>
                <a <?= bloqueio_permissao('122.02') ?> href="<?= base_url('financial/movement_accounts/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Nova conta movimento
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('122.03', 'data-aviso-alterar') ?>>
    <div class="container-fluid">
        <div id="openFinanceAlertContainer"></div>
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-contas-movimento" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Buscar por código, descrição ou titular">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa / Filial</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo_conta">Tipo de Conta</label>
                        <select id="filtro_tipo_conta" class="form-control">
                            <option value="">Todos</option>
                            <option value="B">Bancária</option>
                            <option value="C">Caixa</option>
                            <option value="F">Financeiro</option>
                            <option value="T">Transição</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="S" selected>Ativas</option>
                            <option value="N">Inativas</option>
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
            <div class="card-body pt-0">
                <div id="datatable-list-movement_accounts"></div>
            </div>
        </div>
    </div>
</div>

<!-- Modal Conector Open Finance -->
<div class="modal fade" id="modalOpenFinanceConnector" tabindex="-1" role="dialog" aria-labelledby="modalOpenFinanceConnectorLabel" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-lg modal-dialog-centered" role="document" style="max-width: 800px;">
        <div class="modal-content" style="border-radius: 12px; overflow: hidden; box-shadow: 0 10px 40px rgba(0,0,0,0.3);">
            <div class="modal-header text-white" style="background: linear-gradient(135deg, #375265 0%, #2b3a4a 100%);">
                <h5 class="modal-title d-flex align-items-center" id="modalOpenFinanceConnectorLabel">
                    <i class="fas fa-university mr-2 text-info"></i> Conector Open Finance
                </h5>
                <button type="button" class="close text-white ml-auto" data-dismiss="modal" aria-label="Close" style="opacity: 0.9;">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-0" style="height: 620px; background-color: #f8fafc; position: relative;">
                <div id="openFinanceLoadingFrame" class="d-flex align-items-center justify-content-center" style="position: absolute; top:0; left:0; width:100%; height:100%; z-index:1; background: #ffffff;">
                    <div class="text-center text-muted">
                        <div class="spinner-border text-primary mb-2" role="status"></div>
                        <div>Carregando conector do banco...</div>
                    </div>
                </div>
                <iframe id="iframeOpenFinance" src="" style="width: 100%; height: 100%; border: none; position: relative; z-index: 2;" allow="clipboard-write"></iframe>
            </div>
            <div class="modal-footer py-2 bg-light d-flex justify-content-between align-items-center">
                <small class="text-muted"><i class="fas fa-shield-alt text-success mr-1"></i> Conexão bancária segura com certificado digital.</small>
                <div>
                    <button type="button" class="btn btn-secondary btn-sm mr-1" data-dismiss="modal">Fechar</button>
                    <button type="button" class="btn btn-primary btn-sm" id="btnConcluirOpenFinance">
                        <i class="fas fa-check mr-1"></i> Continuar
                    </button>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->include('templates/webchat') ?>

<?= $this->endSection() ?>