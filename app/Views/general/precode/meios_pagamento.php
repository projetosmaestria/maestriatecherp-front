<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Meios de Pagamento/Recebimento Precode (uFrmMeioPagamentoPrecode do desktop): o tipo de recebimento do Maestria ERP de cada
 * meio de pagamento da Precode, por empresa. Montado por meios_pagamento.js.
 */
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Meios de Pagamento Precode</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-precode', 'a Integração Precode') ?>
                <button type="button" id="btnGravar" class="btn btn-primary" disabled><i class="fas fa-save mr-1"></i> Gravar</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="alert alert-warning d-none" id="aviso"></div>
        <div class="card">
            <div class="card-body">
                <div class="form-row align-items-end">
                    <div class="form-group col-md-5">
                        <label for="empresa">Empresa</label>
                        <select id="empresa" class="custom-select"></select>
                    </div>
                    <div class="form-group col-md-7 tela-resumo" id="resumo" aria-live="polite"></div>
                </div>
                <p class="ajuda">Escolha o tipo de recebimento do Maestria ERP de cada meio de pagamento da Precode. Ele é usado nas parcelas dos pedidos importados da Precode.</p>
                <div class="table-responsive">
                    <table class="table grid-padrao" id="grid">
                        <thead><tr><th>Código</th><th>Meio de pagamento na Precode</th><th>Tipo de recebimento no Maestria ERP</th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
