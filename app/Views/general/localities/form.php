<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$fixo = $novo ? '' : 'disabled';
$titulo = ['create' => 'Nova localidade', 'edit' => 'Alterar localidade', 'view' => 'Localidade'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_localidade"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>" data-uf="<?= esc($uf ?? '') ?>"
    <?= bloqueio_permissao('369.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('369.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Município</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="uf" class="obrigatorio">Estado</label>
                                <select id="uf" class="form-control" <?= $fixo ?>></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-9 col-lg-6">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome</label>
                                <div class="input-group">
                                    <input type="text" id="nome" class="form-control text-uppercase" maxlength="50" autocomplete="off" <?= $fixo ?>>
                                    <?php if ($novo): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-primary" id="btn_buscar_ibge"><i class="fas fa-search mr-1"></i> Buscar no IBGE</button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda"><?= $novo ? 'Busque no IBGE para trazer o nome oficial e o código.' : 'Nome, estado e código IBGE não mudam depois de cadastrados, como no desktop.' ?></div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-lg-4">
                            <div class="form-group">
                                <label for="ibge" class="obrigatorio">Código IBGE do município</label>
                                <input type="text" id="ibge" class="form-control" maxlength="7" inputmode="numeric" autocomplete="off" placeholder="0000000" <?= $fixo ?>>
                                <div class="ajuda" id="ajuda_ibge"></div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="localidade">Localidade</label>
                                <select id="localidade" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="INTERIOR" selected>Interior</option>
                                    <option value="CAPITAL">Capital</option>
                                </select>
                                <div class="ajuda">Usada nos prazos de entrega por estado dos fornecedores (capital ou interior).</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3" id="grupo_distancia">
                            <div class="form-group">
                                <label for="distancia_km">Distância (km)</label>
                                <input type="text" id="distancia_km" class="form-control text-right" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                                <div class="ajuda">Previsão de viagem no orçamento.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso do código IBGE</h2></div>
                    <div class="card-body" id="uso_localidade"><p class="text-muted mb-0"><span class="spinner-border spinner-border-sm mr-2"></span>Conferindo…</p></div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/localities') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_localidade"></div>
                    </div>
                    <a <?= bloqueio_permissao('369.03') ?> href="<?= base_url('general/localities/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/localities' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
