<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .border-dashed {
        border-style: dashed !important;
    }

    .border-primary {
        border-color: var(--tn-principal) !important;
        background-color: var(--tn-fundo);
    }

    #drop-area {
        transition: all 0.3s ease;
    }

    #drop-area:hover {
        border-color: var(--tn-principal);
        background-color: var(--tn-fundo);
    }

    .foto-preview-card {
        position: relative;
    }

    .foto-preview-card .btn-remove {
        position: absolute;
        top: 5px;
        right: 5px;
        width: 30px;
        height: 30px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
    }

    .foto-preview-card img {
        width: 100%;
        height: 150px;
        object-fit: contain !important;
        background-color: var(--tn-fundo);
        border-radius: 4px;
    }

    /* Para manter a proporção e centralizar */
    .foto-preview-card .card-img-top {
        object-fit: contain !important;
        object-position: center;
    }

    /* Estilos para o visualizador de fotos em tamanho original */
    .img-viewer-overlay {
        display: none;
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(0, 0, 0, 0.9);
        z-index: 9999;
        justify-content: center;
        align-items: center;
    }

    .img-viewer-container {
        position: relative;
        max-width: 90%;
        max-height: 90%;
        display: flex;
        justify-content: center;
        align-items: center;
    }

    .img-viewer-container img {
        max-width: 100%;
        max-height: 90vh;
        border: 3px solid #fff;
        border-radius: 4px;
        box-shadow: 0 0 20px rgba(0,0,0,0.5);
    }

    .img-viewer-close {
        position: absolute;
        top: -15px;
        right: -15px;
        background: #ff4d4d;
        color: white;
        width: 35px;
        height: 35px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        font-weight: bold;
        font-size: 1.25rem;
        border: 2px solid white;
        box-shadow: 0 2px 5px rgba(0,0,0,0.3);
        z-index: 10000;
        transition: transform 0.2s;
    }

    .img-viewer-close:hover {
        transform: scale(1.1);
        background: #e60000;
    }

    #fotos-preview img {
        cursor: pointer;
        transition: opacity 0.2s;
    }

    #fotos-preview img:hover {
        opacity: 0.8;
    }

    /* Estilos para a Linha do Tempo (Timeline) */
    .timeline {
        position: relative;
        padding: 20px 0;
        list-style: none;
    }

    .timeline:before {
        content: "";
        position: absolute;
        top: 0;
        bottom: 0;
        left: 40px;
        width: 2px;
        background: var(--tn-borda-suave);
    }

    .timeline-item {
        position: relative;
        margin-bottom: 20px;
        margin-left: 60px;
    }

    .timeline-item:before {
        content: "";
        position: absolute;
        width: 12px;
        height: 12px;
        background-color: var(--tn-escuro);
        border: 2px solid #fff;
        border-radius: 50%;
        left: -25px;
        top: 5px;
        z-index: 1;
    }

    .timeline-content {
        padding: 10px 15px;
        background: var(--tn-fundo);
        border-radius: 4px;
        border-left: 3px solid var(--tn-escuro);
        box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }

    .timeline-header {
        font-size: 0.85rem;
        color: var(--tn-texto-2);
        margin-bottom: 5px;
        border-bottom: 1px solid var(--tn-borda);
        padding-bottom: 3px;
    }

    .timeline-body {
        font-size: 0.95rem;
        color: var(--tn-texto);
    }

    /* Estilos para o Overlay de Carregamento Padronizado */
    .loading-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.8);
        z-index: 99999;
        display: flex;
        justify-content: center;
        align-items: center;
        overflow: auto;
    }

    .loading-content {
        text-align: center;
        color: white;
    }

    .spinner-white {
        border: 4px solid rgba(255, 255, 255, 0.3);
        border-top: 4px solid var(--tn-medio);
        border-radius: 50%;
        width: 50px;
        height: 50px;
        animation: spin 1s linear infinite;
        margin: 0 auto 20px auto;
    }

    .loading-text {
        font-size: 1.2rem;
        font-weight: 500;
        letter-spacing: 0.5px;
    }

    @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
    }
