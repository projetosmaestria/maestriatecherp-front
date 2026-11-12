<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova classificação', 'edit' => 'Alterar classificação', 'view' => 'Classificação de produto'][$method] ?? '';
?>

<style>
    .caminho-classif { display: flex; flex-wrap: wrap; gap: .25rem .5rem; align-items: center; font-size: .9rem; }
    .caminho-classif a { text-decoration: none; }
    .caminho-classif .cc-codigo { font-family: var(--font-mono, monospace); font-size: .8rem; color: #6b7280; }
    #codigo { font-family: var(--font-mono, monospace); }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_classificacao"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>" data-pai="<?= (int) ($pai ?? 0) ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Classificação</h2></div>
                <div class="card-body pb-1">
                    <?php if ($novo): ?>
                        <div class="row">
                            <div class="col-12 col-lg-8">
                                <div class="form-group">
                                    <label for="pai_texto">Classificação pai</label>
                                    <div class="input-group">
                                        <input type="hidden" id="pai">
                                        <input type="text" id="pai_texto" class="form-control" readonly placeholder="Nenhuma: a nova fica no 1º nível" data-busca="pai">
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="pai" aria-label="Buscar a classificação pai"><i class="fas fa-search"></i></button></div>
                                    </div>
                                    <div class="ajuda">A nova classificação fica logo abaixo da classificação pai. Só as ativas podem receber classificações abaixo.</div>
                                </div>
                            </div>
                        </div>
                    <?php else: ?>
                        <div class="form-group">
                            <label>Caminho</label>
                            <div class="caminho-classif" id="caminho"><span class="text-muted">—</span></div>
                        </div>
                    <?php endif ?>
                    <div class="row">
                        <div class="col-12 col-md-5 col-lg-4">
                            <div class="form-group">
                                <label for="codigo" class="obrigatorio">Código da classificação</label>
                                <input type="text" id="codigo" class="form-control" maxlength="50" autocomplete="off" <?= $novo ? '' : 'disabled' ?>>
                                <div class="ajuda" id="ajuda_codigo"><?= $novo ? 'Sugerido pelo sistema: o próximo livre abaixo da classificação pai. Padrão 00.00.000.000.0000.0000.0000.0000.' : 'O código não muda depois de cadastrado.' ?></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-7 col-lg-5">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" id="nome" class="form-control text-uppercase" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Não se repete entre as classificações.</div>
                            </div>
                        </div>
                        <?php if (!$novo): ?>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label for="ativo">Situação</label>
                                    <select id="ativo" class="form-control" data-segmentos <?= $bloqueio ?>>
                                        <option value="S">Ativa</option>
                                        <option value="N">Inativa</option>
                                    </select>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="row">
                    <div class="col-12 col-lg-6">
                        <div class="card">
                            <div class="card-header d-flex align-items-center justify-content-between" style="gap:.5rem">
                                <h2 class="card-title mb-0">Classificações abaixo <small class="text-muted" id="qtd_filhas"></small></h2>
                                <a href="#" class="btn btn-sm btn-outline-primary d-none" id="btn_nova_abaixo"><i class="fas fa-plus mr-1"></i> Nova abaixo desta</a>
                            </div>
                            <div class="card-body" id="filhas"><p class="text-muted mb-0">Carregando…</p></div>
                        </div>
                    </div>
                    <div class="col-12 col-lg-6">
                        <div class="card">
                            <div class="card-header"><h2 class="card-title">Produtos <small class="text-muted" id="qtd_produtos"></small></h2></div>
                            <div class="card-body" id="produtos"><p class="text-muted mb-0">Carregando…</p></div>
                        </div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/product_classifications') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_classificacao"></div>
                    </div>
                    <a href="<?= base_url('general/product_classifications/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/product_classifications' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
