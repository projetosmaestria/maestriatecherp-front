<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'readonly' : '';
$titulo = ['create' => 'Nova especialidade', 'edit' => 'Editar especialidade', 'view' => 'Especialidade'][$method] ?? 'Especialidade';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-especialidade" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="50" autocomplete="off" <?= $bloqueio ?>
                                    placeholder="Ex.: Medicina">
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">A área principal, até 50 caracteres.</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="especificacao" class="obrigatorio">Especificação</label>
                                <input type="text" class="form-control" id="especificacao" name="especificacao" maxlength="50" autocomplete="off" <?= $bloqueio ?>
                                    placeholder="Ex.: Cardiologia">
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">O detalhe dentro da área, até 50 caracteres.</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-12">
                            <?php if (!$leitura): ?>
                                <p class="ajuda mt-0">Não pode repetir a descrição com a mesma especificação de outra especialidade (maiúsculas e minúsculas contam como iguais).</p>
                            <?php endif ?>
                            <div class="campo-alerta d-none" id="alerta_repetida"></div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Clientes com a especialidade</label>
                                    <div class="form-control-plaintext" id="qtd_clientes">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Produtos com a especialidade</label>
                                    <div class="form-control-plaintext" id="qtd_produtos">—</div>
                                </div>
                            </div>
                        <?php endif ?>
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
                    <a href="<?= base_url('editora/specialties') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('423.03') ?> href="<?= base_url('editora/specialties/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('editora/specialties') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