</style>

<div id="loading" class="loading-overlay">
    <div class="loading-content">
        <div class="spinner-white"></div>
        <div class="loading-text">Carregando Dados...</div>
    </div>
</div>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Expedição</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Expedição</li>
                    <li class="breadcrumb-item active">Criar Expedição</li>
                </ol>
            </div><!-- /.col -->
        </div><!-- /.row -->
    </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<!-- Main content -->
<div class="content">

    <input type="hidden" name="numero_nf" id="numero_nf" value="<?= isset($numero_nf) ? $numero_nf : '' ?>">
    <input type="hidden" id="usuario_id_sessao" value="<?= session()->get('user_data')['id'] ?? session()->get('id') ?>">
    <div class="container-fluid">
        <div class="row">
            <div class="col-12">
                <?php if ($method == "create" || $method == "edit"): ?>
                    <form method="post" enctype="multipart/form-data">
                    <?php endif ?>
                    <?php if ($method == "details" || $method == "edit"): ?>
                        <input type="hidden" name="id" id="id" value="<?= $id ?>">
                    <?php endif ?>

                    <!-- Aviso de Liberação Pendente -->
                    <div id="aviso-liberacao" class="alert alert-warning d-none">
                        <h5><i class="icon fas fa-exclamation-triangle"></i> Atenção!</h5>
                        Existem <strong id="aviso-liberacao-qtd">0</strong> separação(ões) aguardando liberação nesta expedição.
                    </div>

                    <!-- Card Dados Gerais -->
                    <div class="row">
                        <div class="col-12">
                            <div class="card card-info">
                                <div class="card-header">
                                    <h3 class="card-title">Dados Gerais</h3>
                                </div>
                                <div class="card-body">
                                    <div class="row">
                                        <div class="col-md-8">
                                            <div class="form-group">
                                                <label for="cliente">Cliente <span class="text-danger font-weight-bold">*</span></label>
                                                <input type="text" class="form-control" id="cliente" name="cliente" value="<?= isset($cliente) ? $cliente : '' ?>" required <?= ($method == "details") ? 'disabled' : '' ?>>
                                            </div>
                                        </div>
                                        <div class="col-md-4">
                                            <div class="form-group">
                                                <label for="pedido_vinculado"><i class="fas fa-receipt mr-1 text-primary"></i>Pedido / Orçamento:</label>
                                                <input type="text" class="form-control font-weight-bold text-primary bg-light" id="pedido_vinculado" readonly value="-">
                                            </div>
                                        </div>
                                    </div>
                                    <div class="form-group">
                                        <label for="endereco">Endereço <span class="text-danger font-weight-bold">*</span></label>
                                        <input type="text" class="form-control" id="endereco" name="endereco" value="<?= isset($endereco) ? $endereco : '' ?>" required <?= ($method == "details") ? 'disabled' : '' ?>>
                                    </div>
                                    <div class="row">
                                        <div class="col-md-4">
                                            <div class="form-group">
                                                <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                                                <input type="text" class="form-control" id="bairro" name="bairro" value="<?= isset($bairro) ? $bairro : '' ?>" required <?= ($method == "details") ? 'disabled' : '' ?>>
                                            </div>
                                        </div>
                                        <div class="col-md-4">
                                            <div class="form-group">
                                                <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                                                <input type="text" class="form-control" id="cidade" name="cidade" value="<?= isset($cidade) ? $cidade : '' ?>" required <?= ($method == "details") ? 'disabled' : '' ?>>
                                            </div>
                                        </div>
                                        <div class="col-sm-4">
                                            <div class="form-group">
                                                <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                                                <select id="estado" name="estado" class="form-control" required <?= ($method == "details") ? 'disabled' : '' ?>>
                                                    <option value="">Selecione</option>
                                                    <?php foreach ($estados as $sigla => $nome): ?>
                                                        <option value="<?= $sigla ?>" <?= (isset($estado) && $estado == $sigla) ? 'selected' : '' ?>><?= $nome ?></option>
                                                    <?php endforeach ?>
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="form-group">
                                        <label for="observacoes">Observações do Cliente</label>
                                        <textarea class="form-control" id="observacoes" name="observacoes" rows="3" <?= ($method == "details") ? 'disabled' : '' ?>><?= isset($cliente_observacoes) ? $cliente_observacoes : (isset($observacoes) ? $observacoes : '') ?></textarea>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Card Produtos -->
                    <div class="row">
                        <div class="col-12">
                            <div class="card card-success">
                                <div class="card-header">
                                    <h3 class="card-title">Produtos</h3>
                                </div>
                                <div class="card-body">
                                    <!-- Tabela para desktop -->
                                    <div class="table-responsive d-none d-md-block">
                                        <table class="table table-bordered table-striped">
                                            <thead>
                                                <tr>
                                                    <th>Código</th>
                                                    <th>Descrição</th>
                                                    <th class="text-center">Quantidade</th>
                                                    <th class="text-center">Qtd. Separada</th>
                                                    <th class="text-center">Qtd. Não Separada</th>
                                                    <th class="text-center">Ação</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <?php if (isset($produtos) && is_array($produtos) && count($produtos) > 0): ?>
                                                    <?php foreach ($produtos as $index => $produto): ?>
                                                        <tr>
                                                            <td><?= $produto['codigo'] ?></td>
                                                            <td><?= $produto['descricao'] ?></td>
                                                            <td class="text-right">
                                                                <span class="quantidade-atual"><?= $produto['quantidade'] ?></span>
                                                                <?php if ($method == "details"): ?>
                                                                    <input type="hidden" name="produtos[<?= $index ?>][quantidade_original]" value="<?= $produto['quantidade'] ?>">
                                                                <?php endif ?>
                                                            </td>
                                                            <td class="text-right">
                                                                <span class="quantidade-separada-display">0</span>
                                                            </td>
                                                            <td class="text-right">
                                                                <span class="quantidade-nao-separada-display"><?= $produto['quantidade'] ?></span>
                                                            </td>
                                                            <td class="text-center">
                                                                <?php if ($method == "details"): ?>
                                                                    <button type="button" class="btn btn-warning btn-sm btn-alterar-quantidade"
                                                                        data-codigo="<?= $produto['codigo'] ?>"
                                                                        data-descricao="<?= $produto['descricao'] ?>"
                                                                        data-quantidade="<?= $produto['quantidade'] ?>"
                                                                        data-produto-id="<?= $produto['produto_id'] ?? $produto['codigo'] ?>"
                                                                        data-index="<?= $index ?>">
                                                                        <i class="fas fa-edit"></i> Separar
                                                                    </button>
                                                                    <button type="button" class="btn btn-info btn-sm btn-liberar-separacao"
                                                                        data-codigo="<?= $produto['codigo'] ?>"
                                                                        data-descricao="<?= $produto['descricao'] ?>"
                                                                        data-quantidade="<?= $produto['quantidade'] ?>"
                                                                        data-produto-id="<?= $produto['produto_id'] ?? $produto['codigo'] ?>"
                                                                        data-index="<?= $index ?>">
                                                                        <i class="fas fa-check-circle"></i> Liberar
                                                                    </button>
                                                                <?php endif ?>
                                                            </td>
                                                        </tr>
                                                    <?php endforeach ?>
                                                <?php else: ?>
                                                    <tr>
                                                        <td colspan="6" class="text-center">Nenhum produto encontrado</td>
                                                    </tr>
                                                <?php endif ?>
                                            </tbody>
                                        </table>
                                    </div>

                                    <!-- Cards para mobile -->
                                    <div class="d-block d-md-none">
                                        <?php if (isset($produtos) && is_array($produtos) && count($produtos) > 0): ?>
                                            <?php foreach ($produtos as $index => $produto): ?>
                                                <div class="card mb-3">
                                                    <div class="card-body">
                                                        <div class="row">
                                                            <div class="col-6">
                                                                <strong>Código:</strong>
                                                                <p><?= $produto['codigo'] ?></p>
                                                            </div>
                                                            <div class="col-6">
                                                                <strong>Quantidade:</strong>
                                                                <p class="text-right quantidade-atual"><?= $produto['quantidade'] ?></p>
                                                                <?php if ($method == "details"): ?>
                                                                    <input type="hidden" name="produtos[<?= $index ?>][quantidade_original]" value="<?= $produto['quantidade'] ?>">
                                                                <?php endif ?>
                                                            </div>
                                                        </div>
                                                        <div class="row">
                                                            <div class="col-12">
                                                                <strong>Descrição:</strong>
                                                                <p><?= $produto['descricao'] ?></p>
                                                            </div>
                                                        </div>
                                                        <div class="row">
                                                            <div class="col-6">
                                                                <strong>Qtd. Separada:</strong>
                                                                <p class="text-right quantidade-separada-display">0</p>
                                                            </div>
                                                            <div class="col-6">
                                                                <strong>Qtd. Não Separada:</strong>
                                                                <p class="text-right quantidade-nao-separada-display"><?= $produto['quantidade'] ?></p>
                                                            </div>
                                                        </div>
                                                        <div class="row">
                                                            <div class="col-12 text-center">
                                                                <?php if ($method == "details"): ?>
                                                                    <button type="button" class="btn btn-warning btn-sm btn-alterar-quantidade mt-2 w-100"
                                                                        data-codigo="<?= $produto['codigo'] ?>"
                                                                        data-descricao="<?= $produto['descricao'] ?>"
                                                                        data-quantidade="<?= $produto['quantidade'] ?>"
                                                                        data-produto-id="<?= $produto['produto_id'] ?? $produto['codigo'] ?>"
                                                                        data-index="<?= $index ?>">
                                                                        <i class="fas fa-edit"></i> Separar
                                                                    </button>
                                                                    <button type="button" class="btn btn-info btn-sm btn-liberar-separacao mt-2 w-100"
                                                                        data-codigo="<?= $produto['codigo'] ?>"
                                                                        data-descricao="<?= $produto['descricao'] ?>"
                                                                        data-quantidade="<?= $produto['quantidade'] ?>"
                                                                        data-produto-id="<?= $produto['produto_id'] ?? $produto['codigo'] ?>"
                                                                        data-index="<?= $index ?>">
                                                                        <i class="fas fa-check-circle"></i> Liberar
                                                                    </button>
                                                                <?php endif ?>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            <?php endforeach ?>
                                        <?php else: ?>
                                            <p class="text-center">Nenhum produto encontrado</p>
                                        <?php endif ?>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Card Fotos -->
                    <div class="row">
                        <div class="col-12">
                            <div class="card card-warning shadow-sm">
                                <div class="card-header d-flex justify-content-between align-items-center">
                                    <h3 class="card-title font-weight-bold mb-0">
                                        <i class="fas fa-camera mr-1"></i> Fotos da Expedição e Separação
                                    </h3>
                                    <?php if ($method == "details"): ?>
                                        <button type="button" class="btn btn-success btn-sm ml-auto font-weight-bold" id="btn-adicionar-fotos">
                                            <i class="fas fa-plus mr-1"></i> Adicionar Fotos
                                        </button>
                                    <?php endif ?>
                                </div>
                                <div class="card-body">
                                    <div class="alert alert-info py-2 px-3 small mb-3">
                                        <i class="fas fa-info-circle mr-1"></i>
                                        As fotos registradas na conferência/separação deste pedido são carregadas automaticamente abaixo para consulta e auditoria. Novas fotos da expedição podem ser adicionadas e salvas a qualquer momento.
                                    </div>

                                    <!-- Área de upload -->
                                    <div class="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer"
                                        id="drop-area"
                                        style="border: 2px dashed var(--tn-borda-forte); border-radius: var(--tn-raio); padding: 2rem; text-align: center; cursor: pointer;">
                                        <i class="fas fa-camera fa-3x text-muted mb-3"></i>
                                        <h5 class="text-muted font-weight-bold">Adicionar Fotos da Expedição</h5>
                                        <p class="text-muted small mb-0">
                                            Clique aqui, use o botão "Adicionar Fotos" ou arraste as fotos para esta área
                                        </p>
                                    </div>

                                    <!-- Container para preview das fotos -->
                                    <div class="row mt-3" id="fotos-preview"></div>

                                    <!-- Input file hidden -->
                                    <input type="file" id="input-fotos" multiple accept="image/*" style="display: none;">
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Card Histórico de Ações -->
                    <div class="row">
                        <div class="col-12">
                            <div class="card card-dark">
                                <div class="card-header">
                                    <h3 class="card-title">Histórico de Ações</h3>
                                </div>
                                <div class="card-body">
                                    <div id="historico-timeline" class="timeline">
                                        <div class="text-center p-3">Carregando histórico...</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="row">
                        <div class="col-12">
                            <div class="card-footer">
                                <?php if ($method == "create" || $method == "edit"): ?>
                                    <button type="submit" class="btn btn-primary btnSave">Salvar</button>
                                <?php endif ?>
                                <button type="button" id="btn-salvar-batch" class="btn btn-primary">Salvar Alterações</button>
                                <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
                            </div>
                        </div>
                    </div>

                    <?php if ($method == "create" || $method == "edit"): ?>
                    </form>
                <?php endif ?>
            </div>
        </div>
    </div>
    <!-- /.container-fluid -->
