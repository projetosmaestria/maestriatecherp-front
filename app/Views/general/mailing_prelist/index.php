<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Pré-Lista de Postagem de Objetos (TFrmConsultaPLP do desktop): filtros, lista das pré-listas, prévia com as
 * etiquetas e o cadastro (etiquetas da pré-lista e as disponíveis). Montado por index.js.
 */
?>

<style>
    .selo-plp { display: inline-block; padding: .1rem .5rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; }
    .selo-plp.ABERTA { background: #e8f1fb; color: #1d5fa8; }
    .selo-plp.FECHADA { background: #fff4e0; color: #9a5b00; }
    .selo-plp.XML { background: #e6f4ea; color: #1e7b34; }
    .situacoes-filtro { display: flex; flex-wrap: wrap; gap: .25rem .9rem; padding-top: .35rem; }
    #datatable-plp tbody tr { cursor: pointer; }
    .codigo-rastreio { font-variant-numeric: tabular-nums; font-weight: 600; letter-spacing: .02em; }
    #tabela-etiquetas tbody tr { cursor: pointer; }
    #tabela-etiquetas tbody tr.marcada td { background: #f1f7ff; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Pré-Lista de Postagem de Objetos</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-pre-lista-de-postagem-de-objetos', 'a pré-lista de postagem') ?>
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
                <button type="button" id="btnNova" class="btn btn-primary"><i class="fas fa-plus mr-1"></i> Nova pré-lista</button>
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
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número da pré-lista, código de rastreio ou nota (série/número)">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">Cadastro de</label>
                        <input type="date" id="filtro_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">até</label>
                        <input type="date" id="filtro_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group filtro-largo">
                        <label>Situação</label>
                        <div class="situacoes-filtro" id="filtro_situacoes"></div>
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_emissao_de">Emissão da nota de</label>
                        <input type="date" id="filtro_emissao_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_emissao_ate">até</label>
                        <input type="date" id="filtro_emissao_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_fechamento_de">Fechamento de</label>
                        <input type="date" id="filtro_fechamento_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_fechamento_ate">até</label>
                        <input type="date" id="filtro_fechamento_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_retorno_de">Retorno do XML de</label>
                        <input type="date" id="filtro_retorno_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_retorno_ate">até</label>
                        <input type="date" id="filtro_retorno_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_id_fechamento">ID de fechamento</label>
                        <input type="number" id="filtro_id_fechamento" class="form-control filtro-recarrega" min="1">
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-light border" aria-expanded="false"><i class="fas fa-sliders-h mr-1"></i> <span>Mais filtros</span></button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <p class="ajuda mb-0 mt-1">As pré-listas agrupam as etiquetas de rastreio dos Correios. Clique numa pré-lista para ver as etiquetas, alterar, excluir ou baixar o XML do PLP.
                    Fechar a pré-lista nos Correios e pedir o XML continuam no SAX desktop.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal-plp" tabindex="-1" role="dialog" aria-labelledby="titulo_plp" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_plp">Pré-lista de postagem</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="d-flex flex-wrap align-items-end justify-content-between mb-2" style="gap:.75rem">
                    <div class="flex-grow-1" style="max-width:420px">
                        <label for="busca_etiqueta" class="small font-weight-bold mb-1">Procurar etiqueta</label>
                        <input type="search" id="busca_etiqueta" class="form-control" autocomplete="off" placeholder="Código de rastreio, nota ou destinatário">
                    </div>
                    <div class="btn-group">
                        <button type="button" class="btn btn-light border" id="btnMarcarTodas"><i class="fas fa-check-double mr-1"></i>Marcar todas</button>
                        <button type="button" class="btn btn-light border" id="btnDesmarcarTodas"><i class="fas fa-times mr-1"></i>Desmarcar todas</button>
                    </div>
                </div>
                <div class="small text-muted mb-2" id="resumo_etiquetas" aria-live="polite"></div>
                <div class="table-responsive">
                    <table class="table table-sm" id="tabela-etiquetas">
                        <thead><tr><th style="width:2.5rem"></th><th>Código de rastreio</th><th>Nota fiscal</th><th>Emissão</th><th>Destinatário</th><th>Serviço</th><th class="text-right">Valor declarado</th><th></th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer justify-content-between">
                <button type="button" class="btn btn-outline-danger" id="btnRetirar" title="As etiquetas marcadas que ainda não estão em nenhuma pré-lista deixam de aparecer para as pré-listas">
                    <i class="fas fa-ban mr-1"></i> Retirar marcadas da integração</button>
                <div>
                    <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                    <button type="button" class="btn btn-primary" id="btnGravar"><i class="fas fa-check mr-1"></i> Gravar</button>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
