<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova unidade de medida', 'edit' => 'Editar unidade de medida', 'view' => 'Unidade de medida'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Unidade ativa</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('009.01', 'data-aviso-produtos') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="sigla" class="obrigatorio">Sigla</label>
                                <input type="text" class="form-control" id="sigla" name="sigla" maxlength="10" autocomplete="off" autocapitalize="characters" <?= $bloqueio ?>>
                                <div class="ajuda">Ex.: UN, KG, M2 (sempre em maiúsculas).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-9">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Diferente da sigla (ex.: sigla KG, descrição Quilograma). Produtos e grades guardam até 50 caracteres dela.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="sigla_unidade_tributaria">Sigla tributária</label>
                                <input type="text" class="form-control" id="sigla_unidade_tributaria" name="sigla_unidade_tributaria" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Unidade da NF-e (uTrib), quando diferente.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-5">
                            <div class="form-group">
                                <label for="descricao_unidade_tributaria">Descrição tributária</label>
                                <input type="text" class="form-control" id="descricao_unidade_tributaria" name="descricao_unidade_tributaria" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="tipo_medida">Tipo de medida (CT-e)</label>
                                <select class="form-control" id="tipo_medida" name="tipo_medida" <?= $bloqueio ?>>
                                    <option value="">Não informado</option>
                                </select>
                                <div class="ajuda">Opcional; usado no conhecimento de transporte (CT-e).</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label class="d-block">Balança (PDV)</label>
                                <div class="custom-control custom-switch mt-2">
                                    <input type="checkbox" class="custom-control-input" id="utiliza_balanca" name="utiliza_balanca" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="utiliza_balanca">Usa balança</label>
                                </div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="unidade_balanca">Venda na balança</label>
                                <select class="form-control" id="unidade_balanca" name="unidade_balanca" <?= $bloqueio ?>>
                                    <option value="tpvPeso">Por peso</option>
                                    <option value="tpvUnidade">Por unidade</option>
                                </select>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Em uso</label>
                                    <div class="form-control-plaintext" id="uso">—</div>
                                    <div class="ajuda">Fator e fracionável ficam no cadastro de cada produto.</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <!-- Unidade no MaestriaTech PDV: só aparece com a integração ligada -->
            <div class="card d-none" id="card_integracoes">
                <div class="card-header"><h2 class="card-title">MaestriaTech PDV</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="poscontrole_id">Código da unidade no MaestriaTech PDV</label>
                                <input type="text" class="form-control" id="poscontrole_id" name="poscontrole_id" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="poscontrole_name">Nome da unidade no MaestriaTech PDV</label>
                                <input type="text" class="form-control" id="poscontrole_name" name="poscontrole_name" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda">No desktop a unidade é escolhida na lista do MaestriaTech PDV; aqui informe o código e o nome iguais aos do PDV.</p>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($method != 'create'): ?>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                <?php endif ?>
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/unit_measurement') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1003.03') ?> href="<?= base_url('general/unit_measurement/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/unit_measurement') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
