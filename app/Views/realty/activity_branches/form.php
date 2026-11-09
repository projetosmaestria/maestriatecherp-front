<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'readonly' : '';
$titulo = ['create' => 'Novo ramo de atividade', 'edit' => 'Editar ramo de atividade', 'view' => 'Ramo de atividade'][$method] ?? 'Ramo de atividade';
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
        <form id="form-ramo" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="200" autocomplete="off" <?= $bloqueio ?>
                                    placeholder="Ex.: Comércio de alimentos e bebidas">
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Até 200 caracteres. Não pode repetir a descrição de outro ramo (maiúsculas e minúsculas contam como iguais).</div>
                                <?php endif ?>
                                <div class="campo-alerta d-none" id="alerta_repetido"></div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Clientes com o ramo</label>
                                    <div class="form-control-plaintext" id="qtd_clientes">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Data de cadastro</label>
                                    <div class="form-control-plaintext" id="data_cadastro">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Última alteração</label>
                                    <div class="form-control-plaintext" id="data_alteracao">—</div>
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
                    <a href="<?= base_url('realty/activity_branches') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('446.03') ?> href="<?= base_url('realty/activity_branches/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/activity_branches') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
