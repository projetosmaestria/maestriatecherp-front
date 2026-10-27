<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo grupo de usuários', 'edit' => 'Editar grupo de usuários', 'view' => 'Grupo de usuários'][$method] ?? 'Grupo de usuários';
// Sem a permissão "Permissões de Acesso" (407.06) a árvore fica só para consulta
$editaPermissoes = !$leitura && $permissoes['pode_permissoes'];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Grupo ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-grupo" novalidate onsubmit="return false" data-edita-permissoes="<?= $editaPermissoes ? 1 : 0 ?>">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control text-uppercase" id="descricao" name="descricao" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Até 100 caracteres. É gravada em maiúsculas, como no SAX desktop.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Colaboradores no grupo</label>
                                    <div class="form-control-plaintext" id="qtd_colaboradores">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <!-- Permissões de acesso -->
            <div class="card">
                <div class="card-header">
                    <h2 class="card-title">Permissões de acesso <small class="text-muted ml-1" id="resumo_permissoes"></small></h2>
                </div>
                <div class="card-body pb-2">
                    <p class="ajuda mb-2">
                        <?php if ($editaPermissoes): ?>
                            Escolha um item na árvore e marque o que o grupo pode fazer.
                        <?php elseif (!$leitura): ?>
                            Seu usuário não tem a permissão "Permissões de Acesso" (407.06): as permissões do grupo ficam só para consulta.
                        <?php else: ?>
                            Escolha um item na árvore para ver o que o grupo pode fazer.
                        <?php endif ?>
                    </p>
                </div>
                <?= $this->include('includes/arvore_permissoes') ?>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/user_groups') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <?php if ($permissoes['pode_alterar']): ?>
                        <a href="<?= base_url('general/user_groups/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                    <?php endif ?>
                <?php else: ?>
                    <a href="<?= base_url('general/user_groups') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
