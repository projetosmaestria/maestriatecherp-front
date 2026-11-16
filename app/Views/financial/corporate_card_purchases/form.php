<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Lançar compra no cartão', 'edit' => 'Editar compra no cartão', 'view' => 'Compra no cartão corporativo'][$method] ?? '';
$parcelas = range(1, 24);
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <p>Cada parcela vira um título do contas a pagar na fatura certa do cartão, pelo dia de fechamento</p>
            </div>
            <div id="selos_compra"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1035.06', 'data-aviso-alterar') ?> <?= bloqueio_permissao('1035.06', 'data-aviso-comprovante') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false" data-cartao-inicial="<?= $novo && !empty($cartao) ? (int) $cartao : '' ?>">
            <?php if (!$novo): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="alert alert-info d-none" id="aviso_travada" role="status"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Compra</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="cartao" class="obrigatorio">Cartão</label>
                                <select id="cartao" class="form-control campo-financeiro" <?= $bloqueio ?>>
                                    <option value="">Escolha o cartão</option>
                                </select>
                                <div class="ajuda" id="ajuda_cartao"></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="portador">Portador</label>
                                <select id="portador" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Sem portador</option>
                                </select>
                                <div class="ajuda">Quem fez a compra (titular ou adicional do cartão).</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="data" class="obrigatorio">Data da compra</label>
                                <input type="date" id="data" class="form-control campo-financeiro" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="documento">Documento</label>
                                <input type="text" id="documento" class="form-control" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="120" autocomplete="off" placeholder="O que foi comprado" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor (R$)</label>
                                <input type="text" id="valor" class="form-control text-right campo-financeiro" inputmode="decimal" placeholder="0,00" autocomplete="off" maxlength="16" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="parcelas" class="obrigatorio">Parcelas</label>
                                <select id="parcelas" class="form-control campo-financeiro" <?= $bloqueio ?>>
                                    <?php foreach ($parcelas as $p): ?>
                                        <option value="<?= $p ?>"><?= $p === 1 ? 'À vista' : $p . 'x' ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="fornecedor_texto">Loja</label>
                                <div class="input-group">
                                    <input type="text" id="fornecedor_texto" class="form-control" readonly placeholder="Sem loja cadastrada: vale o emissor do cartão">
                                    <input type="hidden" id="fornecedor">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btnBuscarFornecedor" title="Buscar a loja (fornecedor)"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">Fornecedor do título no contas a pagar.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Parcelamento e limite, calculados pela API a cada mudança -->
            <div class="card" id="card_simulacao">
                <div class="card-header"><h2 class="card-title">Parcelas e limite</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-7">
                            <div id="painel_parcelas"><p class="text-muted small">Escolha o cartão, a data e o valor para ver em que fatura cai cada parcela.</p></div>
                        </div>
                        <div class="col-12 col-lg-5">
                            <div id="painel_limite"></div>
                        </div>
                    </div>
                    <div class="campo-alerta d-none" id="avisos_simulacao" role="alert"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Classificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="plano_texto" class="obrigatorio">Plano financeiro</label>
                                <div class="input-group">
                                    <input type="text" id="plano_texto" class="form-control" readonly placeholder="Escolha o plano">
                                    <input type="hidden" id="plano">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnBuscarPlano" title="Buscar plano financeiro"><i class="fas fa-search"></i></button></div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">O DRE vê a compra por este plano.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="centro_texto">Centro de custo</label>
                                <div class="input-group">
                                    <input type="text" id="centro_texto" class="form-control" readonly placeholder="Sem centro de custo">
                                    <input type="hidden" id="centro">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnBuscarCentro" title="Buscar centro de custo"><i class="fas fa-search"></i></button></div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="projeto_texto">Projeto</label>
                                <div class="input-group">
                                    <input type="text" id="projeto_texto" class="form-control" readonly placeholder="Sem projeto">
                                    <input type="hidden" id="projeto">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnBuscarProjeto" title="Buscar projeto"><i class="fas fa-search"></i></button></div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="observacao">Observação</label>
                        <textarea id="observacao" class="form-control" rows="2" maxlength="255" <?= $bloqueio ?>></textarea>
                    </div>
                </div>
            </div>

            <!-- Prestação de contas -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Comprovantes</h2>
                    <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btnAnexar" <?= bloqueio_permissao('1035.06') ?>><i class="fas fa-paperclip mr-1"></i> Anexar comprovante</button>
                </div>
                <div class="card-body pb-2">
                    <div class="campo-alerta d-none" id="aviso_comprovante" role="alert"></div>
                    <ul class="list-unstyled mb-1" id="lista_comprovantes"></ul>
                    <div class="ajuda">PDF ou imagem (JPG, PNG, WEBP ou HEIC) de até 5 MB.<?= $novo ? ' Os arquivos escolhidos agora são anexados ao lançar a compra.' : '' ?></div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/corporate_card_purchases') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <button type="button" class="btn btn-outline-danger" id="btn_excluir" <?= bloqueio_permissao('1035.04') ?>><i class="fas fa-trash-alt mr-1"></i> Excluir</button>
                    <a <?= bloqueio_permissao('1035.06') ?> href="<?= base_url('financial/corporate_card_purchases/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/corporate_card_purchases' . ($novo ? '' : '/view/' . $id)) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> <?= $novo ? 'Lançar compra' : 'Salvar' ?></button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
