<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo lançamento extra do proprietário', 'edit' => 'Editar lançamento extra do proprietário', 'view' => 'Lançamento extra do proprietário'][$method] ?? 'Lançamento extra do proprietário';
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

<div class="content tela" data-modo="<?= esc($method) ?>">
    <div class="container-fluid">
        <form id="form-extra" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <div class="alert alert-warning d-none" id="aviso_situacao"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Lançamento</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="proprietario_texto" class="obrigatorio">Proprietário</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="proprietario_texto" readonly placeholder="Escolha o proprietário (fornecedor)">
                                    <input type="hidden" id="proprietario">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_proprietario" title="Buscar proprietário"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="imovel" class="obrigatorio">Imóvel</label>
                                <select class="form-control" id="imovel" <?= $bloqueio ?>>
                                    <option value="">Escolha antes o proprietário</option>
                                </select>
                                <div class="ajuda">Imóveis ativos dos quais o proprietário é sócio, das empresas liberadas para você.</div>
                                <div class="campo-alerta d-none" id="alerta_imovel"></div>
                                <div class="ajuda d-none" id="info_contrato"></div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="servico_texto" class="obrigatorio">Serviço</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="servico_texto" readonly placeholder="Escolha o serviço">
                                    <input type="hidden" id="servico">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_servico" title="Buscar serviço"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="referencia" class="obrigatorio">Data de referência</label>
                                <input type="date" class="form-control" id="referencia" <?= $bloqueio ?>>
                                <div class="ajuda" id="nome_mes"></div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="deb_cre" class="obrigatorio">Débito ou crédito</label>
                                <select class="form-control" id="deb_cre" <?= $bloqueio ?>>
                                    <option value="D">Débito ao proprietário</option>
                                    <option value="C">Crédito ao proprietário</option>
                                </select>
                                <div class="ajuda">Débito: descontado do repasse. Crédito: somado ao repasse.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor (R$)</label>
                                <input type="number" class="form-control text-right" id="valor" min="0.01" max="99999999.99" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-lg-9">
                            <div class="form-group">
                                <label for="observacao" class="obrigatorio">Observação</label>
                                <textarea class="form-control" id="observacao" rows="2" maxlength="255" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">Sugerida com o serviço e o mês da referência; o que você digitar é mantido. Aparece na ordem de repasse.</div>
                            </div>
                        </div>
                        <?php if ($method == 'create'): ?>
                            <div class="col-12">
                                <div class="form-group">
                                    <div class="custom-control custom-checkbox">
                                        <input type="checkbox" class="custom-control-input" id="replicar">
                                        <label class="custom-control-label" for="replicar">Lançar também nos meses seguintes, até dezembro</label>
                                    </div>
                                    <div class="ajuda" id="ajuda_replicar">Grava um lançamento por mês (dia 1), do mês da referência até dezembro, com a observação de cada mês. Meses que já têm este lançamento ficam de fora.</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Situação</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-3"><div class="form-group"><label>Situação</label><div id="situacao_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Contrato de administração</label><div id="contrato_texto">—</div></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label>Ordem de repasse</label><div id="ordem_texto">—</div></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label>Cadastro</label><div id="cadastro_texto">—</div></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label>Última alteração</label><div id="alteracao_texto">—</div></div></div>
                        </div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/administration_extras') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('450.03') ?> href="<?= base_url('realty/administration_extras/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/administration_extras') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
