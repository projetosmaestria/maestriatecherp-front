<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .border-dashed {
        border-style: dashed !important;
    }

    .border-primary {
        border-color: #007bff !important;
        background-color: #f8f9fa;
    }

    #drop-area {
        transition: all 0.3s ease;
    }

    #drop-area:hover {
        border-color: #007bff;
        background-color: #f8f9fa;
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
        background-color: #f8f9fa;
        /* Fundo para áreas vazias */
        border-radius: 4px;
    }

    /* Para manter a proporção e centralizar */
    .foto-preview-card .card-img-top {
        object-fit: contain !important;
        object-position: center;
    }
</style>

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
    <div class="container-fluid">
        <?php if ($method == "create" || $method == "edit"): ?>
            <form method="post" enctype="multipart/form-data">
            <?php endif ?>
            <?php if ($method == "details" || $method == "edit"): ?>
                <input type="hidden" name="id" id="id" value="<?= $id ?>">
            <?php endif ?>

            <!-- Card Dados Gerais -->
            <div class="col-md-12">
                <div class="card card-info">
                    <div class="card-header">
                        <h3 class="card-title">Dados Gerais</h3>
                    </div>
                    <div class="card-body">
                        <div class="form-group">
                            <label for="cliente">Cliente <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cliente" name="cliente" value="<?= isset($cliente) ? $cliente : '' ?>" required <?= ($method == "details") ? 'disabled' : '' ?>>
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
                            <label for="observacoes">Observações</label>
                            <textarea class="form-control" id="observacoes" name="observacoes" rows="3" <?= ($method == "details") ? 'disabled' : '' ?>><?= isset($observacoes) ? $observacoes : '' ?></textarea>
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
                                            <th>Quantidade</th>
                                            <th>Valor Total</th>
                                            <!-- <th>Ação</th> -->
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <?php if (isset($produtos) && is_array($produtos) && count($produtos) > 0): ?>
                                            <?php foreach ($produtos as $index => $produto): ?>
                                                <tr>
                                                    <td><?= $produto['codigo'] ?></td>
                                                    <td><?= $produto['descricao'] ?></td>
                                                    <td>
                                                        <span class="quantidade-atual"><?= $produto['quantidade'] ?></span>
                                                        <?php if ($method == "details"): ?>
                                                            <input type="hidden" name="produtos[<?= $index ?>][quantidade_original]" value="<?= $produto['quantidade'] ?>">
                                                        <?php endif ?>
                                                    </td>
                                                    <td>R$ <?= number_format($produto['valor'], 2, ',', '.') ?></td>
                                                    <!-- <td>
                                                        <?php if ($method == "details"): ?>
                                                            <button type="button" class="btn btn-warning btn-sm btn-alterar-quantidade" 
                                                                    data-codigo="<?= $produto['codigo'] ?>" 
                                                                    data-descricao="<?= $produto['descricao'] ?>" 
                                                                    data-quantidade="<?= $produto['quantidade'] ?>" 
                                                                    data-index="<?= $index ?>">
                                                                <i class="fas fa-edit"></i> Alterar
                                                            </button>
                                                        <?php endif ?>
                                                    </td> -->
                                                </tr>
                                            <?php endforeach ?>
                                        <?php else: ?>
                                            <tr>
                                                <td colspan="5" class="text-center">Nenhum produto encontrado</td>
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
                                                        <p class="quantidade-atual"><?= $produto['quantidade'] ?></p>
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
                                                        <strong>Valor:</strong>
                                                        <p>R$ <?= number_format($produto['valor'], 2, ',', '.') ?></p>
                                                    </div>
                                                    <!-- <div class="col-6">
                                                        <?php if ($method == "details"): ?>
                                                            <button type="button" class="btn btn-warning btn-sm btn-alterar-quantidade mt-2" 
                                                                    data-codigo="<?= $produto['codigo'] ?>" 
                                                                    data-descricao="<?= $produto['descricao'] ?>" 
                                                                    data-quantidade="<?= $produto['quantidade'] ?>" 
                                                                    data-index="<?= $index ?>">
                                                                <i class="fas fa-edit"></i> Alterar
                                                            </button>
                                                        <?php endif ?>
                                                    </div> -->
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
                    <div class="card card-warning">
                        <div class="card-header">
                            <h3 class="card-title">Fotos</h3>
                            <?php if ($method == "details"): ?>
                                <button type="button" class="btn btn-success btn-sm float-right" id="btn-adicionar-fotos">
                                    <i class="fas fa-plus"></i> Adicionar Fotos
                                </button>
                            <?php endif ?>
                        </div>
                        <div class="card-body">
                            <!-- Área de upload -->
                            <div class="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer"
                                id="drop-area"
                                style="border: 2px dashed #dee2e6; border-radius: 8px; padding: 2rem; text-align: center; cursor: pointer;">
                                <i class="fas fa-camera fa-3x text-muted mb-3"></i>
                                <h5 class="text-muted">Adicionar Fotos</h5>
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

            <div class="row">
                <div class="col-12">
                    <div class="card-footer">
                        <?php if ($method == "create" || $method == "edit"): ?>
                            <button type="submit" class="btn btn-primary btnSave">Salvar</button>
                        <?php endif ?>
                        <!-- <?php if ($method == "details"): ?>
                            <button type="button" class="btn btn-primary" id="btn-salvar-alteracoes">Salvar Alterações</button>
                        <?php endif ?> -->
                        <a href="javascript:window.history.go(-1);" class="btn btn-primary">Salvar Alterações</a>
                        <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
                    </div>
                </div>
            </div>

            <?php if ($method == "create" || $method == "edit"): ?>
            </form>
        <?php endif ?>
    </div>
    <!-- /.container-fluid -->
