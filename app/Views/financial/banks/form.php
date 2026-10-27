<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo banco', 'edit' => 'Editar banco', 'view' => 'Banco'][$method] ?? 'Banco';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">' . esc($id) . '</small>' : '' ?></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-banco" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-sm-4 col-md-3">
                            <div class="form-group">
                                <label for="codigo" class="obrigatorio">Código</label>
                                <input type="text" class="form-control text-uppercase" id="codigo" name="codigo" maxlength="5" autocomplete="off" placeholder="000-0" <?= $method == 'create' ? '' : 'disabled' ?>>
                                <div class="ajuda">
                                    <?= $method == 'create'
                                        ? 'Código COMPE com dígito, como no SAX desktop (ex.: 001-9, 341-7).'
                                        : 'Não pode ser alterado: está gravado nas contas, fornecedores e cheques.' ?>
                                </div>
                                <div class="campo-alerta d-none" id="codigo_alerta"></div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-8 col-md-6">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome do banco</label>
                                <input type="text" class="form-control text-uppercase" id="nome" name="nome" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Até 100 caracteres. É gravado em maiúsculas, como no SAX desktop.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-3">
                            <div class="form-group">
                                <label>Situação</label>
                                <div class="custom-control custom-switch mt-1">
                                    <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="ativo">Banco ativo</label>
                                </div>
                                <div class="ajuda">Inativo não aparece nas buscas de contas e fornecedores.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/banks') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('114.03') ?> href="<?= base_url('financial/banks/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/banks') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
