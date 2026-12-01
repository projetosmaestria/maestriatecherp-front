<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo modelo de produto', 'edit' => 'Alterar modelo de produto', 'view' => 'Modelo de produto'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_modelo"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>"
    <?= bloqueio_permissao('009.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('009.03', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Modelo de produto</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control text-uppercase" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Sai na impressão de orçamentos e etiquetas. Não se repete.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="ativo">Situação</label>
                                <select id="ativo" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="S" selected>Ativo</option>
                                    <option value="N">Inativo</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group"><label>Cadastro</label><input type="text" id="cadastro" class="form-control" disabled></div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso nos produtos</h2></div>
                    <div class="card-body" id="uso_modelo"><p class="text-muted mb-0">Carregando…</p></div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/product_models') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_modelo"></div>
                    </div>
                    <a <?= bloqueio_permissao('009.03') ?> href="<?= base_url('general/product_models/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/product_models' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
