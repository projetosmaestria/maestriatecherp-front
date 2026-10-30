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

            <div class="secoes-recolhiveis mt-3">
                <!-- Conciliadora (XKEY Conciliação): contas da baixa dos cartões e cartões integrados -->
                <div class="card" id="card_conciliadora">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_conciliadora" role="button" aria-expanded="false" aria-controls="secao_conciliadora">
                            <span>Conciliadora (cartões) <small class="d-none d-md-inline">· taxa, antecipação e cartões integrados <span id="conciliadora_resumo"></span></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_conciliadora" class="collapse">
                        <div class="card-body pb-1">
                            <p class="ajuda mb-3">Usado na conciliação de cartões pela Conciliadora: ao baixar um recebimento de cartão desta conta, a taxa da administradora e a antecipação viram contas a pagar já baixadas, com o fornecedor, o plano financeiro e o tipo de pagamento abaixo.</p>
                            <?php
                            $buscaConciliadora = function (string $campo, string $rotulo, string $titulo) use ($bloqueio) {
                                return '<div class="form-group"><label for="' . $campo . '-buscar">' . $rotulo . '</label><div class="input-group">'
                                    . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
                                    . '<span id="' . $campo . '-texto" class="form-control span_input campo-conciliadora" data-campo="' . $campo . '" style="cursor: pointer;" title="Clique para selecionar"></span>'
                                    . '<div class="input-group-append"><button type="button" id="' . $campo . '-buscar" class="btn btn-default btn-busca-conciliadora" data-campo="' . $campo . '" title="Buscar ' . $titulo . '" ' . $bloqueio . '><i class="fa fa-search"></i></button></div>'
                                    . '</div></div>';
                            };
                            ?>
                            <h3 class="h6 font-weight-bold mb-2">Taxa da administradora</h3>
                            <div class="row">
                                <div class="col-12 col-md-6"><?= $buscaConciliadora('fornecedor_conciliadora_id', 'Fornecedor', 'fornecedor') ?></div>
                                <div class="col-12 col-md-6"><?= $buscaConciliadora('tipo_pagamento_conciliadora_id', 'Tipo de pagamento', 'tipo de pagamento') ?></div>
                                <div class="col-12 col-md-6"><?= $buscaConciliadora('plano_financeiro_conciliadora_id', 'Plano financeiro', 'plano financeiro') ?></div>
                                <div class="col-12 col-md-6"><?= $buscaConciliadora('centro_custo_conciliadora_id', 'Centro de custo <small class="text-muted">(opcional)</small>', 'centro de custo') ?></div>
                            </div>
                            <h3 class="h6 font-weight-bold mb-2 mt-2">Antecipação</h3>
                            <p class="ajuda mb-2">Usa o mesmo fornecedor e tipo de pagamento da taxa.</p>
                            <div class="row">
                                <div class="col-12 col-md-6"><?= $buscaConciliadora('plano_antecipacao_conciliadora_id', 'Plano financeiro', 'plano financeiro da antecipação') ?></div>
                                <div class="col-12 col-md-6"><?= $buscaConciliadora('centro_antecipacao_conciliadora_id', 'Centro de custo <small class="text-muted">(opcional)</small>', 'centro de custo da antecipação') ?></div>
                            </div>

                            <?php if ($method != 'create'): ?>
                                <h3 class="h6 font-weight-bold mb-2 mt-2">Cartões da conta</h3>
                                <p class="ajuda mb-2">Marque os cartões que a Conciliadora acompanha e escolha o produto e o meio de captura de cada um, como estão cadastrados na Conciliadora.</p>
                                <div class="alert alert-warning small py-2 d-none" id="conciliadora_aviso_listas" role="status"></div>
                                <div id="conciliadora_cartoes"><p class="text-muted">Carregando...</p></div>
                            <?php else: ?>
                                <p class="ajuda">Os cartões da conta são cadastrados no SAX desktop; depois de salvar a conta, a integração de cada cartão aparece aqui.</p>
                            <?php endif ?>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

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