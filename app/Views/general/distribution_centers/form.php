<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo centro de distribuição', 'edit' => 'Editar centro de distribuição', 'view' => 'Centro de distribuição'][$method] ?? 'Centro de distribuição';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="tela-acoes">
                <div class="custom-control custom-switch">
                    <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                    <label class="custom-control-label" for="ativo">Centro ativo</label>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-centro" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control text-uppercase" id="descricao" name="descricao" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Não pode repetir a de outro centro. Inativo, o centro deixa de aparecer para escolha nas integrações.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-lg-4">
                                <div class="form-group">
                                    <label>Data de cadastro</label>
                                    <div class="form-control-plaintext" id="data_cadastro">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Códigos nas integrações</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="precode_id">Código Precode</label>
                                <input type="text" class="form-control" id="precode_id" name="precode_id" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="traycorp_id">Código TrayCorp</label>
                                <input type="text" class="form-control" id="traycorp_id" name="traycorp_id" inputmode="numeric" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Só números.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="intelipost_id">Código Intelipost</label>
                                <input type="text" class="form-control" id="intelipost_id" name="intelipost_id" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <div class="ajuda mb-2">Código do centro de distribuição em cada plataforma. Deixe em branco nas que você não usa.</div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/distribution_centers') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1019.03') ?> href="<?= base_url('general/distribution_centers/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/distribution_centers') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
