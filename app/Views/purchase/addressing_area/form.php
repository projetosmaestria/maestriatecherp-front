<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova área de endereçamento', 'edit' => 'Editar área de endereçamento', 'view' => 'Área de endereçamento'][$method] ?? 'Área de endereçamento';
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

<div class="content tela" <?= bloqueio_permissao('1039.01', 'data-aviso-enderecos') ?> <?= bloqueio_permissao('1041.01', 'data-aviso-setores') ?>>
    <div class="container-fluid">
        <form id="form-area" novalidate onsubmit="return false">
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
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="100" autocomplete="off" placeholder="Ex.: Depósito – porta-paletes" <?= $bloqueio ?>>
                                <div class="ajuda">Não pode repetir no mesmo setor de estoque.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="setor_id" class="obrigatorio">Setor de estoque</label>
                                <select class="form-control" id="setor_id" name="setor_id" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                                <div class="ajuda" id="ajuda_setor">O saldo dos produtos nos endereços desta área é o deste setor de estoque.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="empresa_nome">Empresa</label>
                                <input type="text" class="form-control" id="empresa_nome" readonly tabindex="-1">
                                <div class="ajuda">Vem do setor de estoque escolhido; os setores e endereços da área ficam nesta empresa.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Regras</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="exige_qtd_min_max" name="exige_qtd_min_max" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="exige_qtd_min_max">Exigir quantidade mínima e máxima</label>
                                </div>
                                <div class="ajuda">Ao incluir ou alterar um produto num endereço desta área, o mínimo e o máximo passam a ser obrigatórios.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="ativo">Área ativa</label>
                                </div>
                                <div class="ajuda">Área inativa não pode receber novos setores nem endereços. Inativar não inativa os setores e endereços que ela já tem.</div>
                            </div>
                        </div>
                    </div>
                    <?php if ($method != 'create'): ?>
                        <div class="row" id="uso_area">
                            <div class="col-12">
                                <p class="mb-2">
                                    <span id="uso_setores" class="mr-3"></span>
                                    <span id="uso_enderecos"></span>
                                </p>
                            </div>
                        </div>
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
                    <a href="<?= base_url('purchase/addressing_area') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1040.03') ?> href="<?= base_url('purchase/addressing_area/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('purchase/addressing_area') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
