<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Configuração de Email (TFRM_ConsultaConfiguracaoModelosEmail / TFRM_CadastroConfiguracaoModeloEmail do desktop):
 * os modelos de texto com tags usados no Enviar Email Personalizado. Montado por modelos.js.
 */
?>

<style>
    #datatable-modelos tbody tr { cursor: pointer; }
    .texto-modelo { white-space: pre-wrap; font-family: var(--font-monospace, monospace); font-size: .85rem; background: #f8f9fa; border-radius: .25rem; padding: .5rem; max-height: 50vh; overflow: auto; }
    #configuracao { font-family: var(--font-monospace, monospace); font-size: .9rem; min-height: 320px; }
    #tags { max-height: 340px; overflow: auto; }
    #tags .list-group-item { padding: .25rem .6rem; font-size: .85rem; }
    #tags code { display: inline-block; min-width: 1.6rem; font-size: .75rem; }
    #previa_html { width: 100%; min-height: 320px; border: 1px solid #dee2e6; border-radius: .25rem; background: #fff; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Configuração de Email</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-configuracao-de-email', 'os modelos de e-mail') ?>
                <button type="button" id="btnNovo" class="btn btn-primary" <?= bloqueio_permissao('484.02') ?>><i class="fas fa-plus mr-1"></i> Novo modelo</button>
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
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição do modelo">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_destinatario">Destinatário</label>
                        <select id="filtro_destinatario" class="form-control filtro-recarrega"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control filtro-recarrega"><option value="">Todas</option></select>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <p class="ajuda mb-0 mt-1">Modelos de texto para o Enviar Email Personalizado. As tags (ex.: <code>»C1[000]</code>) são trocadas pelos dados da empresa e do cliente no envio.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal-modelo" tabindex="-1" role="dialog" aria-labelledby="titulo_modelo" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_modelo">Modelo de e-mail</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-row">
                    <div class="form-group col-md-6">
                        <label for="descricao" class="font-weight-bold">Descrição</label>
                        <input type="text" id="descricao" class="form-control text-uppercase" maxlength="100" autocomplete="off">
                    </div>
                    <div class="form-group col-md-6">
                        <label for="empresa" class="font-weight-bold">Empresa</label>
                        <select id="empresa" class="form-control"></select>
                    </div>
                    <div class="form-group col-md-6">
                        <span class="d-block font-weight-bold mb-1">Destinatário</span>
                        <div id="destinatarios"></div>
                    </div>
                    <div class="form-group col-md-6">
                        <span class="d-block font-weight-bold mb-1">Formato</span>
                        <div id="formatos"></div>
                    </div>
                </div>
                <ul class="nav nav-tabs" role="tablist">
                    <li class="nav-item"><a class="nav-link active" data-toggle="tab" href="#aba-texto" role="tab">Texto</a></li>
                    <li class="nav-item"><a class="nav-link" data-toggle="tab" href="#aba-previa" role="tab" id="link-previa">Prévia</a></li>
                </ul>
                <div class="tab-content pt-2">
                    <div class="tab-pane fade show active" id="aba-texto" role="tabpanel">
                        <div class="row">
                            <div class="col-lg-8">
                                <label for="configuracao" class="sr-only">Texto do modelo</label>
                                <textarea id="configuracao" class="form-control" spellcheck="true"></textarea>
                            </div>
                            <div class="col-lg-4 lista-tags">
                                <div class="form-group mb-2">
                                    <label for="largura_tag" class="small font-weight-bold mb-1">Largura da informação</label>
                                    <input type="number" id="largura_tag" class="form-control form-control-sm" min="0" max="999" value="0">
                                    <small class="form-text text-muted">0 = a informação inteira; outro número = exatamente esse tanto de caracteres (para textos alinhados).</small>
                                </div>
                                <div id="tags"></div>
                            </div>
                        </div>
                    </div>
                    <div class="tab-pane fade" id="aba-previa" role="tabpanel">
                        <p class="small text-muted">Com dados de exemplo (empresa e cliente fictícios).</p>
                        <div id="previa_texto" class="texto-modelo"></div>
                        <iframe id="previa_html" class="d-none" sandbox="" title="Prévia do e-mail em HTML"></iframe>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btnGravar"><i class="fas fa-check mr-1"></i> Gravar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
