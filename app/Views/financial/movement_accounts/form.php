<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova conta movimento', 'edit' => 'Editar conta movimento', 'view' => 'Conta movimento'][$method] ?? 'Conta movimento';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <small class="text-muted"><?= $method == 'create' ? 'Preencha os dados da conta movimento para registrar transações bancárias e financeiras.' : '' ?></small>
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
        <form id="form-conta-movimento" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Dados da Conta -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados da Conta</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?php if ($method == 'view' || $method == 'edit'): ?>
                            <div class="col-12 col-md-3 col-xl-2">
                                <div class="form-group">
                                    <label for="codigo">Código</label>
                                    <input type="text" class="form-control" id="codigo" name="codigo" readonly disabled>
                                </div>
                            </div>
                        <?php endif ?>

                        <div class="col-12 <?= ($method == 'view' || $method == 'edit') ? 'col-md-5 col-xl-6' : 'col-md-7 col-xl-8' ?>">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Descrição da conta</label>
                                <input type="text" class="form-control" id="nome" name="nome" placeholder="Ex: Banco do Brasil - Conta Corrente" maxlength="50" <?= $bloqueio ?>>
                            </div>
                        </div>

                        <div class="col-12 col-md-4 col-xl-4">
                            <div class="form-group">
                                <label for="tipo_conta" class="obrigatorio">Tipo de Conta</label>
                                <select id="tipo_conta" name="tipo_conta" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione...</option>
                                    <option value="B">Bancária</option>
                                    <option value="C">Caixa</option>
                                    <option value="F">Financeiro</option>
                                    <option value="T">Transição</option>
                                </select>
                            </div>
                        </div>

                        <div class="col-12 col-xl-6">
                            <div class="form-group">
                                <label for="filial_id" class="obrigatorio">Empresa / Filial</label>
                                <div class="input-group">
                                    <input type="hidden" id="filial_id" name="filial_id">
                                    <span id="filial-texto" class="form-control span_input" style="cursor: pointer;" title="Clique para selecionar"></span>
                                    <div class="input-group-append">
                                        <button type="button" id="filial-buscar" class="btn btn-default" title="Buscar filial" <?= $bloqueio ?>>
                                            <i class="fa fa-search"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <?php if ($method == 'view' || $method == 'edit'): ?>
                            <div class="col-12 col-md-3 col-xl-3">
                                <div class="form-group">
                                    <label for="saldo_sistema">Saldo Sistema</label>
                                    <input type="text" class="form-control text-right" id="saldo_sistema" name="saldo_sistema" readonly disabled>
                                </div>
                            </div>
                            <div class="col-12 col-md-3 col-xl-3">
                                <div class="form-group">
                                    <label for="saldo_conciliado">Saldo Conciliado</label>
                                    <input type="text" class="form-control text-right" id="saldo_conciliado" name="saldo_conciliado" readonly disabled>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <!-- Dados Bancários -->
            <div class="card" id="secao_dados_bancarios">
                <div class="card-header"><h2 class="card-title">Dados Bancários</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-6">
                            <div class="form-group">
                                <label for="banco_id" id="rotulo_banco">Banco</label>
                                <div class="input-group">
                                    <input type="hidden" id="banco_id" name="banco_id">
                                    <span id="banco-texto" class="form-control span_input" style="cursor: pointer;" title="Clique para selecionar"></span>
                                    <div class="input-group-append">
                                        <button type="button" id="banco-buscar" class="btn btn-default" title="Buscar banco" <?= $bloqueio ?>>
                                            <i class="fa fa-search"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="col-12 col-md-3 col-xl-3">
                            <div class="form-group">
                                <label for="agencia">Agência</label>
                                <input type="text" class="form-control" id="agencia" name="agencia" placeholder="Ex: 1234-5" maxlength="10" <?= $bloqueio ?>>
                            </div>
                        </div>

                        <div class="col-12 col-md-3 col-xl-3">
                            <div class="form-group">
                                <label for="conta">Conta Corrente</label>
                                <input type="text" class="form-control" id="conta" name="conta" placeholder="Ex: 123456-7" maxlength="20" <?= $bloqueio ?>>
                            </div>
                        </div>

                        <div class="col-12 col-md-6 col-xl-6">
                            <div class="form-group">
                                <label for="titular">Titular da Conta</label>
                                <input type="text" class="form-control" id="titular" name="titular" placeholder="Nome do titular ou razão social" maxlength="100" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/movement_accounts') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('122.03') ?> href="<?= base_url('financial/movement_accounts/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/movement_accounts') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>