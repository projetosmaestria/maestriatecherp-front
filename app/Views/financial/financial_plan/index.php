<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Plano financeiro</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-plano-financeiro', 'o plano financeiro') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('064.04') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('064.02') ?> href="<?= base_url('financial/financial_plan/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo plano
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('064.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('064.02', 'data-aviso-novo') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-plano" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição ou código (ex.: 03.02)">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="T">Titular</option>
                            <option value="O">Operacional</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo_conta">Tipo de conta</label>
                        <select id="filtro_tipo_conta" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="A">Ativo</option>
                            <option value="P">Passivo</option>
                            <option value="R">Resultado</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div class="plano-barra justify-content-end">
                    <div class="plano-barra-acoes">
                        <div class="plano-arvore-acoes d-none">
                            <button type="button" id="btnExpandirTudo" class="btn btn-sm btn-light border" title="Abrir todos os níveis">
                                <i class="fas fa-plus-square mr-1"></i> Expandir tudo
                            </button>
                            <button type="button" id="btnRecolherTudo" class="btn btn-sm btn-light border" title="Mostrar só o primeiro nível">
                                <i class="fas fa-minus-square mr-1"></i> Recolher tudo
                            </button>
                        </div>
                        <!-- Chave de visualização: lista (pai seguido dos filhos) ou árvore (abre em cascata) -->
                        <div class="plano-chave" role="group" aria-label="Forma de exibição">
                            <span class="plano-chave-rotulo" data-modo="lista"><i class="fas fa-list mr-1"></i>Lista</span>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="chave_arvore">
                                <label class="custom-control-label" for="chave_arvore"><span class="sr-only">Exibir em árvore</span></label>
                            </div>
                            <span class="plano-chave-rotulo" data-modo="arvore"><i class="fas fa-sitemap mr-1"></i>Árvore</span>
                        </div>
                    </div>
                </div>
            </div>
            <div class="card-body pt-0">
                <div id="plano_lista"></div>
                <div id="plano_arvore" class="plano-arvore d-none" role="tree" aria-label="Plano financeiro em árvore"></div>
                <p id="plano_vazio" class="text-muted text-center py-4 mb-0 d-none">Nenhum plano encontrado com os filtros aplicados.</p>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
