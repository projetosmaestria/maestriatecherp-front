<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo nível de margem', 'edit' => 'Editar nível de margem', 'view' => 'Nível de margem'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Nível ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-sm-4 col-md-2">
                            <div class="form-group">
                                <label for="sigla" class="obrigatorio">Sigla</label>
                                <input type="text" class="form-control text-center font-weight-bold" id="sigla" name="sigla" maxlength="1" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Uma letra (A a Z), gravada no produto.</div>
                                <div class="campo-alerta d-none" id="sigla_alerta"></div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-8 col-md-10">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="200" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Para que serve o nível (ex.: produtos de giro rápido, linha premium). Aparece na escolha do nível no cadastro de produtos.</div>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mb-2">O nível agrupa produtos que seguem a mesma margem de lucro. Em cada tabela de preços é definido o LBV padrão (margem de lucro sobre o preço de venda) de cada nível; ao escolher o nível no produto, esse LBV já vem preenchido no preço da tabela.</p>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso e LBV padrão por tabela</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-4">
                                <div class="form-group">
                                    <label>Produtos</label>
                                    <div class="form-control-plaintext" id="uso_produtos">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-4">
                                <div class="form-group">
                                    <label>Preços de produtos nas tabelas</label>
                                    <div class="form-control-plaintext" id="uso_precos">—</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Tabelas com LBV padrão</label>
                                    <div class="form-control-plaintext" id="uso_tabelas">—</div>
                                </div>
                            </div>
                        </div>
                        <div class="table-responsive d-none" id="bloco_tabelas">
                            <table class="table table-sm grid-padrao mb-2">
                                <thead><tr><th>Tabela de preços</th><th class="text-right">LBV padrão</th></tr></thead>
                                <tbody id="lista_tabelas"></tbody>
                            </table>
                        </div>
                        <p class="ajuda" id="uso_aviso"></p>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('purchase/margin_levels') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('372.03') ?> href="<?= base_url('purchase/margin_levels/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('purchase/margin_levels') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
