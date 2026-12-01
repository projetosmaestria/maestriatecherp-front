<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Catálogos - Lotes (TFRM_ConsultaCatalogosLote, TFRM_CadastroCatalogosLote e TFRM_EtiquetasClientesCatalogos do
 * desktop): os lotes de envio de catálogo, o cadastro com os clientes/contatos, as etiquetas de endereço em PDF e os
 * envios individuais. Montado por lotes.js.
 */
?>

<style>
    #datatable-lotes tbody tr { cursor: pointer; }
    .selo-envio { display: inline-block; padding: .1rem .5rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; }
    .selo-envio.sim { background: #e6f4ea; color: #1e7b34; }
    .selo-envio.nao { background: #fff4e0; color: #9a5b00; }
    #tabela-itens td { vertical-align: middle; }
    .lista-itens { max-height: 50vh; overflow: auto; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Catálogos - Lotes</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-catalogos-lotes', 'os lotes de catálogos') ?>
                <?php if (has_permission('480.05')): ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Lotes com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <?php endif; ?>
                <button type="button" id="btnNovo" class="btn btn-primary" <?= bloqueio_permissao('480.02') ?>><i class="fas fa-plus mr-1"></i> Novo lote</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <ul class="nav nav-tabs mb-0" role="tablist">
            <li class="nav-item"><a class="nav-link active" data-toggle="tab" href="#aba-lotes" role="tab" aria-controls="aba-lotes" aria-selected="true">Lotes</a></li>
            <li class="nav-item"><a class="nav-link" data-toggle="tab" href="#aba-individuais" role="tab" aria-controls="aba-individuais" aria-selected="false" id="link-individuais">Envios individuais</a></li>
        </ul>
        <div class="tab-content">
            <div class="tab-pane fade show active" id="aba-lotes" role="tabpanel">
                <div class="card border-top-0">
                    <div class="card-body pb-2">
                        <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                            <div class="form-group filtro-largo">
                                <label for="filtro_texto">Buscar</label>
                                <div class="campo-busca-icone">
                                    <i class="fas fa-search" aria-hidden="true"></i>
                                    <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número do lote ou catálogo">
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="filtro_catalogo">Catálogo</label>
                                <select id="filtro_catalogo" class="form-control filtro-recarrega"><option value="">Todos</option></select>
                            </div>
                            <div class="form-group">
                                <label for="filtro_situacao">Envio</label>
                                <select id="filtro_situacao" class="form-control filtro-recarrega">
                                    <option value="">Todos</option>
                                    <option value="nao_enviado">Não enviados</option>
                                    <option value="enviado">Enviados</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="filtro_de">Cadastro de</label>
                                <input type="date" id="filtro_de" class="form-control filtro-recarrega">
                            </div>
                            <div class="form-group">
                                <label for="filtro_ate">até</label>
                                <input type="date" id="filtro_ate" class="form-control filtro-recarrega">
                            </div>
                            <div class="form-group d-none" id="grupo_filtro_usuario">
                                <label for="filtro_usuario_texto">Vendedor</label>
                                <div class="input-group">
                                    <input type="text" id="filtro_usuario_texto" class="form-control" readonly placeholder="Todos">
                                    <input type="hidden" id="filtro_usuario">
                                    <div class="input-group-append"><button type="button" class="btn btn-light border" id="btnFiltroUsuario" aria-label="Escolher o vendedor"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                            <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                            <div class="form-group filtro-botoes">
                                <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                            </div>
                        </form>
                        <p class="ajuda mb-0 mt-1" id="ajuda_lotes">Cada lote reúne os clientes/contatos que vão receber um catálogo. Clique num lote para ver a lista, alterar, imprimir as etiquetas ou excluir.</p>
                    </div>
                    <div class="card-body pt-0">
                        <div id="grid-lista"></div>
                    </div>
                </div>
            </div>
            <div class="tab-pane fade" id="aba-individuais" role="tabpanel">
                <div class="card border-top-0">
                    <div class="card-body">
                        <div class="d-flex flex-wrap align-items-end justify-content-between mb-2" style="gap:.75rem">
                            <div class="flex-grow-1" style="max-width:420px">
                                <label for="busca_individuais" class="small font-weight-bold mb-1">Buscar</label>
                                <input type="search" id="busca_individuais" class="form-control" autocomplete="off" placeholder="Cliente ou catálogo">
                            </div>
                            <div class="small text-muted" id="resumo_individuais" aria-live="polite"></div>
                        </div>
                        <p class="ajuda">Catálogos enviados a um cliente fora de lote (registrados no SAX desktop, no cadastro do cliente).</p>
                        <div class="table-responsive">
                            <table class="table table-sm" id="tabela-individuais">
                                <thead><tr><th>Envio</th><th>Cliente</th><th>Catálogo</th><th>Vendedor</th></tr></thead>
                                <tbody></tbody>
                            </table>
                        </div>
                        <div class="text-center"><button type="button" class="btn btn-light border d-none" id="btnMaisIndividuais">Carregar mais</button></div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal-lote" tabindex="-1" role="dialog" aria-labelledby="titulo_lote" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_lote">Lote de catálogos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-row">
                    <div class="form-group col-md-6">
                        <label for="lote_catalogo" class="font-weight-bold">Catálogo</label>
                        <select id="lote_catalogo" class="form-control"></select>
                    </div>
                    <div class="form-group col-md-6">
                        <label for="lote_vendedor_texto" class="font-weight-bold">Vendedor</label>
                        <div class="input-group">
                            <input type="text" id="lote_vendedor_texto" class="form-control" readonly>
                            <input type="hidden" id="lote_vendedor">
                            <div class="input-group-append"><button type="button" class="btn btn-light border" id="btnLoteVendedor" aria-label="Escolher o vendedor"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                </div>
                <div class="d-flex flex-wrap align-items-end justify-content-between mb-2" style="gap:.75rem">
                    <div class="flex-grow-1" style="max-width:360px">
                        <label for="busca_item" class="small font-weight-bold mb-1">Procurar na lista</label>
                        <input type="search" id="busca_item" class="form-control" autocomplete="off" placeholder="Cliente, contato ou e-mail">
                    </div>
                    <div class="btn-group flex-wrap">
                        <button type="button" class="btn btn-light border" id="btnAddCliente"><i class="fas fa-user-plus mr-1"></i>Adicionar cliente</button>
                        <button type="button" class="btn btn-light border" id="btnAddVendedor" title="Todos os contatos que recebem catálogo dos clientes do vendedor escolhido"><i class="fas fa-users mr-1"></i>Clientes do vendedor</button>
                    </div>
                </div>
                <div class="small text-muted mb-2" id="resumo_itens" aria-live="polite"></div>
                <div class="table-responsive lista-itens">
                    <table class="table table-sm" id="tabela-itens">
                        <thead><tr><th>Cliente</th><th>Contato</th><th>E-mail</th><th>Envio</th><th style="width:3rem"></th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
                <p class="small text-muted mb-0">Só entram os contatos marcados para receber catálogo no cadastro do cliente.</p>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btnGravar"><i class="fas fa-check mr-1"></i> Gravar</button>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal-etiquetas" tabindex="-1" role="dialog" aria-labelledby="titulo_etiquetas" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <form class="modal-content" id="form-etiquetas" onsubmit="return false">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_etiquetas">Etiquetas do lote</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label for="et_gabarito" class="font-weight-bold">Folha ou rolo</label>
                    <select id="et_gabarito" class="form-control"></select>
                </div>
                <div class="form-group">
                    <span class="d-block font-weight-bold mb-1">Endereço</span>
                    <div id="et_enderecos"></div>
                </div>
                <div class="form-row">
                    <div class="form-group col-6">
                        <label for="et_copias" class="font-weight-bold">Cópias por contato</label>
                        <input type="number" id="et_copias" class="form-control" min="1" max="100" value="1">
                    </div>
                    <div class="form-group col-6">
                        <label for="et_posicao" class="font-weight-bold">Começar na etiqueta</label>
                        <input type="number" id="et_posicao" class="form-control" min="1" value="1">
                        <small class="form-text text-muted" id="et_posicao_ajuda"></small>
                    </div>
                </div>
                <div class="custom-control custom-checkbox">
                    <input type="checkbox" class="custom-control-input" id="et_marcar">
                    <label class="custom-control-label" for="et_marcar">Marcar o lote como enviado</label>
                </div>
                <small class="form-text text-muted">Marca todos os clientes/contatos do lote como enviados hoje e grava a data do último envio de catálogo no cliente.</small>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-primary" id="btnGerarEtiquetas"><i class="fas fa-tags mr-1"></i> Gerar PDF</button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
