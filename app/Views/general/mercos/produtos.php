<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Produtos Mercos (TFrmProdutosMercos do desktop): os produtos cadastrados na Mercos, com saldo e preço de tabela,
 * separados entre os que existem no Maestria ERP e os que não existem. Montado por produtos.js.
 */
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Produtos Mercos</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-produtos-mercos', 'os produtos da Mercos') ?>
                <button type="button" id="btnExportar" class="btn btn-outline-secondary" disabled><i class="fas fa-file-csv mr-1"></i> Exportar aba</button>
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
                    <div class="form-group col-md-4">
                        <label for="empresa">Empresa</label>
                        <select id="empresa" class="custom-select"></select>
                    </div>
                    <div class="form-group col-md-5">
                        <label for="produto_nome">Produto (opcional)</label>
                        <div class="d-flex" style="gap:.35rem">
                            <input type="hidden" id="produto">
                            <input type="text" id="produto_nome" class="form-control bg-white" readonly placeholder="Todos os produtos da Mercos">
                            <button type="button" class="btn btn-light border" id="btnProduto" title="Escolher o produto"><i class="fas fa-search"></i></button>
                            <button type="button" class="btn btn-light border" id="btnLimparProduto" title="Todos os produtos"><i class="fas fa-times"></i></button>
                        </div>
                    </div>
                    <div class="form-group col-md-3">
                        <button type="button" id="btnConsultar" class="btn btn-primary"><i class="fas fa-cloud-download-alt mr-1"></i> Consultar na Mercos</button>
                    </div>
                </div>
                <p class="ajuda mb-0">A consulta lê na Mercos os produtos de cada empresa com a integração ativa (com muitos produtos pode levar alguns minutos) e procura cada
                    um no Maestria ERP pelo código Mercos gravado pela integração.</p>
            </div>
        </div>
        <div class="alert alert-info d-none" id="avisos_consulta" role="status"></div>
        <div class="card d-none" id="card_resultado">
            <div class="card-header p-0">
                <ul class="nav nav-tabs" role="tablist">
                    <li class="nav-item"><a class="nav-link active" data-toggle="tab" href="#aba_cadastrados" role="tab" id="tab_cadastrados">Cadastrados no Maestria ERP</a></li>
                    <li class="nav-item"><a class="nav-link" data-toggle="tab" href="#aba_nao" role="tab" id="tab_nao">Não cadastrados no Maestria ERP</a></li>
                </ul>
            </div>
            <div class="card-body tab-content">
                <div class="tab-pane fade show active" id="aba_cadastrados" role="tabpanel"><table class="table grid-padrao w-100" id="grid_cadastrados"></table></div>
                <div class="tab-pane fade" id="aba_nao" role="tabpanel"><table class="table grid-padrao w-100" id="grid_nao"></table></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
