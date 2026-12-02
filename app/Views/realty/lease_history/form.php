<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova observação no histórico da locação', 'edit' => 'Editar observação do histórico', 'view' => 'Registro do histórico da locação'][$method] ?? 'Histórico da locação';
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

<div class="content tela" data-modo="<?= esc($method) ?>" data-locacao="<?= esc($locacao ?? '') ?>">
    <div class="container-fluid">
        <form id="form-historico" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <div class="alert alert-info d-none" id="aviso_tipo"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Locação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-5 col-lg-4">
                            <div class="form-group">
                                <label for="locacao" class="obrigatorio">Locação</label>
                                <div class="input-group">
                                    <input type="number" class="form-control" id="locacao" min="1" step="1" inputmode="numeric" placeholder="Número da locação" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_locacao" title="Buscar locação"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="campo-alerta d-none" id="alerta_locacao"></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-7 col-lg-8">
                            <div class="form-group">
                                <label>Locatário</label>
                                <div id="info_locacao" class="form-control-plaintext">
                                    <span class="text-muted">Digite o número ou busque pelo locatário, imóvel ou empresa (locações das empresas liberadas para você, em qualquer situação).</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Histórico</h2></div>
                <div class="card-body pb-1">
                    <div class="form-group">
                        <label for="mensagem" class="obrigatorio">Observação</label>
                        <textarea class="form-control" id="mensagem" rows="6" maxlength="5000" <?= $bloqueio ?>></textarea>
                        <?php if (!$leitura): ?>
                            <div class="ajuda d-flex justify-content-between flex-wrap">
                                <span>O que aconteceu no contrato (ex.: acordo com o locatário, pedido de documento, visita ao imóvel). Até 5.000 caracteres.</span>
                                <span id="contador_mensagem" class="text-nowrap">0 / 5.000</span>
                            </div>
                        <?php endif ?>
                        <div class="ajuda d-none" id="ajuda_formatado">O texto foi escrito no SAX desktop com formatação (negrito, cores); aqui aparece só o texto e, se for alterado, é gravado sem a formatação.</div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Registro</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-3"><div class="form-group"><label>Tipo</label><div id="tipo_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Registrado em</label><div id="data_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Usuário</label><div id="usuario_texto">—</div></div></div>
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
                    <a href="<?= base_url('realty/lease_history') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a href="<?= base_url('realty/lease_history/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/lease_history') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
