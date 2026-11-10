<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova bandeira de cartão', 'edit' => 'Editar bandeira de cartão', 'view' => 'Bandeira de cartão'][$method] ?? 'Bandeira de cartão';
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

<div class="content tela" <?= bloqueio_permissao('1025.02', 'data-aviso-novo') ?>>
    <div class="container-fluid">
        <div id="aviso_sem_tabela" class="alert alert-warning d-none" role="alert">
            <i class="fas fa-database mr-2"></i><span class="texto"></span>
        </div>
        <form id="form-bandeira" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Bandeira</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="rede_id">Rede</label>
                                <select class="form-control" id="rede_id" name="rede_id" <?= $bloqueio ?>>
                                    <option value="0" data-fixa>(sem rede)</option>
                                    <?php if (!$leitura): ?>
                                        <option value="__nova__" data-fixa data-final>+ Cadastrar nova rede...</option>
                                    <?php endif ?>
                                </select>
                                <div class="ajuda">Rede (adquirente) da máquina ou do link de pagamento. Sem rede, o cartão da conta é ligado só pela bandeira.</div>
                            </div>
                            <div class="form-group d-none" id="grupo_rede_nova">
                                <label for="rede_nova" class="obrigatorio">Nome da nova rede</label>
                                <input type="text" class="form-control" id="rede_nova" maxlength="30" autocomplete="off" placeholder="Ex.: Cielo, Stone, Rede">
                                <div class="ajuda">A rede é cadastrada ao salvar a bandeira.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo</label>
                                <select class="form-control" id="tipo" name="tipo" <?= $bloqueio ?>>
                                    <option value="">Escolha o tipo</option>
                                    <option value="01">Débito</option>
                                    <option value="02">Crédito</option>
                                    <option value="03">Voucher</option>
                                    <option value="06">PIX/QR Code</option>
                                </select>
                                <div class="ajuda">Os cartões de débito da conta usam bandeiras de Débito e PIX; os de crédito, as de Crédito.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Bandeira</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="40" autocomplete="off" placeholder="Ex.: Visa, Mastercard, Elo" <?= $bloqueio ?>>
                                <div class="ajuda">Não pode repetir outra bandeira do mesmo tipo na mesma rede.</div>
                            </div>
                        </div>
                    </div>
                    <?php if ($method != 'create'): ?>
                        <div class="row">
                            <div class="col-12">
                                <div class="form-group">
                                    <label>Uso</label>
                                    <div class="form-control-plaintext" id="uso_cartoes">—</div>
                                </div>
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
                    <a href="<?= base_url('financial/card_brands') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1025.03') ?> href="<?= base_url('financial/card_brands/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/card_brands') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
