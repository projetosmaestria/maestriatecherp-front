<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// permissions: "Permissões de Acesso" do menu de contexto (407.06) — só a árvore é editável, sem precisar de Alterar (407.03)
$soPermissoes = $method == 'permissions';
$leitura = $method == 'view';
$bloqueio = $leitura || $soPermissoes ? 'disabled' : '';
$titulo = ['create' => empty($origem) ? 'Novo grupo de usuários' : 'Duplicar grupo de usuários', 'edit' => 'Editar grupo de usuários', 'view' => 'Grupo de usuários', 'permissions' => 'Permissões de acesso do grupo'][$method] ?? 'Grupo de usuários';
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
            <?php if ($method == 'view' || $method == 'edit' || $soPermissoes): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <?php if (!empty($origem)): ?>
                <!-- Duplicar: grupo cujos dados e permissões preenchem o novo cadastro -->
                <input type="hidden" id="origem" value="<?= esc($origem) ?>">
            <?php endif ?>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Até 100 caracteres.</div>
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
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                    <h2 class="card-title">Permissões de acesso <small class="text-muted ml-1" id="resumo_permissoes"></small></h2>
                    <?php if ($editaPermissoes): ?>
                        <button type="button" id="btn_copiar_permissoes" class="btn btn-sm btn-outline-secondary ml-auto" disabled>
                            <i class="fas fa-clone mr-1"></i> Copiar de outro grupo
                        </button>
                    <?php endif ?>
                </div>
                <div class="card-body pb-2">
                    <p class="ajuda mb-2">
                        <?php if ($soPermissoes): ?>
                            Escolha um item na árvore e marque o que o grupo pode fazer, ou copie as permissões de outro grupo. As permissões do grupo
                            só passam para os colaboradores do grupo quando você marca "Atualizar também os colaboradores do grupo" ao salvar.
                        <?php elseif ($editaPermissoes): ?>
                            Escolha um item na árvore e marque o que o grupo pode fazer, ou copie as permissões de outro grupo.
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
                <?php if ($soPermissoes): ?>
                    <a href="<?= base_url('general/user_groups') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <!-- Como no desktop ao fechar a tela de permissões do grupo: trocar as permissões dos colaboradores do grupo
                         pelas do grupo. Só supervisor (mesma regra de Colaboradores > Permissões de acesso); a API confere. -->
                    <div class="custom-control custom-checkbox mx-2 align-self-center" <?= $eh_supervisor ? '' : 'data-sem-permissao="' . esc('Somente um supervisor pode atualizar as permissões de acesso dos colaboradores do grupo.', 'attr') . '"' ?>>
                        <input type="checkbox" class="custom-control-input" id="atualizar_colaboradores" <?= $eh_supervisor ? '' : 'disabled' ?>>
                        <label class="custom-control-label" for="atualizar_colaboradores">Atualizar também os colaboradores do grupo <span class="text-muted" id="qtd_colaboradores_barra"></span></label>
                    </div>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar permissões</button>
                <?php elseif ($leitura): ?>
                    <a href="<?= base_url('general/user_groups') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('407.06') ?> href="<?= base_url('general/user_groups/permissions/' . $id) ?>" class="btn btn-outline-primary" title="Permissões de acesso do grupo e dos colaboradores do grupo"><i class="fas fa-user-lock mr-1"></i> Permissões</a>
                    <a <?= bloqueio_permissao(['407.02', '407.06']) ?> href="<?= base_url('general/user_groups/create?origem=' . urlencode($id)) ?>" class="btn btn-outline-primary" title="Novo grupo com as mesmas permissões"><i class="fas fa-copy mr-1"></i> Duplicar</a>
                    <a <?= bloqueio_permissao('407.03') ?> href="<?= base_url('general/user_groups/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/user_groups') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
