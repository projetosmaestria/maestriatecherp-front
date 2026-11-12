<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova cotação de sucata', 'edit' => 'Editar cotação de sucata', 'view' => 'Cotação de sucata'][$method] ?? 'Cotação de sucata';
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
        <form id="form-cotacao" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header">
                    <h2 class="card-title">Cotação</h2>
                    <span id="selo_vigente" class="badge badge-success ml-2 d-none" title="É a cotação que vale hoje: a de data mais recente até hoje">Vigente hoje</span>
                </div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="data" class="obrigatorio">Data</label>
                                <input type="date" class="form-control" id="data" name="data" <?= $bloqueio ?>>
                                <div class="ajuda">Uma cotação por dia. Vale a partir desta data até a próxima cotação.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor da cotação (R$)</label>
                                <input type="text" class="form-control text-right" id="valor" name="valor" inputmode="decimal" maxlength="18" autocomplete="off" placeholder="0,00" <?= $bloqueio ?>>
                                <div class="ajuda">Valor por unidade de sucata (ex.: por kg). Maior que zero.</div>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mb-3">O Controle de Sucata usa a cotação vigente na data e guarda o valor no lançamento: alterar ou excluir uma cotação não muda lançamentos já feitos.</p>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/scrap_quotes') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('717.03') ?> href="<?= base_url('financial/scrap_quotes/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/scrap_quotes') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
