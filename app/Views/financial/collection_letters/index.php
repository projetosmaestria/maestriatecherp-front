<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Modelos de carta de cobrança</h1>
                <p>Textos da carta de cobrança por e-mail e WhatsApp e os modelos aprovados do MaestriaTech Chat, usados em Cobranças e na cobrança automática.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-modelos-de-carta-de-cobranca', 'os modelos de carta de cobrança') ?>
                <button type="button" class="btn btn-outline-danger" <?= has_permission('110.04') ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('110.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('110.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('110.02') ?> href="<?= base_url('financial/collection_letters/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo modelo
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('110.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('110.02', 'data-aviso-novo') ?> <?= bloqueio_permissao('1032.01', 'data-aviso-envios') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-modelos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, modelo do MaestriaTech Chat ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_formato">Formato</label>
                        <select id="filtro_formato" class="form-control">
                            <option value="">Todos</option>
                            <option value="EMAIL_HTML">E-mail (HTML)</option>
                            <option value="WHATSAPP_TEXT">WhatsApp (texto)</option>
                            <option value="WHATSAPP_OFICIAL">WhatsApp oficial (modelo aprovado)</option>
                            <option value="WHATSAPP_MODELO_MENSAGEM">WhatsApp - modelo de mensagem</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="A">Ativos</option>
                            <option value="I">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do modelo, inclusive os que não aparecem na grid">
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
        </div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="datatable-list-collection-letters"></div>
            </div>
        </div>
    </div>
</div>

<?php if (has_permission('110.04')): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) modelo(s) selecionado(s)?</p>
        <p class="text-muted small mb-0">Modelos usados em regras de cobrança automática ou que já foram enviados não podem ser removidos; nesse caso nenhum é removido. Para deixar de usar um modelo, inative-o.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
