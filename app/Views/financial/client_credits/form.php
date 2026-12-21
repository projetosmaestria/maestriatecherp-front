<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
// Como no desktop: cliente, tipo, valor e data só no lançamento novo; depois só histórico e característica mudam
$bloqueio = $leitura ? 'disabled' : '';
$bloqueioNovo = $novo ? '' : 'disabled';
$titulo = ['create' => 'Novo lançamento de crédito', 'edit' => 'Editar lançamento de crédito', 'view' => 'Lançamento de crédito'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div id="selos_lancamento"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('132.01', 'data-aviso-recalcular') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if (!$novo): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Lançamento</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="cliente_texto" class="obrigatorio">Cliente</label>
                                <div class="input-group">
                                    <input type="text" id="cliente_texto" class="form-control" readonly placeholder="<?= $novo ? 'Clique em buscar para escolher o cliente' : '' ?>">
                                    <input type="hidden" id="cliente" value="<?= $novo && !empty($cliente) ? (int) $cliente : '' ?>">
                                    <?php if ($novo): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btnBuscarCliente" title="Buscar cliente"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda" id="ajuda_cliente"><?= $novo ? 'O crédito é do cliente e vale em qualquer empresa.' : '' ?></div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="data">Data</label>
                                <input type="text" id="data" class="form-control" disabled>
                                <?php if ($novo): ?><div class="ajuda">Sempre a data de hoje.</div><?php endif ?>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor</label>
                                <input type="text" id="valor" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off" maxlength="16" <?= $bloqueioNovo ?>>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo</label>
                                <select id="tipo" class="form-control" data-segmentos <?= $bloqueioNovo ?>>
                                    <option value="C" data-rotulo="Crédito" selected>Crédito (soma no saldo)</option>
                                    <option value="D" data-rotulo="Débito">Débito (tira do saldo)</option>
                                </select>
                                <div class="ajuda">O débito também diminui o crédito liberado do cliente.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="caracteristica">Característica</label>
                                <select id="caracteristica" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="N" selected>Normal</option>
                                    <option value="E">Especial</option>
                                </select>
                                <div class="ajuda">Especial separa créditos de natureza diferente (ex.: garantia) nos filtros e no extrato.</div>
                            </div>
                        </div>
                    </div>
                    <?php if ($novo): ?>
                        <div class="form-group mb-2">
                            <div class="custom-control custom-checkbox">
                                <input type="checkbox" class="custom-control-input" id="antecipacao_pedido">
                                <label class="custom-control-label" for="antecipacao_pedido">Recebimento antecipado de pedido</label>
                            </div>
                            <div class="ajuda">Marque quando o crédito é um pagamento antecipado do cliente para um pedido de venda: pela Reforma Tributária, ele precisa da nota de débito, emitida com os itens do pedido em Vendas &gt; Faturamento &gt; Notas de débito de antecipações.</div>
                        </div>
                        <div class="form-group d-none" id="grupo_pedido">
                            <label for="pedido_texto" class="obrigatorio">Pedido de venda</label>
                            <div class="input-group">
                                <input type="text" id="pedido_texto" class="form-control" readonly placeholder="Clique em buscar para escolher o pedido do cliente">
                                <input type="hidden" id="pedido">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscarPedido" title="Buscar pedido"><i class="fas fa-search"></i></button>
                                </div>
                            </div>
                            <div class="ajuda">Pedido do mesmo cliente, aprovado e com saldo a faturar, de uma empresa liberada para você.</div>
                        </div>
                    <?php endif ?>
                    <div class="form-group">
                        <label for="historico">Histórico</label>
                        <textarea id="historico" class="form-control" rows="3" maxlength="255" <?= $bloqueio ?>></textarea>
                        <div class="ajuda"><span id="historico_qtd">0</span> de 255 caracteres. Explique o motivo do lançamento.</div>
                    </div>
                </div>
            </div>

            <!-- Saldo do cliente escolhido -->
            <div class="card d-none" id="card_saldo">
                <div class="card-header"><h2 class="card-title">Saldo de crédito do cliente</h2></div>
                <div class="card-body pb-1" id="saldo_cliente"></div>
            </div>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Origem</h2></div>
                    <div class="card-body" id="origem">—</div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/client_credits') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <button type="button" class="btn btn-outline-danger d-none" id="btn_excluir" <?= has_permission('123.04') ? '' : bloqueio_permissao('123.04') ?>><i class="fas fa-trash-alt mr-1"></i> Excluir</button>
                    <a <?= bloqueio_permissao('123.03') ?> href="<?= base_url('financial/client_credits/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/client_credits' . ($novo ? '' : '/view/' . $id)) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> <?= $novo ? 'Lançar' : 'Salvar' ?></button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
