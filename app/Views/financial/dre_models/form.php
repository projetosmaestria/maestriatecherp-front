<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo modelo de DRE', 'edit' => 'Editar modelo de DRE', 'view' => 'Modelo de DRE'][$method] ?? 'Modelo de DRE';
?>

<style>
    .bloco-card {
        border: 1px solid var(--tn-borda, #e3e8ee);
        border-radius: var(--tn-raio, 12px);
        margin-bottom: 14px;
        box-shadow: var(--tn-sombra);
        background: var(--tn-cartao, #fff);
    }
    .bloco-card .card-header {
        background-color: transparent;
        border-bottom: 1px solid var(--tn-borda-suave, #eef1f4);
        padding: 10px 16px;
        flex-wrap: wrap;
        gap: 8px;
        display: flex;
        align-items: center;
        justify-content: space-between;
    }
    .bloco-ordem-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background-color: var(--tn-principal, #375265);
        color: #ffffff;
        font-weight: 600;
        font-size: 13px;
        margin-right: 12px;
        flex-shrink: 0;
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
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <small class="text-muted">Defina a estrutura contábil, blocos e fórmulas de cálculo do resultado</small>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Cadastro ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form method="post" id="formDreModelo" novalidate>
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Dados do Modelo -->
            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Identificação do Modelo</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?php if ($method == 'view' || $method == 'edit'): ?>
                            <div class="col-12 col-md-3 col-xl-2">
                                <div class="form-group">
                                    <label for="codigo">Código</label>
                                    <input type="text" class="form-control" id="codigo" value="<?= esc($id) ?>" readonly disabled>
                                </div>
                            </div>
                        <?php endif ?>

                        <div class="col-12 <?= ($method == 'view' || $method == 'edit') ? 'col-md-5 col-xl-5' : 'col-md-6 col-xl-6' ?>">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome do Modelo</label>
                                <input type="text" class="form-control" id="nome" name="nome" placeholder="Ex: DRE Gerencial Padrão" value="" required <?= $bloqueio ?>>
                            </div>
                        </div>

                        <div class="col-12 <?= ($method == 'view' || $method == 'edit') ? 'col-md-4 col-xl-5' : 'col-md-6 col-xl-6' ?>">
                            <div class="form-group">
                                <label for="descricao">Descrição / Finalidade</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" placeholder="Descrição opcional para identificar o uso deste modelo" value="" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Blocos do DRE -->
            <div class="card mb-3">
                <div class="card-header d-flex align-items-center justify-content-between">
                    <div>
                        <h2 class="card-title m-0">Estrutura e Blocos do DRE</h2>
                    </div>
                    <?php if (!$leitura): ?>
                        <button type="button" id="btnAdicionarBloco" class="btn btn-sm btn-primary">
                            <i class="fas fa-plus mr-1"></i> Adicionar Bloco
                        </button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <p class="text-muted small mb-3">
                        <i class="fas fa-info-circle mr-1"></i> Monte o DRE combinando blocos como Faturamento, Receita Líquida, Custos e Lucro Operacional.
                        Cada bloco pode somar contas do Plano Financeiro, usar uma Variável cadastrada (ex: CMV), ou calcular uma fórmula combinando outros blocos.
                    </p>

                    <div id="blocos-container"></div>

                    <div id="blocos-vazio" class="text-center text-muted py-5" style="display:none; background: var(--tn-fundo, #f4f6f8); border-radius: var(--tn-raio, 12px); border: 1px dashed var(--tn-borda-forte, #cfd8e2);">
                        <i class="fas fa-cubes fa-2x mb-2 text-muted"></i>
                        <div>Nenhum bloco adicionado até o momento.</div>
                        <div class="small">Clique em <strong>"Adicionar Bloco"</strong> para começar a montar o DRE.</div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/dre_models') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1005.03') ?> href="<?= base_url('financial/dre_models/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/dre_models') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="submit" class="btn btn-primary btnSave" id="btnSalvar"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<!-- Template do Card de Bloco -->
<script id="template-bloco-card" type="text/template">
    <div class="card bloco-card" data-block-key="__KEY__">
        <div class="card-header">
            <div class="d-flex align-items-center flex-grow-1 mr-2">
                <span class="bloco-ordem-badge">__ORDEM__</span>
                <input type="text" class="form-control bloco-nome font-weight-bold" placeholder="Nome do bloco (ex: Faturamento Bruto)" style="max-width: 380px;" __DISABLED__>
            </div>
            <div class="bloco-acoes">
                <button type="button" class="btn btn-sm btn-light border btn-mover-up" title="Mover para cima" __DISABLED__><i class="fas fa-arrow-up"></i></button>
                <button type="button" class="btn btn-sm btn-light border btn-mover-down" title="Mover para baixo" __DISABLED__><i class="fas fa-arrow-down"></i></button>
                <button type="button" class="btn btn-sm btn-outline-danger btn-remover-bloco" title="Remover bloco" __DISABLED__><i class="fas fa-trash"></i></button>
            </div>
        </div>
        <div class="card-body">
            <div class="row">
                <div class="col-12 col-md-4">
                    <div class="form-group">
                        <label class="obrigatorio">Tipo do Bloco</label>
                        <select class="form-control bloco-tipo" __DISABLED__>
                            <option value="contas">Contas do Plano Financeiro</option>
                            <option value="variavel">Variável do DRE</option>
                            <option value="formula">Fórmula (outros blocos)</option>
                        </select>
                    </div>
                </div>
                <div class="col-12 col-md-4">
                    <div class="form-group">
                        <label class="obrigatorio">Sinal na Apuração</label>
                        <select class="form-control bloco-sinal" __DISABLED__>
                            <option value="+">+ Soma (Entrada / Receita)</option>
                            <option value="-">- Subtrai (Saída / Despesa)</option>
                        </select>
                    </div>
                </div>
                <div class="col-12 col-md-4">
                    <div class="form-group">
                        <label>&nbsp;</label>
                        <div class="custom-control custom-switch mt-2">
                            <input type="checkbox" class="custom-control-input bloco-destaque" id="destaque___KEY__" __DISABLED__>
                            <label class="custom-control-label font-weight-normal" for="destaque___KEY__">Exibir como subtotal/destaque</label>
                        </div>
                    </div>
                </div>
            </div>

            <div class="bloco-tipo-contas">
                <div class="form-group mb-0">
                    <label>Contas do Plano Financeiro</label>
                    <select class="form-control select2-contas" multiple style="width: 100%;" __DISABLED__></select>
                    <div class="ajuda">As contas filhas (subcontas) do código selecionado entram automaticamente na soma.</div>
                </div>
            </div>

            <div class="bloco-tipo-variavel">
                <div class="form-group mb-0">
                    <label>Variável</label>
                    <select class="form-control bloco-variavel" __DISABLED__></select>
                </div>
            </div>

            <div class="bloco-tipo-formula">
                <label>Combinação de Blocos</label>
                <div class="formula-refs"></div>
                <button type="button" class="btn btn-sm btn-outline-secondary btn-add-formula-ref" __DISABLED__>
                    <i class="fas fa-plus mr-1"></i> Adicionar referência
                </button>
            </div>
        </div>
    </div>
</script>

<!-- Template da Linha de Referência da Fórmula -->
<script id="template-formula-ref" type="text/template">
    <div class="formula-ref-row">
        <select class="form-control formula-ref-operador" style="max-width: 90px;" __DISABLED__>
            <option value="+">+ (Soma)</option>
            <option value="-">- (Subtrai)</option>
        </select>
        <select class="form-control formula-ref-bloco" __DISABLED__></select>
        <button type="button" class="btn btn-sm btn-outline-danger btn-remover-formula-ref" title="Remover referência" __DISABLED__><i class="fas fa-times"></i></button>
    </div>
</script>

<?= $this->endSection() ?>
