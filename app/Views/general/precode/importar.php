<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Importar Produtos/Grades Precode (uFrmImportarProdutoPrecode do desktop): consulta o produto na Precode, mostra o
 * que será cadastrado e cadastra o produto ou a grade. Montado por importar.js.
 */
?>

<style>
    .selo-novo { font-size: .7rem; }
    #previa dl { display: grid; grid-template-columns: max-content 1fr; gap: .25rem 1rem; margin: 0; }
    #previa dt { font-weight: 500; color: #6b7280; }
    #previa dd { margin: 0; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Importar Produtos/Grades Precode</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-precode', 'a Integração Precode') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="alert alert-warning d-none" id="aviso"></div>
        <div class="card">
            <div class="card-body">
                <form id="form-consulta" class="form-row align-items-end" onsubmit="return false">
                    <div class="form-group col-md-4">
                        <label for="empresa">Empresa</label>
                        <select id="empresa" class="custom-select"></select>
                    </div>
                    <div class="form-group col-md-3">
                        <label for="tipo">Pesquisar por</label>
                        <select id="tipo" class="custom-select"><option value="sku">SKU</option><option value="agrupador">Código agrupador</option></select>
                    </div>
                    <div class="form-group col-md-3">
                        <label for="codigo">Código/SKU</label>
                        <input type="text" id="codigo" class="form-control" autocomplete="off">
                    </div>
                    <div class="form-group col-md-2">
                        <button type="submit" id="btnConsultar" class="btn btn-primary btn-block"><i class="fas fa-search mr-1"></i> Consultar</button>
                    </div>
                </form>
                <p class="ajuda mb-0">Consulte o produto na Precode pelo SKU de uma variação ou pelo código agrupador. Produto sem variações vira um produto; com variações (cor, voltagem…) vira uma
                    grade com os produtos de cada combinação. Marca, categoria, grupo e subgrupo que não existem são cadastrados junto, como no SAX desktop.</p>
            </div>
        </div>
        <div class="card d-none" id="card_previa">
            <div class="card-header d-flex flex-wrap align-items-center">
                <h3 class="card-title mr-auto" id="titulo_previa"></h3>
                <button type="button" id="btnImportar" class="btn btn-success" disabled><i class="fas fa-file-import mr-1"></i> Importar</button>
            </div>
            <div class="card-body" id="previa"></div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
