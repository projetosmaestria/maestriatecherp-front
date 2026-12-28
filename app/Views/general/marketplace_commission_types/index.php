<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Vendas > Tipos de Lançamento de Comissão Marketplace (TFrmConsultaTipoLancaComissaoMarketplace e
 * TFrmCadastroTipoLancaComissaoMarketplace do desktop): lista, prévia e o cadastro em modal. As opções das listas
 * vêm da API (só os valores que o banco aceita).
 */
?>

<style>
    .selo-dc { display: inline-block; padding: .1rem .5rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; }
    .selo-dc.DEBITO { background: #fdecea; color: #a93226; }
    .selo-dc.CREDITO { background: #e6f4ea; color: #1e7b34; }
    #datatable-tlc tbody tr.tipo-inativo td { opacity: .55; }
    #modal_tlc .secao-form { font-size: .8rem; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; color: #6b7280; margin: .25rem 0 .5rem; }
    #modal_tlc .historico-bloco .card { margin-bottom: 0; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Tipos de Lançamento de Comissão Marketplace</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-tipos-de-lancamento-de-comissao-marketplace', 'os tipos de lançamento de comissão marketplace') ?>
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
                <button type="button" class="btn btn-primary d-none" id="btnNovo"><i class="fas fa-plus mr-1"></i> Novo tipo</button>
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
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código, descrição, fornecedor, plano, centro de custo, tipo de pagamento ou conta">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="custom-select filtro-recarrega">
                            <option value="">Todos</option><option value="S">Ativos</option><option value="N">Inativos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_forma">Forma de lançamento</label>
                        <select id="filtro_forma" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_layout">API de integração</label>
                        <select id="filtro_layout" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com campos do tipo de lançamento, do financeiro e do uso">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)"><i class="fas fa-columns mr-1"></i> Colunas</button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar os filtros"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <p class="ajuda mb-0 mt-1">O tipo de lançamento diz como cada valor do marketplace (comissão, frete, tarifa...) entra no financeiro: débito ou crédito, fornecedor, plano financeiro, centro de custo, tipo de pagamento e conta. Os automáticos são usados pela conciliação e pelas regras de comissão; os manuais, no Gerenciador de Comissão Marketplace.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal_tlc" tabindex="-1" role="dialog" aria-labelledby="titulo_tlc" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
        <form class="modal-content" id="form_tlc" novalidate>
            <div class="modal-header">
                <div><h5 class="modal-title" id="titulo_tlc"></h5><div class="grid-subtitulo" id="subtitulo_tlc"></div></div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-row">
                    <div class="form-group col-md-8">
                        <label for="tlc_descricao">Descrição <span class="text-danger">*</span></label>
                        <input type="text" id="tlc_descricao" class="form-control" maxlength="50" autocomplete="off">
                    </div>
                    <div class="form-group col-md-4">
                        <label for="tlc_ativo">Situação</label>
                        <select id="tlc_ativo" class="custom-select"><option value="S">Ativo</option><option value="N">Inativo</option></select>
                    </div>
                    <div class="form-group col-md-4">
                        <label for="tlc_layout">API de integração</label>
                        <select id="tlc_layout" class="custom-select" data-opcoes="layout"></select>
                    </div>
                    <div class="form-group col-md-4">
                        <label for="tlc_forma_lancamento">Forma de lançamento</label>
                        <select id="tlc_forma_lancamento" class="custom-select" data-opcoes="forma_lancamento"></select>
                    </div>
                    <div class="form-group col-md-4">
                        <label for="tlc_tipo_valor">Débito/crédito</label>
                        <select id="tlc_tipo_valor" class="custom-select" data-opcoes="tipo_valor"></select>
                    </div>
                    <div class="form-group col-md-6">
                        <label for="tlc_tipo_comissao">Tipo de comissão marketplace</label>
                        <select id="tlc_tipo_comissao" class="custom-select" data-opcoes="tipo_comissao"></select>
                    </div>
                    <div class="form-group col-md-6">
                        <label for="tlc_tipo_conciliacao">Tipo de conciliação</label>
                        <select id="tlc_tipo_conciliacao" class="custom-select" data-opcoes="tipo_conciliacao"></select>
                    </div>
                </div>
                <p class="small text-muted mb-3" id="ajuda_unico">Nos tipos automáticos, a API de integração com o tipo de conciliação não se repete: é por eles que a conciliação acha o tipo.</p>
                <div class="secao-form" id="titulo_financeiro">Dados do lançamento financeiro</div>
                <div class="form-row" id="campos_financeiro"></div>
                <div class="historico-bloco secoes-recolhiveis mt-2"></div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-primary" id="btnGravarTlc"><i class="fas fa-save mr-1"></i>Gravar</button>
            </div>
        </form>
    </div>
</div>

<template id="tpl_historico"><?= $this->include('includes/historico_alteracoes') ?></template>

<?= $this->endSection() ?>
