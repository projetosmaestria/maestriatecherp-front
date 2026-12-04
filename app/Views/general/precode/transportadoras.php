<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Transportadoras Precode (uFrmTransportadoraPrecode do desktop): as transportadoras da Precode da empresa e o
 * fornecedor do Maestria ERP ligado a cada uma. Montado por transportadoras.js.
 */
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Transportadoras Precode</h1>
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
                <p class="ajuda">Ligue cada transportadora da Precode a um fornecedor do Maestria ERP. É por esse vínculo que os pedidos importados da Precode ficam com a transportadora certa.</p>
                <div class="table-responsive">
                    <table class="table grid-padrao" id="grid">
                        <thead><tr><th class="text-right">Código Precode</th><th>Transportadora na Precode</th><th>Fornecedor no Maestria ERP</th><th></th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
