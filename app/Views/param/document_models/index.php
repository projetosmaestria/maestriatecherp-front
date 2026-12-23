<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Modelos de documentos</h1>
                <p>Modelos de orçamento, pedido, contrato, ordem de serviço e devolução de venda montados no editor, com as variáveis do cadastro, usados em "Imprimir com modelo".</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-modelos-de-documentos', 'os modelos de documentos') ?>
                <button type="button" class="btn btn-outline-danger" <?= has_permission('1034.04') ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('1034.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnImportar">
                        <i class="fas fa-file-import mr-1"></i> Importar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item" href="#" <?= has_permission('1034.06') && has_permission('1034.02') ? 'id="btnImportarDesktop"' : bloqueio_permissao(has_permission('1034.06') ? '1034.02' : '1034.06') ?>><i class="fas fa-desktop mr-2"></i>Modelo HTML do SAX desktop</a>
                        <a class="dropdown-item" href="#" <?= has_permission('1034.02') ? 'id="btnImportarArquivo"' : bloqueio_permissao('1034.02') ?>><i class="fas fa-file-code mr-2"></i>Arquivo do modelo (.json)</a>
                    </div>
                </div>
                <input type="file" id="arquivo_modelo" accept=".json,application/json" hidden>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1034.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('1034.02') ?> href="<?= base_url('param/document_models/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo modelo
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1034.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('1034.02', 'data-aviso-novo') ?> <?= bloqueio_permissao('1034.07', 'data-aviso-padrao') ?> <?= bloqueio_permissao('1034.06', 'data-aviso-importar') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-modelos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo de documento</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="">Todos</option>
                            <option value="orcamento_venda">Orçamento de venda</option>
                            <option value="pedido_venda">Pedido de venda</option>
                            <option value="contrato_venda">Contrato de venda</option>
                            <option value="ordem_servico">Ordem de serviço</option>
                            <option value="devolucao_venda">Devolução de venda</option>
                            <option value="ordem_producao">Ordem de produção</option>
                            <option value="termo_livro_fiscal">Termo do livro fiscal</option>
                            <option value="recibo_recebimento">Recibo de recebimento</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                            <option value="0">Modelos de todas as empresas</option>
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
                <div id="datatable-list-document-models"></div>
            </div>
        </div>
    </div>
</div>

<?php if (has_permission('1034.04')): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) modelo(s) selecionado(s)?</p>
        <p class="text-muted small mb-0">O modelo padrão de um tipo não pode ser removido; nesse caso nenhum é removido. Defina outro padrão ou inative o modelo antes. As versões guardadas e as liberações saem junto.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
