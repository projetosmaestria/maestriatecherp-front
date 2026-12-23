<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$listagem = base_url('accounting/sped_contributions_entries');
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $method == 'create' ? 'Novo lançamento' : 'Lançamento' ?> do PIS/COFINS <small class="text-muted" id="titulo_lancamento"></small></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <?php /* Os campos de cada tipo são montados por sped_contributions_entries/form/campos.js */ ?>
        <form id="form-lancamento-pc" novalidate onsubmit="return false" data-modo="<?= esc($method) ?>">
            <input type="hidden" id="id" value="<?= esc($id) ?>">
            <div id="cartoes_lancamento" aria-live="polite">
                <div class="card"><div class="card-body text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>
            </div>

            <?php if ($method != 'create'): ?>
            <div class="secoes-recolhiveis">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= $listagem ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a href="<?= $listagem . '/edit/' . esc($id, 'url') ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= $listagem ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary" disabled><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
