<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo item da tabela ANP', 'edit' => 'Editar item da tabela ANP', 'view' => 'Item da tabela ANP'][$method] ?? 'Item da tabela ANP';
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
        <form id="form-tabela-anp" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4 col-lg-3">
                            <div class="form-group">
                                <label for="codigo_anp" class="obrigatorio">Código ANP</label>
                                <input type="text" class="form-control text-right" id="codigo_anp" name="codigo_anp" maxlength="9" inputmode="numeric" placeholder="820101001" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda" id="ajuda_codigo">Código do produto na tabela da ANP (até 9 dígitos), sem repetir.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-8 col-lg-9">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="255" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="indicador_origem_combustivel" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="indicador_origem_combustivel">Indicar a origem do combustível (NF-e/NFC-e)</label>
                                </div>
                                <div class="ajuda">Marcado, a nota informa a origem do combustível dos produtos com este código.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Produtos com este código</label>
                                    <div class="form-control-plaintext" id="produtos">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                    <div class="alert alert-light border small d-none" id="aviso_repetido" role="note"></div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/anp_table') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('472.03') ?> href="<?= base_url('general/anp_table/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/anp_table') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
