<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova locação', 'edit' => 'Editar locação', 'view' => 'Locação'][$method] ?? 'Locação';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" <?= bloqueio_permissao('706.03', 'data-aviso-situacao') ?>>
    <div class="container-fluid">
        <form id="form-locacao" novalidate onsubmit="return false">
            <?php if ($method != 'create'): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php else: ?>
                <input type="hidden" id="copiar" value="<?= esc($copiar ?? '') ?>">
            <?php endif ?>
            <div class="alert alert-warning d-none" id="avisos_locacao"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Locação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" <?= $bloqueio ?>>
                                    <option value="">Escolha a empresa</option>
                                </select>
                                <div class="ajuda" id="ajuda_filial">A empresa que cobra esta locação. O box pode ter uma locação ativa em cada empresa (ex.: condomínio em uma e publicidade em outra).</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-7">
                            <div class="form-group">
                                <label for="locatario_texto" class="obrigatorio">Locatário</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="locatario_texto" readonly placeholder="Escolha o cliente que ocupa o box">
                                    <input type="hidden" id="locatario">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_locatario" title="Buscar locatário"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="campo-alerta d-none" id="alerta_locatario"></div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="inicio" class="obrigatorio">Início</label>
                                <input type="date" class="form-control" id="inicio" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="termino">Término</label>
                                <input type="date" class="form-control" id="termino" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group mb-lg-0 pt-lg-4">
                                <div class="custom-control custom-checkbox mt-lg-2">
                                    <input type="checkbox" class="custom-control-input" id="agrupar_boleto" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="agrupar_boleto">Agrupar boleto</label>
                                </div>
                                <div class="ajuda">Com mais de um box, o locatário recebe um boleto só com o total.</div>
                            </div>
                        </div>
                        <div class="col-12"><div class="ajuda mb-3">O término pode ficar em branco. Depois que ele passa, a locação continua sendo cobrada até ser inativada.</div></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex align-items-center">
                    <h2 class="card-title mb-0">Boxes</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-outline-primary btn-sm ml-auto" id="btn_adicionar_box"><i class="fas fa-plus mr-1"></i> Adicionar box</button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <div id="lista_boxes" tabindex="-1"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Observação</h2></div>
                <div class="card-body pb-1">
                    <div class="form-group">
                        <label for="observacao" class="sr-only">Observação</label>
                        <textarea class="form-control" id="observacao" rows="3" maxlength="5000" <?= $bloqueio ?>></textarea>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Situação</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-3"><div class="form-group"><label>Situação</label><div id="situacao_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Ordens de faturamento</label><div id="ordens_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Cadastro</label><div id="cadastro_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Última alteração</label><div id="alteracao_texto">—</div></div></div>
                        </div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/shopping_leases') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('706.03') ?> href="<?= base_url('realty/shopping_leases/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/shopping_leases') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
