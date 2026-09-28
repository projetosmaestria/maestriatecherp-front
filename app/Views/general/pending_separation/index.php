<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .cursor-pointer {
        cursor: pointer;
    }
    .table-hover tbody tr:hover {
        background-color: #f1f7fd !important;
    }
    .badge-sep-seq {
        font-size: 0.95rem;
        padding: 0.35rem 0.6rem;
    }
    .card-resumo-seq {
        border-left: 4px solid #007bff;
        transition: transform 0.15s ease-in-out, box-shadow 0.15s ease-in-out;
    }
    .card-resumo-seq:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(0,0,0,0.1);
    }
    /* Estilos do visualizador de fotos */
    .img-viewer-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.85);
        z-index: 99999;
        display: none;
        align-items: center;
        justify-content: center;
    }
    .img-viewer-container {
        position: relative;
        max-width: 90%;
        max-height: 90%;
    }
    .img-viewer-container img {
        max-width: 100%;
        max-height: 85vh;
        border: 3px solid #fff;
        border-radius: 6px;
        box-shadow: 0 0 25px rgba(0,0,0,0.6);
    }
    .img-viewer-close {
        position: absolute;
        top: -15px;
        right: -15px;
        background: #e74c3c;
        color: #fff;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        font-weight: bold;
        font-size: 20px;
        border: 2px solid #fff;
        box-shadow: 0 2px 8px rgba(0,0,0,0.4);
    }
    .foto-card-thumb {
        position: relative;
        border: 1px solid #dee2e6;
        border-radius: 6px;
        overflow: hidden;
        background: #f8f9fa;
        height: 160px;
    }
    .foto-card-thumb img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        cursor: pointer;
    }
    .foto-card-thumb .btn-del-foto {
        position: absolute;
        top: 5px;
        right: 5px;
        z-index: 10;
    }
    /* Responsividade para Mobile */
    @media (max-width: 768px) {
        .tabela-separacoes-wrapper {
            display: none !important;
        }
        .cards-separacoes-mobile {
            display: block !important;
        }
        .tabela-itens-conferencia-wrapper {
            display: none !important;
        }
        .cards-itens-conferencia-mobile {
            display: block !important;
        }
        .tabela-modal-produtos-wrapper {
            display: none !important;
        }
        .cards-modal-produtos-mobile {
            display: block !important;
        }
    }
    @media (min-width: 769px) {
        .tabela-separacoes-wrapper {
            display: block !important;
        }
        .cards-separacoes-mobile {
            display: none !important;
        }
        .tabela-itens-conferencia-wrapper {
            display: block !important;
        }
        .cards-itens-conferencia-mobile {
            display: none !important;
        }
        .tabela-modal-produtos-wrapper {
            display: block !important;
        }
        .cards-modal-produtos-mobile {
            display: none !important;
        }
    }

    .card-separacao-item {
        border-radius: 8px;
        border: 1px solid #dee2e6;
        background: #ffffff;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
        margin-bottom: 12px;
        transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .card-separacao-item:hover,
    .card-separacao-item:active {
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
    }
    .card-separacao-item-header {
        background-color: #f8f9fa;
        border-bottom: 1px solid #edf2f7;
        border-left: 4px solid #007bff;
        border-top-left-radius: 7px;
        border-top-right-radius: 7px;
        padding: 10px 14px;
    }
    .card-separacao-item-body {
        padding: 12px 14px;
    }
    .card-separacao-item-footer {
        background-color: #ffffff;
        border-top: 1px solid #edf2f7;
        padding: 10px 14px;
        border-bottom-left-radius: 7px;
        border-bottom-right-radius: 7px;
    }

    .card-produto-item {
        border-radius: 8px;
        border: 1px solid #dee2e6;
        background: #ffffff;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
        margin-bottom: 12px;
    }
    .card-produto-item-header {
        background: #f8f9fa;
        border-bottom: 1px solid #e9ecef;
        padding: 8px 12px;
        border-top-left-radius: 7px;
        border-top-right-radius: 7px;
    }
    .card-produto-item-body {
        padding: 12px;
    }
    .card-header::after,
    .card-footer::after {
        display: none !important;
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0 font-weight-bold text-dark">
                    <i class="fas fa-dolly-flatbed mr-2 text-primary"></i>Separações Pendentes
                </h1>
            </div>
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="<?= base_url('general/sales') ?>">Vendas</a></li>
                    <li class="breadcrumb-item active">Separação Pendentes</li>
                </ol>
            </div>
        </div>
    </div>
</div>

<div class="content">
    <div class="container-fluid">
        <!-- Card Principal da Lista -->
        <div class="card card-outline card-primary shadow-sm" id="cardListaPendentes">
            <div class="card-header d-flex justify-content-between align-items-center">
                <h3 class="card-title font-weight-bold text-secondary mb-0">
                    <i class="fas fa-list-ul mr-1"></i> Lista de Separações Não Faturadas por Sequência
                </h3>
                <div class="card-tools ml-auto">
                    <button type="button" class="btn btn-sm btn-outline-primary" id="btnRecarregarLista">
                        <i class="fas fa-sync-alt mr-1"></i> Atualizar
                    </button>
                </div>
            </div>
            <div class="card-body">
                <div class="alert alert-info py-2 px-3 small mb-3">
                    <i class="fas fa-info-circle mr-1"></i>
                    Esta tela exibe todas as separações realizadas em pedidos/orçamentos que ainda não foram faturadas (sem nota fiscal emitida). 
                    Clique sobre qualquer separação para conferir os produtos e iniciar o processo de conferência e fotos.
                </div>

                <!-- Tabela para Desktop -->
                <div class="table-responsive tabela-separacoes-wrapper">
                    <table class="table table-bordered table-striped table-hover mb-0" id="tabelaSeparacoesPendentes" style="width: 100%;">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 12%;" class="text-center">Orçamento</th>
                                <th style="width: 10%;" class="text-center">Sequência</th>
                                <th style="width: 12%;" class="text-center">Data Registro</th>
                                <th style="width: 30%;">Cliente</th>
                                <th style="width: 16%;">Vendedor</th>
                                <th style="width: 10%;" class="text-center">Qtd. Itens</th>
                                <th style="width: 10%;" class="text-center">Ação</th>
                            </tr>
                        </thead>
                        <tbody id="tbodySeparacoesPendentes">
                            <tr>
                                <td colspan="7" class="text-center py-4 text-muted">
                                    <i class="fas fa-spinner fa-spin mr-1"></i> Carregando separações pendentes...
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Container de Cards para Mobile -->
                <div class="cards-separacoes-mobile" id="containerCardsSeparacoesPendentes">
                    <div class="text-center py-4 text-muted">
                        <i class="fas fa-spinner fa-spin mr-1"></i> Carregando separações pendentes...
                    </div>
                </div>
            </div>
        </div>

        <!-- Tela de Detalhes / Conferência de Produtos e Fotos (Inicialmente Oculta) -->
        <div class="card card-outline card-success shadow-sm d-none" id="cardConferenciaSeparacao">
            <div class="card-header bg-light d-flex justify-content-between align-items-center">
                <div class="d-flex align-items-center">
                    <h3 class="card-title font-weight-bold text-dark mb-0">
                        <i class="fas fa-camera mr-2 text-success"></i>Conferência e Fotos da Separação
                    </h3>
                    <span class="badge badge-primary ml-2 badge-sep-seq" id="badgeDetalheOrcamento"></span>
                    <span class="badge badge-info ml-1 badge-sep-seq" id="badgeDetalheSequencia"></span>
                </div>
                <div class="card-tools ml-auto">
                    <button type="button" class="btn btn-secondary btn-sm" id="btnVoltarLista">
                        <i class="fas fa-arrow-left mr-1"></i> Voltar para a Lista
                    </button>
                </div>
            </div>
            <div class="card-body">
                <!-- Informações do Pedido / Separação -->
                <div class="row mb-3">
                    <div class="col-md-6 col-12">
                        <div class="p-3 bg-light rounded border">
                            <h6 class="font-weight-bold text-secondary mb-2"><i class="fas fa-user mr-1"></i> Dados do Cliente:</h6>
                            <div id="detalheClienteInfo" class="text-dark font-weight-bold">-</div>
                            <small class="text-muted" id="detalhePedidoInfo">-</small>
                        </div>
                    </div>
                    <div class="col-md-6 col-12 mt-2 mt-md-0">
                        <div class="p-3 bg-light rounded border">
                            <h6 class="font-weight-bold text-secondary mb-2"><i class="fas fa-clipboard-check mr-1"></i> Status da Separação:</h6>
                            <div><strong>Sequência:</strong> <span id="detalheSeqNumero">1</span></div>
                            <div><strong>Data do Registro:</strong> <span id="detalheDataRegistro">-</span></div>
                        </div>
                    </div>
                </div>

                <!-- Lista de Produtos da Separação (Conferência de Qtde Efetiva) -->
                <div class="card card-outline card-secondary mb-4">
                    <div class="card-header py-2">
                        <h4 class="card-title font-weight-bold text-dark" style="font-size: 1.05rem;">
                            <i class="fas fa-boxes mr-1"></i> Produtos desta Separação
                        </h4>
                    </div>
                    <div class="card-body p-0">
                        <!-- Tabela para Desktop -->
                        <div class="table-responsive tabela-itens-conferencia-wrapper">
                            <table class="table table-bordered table-striped mb-0" id="tabelaItensConferencia">
                                <thead class="thead-light">
                                    <tr>
                                        <th style="width: 10%;" class="text-center">Código</th>
                                        <th style="width: 40%;">Descrição do Produto</th>
                                        <th style="width: 10%;" class="text-center">Unid.</th>
                                        <th style="width: 15%;" class="text-center">Qtde. Separada</th>
                                        <th style="width: 25%;" class="text-center bg-warning-light">Qtde. Separada Efetiva <span class="text-danger">*</span></th>
                                    </tr>
                                </thead>
                                <tbody id="tbodyItensConferencia">
                                </tbody>
                            </table>
                        </div>

                        <!-- Cards de Produtos para Mobile -->
                        <div class="cards-itens-conferencia-mobile p-3" id="containerCardsItensConferencia">
                        </div>
                    </div>
                    <div class="card-footer d-flex justify-content-between align-items-center">
                        <small class="text-muted">
                            <i class="fas fa-info-circle mr-1"></i> Você pode informar uma quantidade menor ou igual à quantidade separada inicial, nunca maior.
                        </small>
                        <button type="button" class="btn btn-primary ml-auto" id="btnSalvarQtdeEfetiva">
                            <i class="fas fa-save mr-1"></i> Salvar Quantidades Efetivas
                        </button>
                    </div>
                </div>

                <!-- Seção de Fotos da Separação (Idêntico à Expedição) -->
                <div class="card card-warning shadow-none border">
                    <div class="card-header text-white d-flex justify-content-between align-items-center">
                        <h3 class="card-title font-weight-bold mb-0">
                            <i class="fas fa-camera mr-1"></i> Fotos da Separação
                        </h3>
                        <button type="button" class="btn btn-light btn-sm text-dark font-weight-bold ml-auto" id="btnAdicionarFotos">
                            <i class="fas fa-plus mr-1"></i> Adicionar Fotos
                        </button>
                    </div>
                    <div class="card-body">
                        <!-- Área de Upload / Dropzone -->
                        <div class="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer mb-3"
                             id="dropAreaFotos"
                             style="border: 2px dashed #dee2e6; border-radius: 8px; padding: 2rem; background-color: #fafbfc;">
                            <i class="fas fa-camera fa-3x text-muted mb-2"></i>
                            <h5 class="text-muted font-weight-bold">Adicionar Fotos da Separação</h5>
                            <p class="text-muted small mb-0">
                                Clique aqui, use o botão "Adicionar Fotos" ou arraste fotos diretamente para esta área
                            </p>
                        </div>

                        <!-- Input File oculto -->
                        <input type="file" id="inputFotosSeparacao" multiple accept="image/*" style="display: none;">

                        <!-- Preview das Fotos (Existentes e Novas) -->
                        <div class="row" id="containerFotosPreview">
                            <!-- Injetado dinamicamente -->
                        </div>
                    </div>
                    <div class="card-footer text-right">
                        <button type="button" class="btn btn-success" id="btnSalvarFotosSeparacao">
                            <i class="fas fa-cloud-upload-alt mr-1"></i> Salvar Alterações de Fotos
                        </button>
                    </div>
                </div>

            </div>
        </div>

    </div>
</div>

<!-- Modal Inicial: Lista os Produtos e Botão "Iniciar Separação" -->
<div class="modal fade" id="modalProdutosSeparacao" tabindex="-1" role="dialog" aria-labelledby="modalProdutosLabel" aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content border-primary">
            <div class="modal-header bg-primary text-white">
                <h5 class="modal-title font-weight-bold" id="modalProdutosLabel">
                    <i class="fas fa-boxes mr-2"></i>Produtos da Separação
                </h5>
                <button type="button" class="close text-white" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body p-3">
                <div class="alert alert-light border mb-3 py-2 px-3 d-flex justify-content-between align-items-center">
                    <div>
                        <span class="text-muted small d-block">Orçamento / Pedido:</span>
                        <strong id="modalOrcamentoNumero" class="text-dark font-weight-bold" style="font-size: 1.1rem;"></strong>
                    </div>
                    <div>
                        <span class="text-muted small d-block text-right">Sequência:</span>
                        <span class="badge badge-info px-2 py-1" id="modalSequenciaNumero" style="font-size: 1rem;"></span>
                    </div>
                </div>

                <!-- Tabela para Desktop -->
                <div class="table-responsive tabela-modal-produtos-wrapper">
                    <table class="table table-bordered table-hover mb-0" id="tabelaModalProdutos">
                        <thead class="thead-light">
                            <tr>
                                <th style="width: 15%;" class="text-center">Código</th>
                                <th style="width: 55%;">Descrição</th>
                                <th style="width: 15%;" class="text-center">Qtd. Orçada</th>
                                <th style="width: 15%;" class="text-center">Qtd. Separada</th>
                            </tr>
                        </thead>
                        <tbody id="tbodyModalProdutos">
                            <!-- Injetado dinamicamente -->
                        </tbody>
                    </table>
                </div>

                <!-- Cards de Produtos no Modal para Mobile -->
                <div class="cards-modal-produtos-mobile" id="containerCardsModalProdutos">
                </div>
            </div>
            <div class="modal-footer justify-content-between">
                <button type="button" class="btn btn-secondary" data-dismiss="modal">Fechar</button>
                <button type="button" class="btn btn-success font-weight-bold" id="btnIniciarSeparacaoModal">
                    <i class="fas fa-play mr-1"></i> Iniciar Separação
                </button>
            </div>
        </div>
    </div>
</div>

<!-- Visualizador de Fotos em Tamanho Original -->
<div class="img-viewer-overlay" id="imgViewerSeparacao">
    <div class="img-viewer-container">
        <span class="img-viewer-close" id="closeViewerSeparacao">&times;</span>
        <img src="" alt="Foto em tamanho original" id="imgFullSeparacao">
    </div>
</div>

<?= $this->endSection() ?>

<?= $this->section('scripts') ?>
<script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
<script type="module" src="<?= base_url('dist/js/general/pending_separation/index.js') ?>"></script>
<?= $this->endSection() ?>
