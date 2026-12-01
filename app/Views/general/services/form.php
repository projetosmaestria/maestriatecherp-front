<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo serviço', 'edit' => 'Alterar serviço', 'view' => 'Serviço'][$method] ?? '';
$moeda = fn($id, $rotulo, $ajuda = '') => '<div class="form-group"><label for="' . $id . '">' . $rotulo . '</label><div class="input-group"><div class="input-group-prepend"><span class="input-group-text">R$</span></div>'
    . '<input type="text" id="' . $id . '" class="form-control text-right" inputmode="decimal" autocomplete="off" ' . $bloqueio . '></div>' . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '') . '</div>';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_servico"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>"
    <?= bloqueio_permissao('013.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('013.04', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('013.06', 'data-aviso-clientes') ?> <?= bloqueio_permissao('013.07', 'data-aviso-fornecedores') ?> <?= bloqueio_permissao('013.07', 'data-aviso-fornecedores-compras') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Serviço</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <textarea id="descricao" class="form-control" rows="2" maxlength="255" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">Sai na nota, no orçamento e na ordem de serviço. Até 255 caracteres; não se repete.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="grupo" class="obrigatorio">Grupo</label>
                                <select id="grupo" class="form-control" <?= $bloqueio ?>><option value="">Escolha o grupo</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="tipo_servico">Tipo de serviço</label>
                                <select id="tipo_servico" class="form-control" <?= $bloqueio ?>><option value="0">Sem tipo</option></select>
                                <div class="ajuda">Item da lista de serviços (LC 116), usado na nota de serviço.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="outro_codigo">Outro código</label>
                                <input type="text" id="outro_codigo" class="form-control" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="ativo">Situação</label>
                                <select id="ativo" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="S" selected>Ativo</option>
                                    <option value="N">Inativo</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 d-none" id="campo_modelo">
                            <div class="form-group">
                                <label for="modelo" class="obrigatorio">Modelo do veículo</label>
                                <select id="modelo" class="form-control" <?= $bloqueio ?>><option value="0">Escolha o modelo</option></select>
                                <div class="ajuda">Oficina: o serviço é do modelo (e da marca dele) <span id="marca_modelo"></span>.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Valores e garantia</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-lg-3"><?= $moeda('valor', 'Preço de venda') ?></div>
                        <div class="col-6 col-lg-3"><?= $moeda('custo_medio', 'Custo médio', 'Alterar recalcula o custo dos produtos que usam o serviço na estrutura.') ?></div>
                        <div class="col-6 col-lg-3"><?= $moeda('ultimo_custo', 'Último custo') ?></div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="garantia">Garantia (meses)</label>
                                <input type="number" id="garantia" class="form-control text-right" min="0" max="999" step="1" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Nota de serviço de comunicação e energia</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="classificacao">Classificação do item de documento fiscal (modelos 21 e 22)</label>
                                <select id="classificacao" class="form-control" <?= $bloqueio ?>></select>
                                <div class="ajuda">Só para quem emite nota de telecomunicação (modelo 22) ou de energia elétrica (modelo 21). Os demais deixam "Serviço não informado".</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group"><label>Cadastro</label><input type="text" id="cadastro" class="form-control" disabled></div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso do serviço</h2></div>
                    <div class="card-body" id="uso_servico"><p class="text-muted mb-0">Carregando…</p></div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/services') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_servico"></div>
                    </div>
                    <a <?= bloqueio_permissao('013.03') ?> href="<?= base_url('general/services/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/services' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
