<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo subgrupo', 'edit' => 'Editar subgrupo', 'view' => 'Subgrupo de produtos'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Subgrupo ativo</label>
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
                                <label for="cod_grupo_texto" class="obrigatorio">Grupo</label>
                                <input type="hidden" id="cod_grupo" name="cod_grupo" value="<?= esc($grupo_inicial ?? '') ?>">
                                <div class="input-group">
                                    <input type="text" class="form-control campo-busca" id="cod_grupo_texto" data-campo="cod_grupo" readonly placeholder="Escolha o grupo" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="cod_grupo" title="Buscar"><i class="fas fa-search"></i></button></div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda" id="ajuda_grupo">O código do subgrupo recomeça em cada grupo e é ele que os produtos gravam: depois de criado, o subgrupo não muda de grupo (como no desktop).</div>
                                <div class="campo-alerta d-none" id="alerta_sem_grupo">Este subgrupo está sem grupo (cadastro antigo). Escolha o grupo para gravar: ele ganha o próximo código do grupo escolhido.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Código no grupo</label>
                                    <div class="form-control-plaintext grid-numero" id="codigo_grupo">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="descricao_reduzida">Descrição reduzida</label>
                                <input type="text" class="form-control" id="descricao_reduzida" name="descricao_reduzida" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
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
                                <div class="ajuda">Com a marcação, o subgrupo entra na fila das integrações ligadas (loja virtual, marketplace...), como no desktop.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Código no MaestriaTech Marketplace: só aparece com a integração ligada -->
            <div class="card d-none" id="card_integracoes">
                <div class="card-header"><h2 class="card-title">Integrações</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="plug4market_id">Código no MaestriaTech Marketplace</label>
                                <input type="text" class="form-control" id="plug4market_id" name="plug4market_id" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Categoria correspondente no MaestriaTech Marketplace; altere só com a orientação do suporte.</div>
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
                <?php if ($method != 'create'): ?>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                <?php endif ?>
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/subgroups') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('012.03') ?> href="<?= base_url('general/subgroups/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/subgroups') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
