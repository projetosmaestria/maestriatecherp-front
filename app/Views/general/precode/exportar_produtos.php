<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Exportar Produtos (u_exportarProdutos do desktop): a planilha de produtos para a Precode, com os filtros do desktop.
 * Montado por exportar_produtos.js; o arquivo é gerado em general/precode/exportar/{csv|xlsx}.
 */
$campo = fn($id, $rotulo, $placeholder) => '<div class="form-group col-md-6 col-lg-4"><label for="' . $id . '_nome">' . $rotulo . '</label>'
    . '<div class="d-flex" style="gap:.35rem"><input type="hidden" id="' . $id . '"><input type="text" id="' . $id . '_nome" class="form-control bg-white" readonly placeholder="' . $placeholder . '">'
    . '<button type="button" class="btn btn-light border btn-buscar" data-campo="' . $id . '" title="Escolher"><i class="fas fa-search"></i></button>'
    . '<button type="button" class="btn btn-light border btn-limpar" data-campo="' . $id . '" title="Limpar"><i class="fas fa-times"></i></button></div></div>';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Exportar Produtos</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-integracao-precode', 'a Integração Precode') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body">
                <form id="filtros" onsubmit="return false">
                    <div class="form-row">
                        <?= $campo('grupo', 'Grupo', 'Todos') ?>
                        <div class="form-group col-md-6 col-lg-4">
                            <label for="subgrupo">Subgrupo</label>
                            <select id="subgrupo" class="custom-select" disabled><option value="">Todos</option></select>
                        </div>
                        <?= $campo('marca', 'Marca', 'Todas') ?>
                        <div class="form-group col-md-6 col-lg-4">
                            <label for="categoria">Categoria</label>
                            <select id="categoria" class="custom-select"><option value="">Todas</option></select>
                        </div>
                        <?= $campo('grade', 'Grade', 'Todas') ?>
                        <div class="form-group col-md-3 col-lg-2">
                            <label for="de">Recadastro de</label>
                            <input type="date" id="de" class="form-control">
                        </div>
                        <div class="form-group col-md-3 col-lg-2">
                            <label for="ate">até</label>
                            <input type="date" id="ate" class="form-control">
                        </div>
                    </div>
                    <div class="d-flex flex-wrap mb-3" style="gap: 1.5rem">
                        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="ativos" checked><label class="custom-control-label" for="ativos">Apenas produtos ativos</label></div>
                        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="destacados"><label class="custom-control-label" for="destacados">Destacados no site</label></div>
                    </div>
                    <div class="d-flex flex-wrap" style="gap: .5rem">
                        <button type="button" class="btn btn-primary btn-exportar" data-formato="csv"><i class="fas fa-file-csv mr-1"></i> Exportar CSV</button>
                        <button type="button" class="btn btn-outline-secondary btn-exportar" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-1"></i> Exportar Excel</button>
                    </div>
                </form>
                <p class="ajuda mb-0 mt-3">A planilha tem o código, as identificações, o código de barras, a descrição para o e-commerce, grupo e subgrupo, a grade e uma coluna por característica
                    de grade, a marca, o peso, uma coluna por característica técnica, a garantia, o NCM, a aplicação, a descrição, a informação em HTML (sem as tags), a foto e a data de cadastro.
                    O CSV usa ";" como o arquivo do SAX desktop.</p>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
