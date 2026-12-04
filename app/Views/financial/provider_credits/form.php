<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
// Como no desktop: fornecedor, tipo, valor e data só no lançamento novo; depois só o histórico muda
$bloqueio = $leitura ? 'disabled' : '';
$bloqueioNovo = $novo ? '' : 'disabled';
$titulo = ['create' => 'Novo lançamento de crédito', 'edit' => 'Editar lançamento de crédito', 'view' => 'Lançamento de crédito'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div id="selos_lancamento"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('133.01', 'data-aviso-recalcular') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if (!$novo): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Lançamento</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="fornecedor_texto" class="obrigatorio">Fornecedor</label>
                                <div class="input-group">
                                    <input type="text" id="fornecedor_texto" class="form-control" readonly placeholder="<?= $novo ? 'Clique em buscar para escolher o fornecedor' : '' ?>">
                                    <input type="hidden" id="fornecedor" value="<?= $novo && !empty($fornecedor) ? (int) $fornecedor : '' ?>">
                                    <?php if ($novo): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btnBuscarFornecedor" title="Buscar fornecedor"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda"><?= $novo ? 'O crédito é do fornecedor e vale em qualquer empresa.' : '' ?></div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="data">Data</label>
                                <input type="text" id="data" class="form-control" disabled>
                                <?php if ($novo): ?><div class="ajuda">Sempre a data de hoje.</div><?php endif ?>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor (R$)</label>
                                <input type="text" id="valor" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off" maxlength="16" <?= $bloqueioNovo ?>>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo</label>
                                <select id="tipo" class="form-control" data-segmentos <?= $bloqueioNovo ?>>
                                    <option value="C" selected>Crédito (soma no saldo)</option>
                                    <option value="D">Débito (tira do saldo)</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 d-none" id="bloco_moeda">
                            <div class="form-group">
                                <label for="moeda">Moeda</label>
                                <input type="text" id="moeda" class="form-control" disabled>
                                <div class="ajuda">Lançamento feito em outra moeda no SAX desktop (o Maestria ERP lança em reais).</div>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="historico">Histórico</label>
                        <textarea id="historico" class="form-control" rows="3" maxlength="255" <?= $bloqueio ?>></textarea>
                        <div class="ajuda"><span id="historico_qtd">0</span> de 255 caracteres. Explique o motivo do lançamento.</div>
                    </div>
                </div>
            </div>

            <!-- Saldo do fornecedor escolhido -->
            <div class="card d-none" id="card_saldo">
                <div class="card-header"><h2 class="card-title">Saldo de crédito do fornecedor</h2></div>
                <div class="card-body pb-1" id="saldo_fornecedor"></div>
            </div>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Origem</h2></div>
                    <div class="card-body" id="origem">—</div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/provider_credits') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <button type="button" class="btn btn-outline-danger d-none" id="btn_excluir" <?= has_permission('111.04') ? '' : bloqueio_permissao('111.04') ?>><i class="fas fa-trash-alt mr-1"></i> Excluir</button>
                    <a <?= bloqueio_permissao('111.03') ?> href="<?= base_url('financial/provider_credits/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/provider_credits' . ($novo ? '' : '/view/' . $id)) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> <?= $novo ? 'Lançar' : 'Salvar' ?></button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
