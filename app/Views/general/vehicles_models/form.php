<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo modelo de veículo', 'edit' => 'Editar modelo de veículo', 'view' => 'Modelo de veículo'][$method] ?? 'Modelo de veículo';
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
        <form id="form-modelo" novalidate onsubmit="return false" data-marca-inicial="<?= esc($marca_inicial ?? '', 'attr') ?>">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-5">
                            <div class="form-group">
                                <label for="marca_texto" class="obrigatorio">Marca</label>
                                <input type="hidden" id="marca_id" name="marca_id">
                                <div class="input-group">
                                    <input type="text" class="form-control" id="marca_texto" readonly placeholder="Selecione a marca" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_marca" title="Buscar marca"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-md-5">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control text-uppercase" id="descricao" name="descricao" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Até 50 caracteres; não pode repetir na mesma marca.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-2">
                                <div class="form-group">
                                    <label>Veículos</label>
                                    <div class="form-control-plaintext" id="uso_modelo">—</div>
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
                    <a href="<?= base_url('general/vehicles_models') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <?php if ($permissoes['pode_alterar']): ?>
                        <a href="<?= base_url('general/vehicles_models/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                    <?php endif ?>
                <?php else: ?>
                    <a href="<?= base_url('general/vehicles_models') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
