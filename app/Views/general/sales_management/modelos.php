<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Configuração de Email (TFRM_ConsultaConfiguracaoModelosEmail / TFRM_CadastroConfiguracaoModeloEmail do desktop):
 * os modelos de texto com tags usados no Enviar Email Personalizado. Montado por modelos.js e modelos/cadastro.js.
 */
?>

<style>
    .texto-modelo { white-space: pre-wrap; font-family: var(--font-monospace, monospace); font-size: .85rem; background: #f8f9fa; border-radius: .25rem; padding: .5rem; max-height: 50vh; overflow: auto; }
    #configuracao { font-family: var(--font-monospace, monospace); font-size: .9rem; min-height: 320px; }
    #tags { max-height: 340px; overflow: auto; }
    #tags .list-group-item { padding: .25rem .6rem; font-size: .85rem; }
    #tags code { display: inline-block; min-width: 1.6rem; font-size: .75rem; }
    #previa_html { width: 100%; min-height: 320px; border: 1px solid #dee2e6; border-radius: .25rem; background: #fff; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Configuração de Email</h1>
                <p>Modelos de texto para o Enviar Email Personalizado, com os dados da empresa e do cliente preenchidos no envio.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-configuracao-de-email', 'os modelos de e-mail') ?>
                <button type="button" id="btnRemover" class="btn btn-outline-danger" disabled>
                    <i class="fas fa-trash-alt mr-1"></i> Remover
                </button>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" id="btnNovo" class="btn btn-primary tn-novo" <?= bloqueio_permissao('484.02') ?>><i class="fas fa-plus mr-1"></i> Novo modelo</button>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('484.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('484.02', 'data-aviso-duplicar') ?>
    <?= bloqueio_permissao('477.03', 'data-aviso-enviar') ?> <?= bloqueio_permissao('484.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_destinatario">Destinatário</label>
                        <select id="filtro_destinatario" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="C">Clientes</option>
                            <option value="F">Fornecedores</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo, inclusive os que não aparecem na grid">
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
            </div>
        </section>
        <section class="card tn-card-grid" aria-label="Modelos de e-mail">
            <div class="card-body">
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->include('includes/modelo_historico') ?>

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
                        <label for="descricao" class="obrigatorio">Descrição</label>
                        <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off">
                    </div>
                    <div class="form-group col-md-6">
                        <label for="empresa" class="obrigatorio">Empresa</label>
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
                <div id="historico_modelo"></div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btnGravar"><i class="fas fa-check mr-1"></i> Gravar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
