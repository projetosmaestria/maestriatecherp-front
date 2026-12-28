<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo grupo', 'edit' => 'Editar grupo', 'view' => 'Grupo de produtos'][$method] ?? '';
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

<div class="content tela" <?= bloqueio_permissao('009.01', 'data-aviso-produtos') ?> <?= bloqueio_permissao('012.01', 'data-aviso-subgrupos') ?>>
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
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="nome_reduzido">Nome reduzido</label>
                                <input type="text" class="form-control" id="nome_reduzido" name="nome_reduzido" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="categoria_produto_id">Categoria</label>
                                <select class="form-control" id="categoria_produto_id" name="categoria_produto_id" <?= $bloqueio ?>>
                                    <option value="0">Sem categoria</option>
                                </select>
                                <div class="ajuda">Categoria de produtos ligada ao grupo.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="tempo_compra_dias">Tempo de compra (dias)</label>
                                <input type="text" inputmode="numeric" class="form-control text-right" id="tempo_compra_dias" name="tempo_compra_dias" maxlength="3" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Dias corridos entre pedir e receber: preenche a data esperada das solicitações de compra dos produtos sem tempo próprio. Em branco, vale o padrão da empresa.</div>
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
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="no_site" name="no_site" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="no_site">Enviar ao site (lojas virtuais e marketplaces)</label>
                                </div>
                                <div class="ajuda">Com a marcação, o grupo entra na fila das integrações ligadas (loja virtual, marketplace, MaestriaTech PDV...), como no desktop.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="gerar_loteproducao" name="gerar_loteproducao" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="gerar_loteproducao">Gera lote de produção</label>
                                </div>
                                <div class="ajuda">Os produtos deste grupo geram lote de produção no PPCP do desktop.</div>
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
                <div class="card">
                    <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                        <h2 class="card-title">Subgrupos <small class="text-muted ml-1" id="resumo_lista"></small></h2>
                        <a <?= bloqueio_permissao('012.02') ?> href="<?= base_url('general/subgroups/create?grupo=' . urlencode($id)) ?>" class="btn btn-sm btn-outline-primary ml-auto">
                            <i class="fas fa-plus mr-1"></i> Novo subgrupo
                        </a>
                    </div>
                    <div class="card-body">
                        <p class="ajuda mb-0" id="lista_status">Carregando...</p>
                        <div id="lista_vinculos"></div>
                    </div>
                </div>
            <?php endif ?>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('general/groups/form_fotos') ?>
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
                    <a href="<?= base_url('general/groups') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('011.03') ?> href="<?= base_url('general/groups/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/groups') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
