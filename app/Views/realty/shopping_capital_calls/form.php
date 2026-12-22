<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova ordem de chamada de capital', 'edit' => 'Editar ordem de chamada de capital', 'view' => 'Ordem de chamada de capital'][$method] ?? 'Ordem de chamada de capital';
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
            <div class="alert d-none" id="situacao_cadastro" role="status"></div>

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
                                <div class="ajuda">Empresa que emite os títulos. São cobrados os proprietários de todos os boxes ativos.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor da ordem (R$)</label>
                                <input type="number" class="form-control text-right" id="valor" min="0.01" max="99999999.99" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                                <div class="ajuda">Dividido pelo coeficiente de chamada de capital de cada box e pela quota de cada proprietário.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao">Descrição</label>
                                <input type="text" class="form-control" id="descricao" maxlength="100" placeholder="Ex.: Reforma da fachada - 1ª parcela" <?= $bloqueio ?>>
                                <div class="ajuda">Vai para o histórico dos títulos.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_fatur" class="obrigatorio">Faturamento</label>
                                <input type="date" class="form-control" id="data_fatur" <?= $bloqueio ?>>
                                <div class="ajuda">Data de lançamento dos títulos.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="vencimento" class="obrigatorio">Vencimento</label>
                                <input type="date" class="form-control" id="vencimento" <?= $bloqueio ?>>
                                <div class="ajuda">Vencimento de todos os títulos.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Título</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="tipo_recebimento" class="obrigatorio">Tipo de recebimento</label>
                                <select class="form-control" id="tipo_recebimento" <?= $bloqueio ?>><option value="">Escolha a empresa primeiro</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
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
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="centro_texto">Centro de custo</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="centro_texto" readonly placeholder="Opcional">
                                    <input type="hidden" id="centro_custo">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_centro" title="Buscar centro de custo"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="observacao">Observação</label>
                                <textarea class="form-control" id="observacao" rows="2" maxlength="500" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">Fica só na ordem.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($leitura): ?>
                <div class="card" id="card_previa">
                    <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                        <h2 class="card-title mb-0" id="titulo_previa">Prévia por proprietário</h2>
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
                    <a href="<?= base_url('realty/shopping_capital_calls') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('719.03') ?> href="<?= base_url('realty/shopping_capital_calls/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/shopping_capital_calls') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
