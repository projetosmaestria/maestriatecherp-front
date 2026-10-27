<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova marca de veículo', 'edit' => 'Editar marca de veículo', 'view' => 'Marca de veículo'][$method] ?? 'Marca de veículo';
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
        <form id="form-marca" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control text-uppercase" id="descricao" name="descricao" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Até 50 caracteres. É gravada em maiúsculas, como no SAX desktop.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Em uso</label>
                                    <div class="form-control-plaintext" id="uso_marca">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <!-- Modelos desta marca -->
                <div class="card">
                    <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                        <h2 class="card-title">Modelos <small class="text-muted ml-1" id="resumo_modelos"></small></h2>
                        <a <?= bloqueio_permissao('008.02') ?> href="<?= base_url('general/vehicles_models/create?marca=' . urlencode($id)) ?>" class="btn btn-sm btn-outline-primary ml-auto">
                            <i class="fas fa-plus mr-1"></i> Novo modelo
                        </a>
                    </div>
                    <div class="card-body">
                        <?php if ($permissoes['pode_ver_modelos']): ?>
                            <p class="ajuda mb-0" id="modelos_status">Carregando...</p>
                            <table class="table grid-padrao mb-0 d-none" id="tabela_modelos">
                                <thead><tr><th>Cód.</th><th>Modelo</th><th>Veículos</th></tr></thead>
                                <tbody></tbody>
                            </table>
                        <?php else: ?>
                            <!-- Sem Consultar (008.01) a lista não é carregada; o link informa a permissão a liberar -->
                            <p class="ajuda mb-0"><a <?= bloqueio_permissao('008.01') ?> href="#">Ver os modelos desta marca</a></p>
                        <?php endif ?>
                    </div>
                </div>
            <?php endif ?>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/vehicles_brands') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('007.03') ?> href="<?= base_url('general/vehicles_brands/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/vehicles_brands') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
