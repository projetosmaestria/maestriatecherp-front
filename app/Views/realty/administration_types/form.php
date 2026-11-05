<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo tipo de administração', 'edit' => 'Editar tipo de administração', 'view' => 'Tipo de administração'][$method] ?? 'Tipo de administração';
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

<div class="content tela">
    <div class="container-fluid">
        <form id="form-tipo-administracao" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" name="filial" <?= $bloqueio ?>>
                                    <option value="">Carregando...</option>
                                </select>
                                <div class="ajuda">Só aparecem as empresas liberadas para você.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo</label>
                                <select class="form-control" id="tipo" name="tipo" data-segmentos <?= $method == 'create' ? '' : 'disabled' ?>>
                                    <option value="P">Própria</option>
                                    <option value="A">Administrada</option>
                                </select>
                                <div class="ajuda"><?= $method == 'create'
                                    ? 'Cada empresa tem um tipo Própria e um Administrada. O tipo não pode ser trocado depois de gravado.'
                                    : 'O tipo não pode ser trocado depois de gravado.' ?></div>
                                <div class="campo-alerta d-none" id="alerta_tipo_repetido"></div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Imóveis com o tipo</label>
                                    <div class="form-control-plaintext" id="qtd_imoveis">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Data de cadastro</label>
                                    <div class="form-control-plaintext" id="data_cadastro">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Última alteração</label>
                                    <div class="form-control-plaintext" id="data_alteracao">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <div class="row">
                <div class="col-12 col-lg-6 d-flex">
                    <div class="card flex-fill">
                        <div class="card-header"><h2 class="card-title">Aluguéis e extras</h2></div>
                        <div class="card-body pb-1">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input class="custom-control-input" id="aluguel_gerar_receber" type="checkbox" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="aluguel_gerar_receber">Gerar contas a receber</label>
                                </div>
                                <div class="ajuda">Os aluguéis e extras dos imóveis deste tipo geram títulos no contas a receber.</div>
                            </div>
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input class="custom-control-input" id="aluguel_contabilizar_recebimento" type="checkbox" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="aluguel_contabilizar_recebimento">Contabilizar o recebimento do aluguel</label>
                                </div>
                                <div class="ajuda">Gera o lançamento contábil na baixa do recebimento. Só com "Gerar contas a receber".</div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-lg-6 d-flex">
                    <div class="card flex-fill">
                        <div class="card-header"><h2 class="card-title">Repasse ao proprietário</h2></div>
                        <div class="card-body pb-1">
                            <p class="ajuda mb-3 d-none" id="aviso_propria">Imóvel próprio não tem repasse: estas opções valem só para o tipo Administrada.</p>
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input class="custom-control-input" id="repasse_gerar" type="checkbox" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="repasse_gerar">Gerar repasse do aluguel</label>
                                </div>
                                <div class="ajuda">O aluguel recebido gera o repasse ao proprietário do imóvel.</div>
                            </div>
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input class="custom-control-input" id="repasse_contabilizar_pagamento" type="checkbox" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="repasse_contabilizar_pagamento">Contabilizar a baixa do pagamento do repasse</label>
                                </div>
                            </div>
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input class="custom-control-input" id="taxa_contabilizar_repasse" type="checkbox" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="taxa_contabilizar_repasse">Contabilizar a baixa da taxa de administração no repasse</label>
                                </div>
                                <div class="ajuda">As duas contabilizações do repasse só valem com "Gerar repasse do aluguel".</div>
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
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/administration_types') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('444.03') ?> href="<?= base_url('realty/administration_types/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/administration_types') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
