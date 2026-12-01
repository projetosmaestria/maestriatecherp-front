<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo setor de endereçamento', 'edit' => 'Editar setor de endereçamento', 'view' => 'Setor de endereçamento'][$method] ?? 'Setor de endereçamento';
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

<div class="content tela" <?= bloqueio_permissao('1039.01', 'data-aviso-enderecos') ?> <?= bloqueio_permissao('1040.01', 'data-aviso-abrir_area') ?>>
    <div class="container-fluid">
        <form id="form-setor" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="100" autocomplete="off" placeholder="Ex.: Rua A" <?= $bloqueio ?>>
                                <div class="ajuda">Não pode repetir na mesma área.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="area_id" class="obrigatorio">Área</label>
                                <select class="form-control" id="area_id" name="area_id" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                                <div class="ajuda" id="ajuda_area">A empresa e o setor de estoque vêm da área.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="setor_estoque_nome">Setor de estoque</label>
                                <input type="text" class="form-control" id="setor_estoque_nome" readonly tabindex="-1">
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="empresa_nome">Empresa</label>
                                <input type="text" class="form-control" id="empresa_nome" readonly tabindex="-1">
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="ativo">Setor ativo</label>
                                </div>
                                <div class="ajuda">Setor inativo não pode receber novos endereços. Inativar não inativa os endereços que ele já tem.</div>
                            </div>
                        </div>
                    </div>
                    <?php if ($method != 'create'): ?>
                        <p class="mb-2" id="uso_setor"></p>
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
                    <a href="<?= base_url('purchase/addressing_sector') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1041.03') ?> href="<?= base_url('purchase/addressing_sector/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('purchase/addressing_sector') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
