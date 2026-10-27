<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo caixa / carrinho', 'edit' => 'Editar caixa / carrinho', 'view' => 'Caixa / carrinho'][$method] ?? 'Caixa / carrinho';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Cadastro ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-caixa" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="empresa_id" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="empresa_id" name="empresa_id" <?= $method == 'create' ? '' : 'disabled' ?>>
                                    <option value="">Carregando...</option>
                                </select>
                                <?php if ($method == 'edit'): ?>
                                    <div class="ajuda">A empresa não muda depois do cadastro.</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="codigo" class="obrigatorio">Código / QR Code</label>
                                <input type="text" class="form-control" id="codigo" name="codigo" maxlength="100" autocomplete="off" placeholder="Ex.: CX-001" <?= $bloqueio ?>>
                                <div class="ajuda">O mesmo código lido pelo aplicativo na separação; único por empresa.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="150" autocomplete="off" placeholder="Ex.: Carrinho de separação 01" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="situacao">Situação</label>
                                <select class="form-control" id="situacao" name="situacao" <?= $bloqueio ?>>
                                    <option value="L">Livre</option>
                                    <option value="M">Manutenção</option>
                                </select>
                                <div class="ajuda" id="ajuda_situacao">Em uso e Aguardando conferência são definidas pela separação no aplicativo.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <!-- Uso atual (preenchido pela separação no aplicativo) -->
                <div class="card d-none" id="card_uso_atual">
                    <div class="card-header"><h2 class="card-title">Uso atual</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-12 col-md-3"><div class="form-group"><label>Fase</label><div class="form-control-plaintext" id="uso_fase">—</div></div></div>
                            <div class="col-12 col-md-3"><div class="form-group"><label>Usuário</label><div class="form-control-plaintext" id="uso_usuario">—</div></div></div>
                            <div class="col-12 col-md-3"><div class="form-group"><label>Pedido</label><div class="form-control-plaintext" id="uso_pedido">—</div></div></div>
                            <div class="col-12 col-md-3"><div class="form-group"><label>Desde</label><div class="form-control-plaintext" id="uso_desde">—</div></div></div>
                        </div>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?php if ($permissoes['pode_historico']): ?>
                        <div class="card">
                            <div class="card-header">
                                <a data-toggle="collapse" href="#secao_uso" role="button" aria-expanded="false" aria-controls="secao_uso">
                                    <span>Histórico de uso <small class="d-none d-md-inline">· quem usou, em que pedido e por quanto tempo</small></span>
                                    <i class="fas fa-angle-down"></i>
                                </a>
                            </div>
                            <div id="secao_uso" class="collapse">
                                <div class="card-body">
                                    <p class="text-muted mb-0" id="uso_status">Carregando...</p>
                                    <div class="table-responsive">
                                        <table class="table grid-padrao mb-0 d-none" id="tabela_uso">
                                            <thead><tr><th>Usuário</th><th>Pedido / cliente</th><th>Início</th><th>Fim</th><th>Situação</th></tr></thead>
                                            <tbody></tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/boxes') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <?php if ($permissoes['pode_alterar']): ?>
                        <a href="<?= base_url('general/boxes/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                    <?php endif ?>
                <?php else: ?>
                    <a href="<?= base_url('general/boxes') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
