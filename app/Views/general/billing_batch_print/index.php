<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .modo-lista .custom-control { margin-right: 1.25rem; }
    .impressao-web { display: inline-block; padding: .1rem .5rem; border-radius: 1rem; font-size: .76rem; font-weight: 600; white-space: nowrap; }
    .impressao-web.sim { background: #e6f4ea; color: #1e7b34; }
    .impressao-web.nao { background: #eef0f2; color: #5f6b76; }
    .impresso-sim { color: #1e7b34; font-weight: 600; }
    #barra_impressao { position: sticky; bottom: 0; z-index: 5; background: #fff; border-top: 1px solid #dee2e6; padding: .5rem 1.25rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Impressão em lote</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-impressao-faturamentos-lote', 'a impressão de faturamentos em lote') ?>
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
                <button type="button" class="btn btn-primary" id="btnImprimir"><i class="fas fa-print mr-1"></i> Imprimir</button>
            </div>
        </div>
    </div>
</div>

<?php $empresasCorreios = \App\Controllers\Param\Integracoes::empresasCom('correios'); ?>
<div class="content tela" data-correios-empresas="<?= implode(',', $empresasCorreios) ?>" data-precode-empresas="<?= implode(',', \App\Controllers\Param\Integracoes::empresasCom('precode')) ?>" <?= avisos_acoes_faturamento() ?>>
    <div class="container-fluid">
        <div class="card mb-0">
            <div class="card-body pb-2">
                <div class="modo-lista d-flex flex-wrap align-items-center mb-2" role="radiogroup" aria-label="O que listar">
                    <span class="small text-muted mr-3">Listar por:</span>
                    <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="modo" id="modo_filtros" value="filtros" checked><label class="custom-control-label" for="modo_filtros">Filtros</label></div>
                    <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="modo" id="modo_ordem" value="ordem"><label class="custom-control-label" for="modo_ordem">Ordem de faturamento</label></div>
                    <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="modo" id="modo_expedicao" value="expedicao"><label class="custom-control-label" for="modo_expedicao">Expedição</label></div>
                    <div class="input-group input-group-sm d-none ml-2" id="grupo_ordem" style="max-width: 18rem">
                        <input type="number" min="1" id="filtro_ordem_fatur" class="form-control" placeholder="Nº da ordem" aria-label="Número da ordem de faturamento">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="ordem" <?= bloqueio_permissao('330.01') ?> title="Localizar a ordem de faturamento" aria-label="Localizar a ordem de faturamento"><i class="fas fa-search"></i></button><button type="button" class="btn btn-primary" data-aplicar-modo>Listar</button></div>
                    </div>
                    <div class="input-group input-group-sm d-none ml-2" id="grupo_expedicao" style="max-width: 18rem">
                        <input type="number" min="1" id="filtro_expedicao" class="form-control" placeholder="Nº da expedição" aria-label="Número da expedição">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="expedicao" <?= bloqueio_permissao('356.01') ?> title="Localizar a expedição" aria-label="Localizar a expedição"><i class="fas fa-search"></i></button><button type="button" class="btn btn-primary" data-aplicar-modo>Listar</button></div>
                    </div>
                </div>

                <div id="grupo_filtros" class="row">
                    <div class="col-12 col-sm-6 col-lg-3"><div class="form-group mb-2">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select filtro-campo"><option value="">Todas</option></select>
                    </div></div>
                    <div class="col-12 col-sm-6 col-lg-3"><div class="form-group mb-2">
                        <label for="filtro_de">Emissão</label>
                        <div class="input-group">
                            <input type="date" id="filtro_de" class="form-control filtro-campo" aria-label="Emissão de">
                            <input type="date" id="filtro_ate" class="form-control filtro-campo" aria-label="Emissão até">
                        </div>
                    </div></div>
                    <div class="col-12 col-sm-6 col-lg-3"><div class="form-group mb-2">
                        <label for="filtro_tipo_transacao">Tipo de transação</label>
                        <select id="filtro_tipo_transacao" class="custom-select filtro-campo"><option value="">Todos</option></select>
                    </div></div>
                    <div class="col-12 col-sm-6 col-lg-3"><div class="form-group mb-2">
                        <label for="filtro_transacao">Transação</label>
                        <select id="filtro_transacao" class="custom-select filtro-campo"><option value="">Todas</option></select>
                    </div></div>
                    <div class="col-12 col-lg-6"><div class="form-group mb-2">
                        <label for="filtro_series">Séries</label>
                        <select id="filtro_series" class="form-control" multiple data-placeholder="Todas"></select>
                    </div></div>
                    <div class="col-12 col-lg-6"><div class="form-group mb-2">
                        <label for="vendedor_texto">Vendedor do faturamento</label>
                        <div class="input-group">
                            <input type="text" id="vendedor_texto" class="form-control campo-busca" readonly placeholder="Todos" data-busca="vendedor">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" data-busca="vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" data-limpar="vendedor" aria-label="Limpar vendedor"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div></div>
                </div>

                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Cliente ou número do faturamento">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cidade">Localidade do cliente</label>
                        <div class="input-group">
                            <select id="filtro_localidade" class="custom-select filtro-campo" style="max-width: 7.5rem" aria-label="Igual ou diferente"></select>
                            <input type="text" id="filtro_cidade" class="form-control filtro-texto" placeholder="Cidade" aria-label="Cidade">
                            <input type="text" id="filtro_uf" class="form-control filtro-texto" maxlength="2" style="max-width: 3.6rem" placeholder="UF" aria-label="UF">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_venc_de">1º vencimento</label>
                        <div class="input-group">
                            <input type="date" id="filtro_venc_de" class="form-control filtro-campo" aria-label="1º vencimento de">
                            <input type="date" id="filtro_venc_ate" class="form-control filtro-campo" aria-label="1º vencimento até">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições: número, emissão, total, situação da NF-e, tipo de impressão e 1º vencimento">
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
                <div class="d-flex flex-wrap align-items-center">
                    <div class="custom-control custom-checkbox mr-3"><input type="checkbox" class="custom-control-input filtro-campo" id="filtro_nao_impressos" checked><label class="custom-control-label" for="filtro_nao_impressos">Apenas os ainda não impressos</label></div>
                    <div class="custom-control custom-checkbox mr-3"><input type="checkbox" class="custom-control-input filtro-campo" id="filtro_nao_transmitidos"><label class="custom-control-label" for="filtro_nao_transmitidos">Apenas os não transmitidos</label></div>
                    <div class="custom-control custom-checkbox mr-3"><input type="checkbox" class="custom-control-input filtro-campo" id="filtro_ordenar_cliente"><label class="custom-control-label" for="filtro_ordenar_cliente">Ordenar por cliente e emissão</label></div>
                </div>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <p class="ajuda mb-0 mt-1">Marque os faturamentos e clique em <b>Imprimir</b>: sai um PDF com o DANFE de cada NF-e autorizada (e, se quiser, os boletos). A impressão personalizada, a DANFSe e as notas não transmitidas continuam no SAX desktop; a coluna <b>Impressão</b> mostra o que sai aqui.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
            <div id="barra_impressao" class="d-flex flex-wrap align-items-center justify-content-between">
                <span id="resumo_selecao" class="small text-muted" aria-live="polite">Nenhum faturamento marcado.</span>
                <span class="small"><span class="text-muted">Total exibido:</span> <b id="total_filtrados">R$ 0,00</b></span>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal_imprimir" tabindex="-1" role="dialog" aria-labelledby="titulo_imprimir" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_imprimir"><i class="fas fa-print mr-1"></i> Imprimir faturamentos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <p id="resumo_impressao" class="mb-2"></p>
                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="imp_boletos"><label class="custom-control-label" for="imp_boletos">Juntar os boletos de cada nota (2ª via)</label></div>
                <div class="custom-control custom-checkbox mt-2"><input type="checkbox" class="custom-control-input" id="imp_marcar" checked><label class="custom-control-label" for="imp_marcar">Marcar os faturamentos como impressos</label></div>
                <small class="form-text text-muted">O PDF abre numa aba nova. Os boletos saem logo depois do DANFE da nota, só os que já foram gerados pelo SAX desktop.</small>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Voltar</button>
                <button type="button" class="btn btn-primary" id="btn_confirmar_impressao"><i class="fas fa-print mr-1"></i> Imprimir</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
