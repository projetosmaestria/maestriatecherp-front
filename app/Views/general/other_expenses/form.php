<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova despesa', 'edit' => 'Editar despesa', 'view' => 'Despesa'][$method] ?? 'Despesa';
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
        <form id="form-outra-despesa" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Despesa</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="50" autocomplete="off" placeholder="Ex.: Taxa Siscomex" <?= $bloqueio ?>>
                                <div class="ajuda">Até 50 caracteres. Não pode repetir a de outra despesa.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-6 col-lg-3">
                                <div class="form-group">
                                    <label for="situacao">Situação</label>
                                    <select id="situacao" name="situacao" class="form-control" data-segmentos <?= $bloqueio ?>>
                                        <option value="A">Ativa</option>
                                        <option value="I">Inativa</option>
                                    </select>
                                    <div class="ajuda">A inativa não é oferecida ao compor as outras despesas de um faturamento novo.</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                    <div class="row">
                        <div class="col-12">
                            <div class="form-group">
                                <label class="obrigatorio" id="rotulo_tipo">Tipo de despesa</label>
                                <div class="row" role="radiogroup" aria-labelledby="rotulo_tipo">
                                    <div class="col-12 col-md-4">
                                        <div class="custom-control custom-radio mb-2">
                                            <input type="radio" class="custom-control-input" id="tipo_a" name="tipo" value="A" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="tipo_a">Aduaneira</label>
                                            <div class="ajuda">Despesa aduaneira da importação (Siscomex, AFRMM, desembaraço...): repartida entre os itens da nota e informada como despesa aduaneira no XML.</div>
                                        </div>
                                    </div>
                                    <div class="col-12 col-md-4">
                                        <div class="custom-control custom-radio mb-2">
                                            <input type="radio" class="custom-control-input" id="tipo_i" name="tipo" value="I" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="tipo_i">IOF</label>
                                            <div class="ajuda">IOF da importação: vai para o IOF da nota.</div>
                                        </div>
                                    </div>
                                    <div class="col-12 col-md-4">
                                        <div class="custom-control custom-radio mb-2">
                                            <input type="radio" class="custom-control-input" id="tipo_o" name="tipo" value="O" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="tipo_o">Outra</label>
                                            <div class="ajuda">Qualquer outra despesa (PIS, COFINS, seguro, taxas...): só soma no total de outras despesas.</div>
                                        </div>
                                    </div>
                                </div>
                                <div class="campo-alerta d-none" id="alerta_tipo">Escolha o tipo da despesa.</div>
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
                    <a href="<?= base_url('general/other_expenses') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('353.03') ?> href="<?= base_url('general/other_expenses/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/other_expenses') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
