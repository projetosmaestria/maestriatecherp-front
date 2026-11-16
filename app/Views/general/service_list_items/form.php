<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo item da lista de serviços', 'edit' => 'Alterar item da lista de serviços', 'view' => 'Item da lista de serviços'][$method] ?? '';
?>

<style>
    .tela .obrigatorio::after { content: " *"; color: #d33; }
    #tabela_tributacoes td { vertical-align: middle; }
    #codigo_servico { font-variant-numeric: tabular-nums; letter-spacing: .05em; }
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
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="codigo_servico" class="obrigatorio">Item da LC 116</label>
                                <input type="text" id="codigo_servico" class="form-control" maxlength="5" inputmode="decimal" autocomplete="off" placeholder="01.01" <?= $novo ? '' : 'disabled' ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-lg-3" id="grupo_municipio">
                            <div class="form-group">
                                <label for="codigo_servico_municipio">Código do serviço no município</label>
                                <input type="text" id="codigo_servico_municipio" class="form-control" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="descricao" class="obrigatorio">Descrição</label>
                        <textarea id="descricao" class="form-control" rows="4" maxlength="1000" <?= $bloqueio ?>></textarea>
                        <small class="text-muted" id="contador_descricao"></small>
                    </div>
                    <p class="ajuda mt-0"><?= $novo ? 'O item segue a lista da LC 116/03 (ex.: 14.01) e não muda depois de gravado, como no desktop.' : 'O item da LC 116 não muda depois de gravado, como no desktop: os tipos de serviço e os serviços o guardam pelo número.' ?></p>
                </div>
            </div>

            <div class="card" id="card_tributacoes">
                <div class="card-header d-flex justify-content-between align-items-center">
                    <h2 class="card-title">Códigos de tributação do município</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-sm btn-outline-primary" id="btn_adicionar_tributacao"><i class="fas fa-plus mr-1"></i> Adicionar código</button>
                    <?php endif ?>
                </div>
                <div class="card-body pb-1">
                    <p class="ajuda mt-0">Os códigos que o município usa para este item. As regras de ISS e os documentos de serviço apontam para eles: código em uso não pode ser tirado.</p>
                    <div class="table-responsive mb-3">
                        <table class="table table-sm grid-padrao mb-0" id="tabela_tributacoes">
                            <thead><tr><th style="width:12rem">Código</th><th>Descrição</th><th style="width:14rem">Uso</th><th style="width:3rem"></th></tr></thead>
                            <tbody id="lista_tributacoes"></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <?php if (!$novo): ?>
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
                    <a href="<?= base_url('general/service_list_items') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_item"></div>
                    </div>
                    <a <?= bloqueio_permissao('380.03') ?> href="<?= base_url('general/service_list_items/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/service_list_items' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary ml-auto">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
