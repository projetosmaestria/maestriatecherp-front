<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
    .bloco-card {
        border: 1px solid #e9ecef;
        border-radius: 8px;
        margin-bottom: 15px;
    }
    .bloco-card .card-header {
        background-color: #f8f9fa;
        padding: 10px 15px;
        display: flex;
        align-items: center;
        justify-content: space-between;
    }
    .bloco-ordem-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 26px;
        border-radius: 50%;
        background-color: #516480;
        color: #fff;
        font-weight: 600;
        font-size: 0.8rem;
        margin-right: 10px;
    }
    .bloco-acoes button {
        margin-left: 4px;
    }
    .formula-ref-row {
        display: flex;
        gap: 8px;
        align-items: center;
        margin-bottom: 8px;
    }
    .formula-ref-row .form-control {
        flex: 1;
    }
    .bloco-tipo-contas, .bloco-tipo-variavel, .bloco-tipo-formula {
        display: none;
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Modelo de DRE</h1>
            </div>
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">DRE Gerencial</li>
                    <li class="breadcrumb-item active">Modelos</li>
                </ol>
            </div>
        </div>
    </div>
</div>

<div class="content">
    <div class="container-fluid">
        <div class="row">
            <div class="col-12">
                <div class="card">
                    <?php if($method == "create" || $method == "edit"): ?>
                        <form method="post" id="formDreModelo">
                    <?php endif ?>
                    <?php if($method == "view" || $method == "edit"): ?>
                        <input type="hidden" name="id" id="id" value="<?= $id ?>">
                    <?php endif ?>
                    <div class="card-body">
                        <div class="form-group">
                            <input type="checkbox" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                        <div class="row">
                            <div class="col-sm-6">
                                <div class="form-group">
                                    <label for="nome">Nome do Modelo:</label>
                                    <input type="text" class="form-control" id="nome" name="nome" placeholder="ex: DRE Gerencial Padrão" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <div class="form-group">
                                    <label for="descricao">Descrição:</label>
                                    <input type="text" class="form-control" id="descricao" name="descricao" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                            </div>
                        </div>

                        <hr>

                        <div class="d-flex align-items-center justify-content-between mb-3">
                            <h5 class="m-0">Blocos do DRE</h5>
                            <?php if($method != "view"): ?>
                                <button type="button" id="btnAdicionarBloco" class="btn btn-default">
                                    <i class="fas fa-plus"></i> Adicionar Bloco
                                </button>
                            <?php endif ?>
                        </div>

                        <p class="text-muted small">
                            Monte o DRE combinando blocos como Faturamento, Receita Líquida, Lucro Bruto e Lucro Operacional.
                            Cada bloco pode somar contas do Plano Financeiro, usar uma Variável cadastrada, ou calcular uma fórmula a partir de outros blocos já criados.
                        </p>

                        <div id="blocos-container"></div>

                        <div id="blocos-vazio" class="text-center text-muted py-4" style="display:none;">
                            Nenhum bloco adicionado. Clique em "Adicionar Bloco" para começar a montar o DRE.
                        </div>
                    </div>
                    <div class="card-footer">
                        <?php if($method == "create" || $method == "edit"): ?>
                            <button type="submit" class="btn btn-primary btnSave">Salvar</button>
                        <?php endif ?>
                        <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
                    </div>
                    <?php if($method == "create" || $method == "edit"): ?>
                        </form>
                    <?php endif ?>
                </div>
                <!-- /.card -->
            </div>
        </div>
    </div>
</div>

<script id="template-bloco-card" type="text/template">
    <div class="card bloco-card" data-block-key="__KEY__">
        <div class="card-header">
            <div class="d-flex align-items-center flex-grow-1">
                <span class="bloco-ordem-badge">__ORDEM__</span>
                <input type="text" class="form-control bloco-nome" placeholder="Nome do bloco (ex: Faturamento Bruto)" style="max-width: 320px;" __DISABLED__>
            </div>
            <div class="bloco-acoes">
                <button type="button" class="btn btn-sm btn-outline-secondary btn-mover-up" title="Mover para cima" __DISABLED__><i class="fas fa-arrow-up"></i></button>
                <button type="button" class="btn btn-sm btn-outline-secondary btn-mover-down" title="Mover para baixo" __DISABLED__><i class="fas fa-arrow-down"></i></button>
                <button type="button" class="btn btn-sm btn-outline-danger btn-remover-bloco" title="Remover bloco" __DISABLED__><i class="fas fa-trash"></i></button>
            </div>
        </div>
        <div class="card-body">
            <div class="row">
                <div class="col-sm-4">
                    <div class="form-group">
                        <label>Tipo do Bloco</label>
                        <select class="form-control bloco-tipo" __DISABLED__>
                            <option value="contas">Contas do Plano Financeiro</option>
                            <option value="variavel">Variável</option>
                            <option value="formula">Fórmula (outros blocos)</option>
                        </select>
                    </div>
                </div>
                <div class="col-sm-4">
                    <div class="form-group">
                        <label>Sinal na Apuração</label>
                        <select class="form-control bloco-sinal" __DISABLED__>
                            <option value="+">+ Soma</option>
                            <option value="-">- Subtrai</option>
                        </select>
                    </div>
                </div>
                <div class="col-sm-4">
                    <div class="form-group">
                        <label>&nbsp;</label>
                        <div class="form-check mt-2">
                            <input type="checkbox" class="form-check-input bloco-destaque" __DISABLED__>
                            <label class="form-check-label">Exibir como subtotal/destaque</label>
                        </div>
                    </div>
                </div>
            </div>

            <div class="bloco-tipo-contas">
                <div class="form-group">
                    <label>Contas do Plano Financeiro</label>
                    <select class="form-control select2-contas" multiple style="width: 100%;" __DISABLED__></select>
                    <small class="text-muted">As contas filhas (subcontas) do código selecionado entram automaticamente na soma.</small>
                </div>
            </div>

            <div class="bloco-tipo-variavel">
                <div class="form-group">
                    <label>Variável</label>
                    <select class="form-control bloco-variavel" __DISABLED__></select>
                </div>
            </div>

            <div class="bloco-tipo-formula">
                <label>Combinação de Blocos</label>
                <div class="formula-refs"></div>
                <button type="button" class="btn btn-sm btn-outline-secondary btn-add-formula-ref" __DISABLED__>
                    <i class="fas fa-plus"></i> Adicionar referência
                </button>
            </div>
        </div>
    </div>
</script>

<script id="template-formula-ref" type="text/template">
    <div class="formula-ref-row">
        <select class="form-control formula-ref-operador" __DISABLED__>
            <option value="+">+</option>
            <option value="-">-</option>
        </select>
        <select class="form-control formula-ref-bloco" __DISABLED__></select>
        <button type="button" class="btn btn-sm btn-outline-danger btn-remover-formula-ref" __DISABLED__><i class="fas fa-times"></i></button>
    </div>
</script>

<?= $this->endSection() ?>
