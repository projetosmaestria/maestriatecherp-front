<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo cartão corporativo', 'edit' => 'Editar cartão corporativo', 'view' => 'Cartão corporativo'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div id="selos_cartao"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1035.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('1035.06', 'data-aviso-lancar') ?>
    <?= bloqueio_permissao('1035.06', 'data-aviso-capturar') ?> <?= bloqueio_permissao('002.01', 'data-aviso-emissor') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false" data-modo="<?= esc($method) ?>">
            <?php if (!$novo): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Limite (visualizar e editar) -->
            <div class="card d-none" id="card_limite">
                <div class="card-header"><h2 class="card-title">Limite</h2></div>
                <div class="card-body pb-1" id="limite_uso"></div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados do cartão</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="60" autocomplete="off" placeholder="Ex.: Visa Empresarial" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Escolha a empresa</option>
                                </select>
                                <div class="ajuda">O cartão é de uma empresa só: as compras e a fatura são títulos dela.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-3">
                            <div class="form-group">
                                <label for="ativo">Situação</label>
                                <select id="ativo" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="S" selected>Ativo</option>
                                    <option value="N">Inativo</option>
                                </select>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label for="emissor_texto" class="obrigatorio">Emissor (banco ou administradora)</label>
                                <div class="input-group">
                                    <input type="text" id="emissor_texto" class="form-control" readonly placeholder="<?= $leitura ? '' : 'Clique em buscar para escolher o fornecedor' ?>">
                                    <input type="hidden" id="emissor">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btnBuscarEmissor" title="Buscar fornecedor"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">Fornecedor do título da fatura.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="final">Final do cartão</label>
                                <input type="text" id="final" class="form-control" maxlength="4" inputmode="numeric" autocomplete="off" placeholder="0000" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="bandeira">Bandeira</label>
                                <input type="text" id="bandeira" class="form-control" maxlength="30" list="lista_bandeiras" autocomplete="off" <?= $bloqueio ?>>
                                <datalist id="lista_bandeiras">
                                    <option value="Visa"><option value="Mastercard"><option value="Elo"><option value="American Express"><option value="Hipercard">
                                </datalist>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="limite">Limite (R$)</label>
                                <input type="text" id="limite" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off" maxlength="16" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="dia_fechamento" class="obrigatorio">Dia de fechamento</label>
                                <input type="number" id="dia_fechamento" class="form-control" min="1" max="31" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="dia_vencimento" class="obrigatorio">Dia de vencimento</label>
                                <input type="number" id="dia_vencimento" class="form-control" min="1" max="31" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="ajuda mt-md-4" id="ajuda_ciclo">Compras até o dia de fechamento (inclusive) entram na fatura que fecha naquele dia; as do dia seguinte, na próxima. Se o vencimento é antes do fechamento, a fatura vence no mês seguinte.</div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Pagamento e regras</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="conta">Conta de pagamento da fatura</label>
                                <select id="conta" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Escolher ao pagar</option>
                                </select>
                                <div class="ajuda">Conta bancária sugerida ao pagar a fatura.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="tipo_pagamento">Tipo de pagamento ligado</label>
                                <select id="tipo_pagamento" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Nenhum</option>
                                </select>
                                <div class="ajuda">Títulos do contas a pagar com este tipo (nota de entrada paga com o cartão, pela web ou pelo desktop) entram sozinhos como compras do cartão, na fatura da data da nota. Um tipo liga a um cartão só.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="data_inicio">Início do controle</label>
                                <input type="date" id="data_inicio" class="form-control" <?= $bloqueio ?>>
                                <div class="ajuda">Só títulos lançados a partir desta data entram como compras (os antigos ficam como estão).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="comprovante_obrigatorio">Comprovante das compras</label>
                                <select id="comprovante_obrigatorio" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="N" selected>Opcional</option>
                                    <option value="S">Obrigatório</option>
                                </select>
                                <div class="ajuda">Obrigatório: a fatura só fecha com o comprovante anexado em todas as compras.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="limite_acao">Compra acima do limite</label>
                                <select id="limite_acao" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="A" selected>Só avisa</option>
                                    <option value="B">Bloqueia</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="aprovacao_alcada">Aprovação por alçada</label>
                                <select id="aprovacao_alcada" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="T" selected data-rotulo="A cada compra">A cada título (compra)</option>
                                    <option value="F" data-rotulo="Pela fatura">Pela fatura</option>
                                </select>
                                <div class="ajuda">Vale quando a empresa usa a aprovação de pagamentos por alçada. A cada título: cada compra, encargo e tarifa entra na aprovação, e a fatura fechada também. Pela fatura: as compras do cartão ficam fora da aprovação e só o título da fatura fechada passa por ela.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title">Portadores</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-sm btn-outline-primary" id="btnAdicionarPortador"><i class="fas fa-user-plus mr-1"></i> Adicionar portador</button>
                    <?php endif ?>
                </div>
                <div class="card-body pb-1">
                    <p class="ajuda mt-0">Titular e adicionais. Limite próprio em branco ou zero usa o limite do cartão. Portador com compras não sai do cartão: marque-o como inativo.</p>
                    <div id="lista_portadores"></div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_planos" role="button" aria-expanded="false" aria-controls="secao_planos">
                            <span>Planos financeiros e centro de custo <small class="d-none d-md-inline">· compras, juros, IOF, multa e tarifas</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_planos" class="collapse">
                        <div class="card-body pb-1">
                            <p class="ajuda mt-0">Sugeridos ao lançar compras e os encargos da fatura (juros do rotativo, IOF e multa digitados da fatura do banco) e a anuidade/tarifas.</p>
                            <div class="row">
                                <?php foreach (['plano_compras' => 'Plano das compras', 'plano_juros' => 'Plano dos juros do rotativo', 'plano_iof' => 'Plano do IOF', 'plano_multa' => 'Plano da multa', 'plano_tarifa' => 'Plano da anuidade e tarifas'] as $campo => $rotulo): ?>
                                    <div class="col-12 col-md-6">
                                        <div class="form-group">
                                            <label for="<?= $campo ?>"><?= $rotulo ?></label>
                                            <select id="<?= $campo ?>" class="form-control select-plano" <?= $bloqueio ?>><option value="">Nenhum</option></select>
                                        </div>
                                    </div>
                                <?php endforeach ?>
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="centro_custo">Centro de custo</label>
                                        <select id="centro_custo" class="form-control select-plano" <?= $bloqueio ?>><option value="">Nenhum</option></select>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_observacao" role="button" aria-expanded="false" aria-controls="secao_observacao">
                            <span>Observação</span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_observacao" class="collapse">
                        <div class="card-body pb-1">
                            <div class="form-group">
                                <label for="observacao" class="sr-only">Observação</label>
                                <textarea id="observacao" class="form-control" rows="3" maxlength="255" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">Até 255 caracteres.</div>
                            </div>
                        </div>
                    </div>
                </div>
                <?php if (!$novo): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/corporate_cards') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1035.06') ?> href="<?= base_url('financial/corporate_card_purchases/create?cartao=' . $id) ?>" class="btn btn-outline-primary"><i class="fas fa-plus mr-1"></i> Lançar compra</a>
                    <a <?= bloqueio_permissao('1035.03') ?> href="<?= base_url('financial/corporate_cards/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/corporate_cards' . ($novo ? '' : '/view/' . $id)) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
