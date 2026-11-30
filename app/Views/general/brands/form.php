<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
// Empresa do login livraria: "Editora / Marca", como o desktop (CADPRODMARCAS.pas)
$nome = nome_tela_marcas() === 'Marcas' ? 'marca' : 'editora / marca';
$titulo = ['create' => 'Nova ' . $nome, 'edit' => 'Editar ' . $nome, 'view' => ucfirst($nome)][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= esc($titulo) ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Ativa</label>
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
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Em uso</label>
                                    <div class="form-control-plaintext" id="uso">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                        <div class="col-12">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="no_site" name="no_site" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="no_site">Enviar ao site (lojas virtuais e marketplaces)</label>
                                </div>
                                <div class="ajuda">Com a marcação, a <?= esc($nome) ?> entra na fila das integrações ligadas (loja virtual, marketplace, AnyMarket...), como no desktop.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Códigos nas integrações: só aparece com a Wapstore ou a VTEX ligada -->
            <div class="card d-none" id="card_integracoes">
                <div class="card-header"><h2 class="card-title">Integrações</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3 d-none" data-integracao="wapstore">
                            <div class="form-group">
                                <label for="wapstore_id">Código na Wapstore</label>
                                <input type="text" inputmode="numeric" class="form-control" id="wapstore_id" name="wapstore_id" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 d-none" data-integracao="vtex">
                            <div class="form-group">
                                <label for="vtex_id">Código na VTEX</label>
                                <input type="text" inputmode="numeric" class="form-control" id="vtex_id" name="vtex_id" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda">Preenchidos pela integração; altere só com a orientação do suporte.</p>
                </div>
            </div>

            <!-- Fotos da marca (gravam na hora) e histórico -->
            <div class="secoes-recolhiveis">
                <?= $this->include('general/brands/form_fotos') ?>
                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($method != 'create'): ?>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                <?php endif ?>
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/brands') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('010.03') ?> href="<?= base_url('general/brands/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/brands') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
