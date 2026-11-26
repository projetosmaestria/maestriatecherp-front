<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Importação de Produtos (TFrmImportarProdutos do desktop): escolher a planilha, conferir a prévia (produtos novos, já
 * cadastrados, com erro e os cadastros que serão criados) e importar. Montado por index.js.
 */
?>

<style>
    .criar-lista { display: flex; flex-wrap: wrap; gap: .35rem; }
    .criar-lista span { background: #eef2f7; border-radius: 1rem; padding: .1rem .6rem; font-size: .8rem; }
    #grid td { vertical-align: top; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Importação de Produtos</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-importacao-de-produtos', 'a importação de produtos') ?>
                <a href="<?= base_url('general/product_import/modelo') ?>" class="btn btn-outline-secondary"><i class="fas fa-file-download mr-1"></i> Planilha modelo</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body">
                <div class="form-row align-items-end">
                    <div class="form-group col-md-7">
                        <label for="arquivo">Planilha (XLSX, XLS ou CSV)</label>
                        <div class="custom-file">
                            <input type="file" class="custom-file-input" id="arquivo" accept=".xlsx,.xls,.csv">
                            <label class="custom-file-label" for="arquivo" data-browse="Escolher">Nenhum arquivo escolhido</label>
                        </div>
                    </div>
                    <div class="form-group col-md-5">
                        <button type="button" id="btnConferir" class="btn btn-primary"><i class="fas fa-tasks mr-1"></i> Conferir planilha</button>
                    </div>
                </div>
                <p class="ajuda mb-0">Os produtos começam na linha 2, nas colunas do modelo: <?= esc(implode(', ', $colunas)) ?>. Linha sem a descrição é ignorada.
                    Grupos, subgrupos, marcas e unidades que não existirem são cadastrados. Custo médio e preço de venda da planilha não são gravados (como no SAX desktop).</p>
            </div>
        </div>

        <div class="card d-none" id="card_conferencia">
            <div class="card-header d-flex flex-wrap align-items-center">
                <h3 class="card-title mr-auto">Conferência <small class="text-muted" id="nome_arquivo"></small></h3>
                <select id="filtro_situacao" class="custom-select custom-select-sm w-auto mr-2" aria-label="Mostrar">
                    <option value="">Todas as linhas</option>
                    <option value="novo">Novos</option>
                    <option value="existente">Já cadastrados</option>
                    <option value="erro">Com erro</option>
                    <option value="aviso">Com aviso</option>
                </select>
                <button type="button" id="btnImportar" class="btn btn-success" disabled><i class="fas fa-file-import mr-1"></i> Importar</button>
            </div>
            <div class="card-body">
                <div class="pd-indicadores mb-3" id="resumo"></div>
                <div id="criar" class="mb-3"></div>
                <div class="table-responsive">
                    <table class="table table-sm grid-padrao" id="grid">
                        <thead><tr><th>Linha</th><th>Produto</th><th>Unidade</th><th>Grupo › Subgrupo</th><th>Marca</th><th>Tipo</th><th>NCM</th><th>Situação</th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
