<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova atividade/profissão', 'edit' => 'Editar atividade/profissão', 'view' => 'Atividade/profissão'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Atividade ativa</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Denominação</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="200" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Nome da atividade econômica ou da profissão, como deve aparecer no cadastro de clientes e fornecedores.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="cnae">CNAE</label>
                                <input type="text" class="form-control" id="cnae" name="cnae" maxlength="9" inputmode="numeric" autocomplete="off" placeholder="0000-0/00" <?= $bloqueio ?>>
                                <div class="ajuda">Subclasse do CNAE (7 dígitos). Deixe em branco para profissões sem CNAE.</div>
                                <div class="campo-alerta d-none" id="cnae_alerta"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label>Clientes</label>
                                    <div class="form-control-plaintext" id="uso_clientes">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label>Fornecedores</label>
                                    <div class="form-control-plaintext" id="uso_fornecedores">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label>Regras fiscais</label>
                                    <div class="form-control-plaintext" id="uso_regras">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label>CNAE de empresas</label>
                                    <div class="form-control-plaintext" id="uso_empresas">—</div>
                                </div>
                            </div>
                        </div>
                        <p class="ajuda" id="uso_aviso"></p>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/activities') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('005.03') ?> href="<?= base_url('general/activities/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/activities') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
