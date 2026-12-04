<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Vendas > Integração MaestriaTech Marketplace (Categorias, SubCategorias, Canais Vendas): a mesma tela para os três
 * cadastros. O script lê o cadastro de #tela_xkm e monta a grid, o filtro e o formulário pela API.
 */
$cad = $cadastro;
$ajudas = [
    'categorias' => 'As categorias são enviadas ao MaestriaTech Marketplace para classificar os produtos. O "Id MaestriaTech Marketplace" é o código da categoria lá.',
    'subcategorias' => 'Cada subcategoria pertence a uma categoria. O "Id MaestriaTech Marketplace" é o código da subcategoria lá.',
    'canais' => 'Os canais de venda ligam o Maestria ERP aos marketplaces da integração (Mercado Livre, Shopee, Amazon...): o código MaestriaTech Marketplace identifica o canal nos pedidos, e o cadastro é usado nos produtos e nos parâmetros da integração.',
];
?>

<style>
    .uso-registro { font-size: .85rem; }
    .uso-registro .sem-uso { color: #6b7280; }
    #modal_xkm .historico-bloco .card { margin-bottom: 0; }
</style>

<div id="tela_xkm" data-cadastro="<?= esc($cad['chave']) ?>" data-titulo="<?= esc($cad['titulo']) ?>" data-singular="<?= esc($cad['singular']) ?>" data-plural="<?= esc($cad['plural']) ?>"></div>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1><?= esc($cad['titulo']) ?></h1>
            <div class="tela-acoes">
                <?= botao_ajuda($ajuda, 'os cadastros do MaestriaTech Marketplace') ?>
                <button type="button" class="btn btn-outline-danger" id="btnExcluirSelecionados" disabled>
                    <i class="fas fa-trash-alt mr-1"></i> <span>Excluir selecionados</span>
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary d-none" id="btnNovo"><i class="fas fa-plus mr-1"></i> Novo</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="<?= $cad['chave'] === 'canais' ? 'Descrição ou código MaestriaTech Marketplace' : ($cad['chave'] === 'subcategorias' ? 'Descrição, categoria ou código' : 'Descrição ou código') ?>">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado" title="Combine condições nos campos do cadastro e no uso">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <p class="ajuda mb-0 mt-1"><?= esc($ajudas[$cad['chave']]) ?></p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal_xkm" tabindex="-1" role="dialog" aria-labelledby="titulo_xkm" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
        <form class="modal-content" id="form_xkm" novalidate>
            <div class="modal-header">
                <div><h5 class="modal-title" id="titulo_xkm"></h5><div class="grid-subtitulo" id="subtitulo_xkm"></div></div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-row" id="campos_xkm"></div>
                <div class="historico-bloco secoes-recolhiveis mt-2"></div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-primary" id="btnGravarXkm"><i class="fas fa-save mr-1"></i>Gravar</button>
            </div>
        </form>
    </div>
</div>

<template id="tpl_historico"><?= $this->include('includes/historico_alteracoes') ?></template>

<?= $this->endSection() ?>
