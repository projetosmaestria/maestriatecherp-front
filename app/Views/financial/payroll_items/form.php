<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo vencimento/desconto', 'edit' => 'Editar vencimento/desconto', 'view' => 'Vencimento/desconto'][$method] ?? 'Vencimento/desconto';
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
        <form id="form-vencimento" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Evento do holerite</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control campo-maiusculo" id="descricao" name="descricao" maxlength="50" autocomplete="off" style="text-transform: uppercase" aria-describedby="ajuda_descricao" <?= $bloqueio ?>>
                                <div class="ajuda" id="ajuda_descricao">Como aparece no holerite. Não pode repetir a de outro evento.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-2">
                            <div class="form-group">
                                <label for="referencia">Referência</label>
                                <input type="text" class="form-control campo-maiusculo" id="referencia" name="referencia" maxlength="10" autocomplete="off" style="text-transform: uppercase" aria-describedby="ajuda_referencia" <?= $bloqueio ?>>
                                <div class="ajuda" id="ajuda_referencia">Opcional, até 10 caracteres.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-4">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo</label>
                                <select id="tipo" name="tipo" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="V">Vencimento</option>
                                    <option value="D">Desconto</option>
                                </select>
                                <div class="ajuda">No holerite, o valor entra como vencimento (soma) ou desconto (subtrai).</div>
                            </div>
                        </div>
                    </div>
                    <div id="aviso_tipo" class="alert alert-warning py-2 d-none" role="status"></div>
                    <?php if ($method != 'create'): ?>
                        <div class="row">
                            <div class="col-12">
                                <div class="form-group">
                                    <span class="d-block font-weight-bold mb-1">Uso</span>
                                    <div id="uso_evento" class="text-muted">—</div>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <h2 class="card-title">Códigos nos sistemas de folha <span class="badge badge-light border ml-1" id="qtd_referencias">0</span></h2>
                </div>
                <div class="card-body pb-1">
                    <p class="ajuda mt-0">Na importação da planilha de holerites, o Maestria ERP acha este evento pelo código e pelo sistema de folha da planilha. Cada código só pode aparecer uma vez por sistema.</p>
                    <?php if (!$leitura): ?>
                        <div class="row align-items-end" id="nova_referencia">
                            <div class="col-12 col-sm-4 col-lg-2">
                                <div class="form-group">
                                    <label for="ref_codigo">Código no sistema</label>
                                    <input type="text" class="form-control" id="ref_codigo" maxlength="10" autocomplete="off" style="text-transform: uppercase">
                                </div>
                            </div>
                            <div class="col-12 col-sm-8 col-lg-4">
                                <div class="form-group">
                                    <label for="ref_descricao">Descrição no sistema</label>
                                    <input type="text" class="form-control" id="ref_descricao" maxlength="50" autocomplete="off" style="text-transform: uppercase">
                                </div>
                            </div>
                            <div class="col-12 col-sm-8 col-lg-4">
                                <div class="form-group">
                                    <label for="ref_sistema">Sistema de folha</label>
                                    <select id="ref_sistema" class="form-control"><option value="">Carregando...</option></select>
                                </div>
                            </div>
                            <div class="col-12 col-sm-4 col-lg-2">
                                <div class="form-group">
                                    <button type="button" id="btn_adicionar_ref" class="btn btn-outline-primary w-100"><i class="fas fa-plus mr-1"></i> Adicionar</button>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-2" id="tabela_referencias">
                            <thead>
                                <tr>
                                    <th>Sistema de folha</th>
                                    <th>Código</th>
                                    <th>Descrição no sistema</th>
                                    <?php if (!$leitura): ?><th class="text-right"><span class="sr-only">Ações</span></th><?php endif ?>
                                </tr>
                            </thead>
                            <tbody></tbody>
                        </table>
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
                    <a href="<?= base_url('financial/payroll_items') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('139.03') ?> href="<?= base_url('financial/payroll_items/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/payroll_items') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
