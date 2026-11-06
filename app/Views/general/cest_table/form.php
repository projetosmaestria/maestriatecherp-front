<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo item da tabela CEST', 'edit' => 'Editar item da tabela CEST', 'view' => 'Item da tabela CEST'][$method] ?? 'Item da tabela CEST';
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
        <form id="form-tabela-cest" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">CEST e NCM</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="cest" class="obrigatorio">CEST</label>
                                <input type="text" class="form-control" id="cest" name="cest" maxlength="9" inputmode="numeric" placeholder="01.001.00" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda" id="ajuda_cest">7 dígitos. O mesmo CEST pode ter várias NCM, uma por item.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="ncm">NCM</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="ncm" name="ncm" maxlength="10" inputmode="numeric" placeholder="38151210" autocomplete="off" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_ncm" title="Buscar nas classificações fiscais"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">De 2 a 8 dígitos. A NCM parcial (ex.: 3917) vale para as NCM que começam com ela.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-5">
                            <div class="form-group">
                                <label>Classificação fiscal</label>
                                <div class="form-control-plaintext text-muted" id="classificacao">—</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <textarea class="form-control" id="descricao" name="descricao" rows="3" maxlength="512" <?= $bloqueio ?>></textarea>
                            </div>
                        </div>
                    </div>
                    <?php if ($method != 'create'): ?>
                        <div class="row">
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label>Produtos com este CEST</label>
                                    <div class="form-control-plaintext" id="produtos">—</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-9">
                                <div class="form-group">
                                    <label>Outras NCM deste CEST</label>
                                    <div class="form-control-plaintext small" id="outras_ncm">—</div>
                                </div>
                            </div>
                        </div>
                        <div class="alert alert-light border small d-none" id="aviso_repetido" role="note"></div>
                    <?php endif ?>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/cest_table') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('473.03') ?> href="<?= base_url('general/cest_table/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/cest_table') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
