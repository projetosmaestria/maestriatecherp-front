<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Vendas > Gerenciador de Comissão Marketplace (TFrmGestaoComissaoMarketplace do desktop): lista das comissões com os
 * filtros do desktop, prévia com os itens calculados (o "Detalhes..."), lançamento manual em modal, recálculo com
 * simulação e exportação. Os dados e as regras ficam na API /gestao_comissao_marketplace.
 */
?>

<style>
    .selo-origem { display: inline-block; padding: .05rem .5rem; border-radius: 1rem; font-size: .72rem; font-weight: 600; white-space: nowrap; }
    .selo-origem.regra { background: #e8f1fb; color: #1d5fa8; }
    .selo-origem.manual { background: #fff4e0; color: #9a5b00; }
    .selo-origem.conciliacao { background: #e6f4ea; color: #1e7b34; }
    #datatable-gcm tbody tr.cancelada td { color: #9ca3af; }
    #tabela_recalculo tr.diferente td { background: #fffaf0; }
    #tabela_recalculo tr.conciliado td { color: #6b7280; }
    .resumo-recalculo { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: .5rem; }
    .resumo-recalculo div { border: 1px solid #e5e7eb; border-radius: .4rem; padding: .4rem .6rem; }
    .resumo-recalculo b { display: block; font-size: 1.05rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Gerenciador de Comissão Marketplace</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-gerenciador-de-comissao-marketplace', 'o gerenciador de comissão marketplace') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" <?= bloqueio_permissao('696.06') ?>>
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-secondary" id="btnRecalcular" <?= bloqueio_permissao('696.02') ?>><i class="fas fa-calculator mr-1"></i> Recalcular</button>
                <button type="button" class="btn btn-primary" id="btnNovo" <?= bloqueio_permissao('696.03') ?>><i class="fas fa-plus mr-1"></i> Lançamento manual</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('696.04', 'data-aviso-alterar') ?> <?= bloqueio_permissao('696.05', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cadastro_de">Cadastro da comissão de</label>
                        <input type="date" id="filtro_cadastro_de" class="form-control filtro-recarrega" data-periodo="cadastro_de">
                    </div>
                    <div class="form-group">
                        <label for="filtro_cadastro_ate">Até</label>
                        <input type="date" id="filtro_cadastro_ate" class="form-control filtro-recarrega" data-periodo="cadastro_ate">
                    </div>
                    <div class="form-group">
                        <label for="filtro_pedido">Pedido</label>
                        <input type="search" id="filtro_pedido" class="form-control" autocomplete="off" placeholder="Código ou código interno">
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor_texto">Vendedor/marketplace</label>
                        <div class="input-group">
                            <input type="text" id="filtro_vendedor_texto" class="form-control" readonly placeholder="Todos"><input type="hidden" id="filtro_vendedor">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarVendedor" title="Escolher o vendedor/marketplace"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" id="btnTodosVendedores" title="Todos"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_api">Integração</label>
                        <select id="filtro_api" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_origem">Origem</label>
                        <select id="filtro_origem" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" class="btn btn-outline-secondary" data-toggle="collapse" data-target="#mais_filtros" aria-expanded="false" aria-controls="mais_filtros" id="btnMaisFiltros"><i class="fas fa-sliders-h mr-1"></i> Mais datas</button>
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com campos da comissão, do pedido, do vendedor e da conciliação">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)"><i class="fas fa-columns mr-1"></i> Colunas</button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                    <div class="collapse w-100" id="mais_filtros">
                        <div class="d-flex flex-wrap" style="gap:0 1rem" id="periodos_extras"></div>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <p class="ajuda mb-0 mt-1">As comissões calculadas pela <b>regra</b> são gravadas na importação do pedido e mudam pelo <b>recálculo</b>. Os lançamentos <b>manuais</b> são alterados e excluídos aqui; os da <b>conciliação</b>, na conciliação do marketplace.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal_manual" tabindex="-1" role="dialog" aria-labelledby="titulo_manual" aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <form class="modal-content" id="form_manual" novalidate>
            <div class="modal-header">
                <div><h5 class="modal-title" id="titulo_manual">Lançamento manual</h5><div class="grid-subtitulo" id="subtitulo_manual"></div></div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-row">
                    <div class="form-group col-md-4">
                        <label for="man_pedido">Pedido <span class="text-danger">*</span></label>
                        <div class="input-group">
                            <input type="text" id="man_pedido" class="form-control" autocomplete="off" placeholder="Código ou código interno">
                            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnConferirPedido" title="Conferir o pedido"><i class="fas fa-check"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group col-md-8"><label>&nbsp;</label><div class="small text-muted pt-2" id="man_pedido_info">Informe o pedido.</div></div>
                    <div class="form-group col-md-8">
                        <label for="man_tipo_lancamento">Tipo de lançamento <span class="text-danger">*</span></label>
                        <select id="man_tipo_lancamento" class="custom-select"></select>
                    </div>
                    <div class="form-group col-md-4">
                        <label for="man_dc">Débito/crédito</label>
                        <input type="text" id="man_dc" class="form-control" readonly>
                    </div>
                    <div class="form-group col-md-6">
                        <label for="man_vendedor_texto">Vendedor/marketplace</label>
                        <div class="input-group">
                            <input type="text" id="man_vendedor_texto" class="form-control" readonly><input type="hidden" id="man_vendedor">
                            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnManualVendedor" title="Escolher o vendedor/marketplace"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group col-md-6">
                        <label for="man_api">Integração <span class="text-danger">*</span></label>
                        <select id="man_api" class="custom-select"></select>
                    </div>
                    <div class="form-group col-md-4">
                        <label for="man_data">Data <span class="text-danger">*</span></label>
                        <input type="date" id="man_data" class="form-control">
                    </div>
                    <div class="form-group col-md-4">
                        <label for="man_parcela">Parcela <span class="text-danger">*</span></label>
                        <input type="number" id="man_parcela" class="form-control text-right" min="1" max="999" step="1" value="1">
                    </div>
                    <div class="form-group col-md-4">
                        <label for="man_valor">Valor (R$) <span class="text-danger">*</span></label>
                        <input type="text" id="man_valor" class="form-control text-right" inputmode="decimal" placeholder="0,00">
                    </div>
                </div>
                <p class="ajuda mb-0">Só os tipos de lançamento manuais e ativos aparecem (cadastro em Tipos Lançamentos Comissão Marketplace). O tipo define se a comissão é de produto, frete, tarifa etc.</p>
                <div class="historico-bloco secoes-recolhiveis mt-2"></div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-primary" id="btnGravarManual"><i class="fas fa-save mr-1"></i>Gravar</button>
            </div>
        </form>
    </div>
</div>

<div class="modal fade" id="modal_recalculo" tabindex="-1" role="dialog" aria-labelledby="titulo_recalculo" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_recalculo">Recalcular as comissões</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-row">
                    <div class="form-group col-6 col-md-2"><label for="rec_de">Pedidos de <span class="text-danger">*</span></label><input type="date" id="rec_de" class="form-control"></div>
                    <div class="form-group col-6 col-md-2"><label for="rec_ate">Até <span class="text-danger">*</span></label><input type="date" id="rec_ate" class="form-control"></div>
                    <div class="form-group col-md-3"><label for="rec_empresa">Empresa</label><select id="rec_empresa" class="custom-select"></select></div>
                    <div class="form-group col-md-2"><label for="rec_pedido">Pedido</label><input type="text" id="rec_pedido" class="form-control" placeholder="Todos"></div>
                    <div class="form-group col-md-3 d-flex align-items-end"><button type="button" class="btn btn-outline-primary btn-block" id="btnSimular"><i class="fas fa-search-dollar mr-1"></i> Simular</button></div>
                </div>
                <p class="ajuda mt-0">O recálculo usa as <b>regras de comissão de hoje</b> nos pedidos de marketplace cadastrados no período (situações AI, AP, FI e FP). Só as comissões calculadas pela regra são trocadas: os lançamentos manuais e os da conciliação ficam, e o pedido com comissão já conciliada não é recalculado. Simule antes para ver o que muda.</p>
                <div id="resultado_recalculo"></div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>
                <button type="button" class="btn btn-primary" id="btnAplicarRecalculo" disabled><i class="fas fa-check mr-1"></i> Aplicar o recálculo</button>
            </div>
        </div>
    </div>
</div>

<template id="tpl_historico"><?= $this->include('includes/historico_alteracoes') ?></template>

<?= $this->endSection() ?>
