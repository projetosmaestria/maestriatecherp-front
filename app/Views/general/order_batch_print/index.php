<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .situacao-venda { display: inline-block; padding: .15rem .55rem; border-radius: 1rem; font-size: .78rem; font-weight: 600; white-space: nowrap; background: #eef0f2; color: #5f6b76; }
    .situacao-EA, .situacao-AI, .situacao-AP { background: #e8f1fb; color: #1d5fa8; }
    .situacao-FP { background: #fff4e0; color: #9a5b00; }
    .situacao-FI { background: #e6f4ea; color: #1e7b34; }
    .situacao-RE, .situacao-CA { background: #fdecea; color: #a52a2a; }
    .filtro-situacoes .custom-control { margin-right: 1rem; }
    .impresso-sim { color: #1e7b34; font-weight: 600; }
    #barra_impressao { position: sticky; bottom: 0; z-index: 5; background: #fff; border-top: 1px solid #dee2e6; padding: .5rem 1.25rem; }
    .modelo-impressao .custom-control { margin-bottom: .35rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Impressão de pedidos em lote</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-impressao-pedidos-lote', 'a impressão de pedidos em lote') ?>
                <div class="btn-group">
                    <button <?= $pode_exportar ? '' : 'disabled title="Sem permissão de relatórios (017.08 ou 019.07)"' ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary" id="btnImprimir"><i class="fas fa-print mr-1"></i> Imprimir</button>
            </div>
        </div>
    </div>
</div>

<?php
// Links da prévia: vale a permissão do orçamento (017) ou a do pedido (019)
$avisosPrevia = [
    'observacoes' => ['017.20', '019.15'], 'produtos' => ['017.17', '019.11'], 'servicos' => ['017.17', '019.11'], 'laudo' => ['017.44', '017.44'],
];
$atributosPrevia = implode(' ', array_filter(array_map(
    fn($acao, $c) => has_permission($c[0]) || has_permission($c[1]) ? '' : bloqueio_permissao($c[0], 'data-aviso-' . $acao),
    array_keys($avisosPrevia), $avisosPrevia
)));
?>
<div class="content tela" <?= $atributosPrevia ?>>
    <div class="container-fluid">
        <div class="card mb-0">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Pedido, cliente, vendedor, contato ou código interno">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="custom-select filtro-campo"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_impresso">Impressos</label>
                        <select id="filtro_impresso" class="custom-select filtro-campo"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select filtro-campo"><option value="">Todas</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-secondary" aria-expanded="false" aria-controls="mais_filtros">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-secondary d-none" id="qtd_mais_filtros"></span>
                        </button>
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições: datas, cliente, cidade, vendedor, status e valores">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="mais_filtros" class="border rounded p-2 mb-2 d-none">
                    <div class="row">
                        <div class="col-12 col-md-8 col-lg-6 col-xl-4"><div class="form-group mb-2">
                            <label for="filtro_data">Período</label>
                            <div class="input-group">
                                <select id="filtro_data" class="custom-select filtro-campo" style="max-width: 11rem" aria-label="Data do período"></select>
                                <input type="date" id="filtro_de" class="form-control filtro-campo" aria-label="De">
                                <input type="date" id="filtro_ate" class="form-control filtro-campo" aria-label="Até">
                            </div>
                        </div></div>
                        <div class="col-6 col-sm-3 col-lg-2"><div class="form-group mb-2">
                            <label for="filtro_lote">Lote</label>
                            <input type="number" min="1" id="filtro_lote" class="form-control filtro-campo" placeholder="Todos">
                        </div></div>
                        <div class="col-6 col-sm-3 col-lg-2"><div class="form-group mb-2">
                            <label for="filtro_tipo_pedido">Tipo de pedido</label>
                            <select id="filtro_tipo_pedido" class="custom-select filtro-campo"><option value="">Todos</option></select>
                        </div></div>
                        <div class="col-6 col-sm-4 col-lg-2"><div class="form-group mb-2">
                            <label for="filtro_status">Status</label>
                            <select id="filtro_status" class="custom-select filtro-campo"><option value="">Todos</option></select>
                        </div></div>
                        <div class="col-6 col-sm-4 col-lg-2"><div class="form-group mb-2">
                            <label for="filtro_canal">Canal/integração</label>
                            <select id="filtro_canal" class="custom-select filtro-campo"><option value="">Todos</option></select>
                        </div></div>
                        <div class="col-12 col-sm-8 col-lg-4"><div class="form-group mb-2">
                            <label for="vendedor_texto">Vendedor</label>
                            <div class="input-group">
                                <input type="text" id="vendedor_texto" class="form-control campo-busca" readonly placeholder="Todos" data-busca="vendedor">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" data-busca="vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary" data-limpar="vendedor" aria-label="Limpar vendedor"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div></div>
                        <div class="col-12 col-lg-8 d-flex flex-wrap align-items-center">
                            <span class="small text-muted mr-2">Somente:</span>
                            <div class="custom-control custom-checkbox mr-3"><input type="checkbox" class="custom-control-input filtro-campo" id="filtro_pronta_entrega"><label class="custom-control-label" for="filtro_pronta_entrega">Pronta-entrega</label></div>
                            <div class="custom-control custom-checkbox mr-3"><input type="checkbox" class="custom-control-input filtro-campo" id="filtro_destacados"><label class="custom-control-label" for="filtro_destacados">Destacados</label></div>
                            <div class="custom-control custom-checkbox mr-3"><input type="checkbox" class="custom-control-input filtro-campo" id="filtro_com_contrato"><label class="custom-control-label" for="filtro_com_contrato">Com itens de contrato, cortesia ou garantia</label></div>
                        </div>
                    </div>
                </div>

                <div class="filtro-situacoes d-flex flex-wrap align-items-center mb-1" id="filtro_situacoes" aria-label="Situações"></div>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <p class="ajuda mb-0 mt-1">Marque os pedidos e clique em <b>Imprimir</b>, ou imprima todos os filtrados. Por padrão a lista traz os pedidos em aberto e os faturados parcialmente que ainda não foram impressos, como o desktop; depois de impressos eles saem da lista.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
            <div id="barra_impressao" class="d-flex flex-wrap align-items-center justify-content-between">
                <span id="resumo_selecao" class="small text-muted" aria-live="polite">Nenhum pedido marcado.</span>
                <span class="small"><span class="text-muted">Total dos filtrados:</span> <b id="total_filtrados">R$ 0,00</b></span>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal_imprimir" tabindex="-1" role="dialog" aria-labelledby="titulo_imprimir" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_imprimir"><i class="fas fa-print mr-1"></i> Imprimir pedidos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <fieldset class="form-group">
                    <legend class="col-form-label font-weight-bold pt-0">O que imprimir</legend>
                    <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="escopo" id="escopo_marcados" value="marcados"><label class="custom-control-label" for="escopo_marcados" id="rotulo_marcados">Os marcados</label></div>
                    <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="escopo" id="escopo_filtrados" value="filtrados"><label class="custom-control-label" for="escopo_filtrados" id="rotulo_filtrados">Todos os filtrados</label></div>
                </fieldset>
                <fieldset class="form-group modelo-impressao">
                    <legend class="col-form-label font-weight-bold pt-0">Modelo</legend>
                    <div id="lista_modelos"></div>
                </fieldset>
                <div class="form-group d-none" id="grupo_configuracao">
                    <label for="imp_configuracao">Configuração de impressão</label>
                    <select id="imp_configuracao" class="custom-select"></select>
                    <small class="form-text text-muted" id="ajuda_configuracao">Os modelos de impressão cadastrados no SAX desktop.</small>
                </div>
                <div class="custom-control custom-checkbox d-none" id="grupo_totais"><input type="checkbox" class="custom-control-input" id="imp_totais" checked><label class="custom-control-label" for="imp_totais">Imprimir totais</label></div>
                <div class="custom-control custom-checkbox" id="grupo_valores"><input type="checkbox" class="custom-control-input" id="imp_valores" checked><label class="custom-control-label" for="imp_valores">Mostrar os valores</label></div>
                <div class="custom-control custom-checkbox mt-2"><input type="checkbox" class="custom-control-input" id="imp_marcar" checked><label class="custom-control-label" for="imp_marcar">Marcar os pedidos como impressos</label></div>
                <small class="form-text text-muted">A impressão abre numa aba nova. Os pedidos marcados como impressos saem da lista de "não impressos".</small>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Voltar</button>
                <button type="button" class="btn btn-primary" id="btn_confirmar_impressao"><i class="fas fa-print mr-1"></i> Imprimir</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
