<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo índice financeiro', 'edit' => 'Editar índice financeiro', 'view' => 'Índice financeiro'][$method] ?? 'Índice financeiro';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="tela-acoes">
                <div class="custom-control custom-switch">
                    <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                    <label class="custom-control-label" for="ativo">Índice ativo</label>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-indice" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Índice</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="50" autocomplete="off" placeholder="Ex.: IGP-M, IPCA, INPC" <?= $bloqueio ?>>
                                <div class="ajuda">Não pode repetir a de outro índice. Inativo, o índice deixa de ser oferecido na escolha do índice dos títulos a receber.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-6 col-lg-3">
                                <div class="form-group">
                                    <label>Data de cadastro</label>
                                    <div class="form-control-plaintext" id="data_cadastro">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex align-items-center flex-wrap">
                    <h2 class="card-title mr-auto">Índices mensais</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" id="btn_adicionar_mes" class="btn btn-sm btn-outline-primary"><i class="fas fa-plus mr-1"></i> Adicionar mês</button>
                    <?php endif ?>
                </div>
                <div class="card-body pb-1">
                    <p class="ajuda mb-2">
                        <i class="fas fa-info-circle mr-1"></i>Percentual de cada mês (de -100% a 100%; zero e negativo são aceitos). Na atualização de um título,
                        valem os meses depois do vencimento. Cada mês aparece uma vez.
                    </p>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-2" id="tabela_meses">
                            <thead>
                                <tr>
                                    <th style="width: 45%">Mês</th>
                                    <th style="width: 40%" class="text-right">Percentual (%)</th>
                                    <th class="text-right"><span class="sr-only">Ações</span></th>
                                </tr>
                            </thead>
                            <tbody></tbody>
                        </table>
                    </div>
                    <p class="text-muted small mb-2" id="meses_vazio">Nenhum mês informado.</p>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/financial_indexes') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('066.03') ?> href="<?= base_url('financial/financial_indexes/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/financial_indexes') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
