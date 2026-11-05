<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova seguradora', 'edit' => 'Editar seguradora', 'view' => 'Seguradora'][$method] ?? 'Seguradora';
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
        <form id="form-seguradora" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Seguradora</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" class="form-control text-uppercase" id="nome" name="nome" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Não pode repetir o de outra seguradora.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="cnpj">CNPJ da seguradora</label>
                                <input type="text" class="form-control text-uppercase" id="cnpj" name="cnpj" maxlength="18" autocomplete="off" placeholder="00.000.000/0000-00" <?= $bloqueio ?>>
                                <div class="ajuda">Opcional. Aceita o CNPJ com letras.</div>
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
                <div class="card-header"><h2 class="card-title">Responsável pelo seguro</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="nome_responsavel">Nome</label>
                                <input type="text" class="form-control text-uppercase" id="nome_responsavel" name="nome_responsavel" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="cpf_responsavel">CPF/CNPJ</label>
                                <input type="text" class="form-control text-uppercase" id="cpf_responsavel" name="cpf_responsavel" maxlength="18" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Apólice</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="numero_apolice">Número da apólice</label>
                                <input type="text" class="form-control text-uppercase" id="numero_apolice" name="numero_apolice" maxlength="60" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Até 20 caracteres. Um código lido com 40 ou mais caracteres é dividido entre apólice e averbação.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="numero_averbacao">Número da averbação</label>
                                <input type="text" class="form-control text-uppercase" id="numero_averbacao" name="numero_averbacao" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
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
                    <a href="<?= base_url('general/insurers') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1018.03') ?> href="<?= base_url('general/insurers/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/insurers') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
