<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova variável de DRE', 'edit' => 'Editar variável de DRE', 'view' => 'Variável de DRE'][$method] ?? 'Variável de DRE';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <p>Valor usado nos blocos dos modelos de DRE, calculado pelo sistema ou digitado no DRE Gerencial</p>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Cadastro ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-dre-variavel" novalidate onsubmit="return false">
            <?php if ($method != 'create'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Variável</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome da variável</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="100" autocomplete="off" placeholder="Ex.: Depreciação do imobilizado" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="identificador" class="obrigatorio">Identificador</label>
                                <select class="form-control d-none" id="identificador_calculado" aria-label="Variável calculada pelo sistema" <?= $bloqueio ?>>
                                    <option value="">Escolha a variável...</option>
                                </select>
                                <div class="input-group" id="grupo_identificador">
                                    <div class="input-group-prepend"><span class="input-group-text"><i class="fas fa-code"></i></span></div>
                                    <input type="text" class="form-control" id="identificador" name="identificador" maxlength="50" autocomplete="off" placeholder="ex.: depreciacao" <?= $bloqueio ?>>
                                </div>
                                <div class="ajuda" id="ajuda_identificador">Código curto e único: letras sem acento, números e sublinhado (ex.: <code>pro_labore</code>).</div>
                                <div class="campo-alerta d-none" id="alerta_identificador"></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="origem" class="obrigatorio">Origem do valor</label>
                                <select class="form-control" id="origem" name="origem" <?= $bloqueio ?>>
                                    <option value="D">Digitada no DRE</option>
                                    <option value="C">Calculada pelo sistema</option>
                                </select>
                                <div class="ajuda" id="ajuda_origem">Digitada: o valor é informado no DRE Gerencial, por mês e empresa, e fica gravado.</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao">Descrição / finalidade</label>
                                <textarea class="form-control" id="descricao" name="descricao" rows="3" placeholder="Para que serve e de onde vem o valor" <?= $bloqueio ?>></textarea>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Modelos de DRE que usam</label>
                                    <div class="form-control-plaintext" id="uso_modelos">—</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Valores digitados no DRE</label>
                                    <div class="form-control-plaintext" id="uso_valores">—</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Data de cadastro</label>
                                    <div class="form-control-plaintext" id="data_cadastro">—</div>
                                </div>
                            </div>
                        </div>
                        <p class="ajuda mb-3" id="ajuda_uso">Variável calculada pelo sistema, usada em modelo ou com valores digitados não pode ser excluída; inative o cadastro.</p>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/dre_variables') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1006.03') ?> href="<?= base_url('financial/dre_variables/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/dre_variables') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
