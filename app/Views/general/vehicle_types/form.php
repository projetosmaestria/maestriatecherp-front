<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo tipo de veículo', 'edit' => 'Alterar tipo de veículo', 'view' => 'Tipo de veículo'][$method] ?? '';
?>

<style>
    .tela .obrigatorio::after { content: " *"; color: #d33; }
    .uso-tipo td { vertical-align: middle; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_tipo"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Tipo de veículo</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control text-uppercase" maxlength="50" autocomplete="off" placeholder="Ex.: TRUCK, CARRETA LS, TOCO" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4 col-lg-3" id="grupo_valor_km">
                            <div class="form-group">
                                <label for="valor_km">Valor por km (R$)</label>
                                <input type="text" id="valor_km" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                                <div class="ajuda">Usado na previsão de viagem do orçamento.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4 col-lg-3" id="grupo_ativo">
                            <div class="form-group">
                                <label class="d-block">&nbsp;</label>
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="ativo">Tipo ativo</label>
                                </div>
                                <div class="ajuda">Inativo fica fora da sugestão de veículos do orçamento.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Onde o tipo é usado</h2></div>
                    <div class="card-body">
                        <p class="mb-2" id="texto_uso"></p>
                        <div class="table-responsive" id="grupo_veiculos">
                            <table class="table table-sm grid-padrao uso-tipo mb-0">
                                <thead><tr><th>Veículo</th><th>Placa</th><th>Frota e ano</th></tr></thead>
                                <tbody id="lista_veiculos"></tbody>
                            </table>
                            <p class="ajuda mb-0 mt-1" id="mais_veiculos"></p>
                        </div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/vehicle_types') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_tipo"></div>
                    </div>
                    <a href="<?= base_url('general/vehicle_types/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/vehicle_types' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