</div>
<!-- /.container -->

<!-- Modal para alterar quantidade -->
<div class="modal fade" id="modalQuantidade" tabindex="-1" role="dialog" aria-labelledby="modalQuantidadeLabel" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modalQuantidadeLabel">Alterar Quantidade</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <form id="formQuantidade">
                    <input type="hidden" id="produtoIndex" name="produto_index">
                    <input type="hidden" id="produtoCodigo" name="produto_codigo">
                    <input type="hidden" id="quantidadeMaxima" name="quantidade_maxima">

                    <div class="form-group">
                        <label for="produtoDescricao">Produto:</label>
                        <input type="text" class="form-control" id="produtoDescricao" readonly>
                    </div>
                    <div class="form-group">
                        <label for="quantidadeAtual">Quantidade Atual:</label>
                        <input type="text" class="form-control" id="quantidadeAtual" readonly>
                    </div>
                    <div class="form-group">
                        <label for="novaQuantidade">Nova Quantidade <span class="text-danger">*</span></label>
                        <input type="number" class="form-control" id="novaQuantidade" name="nova_quantidade" min="1" required>
                        <small class="form-text text-muted">A quantidade deve ser menor ou igual à quantidade atual.</small>
                    </div>
                </form>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btn-confirmar-quantidade">Confirmar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>

<?= $this->section('scripts') ?>
<script>
    $(document).ready(function() {

        // Modal para alterar quantidade
        $('.btn-alterar-quantidade').click(function() {
            var codigo = $(this).data('codigo');
            var descricao = $(this).data('descricao');
            var quantidade = $(this).data('quantidade');
            var index = $(this).data('index');

            $('#produtoCodigo').val(codigo);
            $('#produtoDescricao').val(descricao);
            $('#quantidadeAtual').val(quantidade);
            $('#quantidadeMaxima').val(quantidade);
            $('#produtoIndex').val(index);
            $('#novaQuantidade').val(quantidade);
            $('#novaQuantidade').attr('max', quantidade);

            $('#modalQuantidade').modal('show');
        });

        // Validação da nova quantidade
        $('#novaQuantidade').on('input', function() {
            var maxQuantidade = parseInt($('#quantidadeMaxima').val());
            var novaQuantidade = parseInt($(this).val());

            if (novaQuantidade > maxQuantidade) {
                $(this).val(maxQuantidade);
                alert('A quantidade não pode ser maior que ' + maxQuantidade);
            }
        });

        // Confirmação da alteração de quantidade
        $('#btn-confirmar-quantidade').click(function() {
            var novaQuantidade = $('#novaQuantidade').val();
            var index = $('#produtoIndex').val();
            var maxQuantidade = parseInt($('#quantidadeMaxima').val());

            if (!novaQuantidade || novaQuantidade <= 0) {
                alert('Por favor, informe uma quantidade válida.');
                return;
            }

            if (parseInt(novaQuantidade) > maxQuantidade) {
                alert('A quantidade não pode ser maior que ' + maxQuantidade);
                return;
            }

            // Atualiza a quantidade na interface
            $('tr').eq(index + 1).find('.quantidade-atual').text(novaQuantidade);
            $('.card.mb-3').eq(index).find('.quantidade-atual').text(novaQuantidade);

            // Atualiza o valor no hidden field
            $('input[name="produtos[' + index + '][quantidade_original]"]').val(novaQuantidade);

            $('#modalQuantidade').modal('hide');
        });

        // Salvar alterações no modo details
        <?php if ($method == "details"): ?>
            $('#btn-salvar-alteracoes').click(function() {
                var formData = new FormData();
                formData.append('id', $('#id').val());

                // Coletar quantidades alteradas
                var produtosAlterados = [];
                $('input[name^="produtos["]').each(function() {
                    var name = $(this).attr('name');
                    var matches = name.match(/produtos\[(\d+)\]\[quantidade_original\]/);
                    if (matches) {
                        var index = matches[1];
                        var quantidadeOriginal = $(this).val();
                        var quantidadeAtual = $('tr').eq(parseInt(index) + 1).find('.quantidade-atual').text();

                        if (quantidadeOriginal != quantidadeAtual) {
                            produtosAlterados.push({
                                codigo: $('tr').eq(parseInt(index) + 1).find('td:first').text(),
                                quantidade: quantidadeAtual
                            });
                        }
                    }
                });

                formData.append('produtos_alterados', JSON.stringify(produtosAlterados));

            });
        <?php endif ?>
    });
</script>
<?= $this->endSection() ?>