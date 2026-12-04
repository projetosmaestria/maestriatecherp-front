<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Parâmetros da Gestão de Vendas (TFRM_CadastroParametrosGestaoVendas do desktop). Montado por parametros.js.
 */
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Parâmetros da Gestão de Vendas</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-parametros-da-gestao-de-vendas', 'os parâmetros da Gestão de Vendas') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="alert alert-warning d-none" id="aviso" role="status"></div>
        <form id="form-parametros" class="card" style="max-width:760px" onsubmit="return false">
            <div class="card-body">
                <div class="form-group">
                    <label for="qtde_minima_etiquetas" class="font-weight-bold">Quantidade múltipla para impressão de etiquetas</label>
                    <input type="number" id="qtde_minima_etiquetas" class="form-control" style="max-width:160px" min="0" max="9999" step="1" inputmode="numeric">
                    <small class="form-text text-muted">Quantidade de etiquetas por folha para a impressão das etiquetas de clientes dos catálogos (Gestão de Vendas &gt; Catálogos - Lotes).
                        Hoje o SAX desktop não usa este valor: a impressão imprime todas as etiquetas do lote. Zero = sem quantidade definida.</small>
                </div>
                <hr>
                <div class="form-group mb-0">
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input" id="registrar_contato_venda">
                        <label class="custom-control-label font-weight-bold" for="registrar_contato_venda">Registrar contato ao efetuar venda</label>
                    </div>
                    <small class="form-text text-muted">Com "Sim", ao faturar uma venda o SAX desktop registra um contato "VENDA/FATURAMENTO" do vendedor com o cliente
                        (Gestão de Vendas &gt; Contatos efetuados) e atualiza a data do último contato do cliente. O faturamento do Maestria ERP ainda não registra esse contato.</small>
                </div>
            </div>
            <div class="card-footer d-flex justify-content-between align-items-center flex-wrap" style="gap:.5rem">
                <small class="text-muted" id="situacao" aria-live="polite"></small>
                <div>
                    <button type="button" class="btn btn-light border" id="btnDesfazer" disabled>Desfazer</button>
                    <button type="button" class="btn btn-primary" id="btnGravar" disabled><i class="fas fa-check mr-1"></i> Gravar</button>
                </div>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
