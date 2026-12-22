<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova ordem de faturamento', 'edit' => 'Editar ordem de faturamento', 'view' => 'Ordem de faturamento'][$method] ?? 'Ordem de faturamento';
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

<div class="content tela" data-modo="<?= esc($method) ?>" <?= $avisos_acoes ?>>
    <div class="container-fluid">
        <form id="form-ordem" novalidate onsubmit="return false">
            <?php if (!$novo): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php else: ?>
                <input type="hidden" id="copiar" value="<?= esc($copiar ?? '') ?>">
            <?php endif ?>
            <div class="alert alert-warning d-none" id="avisos_ordem"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Cobrança</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" <?= $bloqueio ?>>
                                    <option value="">Escolha a empresa</option>
                                </select>
                                <div class="ajuda">São cobrados os locatários com locação ativa nesta empresa. Box sem locação é cobrado dos proprietários.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="servico" class="obrigatorio">Tipo</label>
                                <select class="form-control" id="servico" <?= $bloqueio ?>>
                                    <option value="">Escolha o tipo</option>
                                    <option value="C">Condomínio</option>
                                    <option value="P">Publicidade</option>
                                </select>
                                <div class="ajuda" id="ajuda_servico"></div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor da ordem (R$)</label>
                                <input type="number" class="form-control text-right" id="valor" min="0.01" max="99999999.99" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                                <div class="ajuda">Dividido pelo coeficiente de cada box. Os extras somam à parte.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao">Descrição</label>
                                <input type="text" class="form-control" id="descricao" maxlength="100" placeholder="Ex.: Condomínio 01/2027" <?= $bloqueio ?>>
                                <div class="ajuda">Vai para a observação da nota e o histórico do título.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_fatur" class="obrigatorio">Faturamento</label>
                                <input type="date" class="form-control" id="data_fatur" <?= $bloqueio ?>>
                                <div class="ajuda">Data das notas.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="vencimento" class="obrigatorio">Vencimento</label>
                                <input type="date" class="form-control" id="vencimento" <?= $bloqueio ?>>
                                <div class="ajuda">Entram os extras que vencem até este dia.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Nota e título</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label for="transacao" class="obrigatorio">Transação</label>
                                <select class="form-control" id="transacao" <?= $bloqueio ?>><option value="">Escolha a empresa primeiro</option></select>
                                <div class="ajuda" id="ajuda_transacao"></div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-4 col-lg-2">
                            <div class="form-group">
                                <label for="serie" class="obrigatorio">Série</label>
                                <select class="form-control" id="serie" <?= $bloqueio ?>><option value="">—</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-sm-8 col-lg-5">
                            <div class="form-group">
                                <label for="plano_texto" class="obrigatorio">Plano financeiro</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="plano_texto" readonly placeholder="Escolha o plano financeiro">
                                    <input type="hidden" id="plano_financeiro">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_plano" title="Buscar plano financeiro"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($leitura): ?>
                <div class="card" id="card_previa">
                    <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                        <h2 class="card-title mb-0" id="titulo_previa">Prévia por box</h2>
                        <div class="d-flex flex-wrap ml-auto" style="gap:.5rem" id="acoes_previa"></div>
                    </div>
                    <div class="card-body" id="corpo_previa" aria-live="polite"></div>
                </div>
            <?php endif ?>
            <?php if (!$novo): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/shopping_billing_orders') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('707.03') ?> href="<?= base_url('realty/shopping_billing_orders/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/shopping_billing_orders') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
