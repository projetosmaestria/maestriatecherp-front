<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova correção do inventário SPED', 'edit' => 'Editar correção do inventário SPED', 'view' => 'Correção do inventário SPED'][$method] ?? 'Correção do inventário SPED';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_lancamento"></small></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-correcao" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="alert alert-warning d-none mb-3" id="alerta_bloqueio" role="alert"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Inventário</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="inventario_texto" class="obrigatorio">Inventário encerrado</label>
                                <div class="input-group">
                                    <input type="hidden" id="inventario_id">
                                    <button type="button" id="inventario_texto" class="form-control text-left text-truncate" <?= $bloqueio ?>>Selecione o inventário</button>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-default" id="inventario_buscar" title="Buscar o inventário"><i class="fa fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Vem o último inventário encerrado das empresas liberadas para você. A correção só vale para inventário encerrado.</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label>Empresa</label>
                                <div class="form-control-plaintext" id="inv_empresa">—</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label>Data inicial</label>
                                <div class="form-control-plaintext" id="inv_data_inicial">—</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label>Data final</label>
                                <div class="form-control-plaintext" id="inv_data_final">—</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label>Situação</label>
                                <div class="form-control-plaintext" id="inv_situacao">—</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Correção</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="produto_texto" class="obrigatorio">Produto</label>
                                <div class="input-group">
                                    <input type="hidden" id="produto">
                                    <button type="button" id="produto_texto" class="form-control text-left text-truncate" <?= $bloqueio ?>>Selecione o produto</button>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-default" id="produto_buscar" title="Buscar o produto entre os itens do inventário"><i class="fa fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Só os produtos que são itens do inventário escolhido.</div>
                                <?php endif ?>
                                <div class="campo-alerta text-danger d-none" id="alerta_produto"></div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-4">
                            <div class="form-group">
                                <label>Quantidade no inventário</label>
                                <div class="form-control-plaintext" id="qtde_inventario">—</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="quantidade" class="obrigatorio">Quantidade para correção</label>
                                <input type="text" class="form-control text-right" id="quantidade" inputmode="decimal" autocomplete="off" placeholder="0" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="ent_sai" class="obrigatorio">Entrada/Saída</label>
                                <select class="form-control" id="ent_sai" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                    <option value="E">Entrada</option>
                                    <option value="S">Saída</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_mvto" class="obrigatorio">Data da correção</label>
                                <input type="date" class="form-control" id="data_mvto" min="1901-01-01" max="2099-12-31" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Até a data final do inventário.</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label>Unidade</label>
                                <div class="form-control-plaintext" id="unidade">—</div>
                            </div>
                        </div>
                    </div>
                    <div class="ajuda mb-3">A quantidade é gravada na unidade padrão de entrada do produto, com os fatores dela. A correção é só para o SPED (bloco K280): não muda o estoque dos setores.</div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Lançamento</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Número do lançamento</label>
                                    <div class="form-control-plaintext" id="lanc_codigo">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Item no inventário</label>
                                    <div class="form-control-plaintext" id="lanc_item">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Fatores da unidade</label>
                                    <div class="form-control-plaintext" id="lanc_fatores">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Situação</label>
                                    <div class="form-control-plaintext" id="lanc_status">—</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('accounting/inventory_corrections') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <button type="button" class="btn btn-outline-secondary" id="btn_ver_inventario"><i class="fas fa-clipboard-list mr-1"></i> Ver o inventário</button>
                    <a href="<?= base_url('accounting/inventory_corrections/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar" <?= bloqueio_permissao('096.03') ?>><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('accounting/inventory_corrections') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <?php if ($method == 'create'): ?>
                        <button type="button" id="btn_salvar_outro" class="btn btn-outline-primary" title="Grava e prepara a próxima correção no mesmo inventário, com a mesma data e o mesmo tipo (entrada/saída)">
                            <i class="fas fa-plus mr-1"></i> Salvar e incluir outro
                        </button>
                    <?php endif ?>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
