<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo detalhamento GNRe', 'edit' => 'Editar detalhamento GNRe', 'view' => 'Detalhamento GNRe'][$method] ?? 'Detalhamento GNRe';
$ufs = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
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
        <form id="form-detalhamento" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Detalhamento da receita</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-4 col-md-2">
                            <div class="form-group">
                                <label for="uf" class="obrigatorio">UF</label>
                                <select class="form-control" id="uf" name="uf" <?= $bloqueio ?>>
                                    <?php foreach ($ufs as $uf): ?>
                                        <option value="<?= $uf ?>" <?= $uf === 'PR' ? 'selected' : '' ?>><?= $uf ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-8 col-md-3">
                            <div class="form-group">
                                <label for="codigo_gnre" class="obrigatorio">Código</label>
                                <input type="text" class="form-control text-uppercase" id="codigo_gnre" name="codigo_gnre" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Código do detalhamento na tabela da UF. Não repete na mesma UF.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-7">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="200" autocomplete="off" <?= $bloqueio ?>>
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
                    <a href="<?= base_url('general/gnre_details') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('711.03') ?> href="<?= base_url('general/gnre_details/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/gnre_details') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
