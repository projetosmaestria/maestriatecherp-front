<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova característica', 'edit' => 'Alterar característica', 'view' => 'Característica'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_caracteristica"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>"
    <?= bloqueio_permissao('079.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('079.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Característica de produto</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control text-uppercase" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Ex.: ALTURA, LARGURA, COMPOSIÇÃO. Não aceita ";" nem "=".</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="descricao_reduzida">Descrição reduzida</label>
                                <input type="text" id="descricao_reduzida" class="form-control text-uppercase" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Usada nos textos curtos (ex.: ALT).</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-3">
                            <div class="form-group">
                                <label for="unidade" class="obrigatorio">Unidade</label>
                                <input type="text" id="unidade" class="form-control" maxlength="3" autocomplete="off" placeholder="CM" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="tipo">Tipo de informação</label>
                                <select id="tipo" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="NUMERO" selected>Numérico</option>
                                    <option value="TEXTO">Texto</option>
                                </select>
                                <div class="ajuda">Numérico: medidas que entram nos cálculos (ex.: 15,000). Texto: informações livres (ex.: 95%, 2 atuadores).</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso</h2></div>
                    <div class="card-body" id="uso_caracteristica"><p class="text-muted mb-0">Carregando…</p></div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/characteristics') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_caracteristica"></div>
                    </div>
                    <a <?= bloqueio_permissao('079.03') ?> href="<?= base_url('general/characteristics/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/characteristics' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
