<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova margem adicional', 'edit' => 'Editar margem adicional', 'view' => 'Margem adicional'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Margem ativa</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-sm-6 col-md-3">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo</label>
                                <select class="form-control" id="tipo" name="tipo" <?= $bloqueio ?>>
                                    <option value="O" selected>Outro</option>
                                    <option value="C">Comissões</option>
                                    <option value="I">Impostos</option>
                                    <option value="T">Taxas</option>
                                </select>
                                <div class="ajuda">Comissões, impostos e taxas usam o nome do tipo e não têm percentual próprio.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-md-3">
                            <div class="form-group">
                                <label for="despesa" class="obrigatorio">Despesa</label>
                                <select class="form-control" id="despesa" name="despesa" <?= $bloqueio ?>>
                                    <option value="V" selected>Variável</option>
                                    <option value="F">Fixa</option>
                                </select>
                                <div class="ajuda">Fixa: não muda com as vendas (aluguel, salários). Variável: acompanha cada venda (frete, embalagem).</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-8 col-md-4">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="campo-alerta d-none" id="descricao_alerta"></div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-4 col-md-2">
                            <div class="form-group">
                                <label for="perc">Percentual (%)</label>
                                <input type="text" class="form-control text-right" id="perc" name="perc" inputmode="decimal" maxlength="7" autocomplete="off" placeholder="0,000" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mb-2">A soma dos percentuais das margens adicionais forma a margem adicional do produto: o que o preço de venda precisa cobrir além do custo antes de dar lucro. Ela entra no preço junto com a margem de lucro do nível. No cadastro do produto, cada tabela de preços pode ter um percentual próprio para a margem.</p>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-4">
                                <div class="form-group">
                                    <label>Produtos com margem própria</label>
                                    <div class="form-control-plaintext" id="uso_produtos">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-4">
                                <div class="form-group">
                                    <label>Grades com margem própria</label>
                                    <div class="form-control-plaintext" id="uso_grades">—</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Itens de faturamentos</label>
                                    <div class="form-control-plaintext" id="uso_movimentos">—</div>
                                </div>
                            </div>
                        </div>
                        <p class="ajuda" id="uso_aviso"></p>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('purchase/additional_margins') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('339.03') ?> href="<?= base_url('purchase/additional_margins/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('purchase/additional_margins') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
