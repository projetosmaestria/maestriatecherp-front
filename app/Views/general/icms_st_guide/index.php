<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Informações p/Guia Recolhimento ICMS-ST (TFRM_CadastroItensGuiaSubstituicaoTributaria do desktop): lista das notas
 * de compra com a situação da guia. Clicar numa nota abre a guia dela (nota.php).
 */
?>

<style>
    .selo-guia { display: inline-block; padding: .1rem .5rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; }
    .selo-guia.com_pagamento { background: #e6f4ea; color: #1e7b34; }
    .selo-guia.com_valores { background: #fff4e0; color: #9a5b00; }
    .selo-guia.sem_guia { background: #eef0f2; color: #5f6b76; }
    #datatable-guia-st tbody tr { cursor: pointer; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Guia ICMS-ST</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-guia-de-recolhimento-icms-st', 'as informações para a guia de recolhimento do ICMS-ST') ?>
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
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Fornecedor, número da nota, código ou chave">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select filtro-recarrega"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">Emissão de</label>
                        <input type="date" id="filtro_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">até</label>
                        <input type="date" id="filtro_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_fornecedor_texto">Fornecedor</label>
                        <div class="input-group">
                            <input type="hidden" id="filtro_fornecedor">
                            <input type="text" id="filtro_fornecedor_texto" class="form-control" readonly placeholder="Todos">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarFornecedor" aria-label="Buscar fornecedor"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" id="btnLimparFornecedor" aria-label="Limpar fornecedor"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Guia</label>
                        <select id="filtro_situacao" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <p class="ajuda mb-0 mt-1">Para a nota de compra que veio sem o ICMS-ST destacado, informe o ICMS-ST recolhido na guia (GNRE) de cada item e, se quiser,
                    gere o título a pagar da guia. Sem período, a lista mostra os últimos 90 dias; a busca por número da nota, código ou chave procura em qualquer data.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
