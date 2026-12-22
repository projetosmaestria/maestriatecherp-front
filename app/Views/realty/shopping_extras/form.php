<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo extra', 'edit' => 'Editar extra', 'view' => 'Extra'][$method] ?? 'Extra';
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
            <?php if (!$novo): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php else: ?>
                <input type="hidden" id="copiar" value="<?= esc($copiar ?? '') ?>">
            <?php endif ?>
            <div class="alert alert-warning d-none" id="avisos_extra"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Cobrança</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" <?= $novo ? '' : 'disabled' ?>>
                                    <option value="">Escolha a empresa</option>
                                </select>
                                <div class="ajuda"><?= $novo ? 'O extra é cobrado do locatário que o box tem nesta empresa.' : 'A empresa não muda depois do lançamento.' ?></div>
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
                        <div class="col-12 col-sm-6">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo de cobrança</label>
                                <select class="form-control" id="tipo" <?= $bloqueio ?>>
                                    <option value="">Escolha o tipo</option>
                                    <option value="C">Condomínio</option>
                                    <option value="P">Publicidade</option>
                                    <option value="M">Individual</option>
                                </select>
                                <div class="ajuda" id="ajuda_tipo"></div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6">
                            <div class="form-group">
                                <label for="deb_cre" class="obrigatorio">Débito ou crédito</label>
                                <select class="form-control" id="deb_cre" <?= $bloqueio ?>>
                                    <option value="D">Débito</option>
                                    <option value="C">Crédito</option>
                                </select>
                                <div class="ajuda" id="ajuda_deb_cre"></div>
                            </div>
                        </div>
                        <?php if (!$novo): ?>
                            <div class="col-12 col-lg-6">
                                <div class="form-group">
                                    <label for="box_texto" class="obrigatorio">Box</label>
                                    <div class="input-group">
                                        <input type="text" class="form-control" id="box_texto" readonly placeholder="Escolha o box">
                                        <input type="hidden" id="box">
                                        <?php if (!$leitura): ?>
                                            <div class="input-group-append">
                                                <button type="button" class="btn btn-outline-secondary" id="btn_buscar_box" title="Buscar box"><i class="fas fa-search"></i></button>
                                            </div>
                                        <?php endif ?>
                                    </div>
                                    <div class="ajuda" id="info_box"></div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label for="valor" class="obrigatorio">Valor (R$)</label>
                                    <input type="number" class="form-control text-right" id="valor" min="0.01" max="99999999.99" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label for="vencimento" class="obrigatorio">Vencimento</label>
                                    <input type="date" class="form-control" id="vencimento" <?= $bloqueio ?>>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <?php if ($novo): ?>
                <div class="card">
                    <div class="card-header d-flex align-items-center">
                        <h2 class="card-title mb-0">Boxes e valores</h2>
                        <button type="button" class="btn btn-outline-primary btn-sm ml-auto" id="btn_adicionar_box"><i class="fas fa-plus mr-1"></i> Adicionar boxes</button>
                    </div>
                    <div class="card-body">
                        <div id="mesmo_valor" class="form-row align-items-end d-none">
                            <div class="form-group col-7 col-sm-4 col-lg-3">
                                <label for="valor_todos">Mesmo valor para todos (R$)</label>
                                <input type="number" class="form-control text-right" id="valor_todos" min="0.01" max="99999999.99" step="0.01" inputmode="decimal">
                            </div>
                            <div class="form-group col-5 col-sm-3">
                                <button type="button" class="btn btn-outline-secondary" id="btn_valor_todos">Aplicar</button>
                            </div>
                        </div>
                        <div id="lista_boxes"></div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header"><h2 class="card-title">Parcelas</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-12 col-sm-4 col-lg-3">
                                <div class="form-group">
                                    <label for="vencimento" class="obrigatorio">Vencimento da 1ª parcela</label>
                                    <input type="date" class="form-control" id="vencimento">
                                </div>
                            </div>
                            <div class="col-6 col-sm-4 col-lg-3">
                                <div class="form-group">
                                    <label for="parcelas" class="obrigatorio">Quantidade</label>
                                    <input type="number" class="form-control text-right" id="parcelas" min="1" max="120" step="1" value="1" inputmode="numeric">
                                </div>
                            </div>
                            <div class="col-6 col-sm-4 col-lg-3">
                                <div class="form-group">
                                    <label for="dia_vencimento">Dia das seguintes</label>
                                    <input type="number" class="form-control text-right" id="dia_vencimento" min="1" max="31" step="1" inputmode="numeric" disabled>
                                </div>
                            </div>
                            <div class="col-12">
                                <div class="ajuda mb-2">O valor de cada box se repete em todas as parcelas (não é dividido). Nos meses mais curtos, a parcela vence no último dia do mês.</div>
                                <div id="previa_parcelas" class="mb-3" aria-live="polite"></div>
                            </div>
                        </div>
                    </div>
                </div>
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Observação</h2></div>
                <div class="card-body pb-1">
                    <div class="form-group">
                        <label for="observacao" class="sr-only">Observação</label>
                        <textarea class="form-control" id="observacao" rows="2" maxlength="255" <?= $bloqueio ?>></textarea>
                        <?php if ($novo): ?>
                            <div class="ajuda">Se ficar em branco, é preenchida com o box, o serviço, a parcela e o lote.</div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Situação</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-3"><div class="form-group"><label>Situação</label><div id="situacao_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Lote</label><div id="lote_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Parcela</label><div id="parcela_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Cadastro</label><div id="cadastro_texto">—</div></div></div>
                        </div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/shopping_extras') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('179.03') ?> href="<?= base_url('realty/shopping_extras/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/shopping_extras') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
