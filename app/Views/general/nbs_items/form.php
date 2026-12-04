<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo item da NBS', 'edit' => 'Alterar item da NBS', 'view' => 'Item da NBS'][$method] ?? '';
?>

<style>
    .tela .obrigatorio::after { content: " *"; color: #d33; }
    #codigo_servico_nbs { font-variant-numeric: tabular-nums; letter-spacing: .05em; }
    .caminho-nbs { list-style: none; padding-left: 0; margin-bottom: 0; }
    .caminho-nbs li { padding: .2rem 0; }
    .caminho-nbs .codigo { display: inline-block; min-width: 7.5rem; font-variant-numeric: tabular-nums; color: #1e1d3f; font-weight: 600; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_item"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>"
    <?= bloqueio_permissao('380.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('380.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Item</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-8 col-md-4 col-lg-3">
                            <div class="form-group">
                                <label for="codigo_servico_nbs" class="obrigatorio">Código NBS</label>
                                <input type="text" id="codigo_servico_nbs" class="form-control" maxlength="14" inputmode="decimal" autocomplete="off" placeholder="1.0101.11.00" <?= $novo ? '' : 'disabled' ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-8 col-lg-9 d-flex align-items-center">
                            <p class="mb-3 small" id="texto_nivel"></p>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="descricao" class="obrigatorio">Descrição</label>
                        <textarea id="descricao" class="form-control" rows="3" <?= $bloqueio ?>></textarea>
                        <small class="text-muted" id="contador_descricao"></small>
                    </div>
                    <p class="ajuda mt-0"><?= $novo ? 'Digite o código com ou sem pontos ("101011100" vira 1.0101.11.00). Ele não muda depois de gravado, como no desktop.' : 'O código NBS não muda depois de gravado, como no desktop: as notas e as regras guardam o item pelo código interno.' ?></p>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Na tabela da NBS</h2></div>
                    <div class="card-body"><div id="hierarquia"></div></div>
                </div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso do item</h2></div>
                    <div class="card-body"><p class="mb-0" id="texto_uso"></p></div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/nbs_items') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_item"></div>
                    </div>
                    <a <?= bloqueio_permissao('380.03') ?> href="<?= base_url('general/nbs_items/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/nbs_items' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary ml-auto">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
