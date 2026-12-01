<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo item da tabela Camex', 'edit' => 'Editar item da tabela Camex', 'view' => 'Item da tabela Camex'][$method] ?? 'Item da tabela Camex';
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
        <form id="form-camex" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center">
                    <h2 class="card-title">Identificação</h2>
                    <span class="ml-auto" id="selo_origem"></span>
                </div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-sm-7 col-md-4">
                            <div class="form-group">
                                <label for="ncm" class="obrigatorio">NCM</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="ncm" name="ncm" maxlength="10" inputmode="numeric" autocomplete="off" placeholder="0000.00.00" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_ncm" title="Buscar nas classificações fiscais"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda" id="ncm_descricao">Os 8 dígitos do NCM, que precisa estar cadastrado em Classificações fiscais.</div>
                            </div>
                        </div>
                        <div class="col-6 col-sm-5 col-md-2">
                            <div class="form-group">
                                <label for="ex">EX</label>
                                <input type="number" class="form-control" id="ex" name="ex" min="0" max="999" step="1" inputmode="numeric" autocomplete="off" value="0" <?= $bloqueio ?>>
                                <div class="ajuda">Exceção da TIPI; 0 quando não há.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="form-group">
                                <label for="aliquota">Alíquota (%)</label>
                                <input type="text" class="form-control" id="aliquota" name="aliquota" inputmode="decimal" maxlength="6" autocomplete="off" placeholder="0,00" <?= $bloqueio ?>>
                                <div class="ajuda">Informativa; de 0 a 100.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Produtos com este NCM</label>
                                    <div class="form-control-plaintext" id="uso_camex">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <textarea class="form-control" id="descricao" name="descricao" rows="3" maxlength="5000" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">Nome do produto ou serviço na lista (só informativo).</div>
                            </div>
                        </div>
                    </div>
                    <div class="alert alert-light border small mb-3">
                        <i class="fas fa-info-circle text-muted mr-1"></i>
                        Na emissão de notas do SAX desktop, produto com origem importada (1, 2, 3, 6, 7 ou 8) e NCM nesta tabela usa 4% como
                        alíquota interestadual no cálculo do DIFAL. O cadastro do produto mostra o aviso "Produto constante na tabela CAMEX".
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
                    <a href="<?= base_url('general/camex') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('473.03') ?> href="<?= base_url('general/camex/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/camex') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
