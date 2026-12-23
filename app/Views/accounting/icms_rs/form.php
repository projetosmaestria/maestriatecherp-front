<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><span id="titulo_tipo">Importação e antecipação (RS)</span> <small class="text-muted" id="titulo_nota"></small></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-icms-rs" novalidate onsubmit="return false" data-modo="<?= esc($method) ?>">
            <input type="hidden" id="id" value="<?= esc($id) ?>">
            <div class="campo-alerta d-none mb-3" id="aviso_transmitido" role="status"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Nota</h2></div>
                <div class="card-body pb-1"><div class="row" id="dados_nota"></div></div>
            </div>

            <div class="card d-none" id="card_importacao">
                <div class="card-header"><h2 class="card-title">Importação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="data_desembaraco" class="obrigatorio">Data do desembaraço</label>
                                <input type="date" class="form-control" id="data_desembaraco" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?><div class="ajuda">Define o mês do débito.</div><?php endif ?>
                            </div>
                        </div>
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="forma_pagamento" class="obrigatorio">Forma de pagamento do ICMS</label>
                                <select class="form-control" id="forma_pagamento" <?= $bloqueio ?>></select>
                                <div class="ajuda" id="ajuda_forma"></div>
                            </div>
                        </div>
                    </div>
                    <div class="row d-none" id="grupo_guia">
                        <div class="col-12 col-md-4 col-xl-3">
                            <div class="form-group">
                                <label for="guia_tipo">Tipo da guia</label>
                                <select class="form-control" id="guia_tipo" <?= $bloqueio ?>></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-8 col-xl-3">
                            <div class="form-group">
                                <label for="guia_numero">Número da guia</label>
                                <input type="text" class="form-control" id="guia_numero" maxlength="60" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="guia_valor">Valor da guia</label>
                                <input type="text" class="form-control text-right" id="guia_valor" inputmode="decimal" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="guia_vencimento">Vencimento</label>
                                <input type="date" class="form-control" id="guia_vencimento" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="guia_pagamento">Pagamento</label>
                                <input type="date" class="form-control" id="guia_pagamento" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <div class="row d-none" id="grupo_autorizacao">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="autorizacao">Número da autorização</label>
                                <input type="text" class="form-control" id="autorizacao" inputmode="numeric" maxlength="15" autocomplete="off" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?><div class="ajuda">Autorização da Receita Estadual para compensar com saldo credor. Só algarismos.</div><?php endif ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Apuração do ICMS</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="mes_debito">Mês do débito</label>
                                <input type="month" class="form-control" id="mes_debito" disabled>
                                <?php if (!$leitura): ?><div class="ajuda" id="ajuda_debito"></div><?php endif ?>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="mes_credito">Mês do crédito</label>
                                <input type="month" class="form-control" id="mes_credito" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?><div class="ajuda" id="ajuda_credito"></div><?php endif ?>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="observacao">Observação</label>
                                <input type="text" class="form-control" id="observacao" maxlength="255" autocomplete="off" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?><div class="ajuda">Só para controle interno. Não vai no arquivo.</div><?php endif ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Itens</h2></div>
                <div class="card-body">
                    <?php if (!$leitura): ?><p class="ajuda mt-0" id="ajuda_itens"></p><?php endif ?>
                    <div id="lista_itens"></div>
                    <div class="d-flex flex-wrap justify-content-end" style="gap:.25rem 1.5rem" id="totais_itens" aria-live="polite"></div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('accounting/icms_rs') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a href="<?= base_url('accounting/icms_rs/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar" <?= bloqueio_permissao('1068.03') ?>><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('accounting/icms_rs') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