</div>
<!-- Visualizador de Fotos em Tamanho Original -->
<div class="img-viewer-overlay" id="imgViewer">
    <div class="img-viewer-container">
        <span class="img-viewer-close" id="closeViewer">&times;</span>
        <img src="" alt="Foto em tamanho original" id="imgFull">
    </div>
</div>

<!-- /.container -->

<!-- Modal para alterar quantidade -->
<div class="modal fade" id="modalQuantidade" tabindex="-1" role="dialog" aria-labelledby="modalQuantidadeLabel" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modalQuantidadeLabel">Separar Produto</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <form id="formQuantidade">
                    <input type="hidden" id="produtoIndex" name="produto_index">
                    <input type="hidden" id="produtoCodigo" name="produto_codigo">
                    <input type="hidden" id="produtoId" name="produto_id">
                    <input type="hidden" id="quantidadeMaxima" name="quantidade_maxima">
                    <input type="hidden" id="expedicaoId" name="expedicao_id" value="<?= $id ?? '' ?>">

                    <div class="form-group">
                        <label for="produtoDescricao">Produto:</label>
                        <input type="text" class="form-control" id="produtoDescricao" readonly>
                    </div>
                    <div class="form-group">
                        <label for="quantidadeAtual">Quantidade Disponível:</label>
                        <input type="text" class="form-control text-right" id="quantidadeAtual" readonly>
                    </div>
                    <div class="form-group">
                        <label for="quantidadeJaSeparada">Quantidade Já Separada:</label>
                        <input type="text" class="form-control text-right" id="quantidadeJaSeparada" readonly>
                    </div>
                    <div class="form-group">
                        <label for="quantidadeSeparar">Quantidade a Separar <span class="text-danger">*</span></label>
                        <input type="number" class="form-control text-right" id="quantidadeSeparar" name="quantidade_separar" min="0" required>
                        <small class="form-text text-muted" id="quantidadeInfo">A quantidade a separar não pode ser maior que a quantidade disponível.</small>
                    </div>
                    <div class="form-group">
                        <label for="quantidadeRestante">Quantidade Restante:</label>
                        <input type="text" class="form-control text-right" id="quantidadeRestante" readonly>
                    </div>
                </form>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btn-confirmar-quantidade">Confirmar Separação</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>

<?= $this->section('scripts') ?>
<script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
<script type="module" src="<?= base_url('dist/js/general/expedition/details.js') ?>"></script>
<?= $this->endSection() ?>